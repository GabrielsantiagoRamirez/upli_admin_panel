import { Injectable, OnDestroy, inject, signal } from '@angular/core';
import { Subscription, interval, switchMap, catchError, of } from 'rxjs';
import { AdminSessionService } from './admin-session.service';
import { BusinessLoyaltyService } from './business-loyalty.service';
import { environment } from '../../../environments/environment';

/** Reconcilia campañas vía catalog-version; SignalR se activa si @microsoft/signalr está disponible. */
@Injectable({ providedIn: 'root' })
export class LoyaltyRealtimeService implements OnDestroy {
  #loyalty = inject(BusinessLoyaltyService);
  #session = inject(AdminSessionService);

  readonly catalogVersion = signal<number | null>(null);
  readonly hubConnected = signal(false);

  #pollSub: Subscription | null = null;
  #hub: unknown = null;
  #onCampaignChanged: (() => void) | null = null;

  start(businessId: string | number | null, onCampaignChanged: () => void): void {
    this.stop();
    this.#onCampaignChanged = onCampaignChanged;
    this.#pollSub = interval(60_000)
      .pipe(
        switchMap(() =>
          this.#loyalty.getCatalogVersion(businessId ?? undefined).pipe(catchError(() => of(null)))
        )
      )
      .subscribe(res => {
        if (!res || res.status === false) return;
        const version = Number((res.value as { version?: number })?.version ?? res.data?.['version'] ?? 0);
        const prev = this.catalogVersion();
        this.catalogVersion.set(version);
        if (prev !== null && prev !== version) onCampaignChanged();
      });

    void this.connectHub(businessId);
  }

  stop(): void {
    this.#pollSub?.unsubscribe();
    this.#pollSub = null;
    void this.disconnectHub();
    this.#onCampaignChanged = null;
  }

  ngOnDestroy(): void {
    this.stop();
  }

  private async connectHub(businessId: string | number | null): Promise<void> {
    const token = this.#session.getToken();
    if (!token) return;
    try {
      const mod = await import('@microsoft/signalr');
      const base = environment.apiUrl.replace(/\/+$/, '').replace(/\/api$/i, '');
      const hub = new mod.HubConnectionBuilder()
        .withUrl(`${base}/hubs/loyalty`, {
          skipNegotiation: true,
          transport: mod.HttpTransportType.WebSockets,
          accessTokenFactory: () => token,
        })
        .withAutomaticReconnect()
        .build();
      hub.on('CampaignChanged', () => this.#onCampaignChanged?.());
      await hub.start();
      if (businessId) {
        await hub.invoke('JoinBusiness', Number(businessId));
      }
      this.#hub = hub;
      this.hubConnected.set(true);
    } catch {
      this.hubConnected.set(false);
    }
  }

  private async disconnectHub(): Promise<void> {
    const hub = this.#hub as { stop?: () => Promise<void> } | null;
    this.#hub = null;
    this.hubConnected.set(false);
    try {
      await hub?.stop?.();
    } catch {
      /* ignore */
    }
  }
}
