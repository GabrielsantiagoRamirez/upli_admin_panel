export interface BankOption {
  code: string;
  name: string;
}

export const BANKS_BY_COUNTRY: Record<string, BankOption[]> = {
  CO: [
    { code: 'bancolombia', name: 'Bancolombia' },
    { code: 'davivienda', name: 'Davivienda' },
    { code: 'bbva', name: 'BBVA Colombia' },
    { code: 'bogota', name: 'Banco de Bogotá' },
    { code: 'occidente', name: 'Banco de Occidente' },
    { code: 'popular', name: 'Banco Popular' },
    { code: 'avvillas', name: 'AV Villas' },
    { code: 'caja-social', name: 'Banco Caja Social' },
    { code: 'agrario', name: 'Banco Agrario' },
    { code: 'nequi', name: 'Nequi' },
    { code: 'daviplata', name: 'Daviplata' },
  ],
  CL: [
    { code: 'bancoestado', name: 'BancoEstado' },
    { code: 'bci', name: 'Banco BCI' },
    { code: 'santander-cl', name: 'Banco Santander Chile' },
    { code: 'chile', name: 'Banco de Chile' },
    { code: 'itau-cl', name: 'Banco Itaú Chile' },
    { code: 'scotiabank-cl', name: 'Scotiabank Chile' },
    { code: 'security', name: 'Banco Security' },
    { code: 'falabella', name: 'Banco Falabella' },
    { code: 'ripley', name: 'Banco Ripley' },
    { code: 'coopeuch', name: 'Coopeuch' },
    { code: 'tenpo', name: 'Tenpo' },
  ],
};

export const ACCOUNT_TYPES_BY_COUNTRY: Record<string, string[]> = {
  CO: ['Ahorros', 'Corriente'],
  CL: ['Cuenta vista', 'Cuenta corriente', 'Cuenta RUT'],
};

export function banksForCountry(countryCode?: string | null): BankOption[] {
  const code = String(countryCode ?? 'CO').toUpperCase();
  return BANKS_BY_COUNTRY[code] ?? BANKS_BY_COUNTRY['CO'];
}

export function accountTypesForCountry(countryCode?: string | null): string[] {
  const code = String(countryCode ?? 'CO').toUpperCase();
  return ACCOUNT_TYPES_BY_COUNTRY[code] ?? ACCOUNT_TYPES_BY_COUNTRY['CO'];
}
