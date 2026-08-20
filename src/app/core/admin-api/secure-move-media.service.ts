import { HttpClient, HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { buildApiUrl } from './api-url.util';
import {
  SecureMoveMediaBlob,
  SecureMoveMediaMetadataResponse,
  SecureMoveMediaMime,
} from './secure-move-media.models';

const ALLOWED_MOVE_MEDIA_MIMES = new Set<SecureMoveMediaMime>([
  'application/pdf',
  'image/gif',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export function normalizeMoveMediaMime(value: string | null | undefined): string {
  return (value ?? '').split(';', 1)[0].trim().toLowerCase();
}

export function isAllowedMoveMediaMime(value: string | null | undefined): value is SecureMoveMediaMime {
  return ALLOWED_MOVE_MEDIA_MIMES.has(normalizeMoveMediaMime(value) as SecureMoveMediaMime);
}

export function validateMoveMediaBlob(response: HttpResponse<Blob>): SecureMoveMediaBlob {
  const headerMime = normalizeMoveMediaMime(response.headers.get('Content-Type'));
  const blobMime = normalizeMoveMediaMime(response.body?.type);
  const mime = headerMime || blobMime;

  if (!response.body || !isAllowedMoveMediaMime(mime)) {
    throw new Error('MOVE_MEDIA_MIME_NOT_ALLOWED');
  }

  return { blob: response.body, mime };
}

@Injectable({ providedIn: 'root' })
export class SecureMoveMediaService {
  readonly #http = inject(HttpClient);

  metadata(mediaAssetId: number): Observable<SecureMoveMediaMetadataResponse> {
    return this.#http.get<SecureMoveMediaMetadataResponse>(
      buildApiUrl(`media/${this.assertMediaAssetId(mediaAssetId)}`),
    );
  }

  download(mediaAssetId: number): Observable<SecureMoveMediaBlob> {
    return this.getBlob(`${this.assertMediaAssetId(mediaAssetId)}/download`);
  }

  thumbnail(mediaAssetId: number): Observable<SecureMoveMediaBlob> {
    return this.getBlob(`${this.assertMediaAssetId(mediaAssetId)}/thumbnail`);
  }

  private getBlob(path: string): Observable<SecureMoveMediaBlob> {
    return this.#http
      .get(buildApiUrl(`media/${path}`), {
        observe: 'response',
        responseType: 'blob',
      })
      .pipe(map(validateMoveMediaBlob));
  }

  private assertMediaAssetId(value: number): number {
    if (!Number.isSafeInteger(value) || value <= 0) {
      throw new TypeError('mediaAssetId debe ser un entero positivo');
    }
    return value;
  }
}
