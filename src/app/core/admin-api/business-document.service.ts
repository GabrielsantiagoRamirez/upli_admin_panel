import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AdminBusinessesService } from './admin-businesses.service';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import { BusinessRegistrationService } from './business-registration.service';

@Injectable({ providedIn: 'root' })
export class BusinessDocumentService {
  #http = inject(HttpClient);
  #businesses = inject(AdminBusinessesService);
  #registration = inject(BusinessRegistrationService);

  isValidReference(value?: string | null): boolean {
    const text = String(value ?? '').trim();
    if (!text) return false;
    if (/^https?:\/\//i.test(text)) return true;
    return text.includes('/') && !/\s/.test(text);
  }

  extractUrl(response: unknown): string {
    const record = this.unwrap(response);
    return String(
      record['url']
      ?? record['documentUrl']
      ?? record['identityDocument']
      ?? record['storagePath']
      ?? record['path']
      ?? ''
    ).trim();
  }

  open(reference: string): void {
    const text = reference.trim();
    if (!this.isValidReference(text)) {
      throw new Error('No hay un documento valido cargado todavia.');
    }
    window.open(text, '_blank', 'noopener');
  }

  async uploadBusinessDocument(businessId: string | number, file: File): Promise<string> {
    const response = await firstValueFrom(this.#businesses.uploadDocument(businessId, file));
    const url = this.extractUrl(response);
    if (!url) {
      throw new Error('El backend no devolvio la URL del documento.');
    }
    return url;
  }

  async uploadRegistrationDocument(
    registrationId: string | number,
    file: File,
    documentType: string,
    businessId?: string | number | null,
  ): Promise<string> {
    if (businessId) {
      try {
        return await this.uploadBusinessDocument(businessId, file);
      } catch {
        // fallback to registration endpoint below
      }
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('documentType', documentType);
    formData.append('fileName', file.name);

    try {
      const response = await firstValueFrom(
        this.#http.post<ApiResponse<unknown>>(
          buildApiUrl(`business-registration/${registrationId}/documents/upload`),
          formData
        )
      );
      const url = this.extractUrl(response);
      if (url) return url;
    } catch {
      // fallback to metadata registration
    }

    const registered = await firstValueFrom(
      this.#registration.addDocument(registrationId, {
        documentType,
        fileName: file.name,
        notes: `Archivo ${file.name} pendiente de validacion SuperAdmin`,
      })
    );
    const url = this.extractUrl(registered);
    if (url) return url;
    throw new Error('No se pudo registrar el documento en el backend.');
  }

  private unwrap(response: unknown): Record<string, unknown> {
    if (!response || typeof response !== 'object') return {};
    const api = response as ApiResponse<unknown>;
    const value = api.value ?? api.data ?? response;
    return value && typeof value === 'object' ? value as Record<string, unknown> : {};
  }
}
