import { Component, OnInit, OnDestroy, AfterViewChecked } from '@angular/core';
import * as L from 'leaflet';
import { Club, ClubCreateDTO } from '../../interfaces/club';
import { FormsModule } from '@angular/forms';
import { ClubService } from '../../services/club.service';
import { AlertComponent } from '../../components/alert/alert.component';
import { CommonModule } from '@angular/common';
import { LocationService } from '../../services/locationService';
import { UserService } from '../../services/user.service';


@Component({
  selector: 'app-club-create',
  standalone: true,
  imports: [FormsModule, AlertComponent, CommonModule],
  templateUrl: './club-create.component.html',
  styleUrls: ['./club-create.component.scss'],
})
export class ClubCreateComponent implements OnInit, OnDestroy, AfterViewChecked {
  isMapModalOpen = false;
  private map: L.Map | null = null;
  private marker: L.Marker | null = null;
  private mapInitialized = false;
  private geocodeDebounceTimer: any;
  private reverseGeocodeCache = new Map<string, any>();
  private mapInteracted = false;
  private mapContainerReady = false;



  isLoadingLocation = true;
  locationStatus = 'Obteniendo ubicación actual...';
  userLocationObtained = false;

  newClub: Partial<Club> = {
    latitude: undefined,
    longitude: undefined,
  };

  uploadedImage: File | null = null;
  imagePreviewUrl: string | ArrayBuffer | null = null;
  fileName = '';

  alertMessage = '';
  alertType: 'success' | 'error' = 'success';

  constructor(
    private clubService: ClubService,
    private locationService: LocationService,
    private userService: UserService
  ) { }

  ngOnInit(): void {
    console.log('Club Create Component initialized');
    this.initializeUserLocation();
  }

  ngOnDestroy(): void {
    this.cleanupMap();
  }

  ngAfterViewChecked(): void {
    if (this.isMapModalOpen && this.map && !this.mapContainerReady) {
      this.map.invalidateSize();
      this.mapContainerReady = true;
    }
  }

  private cleanupMap(): void {
    if (this.map) {
      this.map.remove();
      this.map = null;
    }
    this.marker = null;
    this.mapInitialized = false;
  }

  private async initializeUserLocation(): Promise<void> {
    this.isLoadingLocation = true;
    this.userLocationObtained = false;

    try {
      const cachedCoords = this.getCachedLocation();
      if (cachedCoords) {
        this.setLocation(cachedCoords);
        this.locationStatus = 'Ubicación cargada desde caché';
        this.userLocationObtained = true;
        this.isLoadingLocation = false;
        return;
      }

      this.locationStatus = 'Obteniendo ubicación actual...';

      try {
        const coords = await this.getUserLocation({
          timeout: 3000,
          enableHighAccuracy: true,
        });
        this.setLocation(coords);
        this.cacheLocation(coords);
        this.locationStatus = 'Ubicación actual obtenida';
        return;
      } catch (error) {
        console.warn('Obtención rápida fallida:', error);
      }

      try {
        const coords = await this.getUserLocation({
          timeout: 8000,
          enableHighAccuracy: false,
        });
        this.setLocation(coords);
        this.cacheLocation(coords);
        this.locationStatus = 'Ubicación actual obtenida';
        return;
      } catch (error) {
        console.warn('Obtención sin alta precisión fallida:', error);
      }

      const locationCoords = this.locationService.getCoords();
      if (locationCoords?.latitude && locationCoords?.longitude) {
        this.setLocation({
          lat: locationCoords.latitude,
          lng: locationCoords.longitude,
        });
        this.locationStatus = 'Ubicación del servicio';
        return;
      }

      throw new Error('No se pudo obtener ninguna ubicación');
    } catch (error) {
      console.warn('Usando ubicación por defecto', error);
      const cached = localStorage.getItem('user_coords');
      if (cached) {
        const cachedCoords = JSON.parse(cached);
        this.setLocation({
          lat: cachedCoords.coords.lat,
          lng: cachedCoords.coords.lng,
        });
        this.locationStatus = 'Ubicación cargada desde caché';
        this.userLocationObtained = true;
        return;
      }
      this.newClub.latitude = cached ? JSON.parse(cached).coords.lat : undefined;
      this.newClub.longitude = cached ? JSON.parse(cached).coords.lng : undefined;
      this.locationStatus = 'Ubicación por defecto (San Salvador)';
      this.userLocationObtained = false;
    } finally {
      this.isLoadingLocation = false;
    }
  }

  private getCachedLocation(): { lat: number; lng: number } | null {
    try {
      const cached = localStorage.getItem('user_coords');

      if (!cached) {
        console.log('No hay caché de ubicación');
        return null;
      }

      const data = JSON.parse(cached);

      if (!data.coords || typeof data.coords.lat !== 'number' || typeof data.coords.lng !== 'number') {
        console.warn('Estructura de caché inválida:', data);
        return null;
      }

      const cacheAge = Date.now() - data.timestamp;
      const maxAge = 24 * 60 * 60 * 1000;


      if (cacheAge < maxAge) {
        console.log('Caché válido, retornando coordenadas');
        return data.coords;
      } else {
        console.log('Caché expirado');
        localStorage.removeItem('user_coords');
      }
    } catch (error) {
      console.error('Error al parsear caché de ubicación:', error);
      localStorage.removeItem('user_coords');
    }
    return null;
  }

  private cacheLocation(coords: { lat: number; lng: number }): void {
    try {
      const cacheData = {
        coords,
        timestamp: Date.now(),
      };
      localStorage.setItem('user_coords', JSON.stringify(cacheData));
    } catch (error) {
      console.error('Error al guardar ubicación en caché:', error);
    }
  }

  private setLocation(coords: { lat: number; lng: number }): void {
    if (Math.abs(coords.lat) > 90 || Math.abs(coords.lng) > 180) {
      console.error('Coordenadas inválidas:', coords);
      return;
    }

    this.newClub.latitude = coords.lat;
    this.newClub.longitude = coords.lng;
    this.userLocationObtained = true;
    this.reverseGeocodeInitial(coords.lat, coords.lng);
  }

  async forceLocationUpdate(): Promise<void> {
    this.isLoadingLocation = true;
    this.locationStatus = 'Actualizando ubicación...';

    try {
      const coords = await this.getUserLocation({
        timeout: 10000,
        enableHighAccuracy: true,
      });

      this.setLocation(coords);
      this.cacheLocation(coords);
      this.locationStatus = 'Ubicación actualizada correctamente';
      this.showAlert('success', 'Ubicación actualizada');
    } catch (error) {
      console.error('Error al actualizar ubicación:', error);
      this.showAlert('error', 'No se pudo actualizar la ubicación');
      this.locationStatus = 'Error al actualizar ubicación';
    } finally {
      this.isLoadingLocation = false;
    }
  }



  private getUserLocation(options: PositionOptions): Promise<{ lat: number; lng: number }> {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocalización no soportada'));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
        },
        (err) => {
          console.error('Error en geolocalización:', err);
          reject(err);
        },
        options
      );
    });
  }



  private async reverseGeocodeInitial(lat: number, lng: number): Promise<void> {
    const cacheKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;

    if (this.reverseGeocodeCache.has(cacheKey)) {
      this.updateAddressFields(this.reverseGeocodeCache.get(cacheKey));
      return;
    }

    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=10&addressdetails=1`;

      const response = await fetch(url, {
        headers: { 'User-Agent': 'club-app' },
      });

      const data = await response.json();
      this.reverseGeocodeCache.set(cacheKey, data);
      this.updateAddressFields(data);
    } catch (error) {
      console.error('Error al obtener dirección inicial:', error);
    }
  }

  private updateAddressFields(data: any): void {
    const address = data.address || {};
    this.newClub.city = address.city || address.town || address.village || '';
    this.newClub.state = address.state || '';
    this.newClub.country = address.country || '';
  }

  private initializeMap(lat: number, lng: number): void {
    this.map = L.map('map', {
      preferCanvas: true,
      zoomControl: false,
      doubleClickZoom: true,
    }).setView([lat, lng], 15);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(this.map);

    this.marker = L.marker([lat, lng], {
      draggable: true,
      autoPan: true,
      autoPanPadding: [50, 50],
    }).addTo(this.map);

    this.setupMarkerEvents();
    this.addMapControls();
    this.mapInitialized = true;
  }

  private setupMarkerEvents(): void {
    if (!this.marker) return;

    this.marker.on('dragend', () => {
      const newPos = this.marker!.getLatLng();
      this.handleMarkerMove();
      this.map!.panTo(newPos);
    });

    this.map!.on('click', (e: L.LeafletMouseEvent) => {
      this.marker!.setLatLng(e.latlng);
      this.handleMarkerMove();
      this.map!.panTo(e.latlng);
    });
  }

  private async centerOnUserLocation(): Promise<void> {
    try {
      this.showAlert('success', 'Obteniendo tu ubicación...');

      const coords = await this.getUserLocation({
        timeout: 5000,
        enableHighAccuracy: true,
      });

      if (this.map && this.marker) {
        this.map.setView([coords.lat, coords.lng], 15, { animate: true });
        this.marker.setLatLng([coords.lat, coords.lng]);
        this.updateClubLocation(coords.lat, coords.lng);
        this.mapInteracted = true;
        this.showAlert('success', 'Ubicación actualizada');
      }
    } catch (error) {
      console.error('Error al obtener ubicación:', error);
      this.showAlert('error', 'No se pudo obtener tu ubicación actual');
    }
  }

  async openMapModal(): Promise<void> {
    this.isMapModalOpen = true;
    this.mapContainerReady = false;

    await new Promise((resolve) => setTimeout(resolve, 200));
    const cached = localStorage.getItem('user_coords');

    const coords = {
      lat: this.newClub.latitude ?? (cached ? JSON.parse(cached).latitude : undefined),
      lng: this.newClub.longitude ?? (cached ? JSON.parse(cached).longitude : undefined),
    };

    if (this.map) {
      this.cleanupMap();
    }

    this.initializeMap(coords.lat, coords.lng);

    setTimeout(() => {
      if (this.map) {
        this.map.invalidateSize(true);
        this.map.setView([coords.lat, coords.lng], 15);
        this.mapContainerReady = true;
      }
    }, 100);
  }

  private handleMarkerMove(): void {
    this.mapInteracted = true;
    const coords = this.marker!.getLatLng();
    this.newClub.latitude = coords.lat;
    this.newClub.longitude = coords.lng;

    this.marker!.setLatLng(coords);

    clearTimeout(this.geocodeDebounceTimer);
    this.geocodeDebounceTimer = setTimeout(() => {
      this.reverseGeocode(coords.lat, coords.lng);
    }, 500);
  }

  closeMapModal(): void {
    this.isMapModalOpen = false;
    this.cleanupMapEvents();
  }

  private cleanupMapEvents(): void {
    if (this.marker) {
      this.marker.off('dragend');
    }
    if (this.map) {
      this.map.off('click');
    }
  }

  private addMapControls(): void {
    if (!this.map) return;

    const LocateButton = L.Control.extend({
      options: { position: 'topright' },
      onAdd: () => {
        const btn = L.DomUtil.create('button', 'leaflet-control-locate');
        btn.innerHTML = '📍';
        btn.title = 'Centrar en mi ubicación';
        L.DomEvent.on(btn, 'click', () => this.centerOnUserLocation());
        return btn;
      },
    });
    this.map.addControl(new LocateButton());

    L.control.zoom({ position: 'topright' }).addTo(this.map);
  }

  private updateClubLocation(lat: number, lng: number): void {
    this.newClub.latitude = lat;
    this.newClub.longitude = lng;
    this.reverseGeocode(lat, lng);
  }

  private async reverseGeocode(lat: number, lng: number): Promise<void> {
    const cacheKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;

    if (this.reverseGeocodeCache.has(cacheKey)) {
      this.updateAddressFields(this.reverseGeocodeCache.get(cacheKey));
      return;
    }

    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`;

      const response = await fetch(url, {
        headers: { 'User-Agent': 'club-app' },
      });

      const data = await response.json();
      this.reverseGeocodeCache.set(cacheKey, data);
      this.updateAddressFields(data);
    } catch (error) {
      console.error('Error en geocodificación:', error);
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      this.uploadedImage = input.files[0];
      this.fileName = this.uploadedImage.name;

      const reader = new FileReader();
      reader.onload = (e) => {
        this.imagePreviewUrl = e.target?.result as string;
      };
      reader.readAsDataURL(this.uploadedImage);
    }
  }

  removeImage(): void {
    this.uploadedImage = null;
    this.imagePreviewUrl = null;
    this.fileName = '';
  }

  submitClub(): void {
    const cached = localStorage.getItem('user_coords');
    if (!this.userLocationObtained && cached &&
      this.newClub.latitude === JSON.parse(cached).coords.lat &&
      this.newClub.longitude === JSON.parse(cached).coords.lng) {
      this.showAlert('error', 'Debes seleccionar una ubicación válida en el mapa.');
      return;
    }

    const requiredFields = [
      'name', 'phone', 'whatsapp', 'description',
      'schedule', 'identityDocument', 'address'
    ];

    const missingFields = requiredFields.filter(
      (field) => !this.newClub[field as keyof Club]
    );

    if (missingFields.length > 0 || !this.uploadedImage) {
      this.showAlert('error', 'Por favor, completa todos los campos obligatorios y sube una imagen.');
      return;
    }

    if (this.uploadedImage) {
      const reader = new FileReader();
      reader.onload = () => {

        const currentUser = this.userService.clubUser();

        if (!currentUser.id) {
          this.showAlert('error', 'No se pudo obtener el usuario actual');
          return;
        }

        const clubToCreate: ClubCreateDTO = {
          ...this.newClub as ClubCreateDTO,
          latitude: Number(this.newClub.latitude),
          longitude: Number(this.newClub.longitude),

          ImageBase64: reader.result as string,
          ImageUrl: '',
          image: '',
          clubUserId: currentUser.id,
        };

        this.clubService.add(clubToCreate).subscribe({
          next: (res) => {
            if (res.status) {
              this.showAlert('success', 'Club creado exitosamente');
              this.resetForm();
            } else {
              this.showAlert('error', res.msg || 'Error al crear el club');
            }
          },
          error: (err) => {
            console.error('Error:', err);
            this.showAlert('error', 'Error de conexión al guardar el club');
          }
        });
      };

      reader.onerror = () => {
        this.showAlert('error', 'Error al leer la imagen');
      };

      reader.readAsDataURL(this.uploadedImage);
    } else {
      this.showAlert('error', 'Por favor, sube una imagen.');
    }
  }

  private showAlert(type: 'success' | 'error', message: string): void {
    this.alertType = type;
    this.alertMessage = message;
    setTimeout(() => (this.alertMessage = ''), 4000);
  }

  private resetForm(): void {
    this.newClub = {
      latitude: undefined,
      longitude: undefined,
    };
    this.uploadedImage = null;
    this.imagePreviewUrl = null;
    this.fileName = '';
    this.mapInteracted = false;
    this.userLocationObtained = false;
    this.isLoadingLocation = true;
    this.locationStatus = 'Obteniendo ubicación actual...';

    this.initializeUserLocation();
  }
}