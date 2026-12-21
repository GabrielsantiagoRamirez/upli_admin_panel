import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LocationCatalogService } from '../location-catalog.service';
import { LocationFieldKey, LocationFields } from '../location-value.models';

@Component({
  selector: 'app-location-selector',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './location-selector.component.html',
  styleUrl: './location-selector.component.scss',
})
export class LocationSelectorComponent {
  readonly catalog = inject(LocationCatalogService);

  @Input() country = '';
  @Input() state = '';
  @Input() city = '';
  @Input() filterMode = false;
  @Input() disabled = false;
  @Input() invalidCountry = false;
  @Input() invalidState = false;
  @Input() invalidCity = false;
  @Input() layout: 'grid' | 'inline' = 'grid';

  @Output() countryChange = new EventEmitter<string>();
  @Output() stateChange = new EventEmitter<string>();
  @Output() cityChange = new EventEmitter<string>();
  @Output() locationChange = new EventEmitter<LocationFields>();

  readonly countries = this.catalog.countries;

  states = () => this.catalog.getStates(this.country);
  cities = () => this.catalog.getCities(this.country, this.state);
  stateLabel = () => this.catalog.getStateLabel(this.country);
  cityLabel = () => this.catalog.getCityLabel(this.country);

  onCountryChange(value: string): void {
    const next = this.catalog.resetDependentFields('country', { country: value, state: this.state, city: this.city });
    this.emit(next, 'country');
  }

  onStateChange(value: string): void {
    const next = this.catalog.resetDependentFields('state', { country: this.country, state: value, city: this.city });
    this.emit(next, 'state');
  }

  onCityChange(value: string): void {
    const next: LocationFields = { country: this.country, state: this.state, city: value };
    this.emit(next, 'city');
  }

  private emit(next: LocationFields, changed: LocationFieldKey): void {
    if (changed === 'country') {
      this.countryChange.emit(next.country);
      this.stateChange.emit(next.state);
      this.cityChange.emit(next.city);
    } else if (changed === 'state') {
      this.stateChange.emit(next.state);
      this.cityChange.emit(next.city);
    } else {
      this.cityChange.emit(next.city);
    }
    this.locationChange.emit(next);
  }
}
