export class Helper {
  static watchId: number | null = null;

  static trackClubUserLocation(
    clubUser: any,
    onLocationUpdate: (coords: { latitude: number; longitude: number }) => void,
    onError?: (error: GeolocationPositionError) => void
  ): void {
    console.log('📍 Iniciando seguimiento de ubicación para ClubUser...');

    this.watchId = navigator.geolocation.watchPosition(
      (position) => {
        const coords = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };

        console.log(`📡 Nueva ubicación de ClubUser (ID: ${clubUser.id}):`, coords);
        onLocationUpdate(coords);
      },
      (error) => {
        console.warn('⚠️ Error al seguir la ubicación:', error);
        if (onError) {
          onError(error);
        } else {
          alert('No se pudo obtener tu ubicación. Asegúrate de tenerla activada.');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  }

  static stopTracking(): void {
    if (this.watchId !== null) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
      console.log('🛑 Seguimiento de ubicación detenido.');
    }
  }
}
