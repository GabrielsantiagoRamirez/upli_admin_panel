import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { MediaItem, MediaTarget } from './media.models';
import { buildApiUrl } from './api-url.util';
import { map } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class MediaService {
  #http = inject(HttpClient);

  uploadProduct(file: File, productId: number | string) {
    const body = new FormData();
    body.append('file', file);
    body.append('ownerType', 'Product');
    body.append('ownerId', String(productId));
    body.append('mediaType', 'ProductImage');
    return this.#http.post<ApiResponse<MediaItem>>(buildApiUrl('media/upload'), body);
  }

  get(id: number | string) { return this.#http.get<ApiResponse<MediaItem>>(buildApiUrl(`media/${id}`)); }
  download(id: number | string) { return this.#http.get(buildApiUrl(`media/${id}/download`), { responseType: 'blob' }); }
  thumbnail(id: number | string) { return this.#http.get(buildApiUrl(`media/${id}/thumbnail`), { responseType: 'blob' }); }
  objectUrl(id: number | string, thumbnail = true) {
    return (thumbnail ? this.thumbnail(id) : this.download(id)).pipe(map(blob => URL.createObjectURL(blob)));
  }
  delete(id: number | string) { return this.#http.delete<ApiResponse<unknown>>(buildApiUrl(`media/${id}`)); }
  setPrimary(id: number | string) { return this.#http.post<ApiResponse<MediaItem>>(buildApiUrl(`media/${id}/set-primary`), {}); }
  setOrder(id: number | string, order: number) { return this.#http.put<ApiResponse<MediaItem>>(buildApiUrl(`media/${id}/order`), { sortOrder: order }); }

  uploadForTarget(target: MediaTarget, entityId: number | string | undefined, file: File) {
    const body = new FormData();
    body.append('file', file);
    if (target === 'product') return this.#http.post<ApiResponse<MediaItem>>(buildApiUrl(`businesses/${this.businessIdFromContext()}/products/${entityId}/image`), body);
    if (target === 'product-gallery') return this.#http.post<ApiResponse<MediaItem>>(buildApiUrl(`businesses/${this.businessIdFromContext()}/products/${entityId}/gallery`), body);
    const endpoint = target === 'user-photo' ? 'users/me/photo'
      : target === 'business-logo' ? `businesses/${entityId}/logo`
      : target === 'business-cover' ? `businesses/${entityId}/cover`
      : target === 'business-banner' ? `businesses/${entityId}/banner`
      : target === 'business-gallery' ? `businesses/${entityId}/gallery`
      : target === 'business-photos' ? `businesses/${entityId}/photos`
      : target === 'business-promo-video' ? `businesses/${entityId}/promo-video`
      : target === 'event' ? `events/${entityId}/image`
      : `promotions/${entityId}/image`;
    return this.#http.post<ApiResponse<MediaItem>>(buildApiUrl(endpoint), body);
  }

  deleteBusinessMedia(businessId: number | string, mediaId: number | string) {
    return this.#http.delete<ApiResponse<unknown>>(
      buildApiUrl(`businesses/${businessId}/media/${mediaId}`)
    );
  }

  private businessIdFromContext(): string {
    try { return localStorage.getItem('ciervo_selected_business_id') ?? JSON.parse(localStorage.getItem('ciervo_admin_session') ?? '{}')?.businessId ?? ''; }
    catch { return ''; }
  }
}
