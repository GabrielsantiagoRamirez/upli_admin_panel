import type { ApiResponse } from './api-response.models';

export type SecureMoveMediaMime =
  | 'application/pdf'
  | 'image/gif'
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp';

/**
 * Subconjunto seguro de metadata necesario para decidir una vista previa.
 * Deliberadamente no modela storagePath ni publicUrl.
 */
export interface SecureMoveMediaMetadata {
  id: number | string;
  fileName?: string | null;
  contentType?: string | null;
  size?: number | null;
}

export type SecureMoveMediaMetadataResponse = ApiResponse<SecureMoveMediaMetadata>;

export interface SecureMoveMediaBlob {
  blob: Blob;
  mime: SecureMoveMediaMime;
}
