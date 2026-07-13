export const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  nit: 'NIT / RUT empresa',
  rut: 'RUT empresa',
  camaraComercio: 'Cámara de comercio',
  identificacionRepresentante: 'Identificación representante legal',
  documentoTitular: 'Documento titular bancario (PDF)',
  certificado: 'Certificado',
  logoComercio: 'Logo comercio',
  otro: 'Otro documento',
};

export const REQUIRED_DOCUMENTS_BY_COUNTRY: Record<string, string[]> = {
  CO: ['nit', 'camaraComercio', 'identificacionRepresentante', 'documentoTitular'],
  CL: ['rut', 'identificacionRepresentante', 'documentoTitular'],
};

export function requiredDocumentsForCountry(countryCode?: string | null): string[] {
  const code = String(countryCode ?? 'CO').toUpperCase();
  return REQUIRED_DOCUMENTS_BY_COUNTRY[code] ?? REQUIRED_DOCUMENTS_BY_COUNTRY['CO'];
}

export function documentTypeLabel(documentType: string): string {
  return DOCUMENT_TYPE_LABELS[documentType] ?? documentType;
}

export function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}
