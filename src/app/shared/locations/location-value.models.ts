/** Modelo unificado de ubicación en formularios y filtros del panel. */
export interface LocationFields {
  /** Código ISO: CO | CL */
  country: string;
  /** Departamento (CO) o región (CL) — nombre oficial del catálogo */
  state: string;
  /** Municipio (CO) o comuna (CL) — nombre oficial del catálogo */
  city: string;
}

export const EMPTY_LOCATION: LocationFields = {
  country: '',
  state: '',
  city: '',
};

export type LocationFieldKey = keyof LocationFields;
