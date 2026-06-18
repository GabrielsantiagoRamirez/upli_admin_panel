import { Injectable, computed, inject, signal } from '@angular/core';
import { AdminSessionService } from './admin-session.service';

const SELECTED_BUSINESS_KEY = 'ciervo_selected_business_id';

@Injectable({
  providedIn: 'root',
})
export class BusinessContextService {
  #sessionService = inject(AdminSessionService);
  #selectedBusinessId = signal<string>(
    localStorage.getItem(SELECTED_BUSINESS_KEY) ?? ''
  );

  readonly selectedBusinessId = this.#selectedBusinessId.asReadonly();
  readonly activeBusinessId = computed(() => {
    if (this.#sessionService.isSuperAdmin() || this.#sessionService.isBusinessOwner()) {
      return this.#selectedBusinessId();
    }

    return this.#sessionService.getBusinessId();
  });

  canSelectBusiness(): boolean {
    return this.#sessionService.isSuperAdmin() || this.#sessionService.isBusinessOwner();
  }

  setSelectedBusinessId(businessId: number | string): void {
    if (!this.canSelectBusiness()) return;

    const value = String(businessId ?? '').trim();
    this.#selectedBusinessId.set(value);

    if (value) {
      localStorage.setItem(SELECTED_BUSINESS_KEY, value);
    } else {
      localStorage.removeItem(SELECTED_BUSINESS_KEY);
    }
  }

  clear(): void {
    this.#selectedBusinessId.set('');
    localStorage.removeItem(SELECTED_BUSINESS_KEY);
  }
}
