import { Injectable, computed, inject, signal } from '@angular/core';
import { forkJoin, Observable, of } from 'rxjs';
import { catchError, finalize, map, tap } from 'rxjs/operators';
import { AdminMembershipsService } from './admin-memberships.service';
import { MembershipCanUse, OwnerMembership } from './admin-memberships.models';
import { AdminSessionService } from './admin-session.service';
import {
  MEMBERSHIP_CREATE_RESOURCES,
  MEMBERSHIP_REFRESH_EVENT,
  MembershipCreateResource,
  MembershipFeatureRow,
  MembershipUsageRow,
  buildFeatureRows,
  buildUsageRows,
  canUseFromCache,
  extractCanUse,
  isFeatureEnabled,
} from './business-membership.util';
import { isWebPlanEnforcementDisabled } from './web-commercial.config';

@Injectable({
  providedIn: 'root',
})
export class BusinessMembershipContextService {
  #memberships = inject(AdminMembershipsService);
  #session = inject(AdminSessionService);

  loading = signal(false);
  loaded = signal(false);
  membership = signal<OwnerMembership | null>(null);
  features = signal<Record<string, unknown> | string[]>({});
  limits = signal<Record<string, unknown>>({});
  usage = signal<Record<string, unknown>>({});
  canCreateCache = signal<Record<string, MembershipCanUse>>({});

  usageRows = computed(() => buildUsageRows(this.usage(), this.limits()));
  featureRows = computed(() => buildFeatureRows(this.features()));
  planFeatureRows = computed(() => this.featureRows().filter(row => row.kind === 'plan'));
  paidPublishFeatureRows = computed(() => this.featureRows().filter(row => row.kind === 'paid_publish'));

  appliesToSession(): boolean {
    return this.#session.isBusinessOwner() || this.#session.isBusinessStaff();
  }

  load(): Observable<void> {
    if (!this.appliesToSession()) {
      this.clear();
      return of(void 0);
    }
    this.loading.set(true);
    return forkJoin({
      membership: this.#memberships.getMyMembership().pipe(catchError(() => of(null))),
      limits: this.#memberships.getMyLimits().pipe(catchError(() => of(null))),
      usage: this.#memberships.getMyUsage().pipe(catchError(() => of(null))),
      features: this.#memberships.getMyFeatures().pipe(catchError(() => of(null))),
      canCreate: forkJoin(
        Object.fromEntries(
          MEMBERSHIP_CREATE_RESOURCES.map(resource => [
            resource,
            this.#memberships.canCreate(resource).pipe(catchError(() => of(null))),
          ]),
        ),
      ),
    }).pipe(
      tap(({ membership, limits, usage, features, canCreate }) => {
        const membershipData = (membership?.value ?? membership?.data ?? null) as OwnerMembership | null;
        this.membership.set(membershipData);
        this.limits.set(this.asRecord(limits?.value ?? limits?.data ?? membershipData?.limits));
        this.usage.set(this.asRecord(usage?.value ?? usage?.data ?? membershipData?.usage));
        this.features.set((features?.value ?? features?.data ?? membershipData?.features ?? {}) as Record<string, unknown> | string[]);
        const cache: Record<string, MembershipCanUse> = {};
        for (const resource of MEMBERSHIP_CREATE_RESOURCES) {
          cache[resource] = extractCanUse((canCreate as Record<string, unknown>)[resource]);
        }
        this.canCreateCache.set(cache);
        this.loaded.set(true);
        this.dispatchRefresh();
      }),
      map(() => void 0),
      finalize(() => this.loading.set(false)),
    );
  }

  refresh(): Observable<void> {
    return this.load();
  }

  clear(): void {
    this.loading.set(false);
    this.loaded.set(false);
    this.membership.set(null);
    this.features.set({});
    this.limits.set({});
    this.usage.set({});
    this.canCreateCache.set({});
  }

  hasModule(moduleKey: string): boolean {
    if (isWebPlanEnforcementDisabled()) return true;
    if (!this.appliesToSession()) return true;
    if (!this.loaded()) return true;
    return isFeatureEnabled(this.features(), moduleKey);
  }

  canCreateResource(resource: MembershipCreateResource | string): boolean {
    if (isWebPlanEnforcementDisabled()) return true;
    if (!this.appliesToSession()) return true;
    if (!this.loaded()) return true;
    return canUseFromCache(this.canCreateCache(), resource, this.usageRows());
  }

  canCreateForStaff(resource: MembershipCreateResource | string, staffAllowed: boolean): boolean {
    if (this.#session.isSuperAdmin()) return true;
    if (this.#session.isBusinessStaff() && !staffAllowed) return false;
    return this.canCreateResource(resource);
  }

  isUsageBlocked(resource: string): boolean {
    if (isWebPlanEnforcementDisabled()) return false;
    const row = this.usageRows().find(item =>
      item.key === resource
      || item.key === `${resource}.active`
      || item.key === `${resource}.max`,
    );
    return !!row?.isBlocked;
  }

  membershipUpgradePath(): string {
    if (this.#session.isBusinessOwner()) return '/owner/membership';
    return '';
  }

  private dispatchRefresh(): void {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent(MEMBERSHIP_REFRESH_EVENT));
  }

  private asRecord(value: unknown): Record<string, unknown> {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    return value as Record<string, unknown>;
  }
}
