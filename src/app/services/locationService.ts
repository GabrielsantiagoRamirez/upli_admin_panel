import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class LocationService {
  coords: { latitude: number; longitude: number } | null = null;
  isLoading = true;

  constructor() {
    const cached = localStorage.getItem('user_coords');
    if (cached) {
      try {
        this.coords = JSON.parse(cached);
        this.isLoading = false;
      } catch {
        this.coords = null;
      }
    }

    if (!this.coords) {
      this.getLocation();
    }
  }

  getLocation(): void {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        this.coords = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        localStorage.setItem('user_coords', JSON.stringify(this.coords));
        this.isLoading = false;
      },
      () => {
        this.isLoading = false;
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 30000,
      }
    );
  }

  getCoords() {
    return this.coords;
  }

  isLoadingLocation() {
    return this.isLoading;
  }
}
