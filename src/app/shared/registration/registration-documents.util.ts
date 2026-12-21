import { BusinessRegistrationStatusResponse } from '../../core/admin-api/business-registration.models';

export interface RegistrationDocumentItem {
  documentType: string;
  url: string;
  fileName?: string;
}

export function extractRegistrationDocuments(
  registration?: BusinessRegistrationStatusResponse | null,
): RegistrationDocumentItem[] {
  const raw = registration?.documents;
  if (!Array.isArray(raw)) return [];

  return raw
    .map(item => normalizeDocumentItem(item))
    .filter((item): item is RegistrationDocumentItem => !!item?.url);
}

export function uploadedDocumentTypes(registration?: BusinessRegistrationStatusResponse | null): string[] {
  return extractRegistrationDocuments(registration).map(item => item.documentType);
}

function normalizeDocumentItem(item: unknown): RegistrationDocumentItem | null {
  if (!item || typeof item !== 'object') return null;
  const record = item as Record<string, unknown>;
  const url = String(record['url'] ?? record['documentUrl'] ?? '').trim();
  const documentType = String(record['documentType'] ?? record['type'] ?? '').trim();
  if (!url || !documentType) return null;
  return {
    documentType,
    url,
    fileName: String(record['fileName'] ?? record['name'] ?? '').trim() || undefined,
  };
}
