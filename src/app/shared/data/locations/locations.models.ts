export interface CountryLocation {
  code: string;
  name: string;
  states: StateLocation[];
}

export interface StateLocation {
  code?: string;
  name: string;
  cities: string[];
}
