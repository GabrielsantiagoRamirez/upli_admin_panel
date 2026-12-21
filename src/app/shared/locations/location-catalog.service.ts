import { Injectable } from '@angular/core';
import { LOCATIONS } from '../data/locations/locations.data';
import { CountryLocation, StateLocation } from '../data/locations/locations.models';
import { EMPTY_LOCATION, LocationFieldKey, LocationFields } from './location-value.models';

/**
 * Catálogo local CO/CL hasta que el backend exponga endpoints oficiales
 * (p. ej. GET /api/locations/countries, /regions, /cities).
 */
@Injectable({ providedIn: 'root' })
export class LocationCatalogService {
  readonly countries: CountryLocation[] = LOCATIONS;
  readonly backendCatalogAvailable = false;

  getCatalogSummary(): { chile: { regions: number; communes: number }; colombia: { departments: number; municipalities: number } } {
    const chile = this.countries.find(c => c.code === 'CL');
    const colombia = this.countries.find(c => c.code === 'CO');
    return {
      chile: {
        regions: chile?.states.length ?? 0,
        communes: this.countCities(chile),
      },
      colombia: {
        departments: colombia?.states.length ?? 0,
        municipalities: this.countCities(colombia),
      },
    };
  }

  getCountry(codeOrName?: string | null): CountryLocation | undefined {
    const value = String(codeOrName ?? '').trim();
    if (!value) return undefined;
    const normalized = this.normalize(value);
    return this.countries.find(
      country =>
        country.code.toLowerCase() === normalized ||
        this.normalize(country.name) === normalized
    );
  }

  getCountryCode(codeOrName?: string | null): string {
    return this.getCountry(codeOrName)?.code ?? '';
  }

  getCountryName(codeOrName?: string | null): string {
    return this.getCountry(codeOrName)?.name ?? '';
  }

  getStates(countryCodeOrName?: string | null): StateLocation[] {
    return this.getCountry(countryCodeOrName)?.states ?? [];
  }

  getState(countryCodeOrName?: string | null, stateName?: string | null): StateLocation | undefined {
    const search = this.normalize(String(stateName ?? ''));
    if (!search) return undefined;
    return this.getStates(countryCodeOrName).find(
      state => this.normalize(state.name) === search || this.normalize(state.code ?? '') === search
    );
  }

  getCities(countryCodeOrName?: string | null, stateName?: string | null): string[] {
    return this.getState(countryCodeOrName, stateName)?.cities ?? [];
  }

  getCity(countryCodeOrName?: string | null, stateName?: string | null, cityName?: string | null): string {
    const search = this.normalize(String(cityName ?? ''));
    if (!search) return '';
    return this.getCities(countryCodeOrName, stateName).find(city => this.normalize(city) === search) ?? '';
  }

  getStateLabel(countryCodeOrName?: string | null): string {
    return this.getCountryCode(countryCodeOrName) === 'CL' ? 'Región' : 'Departamento';
  }

  getCityLabel(countryCodeOrName?: string | null): string {
    return this.getCountryCode(countryCodeOrName) === 'CL' ? 'Comuna' : 'Municipio / ciudad';
  }

  getStatePlaceholder(countryCodeOrName?: string | null): string {
    return this.getCountryCode(countryCodeOrName) === 'CL' ? 'Seleccionar región' : 'Seleccionar departamento';
  }

  getCityPlaceholder(countryCodeOrName?: string | null): string {
    return this.getCountryCode(countryCodeOrName) === 'CL' ? 'Seleccionar comuna' : 'Seleccionar municipio';
  }

  /** Convierte respuesta/API legacy (nombre de país) al modelo unificado. */
  fromApiRecord(record: {
    country?: string | null;
    countryCode?: string | null;
    state?: string | null;
    city?: string | null;
  }): LocationFields {
    const country = this.getCountryCode(record.countryCode ?? record.country);
    return {
      country,
      state: String(record.state ?? '').trim(),
      city: String(record.city ?? '').trim(),
    };
  }

  /** Payload estándar para BusinessPayload (country = nombre). */
  toBusinessApi(location: LocationFields): { country: string; state: string; city: string } {
    return {
      country: this.getCountryName(location.country),
      state: location.state,
      city: location.city,
    };
  }

  /** Payload extendido para registro de negocio / onboarding. */
  toRegistrationApi(location: LocationFields): Record<string, string | undefined> {
    const country = this.getCountry(location.country);
    const state = this.getState(location.country, location.state);
    const city = location.city;
    const cityCode = this.codeFrom(city);
    const isChile = location.country === 'CL';

    return {
      countryCode: country?.code,
      countryName: country?.name,
      pais: country?.code,
      ciudad: city || undefined,
      city: city || undefined,
      ...(isChile
        ? {
            regionCode: state?.code,
            regionName: state?.name,
            communeCode: cityCode,
            communeName: city,
          }
        : {
            departmentCode: state?.code,
            departmentName: state?.name,
            cityCode,
            cityName: city,
          }),
    };
  }

  isComplete(location: LocationFields): boolean {
    return !!(location.country && location.state && location.city);
  }

  resetDependentFields(changed: LocationFieldKey, current: LocationFields): LocationFields {
    if (changed === 'country') {
      return { country: current.country, state: '', city: '' };
    }
    if (changed === 'state') {
      return { ...current, city: '' };
    }
    return { ...current };
  }

  emptyLocation(): LocationFields {
    return { ...EMPTY_LOCATION };
  }

  private countCities(country?: CountryLocation): number {
    return country?.states.reduce((total, state) => total + state.cities.length, 0) ?? 0;
  }

  private normalize(value: string): string {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  private codeFrom(value: string): string | undefined {
    const code = this.normalize(value).replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    return code || undefined;
  }
}
