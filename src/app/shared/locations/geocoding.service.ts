import { Injectable } from '@angular/core';

export interface GeocodeSearchInput {
  addressLine: string;
  city?: string;
  state?: string;
  countryCode: string;
  countryName?: string;
}

export interface GeocodeResult {
  latitude: number;
  longitude: number;
  displayName: string;
}

@Injectable({ providedIn: 'root' })
export class GeocodingService {
  private readonly userAgent = 'CiervoClub/1.0 (business-registration)';

  async searchAddress(input: GeocodeSearchInput): Promise<GeocodeResult | null> {
    const addressLine = input.addressLine.trim();
    const city = String(input.city ?? '').trim();
    const state = String(input.state ?? '').trim();
    const countryName = String(input.countryName ?? '').trim();
    const countryCode = String(input.countryCode ?? '').trim().toLowerCase();

    if (!addressLine || !countryCode) {
      return null;
    }

    const queries = [
      [addressLine, city, state, countryName],
      [addressLine, city, countryName],
      [addressLine, city],
      [addressLine, state, countryName],
      [addressLine],
    ]
      .map(parts => parts.filter(Boolean).join(', '))
      .filter((query, index, list) => query && list.indexOf(query) === index);

    for (const query of queries) {
      const result = await this.queryNominatim(query, countryCode);
      if (result) return result;
    }

    return null;
  }

  private async queryNominatim(query: string, countryCode: string): Promise<GeocodeResult | null> {
    const params = new URLSearchParams({
      format: 'jsonv2',
      q: query,
      limit: '1',
      countrycodes: countryCode,
      addressdetails: '1',
    });

    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
        headers: {
          Accept: 'application/json',
          'User-Agent': this.userAgent,
        },
      });

      if (!response.ok) {
        return null;
      }

      const results = await response.json() as Array<{ lat?: string; lon?: string; display_name?: string }>;
      const first = results[0];
      if (!first?.lat || !first?.lon) {
        return null;
      }

      return {
        latitude: Number(first.lat),
        longitude: Number(first.lon),
        displayName: first.display_name ?? query,
      };
    } catch {
      return null;
    }
  }
}
