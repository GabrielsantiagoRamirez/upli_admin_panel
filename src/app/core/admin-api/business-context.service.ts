import { Injectable, computed, inject, signal } from '@angular/core';
import { catchError, map, of, tap } from 'rxjs';
import { AdminSessionService } from './admin-session.service';
import { AdminBusinessesService } from './admin-businesses.service';
import {
  BusinessEnabledModules,
  isModuleEnabled,
  normalizeEnabledModules,
} from './admin-enabled-modules.models';
import {
  BusinessOperationalProfile,
  resolveBusinessModules,
} from './business-vertical.util';

const SELECTED_BUSINESS_KEY = 'ciervo_selected_business_id';

@Injectable({
  providedIn: 'root',
})
export class BusinessContextService {
  #sessionService = inject(AdminSessionService);
  #businesses = inject(AdminBusinessesService);
  #selectedBusinessId = signal<string>(
    localStorage.getItem(SELECTED_BUSINESS_KEY) ?? ''
  );
  #activeProfile = signal<BusinessOperationalProfile | null>(null);
  #enabledModules = signal<BusinessEnabledModules | null>(null);
  #modulesLoading = signal(false);

  readonly selectedBusinessId = this.#selectedBusinessId.asReadonly();
  readonly activeBusinessId = computed(() => {
    if (this.#sessionService.isSuperAdmin() || this.#sessionService.isBusinessOwner()) {
      return this.#selectedBusinessId();
    }
    return this.#sessionService.getBusinessId();
  });
  readonly activeProfile = this.#activeProfile.asReadonly();
  readonly enabledModules = this.#enabledModules.asReadonly();
  readonly modulesLoading = this.#modulesLoading.asReadonly();
  readonly verticalLabel = computed(() =>
    this.#enabledModules()?.verticalLabel
    ?? this.fallbackVerticalLabel(this.#enabledModules()?.vertical ?? this.#activeProfile()?.categoryCode)
  );
  readonly moduleDecision = computed(() => {
    const api = this.#enabledModules();
    if (api) {
      return {
        vertical: api.vertical,
        modules: new Set(api.modules.map(item => item.toLowerCase())),
        reason: `API enabled-modules (${api.generatedAt ?? 'live'})`,
      };
    }
    return resolveBusinessModules(this.#activeProfile());
  });

  canSelectBusiness(): boolean {
    return this.#sessionService.isSuperAdmin() || this.#sessionService.isBusinessOwner();
  }

  setSelectedBusinessId(businessId: number | string): void {
    if (!this.canSelectBusiness()) return;

    const value = String(businessId ?? '').trim();
    const previous = this.#selectedBusinessId();
    this.#selectedBusinessId.set(value);

    if (value) {
      localStorage.setItem(SELECTED_BUSINESS_KEY, value);
    } else {
      localStorage.removeItem(SELECTED_BUSINESS_KEY);
    }

    if (value !== previous && this.#activeProfile()?.businessId !== value) {
      this.#activeProfile.set(null);
      this.#enabledModules.set(null);
    }
  }

  setActiveProfile(profile: BusinessOperationalProfile | null): void {
    if (!profile?.businessId) {
      this.#activeProfile.set(null);
      return;
    }
    if (
      (this.#sessionService.isSuperAdmin() || this.#sessionService.isBusinessOwner())
      && profile.businessId !== this.#selectedBusinessId()
    ) {
      this.setSelectedBusinessId(profile.businessId);
    }
    this.#activeProfile.set(profile);
  }

  setEnabledModules(modules: BusinessEnabledModules | null): void {
    this.#enabledModules.set(modules);
    if (modules?.businessId) {
      const amenities = modules.amenities ?? {};
      this.setActiveProfile({
        businessId: String(modules.businessId),
        categoryId: modules.categoryId,
        categoryCode: modules.categoryCode,
        categoryName: modules.categoryName,
        hasDelivery: amenities.hasDelivery,
        requiresReservation: amenities.requiresReservation,
        open24Hours: amenities.open24Hours,
        acceptsCiervoPayments: amenities.acceptsCiervoPayments,
      });
    }
  }

  /** Carga y cachea GET /businesses/{id}/enabled-modules. Fallback local si falla. */
  loadEnabledModules(businessId?: number | string) {
    const id = String(businessId ?? this.activeBusinessId() ?? '').trim();
    if (!id) {
      this.#enabledModules.set(null);
      return of(null);
    }
    this.#modulesLoading.set(true);
    return this.#businesses.getEnabledModules(id).pipe(
      map(response => normalizeEnabledModules(response?.value ?? response?.data ?? response)),
      tap(modules => {
        this.#modulesLoading.set(false);
        if (modules) this.setEnabledModules(modules);
      }),
      catchError(() => {
        this.#modulesLoading.set(false);
        return of(null);
      }),
    );
  }

  hasModule(moduleKey: string | null | undefined): boolean {
    const api = this.#enabledModules();
    if (api) return isModuleEnabled(api, moduleKey);
    if (!moduleKey) return true;
    return this.moduleDecision().modules.has(moduleKey as never);
  }

  clear(): void {
    this.#selectedBusinessId.set('');
    this.#activeProfile.set(null);
    this.#enabledModules.set(null);
    localStorage.removeItem(SELECTED_BUSINESS_KEY);
  }

  private fallbackVerticalLabel(value?: string | null): string {
    const labels: Record<string, string> = {
      cinema: 'Cine / entretenimiento',
      nightlife: 'Bar / vida nocturna',
      restaurant: 'Restaurante / comida',
      hotel: 'Hotel / hospedaje',
      retail: 'Retail / tienda',
      pharmacy: 'Farmacia',
      tourism: 'Turismo',
      transport: 'Transporte',
      health: 'Salud / bienestar',
      generic: 'Comercio general',
    };
    const key = String(value ?? 'generic').toLowerCase();
    return labels[key] ?? 'Comercio general';
  }
}
