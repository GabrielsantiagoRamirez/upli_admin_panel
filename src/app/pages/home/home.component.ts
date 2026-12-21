import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CardComponent } from '../../components/card/card.component';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { Router, RouterModule } from '@angular/router';
import { UserService } from '../../services/user.service';
import { BannerComponent } from '../../components/banner/banner.component';
import { BusinessCategoryService } from '../../services/business-category.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, FormsModule, CardComponent, RouterModule, BannerComponent],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss'],
})
export default class HomeComponent implements OnInit {
  private http = inject(HttpClient);
  isLoading = false;
  model = '';
  selectedCategoryId: number | null = null;
  currentYear = new Date().getFullYear();
  menuOpen = false;

  clubs: any[] = [];
  userCoords: { latitude: number; longitude: number } | null = null;

  constructor(
    private userService: UserService,
    private router: Router,
    private businessCategoryService: BusinessCategoryService
  ) {}

  ngOnInit(): void {
    console.log('HomeComponent initialized');
    this.businessCategoryService.load().subscribe();
    this.getUserLocation();
    this.startTrackingLocation();
  }

  toggleMenu() {
    this.menuOpen = !this.menuOpen;
  }

  logout() {
    this.userService.deleteCustomer();
    this.userService.deleteStoreUser();
    this.router.navigate(['/']);
  }

  getUserLocation(): void {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        this.userCoords = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        this.loadNearbyClubs();
      },
      (error) => {
        console.error('No se pudo obtener la ubicacion:', error);
      }
    );
  }

  loadNearbyClubs(): void {
    if (!this.userCoords) return;

    const { latitude, longitude } = this.userCoords;
    const searchRadius = 5000;
    const cached = localStorage.getItem('user_coords');
    let cachedCoordsLati = latitude;
    let cachedCoordsLongi = longitude;
    if (cached) {
      const cachedCoords = JSON.parse(cached);
      if (cachedCoords.coords) {
        cachedCoordsLati = cachedCoords.coords.lat;
        cachedCoordsLongi = cachedCoords.coords.lng;
      }
    }
    const url = `${environment.apiUrl}club/nearby?lat=${cachedCoordsLati}&lng=${cachedCoordsLongi}&radius=${searchRadius}`;

    this.http.get<any[]>(url).subscribe({
      next: (data) => {
        this.clubs = data;
      },
      error: (err) => {
        console.error('Error al cargar clubes cercanos:', err);
      },
    });
  }

  categories() {
    return [
      { id: 0, code: 'all', name: 'Todos', active: true },
      ...this.businessCategoryService.categories(),
    ];
  }

  getCategoryIcon(categoryId: number): string {
    const icons: { [key: number]: string } = {
      1: 'icon-coffee',
      101: 'icon-hotel',
      102: 'icon-food',
      103: 'icon-drink',
      104: 'icon-music',
      105: 'icon-drink',
      106: 'icon-health',
      107: 'icon-map',
      108: 'icon-car',
    };
    return icons[categoryId] || 'icon-default';
  }

  clubListFiltered() {
    if (this.selectedCategoryId === null || this.selectedCategoryId === 0) {
      return this.clubs;
    }

    return this.clubs.filter(
      (club) => club.category === this.selectedCategoryId || club.categoryId === this.selectedCategoryId
    );
  }

  filterClubs(event: any) {
    this.model = event.target.value;
    console.log('Filtrando clubs por texto:', this.model);
  }

  setSelectedCategory(id: number) {
    this.selectedCategoryId = id;
    console.log('Categoria seleccionada:', id);
  }

  goToDetail(id: number) {
    console.log('Navegando a detalle del club con ID:', id);
  }

  private locationWatchId: number | null = null;
  private lastSentCoords: { latitude: number; longitude: number } | null = null;

  startTrackingLocation(): void {
    this.locationWatchId = navigator.geolocation.watchPosition(
      (position) => {
        const currentCoords = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };

        if (!this.lastSentCoords) {
          this.lastSentCoords = currentCoords;
          this.sendLocationToBackend(currentCoords);
          return;
        }

        const moved = this.getDistanceInMeters(
          this.lastSentCoords,
          currentCoords
        );

        if (moved >= 50) {
          this.lastSentCoords = currentCoords;
          this.sendLocationToBackend(currentCoords);
          this.loadNearbyClubs();
        } else {
          console.log(
            `Movimiento de ${moved.toFixed(1)}m ignorado (menor a 50m)`
          );
        }
      },
      (error) => {
        console.error('Error al seguir ubicacion:', error);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 10000,
      }
    );
  }

  getDistanceInMeters(
    coord1: { latitude: number; longitude: number },
    coord2: { latitude: number; longitude: number }
  ): number {
    const R = 6371e3;
    const lat1 = (coord1.latitude * Math.PI) / 180;
    const lat2 = (coord2.latitude * Math.PI) / 180;
    const deltaLat = ((coord2.latitude - coord1.latitude) * Math.PI) / 180;
    const deltaLon = ((coord2.longitude - coord1.longitude) * Math.PI) / 180;

    const a =
      Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
      Math.cos(lat1) *
        Math.cos(lat2) *
        Math.sin(deltaLon / 2) *
        Math.sin(deltaLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  sendLocationToBackend(coords: { latitude: number; longitude: number }): void {
    localStorage.setItem('user_coords', JSON.stringify(coords));
  }

  isLoggedIn(): boolean {
    return (
      this.userService.isClientUserLoggedIn() ||
      this.userService.isClubUserLoggedIn()
    );
  }
}
