import { AfterViewInit, Component, input } from '@angular/core';

declare let L: any;

@Component({
  selector: 'app-map-simple',
  imports: [],
  standalone: true,
  template: '<div id="map" #map></div>',
  styles: `
    #map {
        height: 50vh;
        width: 60vw;
        border-radius: 20px;
    }
  `
})
export class MapSimpleComponent implements AfterViewInit {

  lat = input.required<number>();
  lng = input.required<number>();
  clubName = input.required<string>();

  ngAfterViewInit(): void {

    let markerIcon = '/images/marker-icon.png';

    const icon = L.icon({
      iconUrl: markerIcon,
      // iconSize: [30, 30],
      // iconAnchor: [13, 23],
      // popupAnchor: [2, -20],
    });

    let map = L.map('map').setView([this.lat(), this.lng()], 17);

    L.marker([this.lat(), this.lng()], { icon }).addTo(map);

    L.popup()
      .setLatLng([this.lat(), this.lng()])
      .setContent(this.clubName())
      .openOn(map);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      // maxZoom: 13,
      attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map);
  }

}