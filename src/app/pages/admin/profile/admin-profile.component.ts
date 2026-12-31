import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { MediaUploaderComponent } from '../../../shared/media-uploader/media-uploader.component';
import { MediaItem } from '../../../core/admin-api/media.models';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { AdminBusinessesService } from '../../../core/admin-api/admin-businesses.service';
import { BusinessRegistrationService } from '../../../core/admin-api/business-registration.service';
import { AdminUsersService } from '../../../core/admin-api/admin-users.service';
import { PrivateMediaDirective } from '../../../shared/private-media/private-media.directive';

@Component({
  selector: 'app-admin-profile',
  standalone: true,
  imports: [CommonModule, MediaUploaderComponent, PrivateMediaDirective],
  template: `
    <section class="module-page">
      <header class="admin-card">
        <p class="module-kicker">PERFIL</p>
        <h1>{{ isBusinessUser() ? 'Perfil del comercio' : 'Mi perfil' }}</h1>
        <p>{{ isBusinessUser() ? 'Administra el logo visible del negocio activo.' : 'Gestiona los datos administrativos de la cuenta.' }}</p>
      </header>

      @if (isBusinessUser()) {
      <section class="admin-card profile-grid">
        @if (!businessId()) {
        <div class="admin-empty-state">Selecciona un negocio en Mis negocios para subir el logo del comercio.</div>
        } @else {
        <div class="logo-preview">
          <img [appPrivateMedia]="logo?.id" alt="Logo del comercio" />
          <div>
            <h2>{{ businessName() || 'Negocio activo' }}</h2>
            <p>ID {{ businessId() }}</p>
          </div>
        </div>
        <app-media-uploader
          label="Logo del negocio"
          target="business-logo"
          [entityId]="businessId()"
          [media]="logo"
          (mediaChange)="onLogoChange($event)"
        />
        }
      </section>
      } @else {
      <section class="admin-card profile-grid">
        @if (profileError()) {
          <div class="admin-empty-state">{{ profileError() }}</div>
        } @else {
          <div>
            <h2>{{ adminName() || 'Administrador' }}</h2>
            <p>{{ adminEmail() || 'Sin correo en sesion' }}</p>
            @if (adminCiervoId()) { <p>ID Ciervo: {{ adminCiervoId() }}</p> }
            @if (adminUserId()) { <p>ID interno: {{ adminUserId() }}</p> }
          </div>
        }
        <p class="admin-note">La foto de usuario administrativo no se sube desde este panel.</p>
      </section>
      }
    </section>
  `,
  styles: [`
    .module-page{display:grid;gap:1rem}.module-kicker{color:var(--trans-accent);letter-spacing:.12em;font-size:.75rem;font-weight:800;margin:0 0 .35rem}.profile-grid{display:grid;gap:1rem}.logo-preview{display:flex;align-items:center;gap:1rem}.logo-preview img{width:82px;height:82px;border:1px solid rgba(145, 77, 255,.35);border-radius:12px;background:#050505;object-fit:cover}.logo-preview h2,.logo-preview p,.admin-note{margin:0}.admin-note{color:var(--ciervo-text-muted);font-size:.9rem;margin-top:.5rem}
  `],
})
export class AdminProfileComponent implements OnInit {
  #context = inject(BusinessContextService);
  #session = inject(AdminSessionService);
  #businesses = inject(AdminBusinessesService);
  #registration = inject(BusinessRegistrationService);
  #users = inject(AdminUsersService);

  logo: MediaItem | null = null;
  businessId = signal('');
  businessName = signal('');
  adminName = signal('');
  adminEmail = signal('');
  adminCiervoId = signal('');
  adminUserId = signal('');
  profileError = signal('');

  ngOnInit(): void {
    if (this.isBusinessUser()) {
      const id = this.#context.activeBusinessId() || this.#session.getBusinessId();
      if (id) {
        this.loadBusiness(id);
        return;
      }
      if (this.#session.isBusinessOwner()) {
        this.#registration.getMine().subscribe({
          next: response => {
            const businessId = response.value?.businessId ?? response.data?.businessId;
            if (businessId) this.loadBusiness(String(businessId));
          },
        });
      }
      return;
    }

    this.loadAdminProfile();
  }

  isBusinessUser(): boolean {
    return this.#session.isBusinessOwner() || this.#session.isBusinessStaff();
  }

  onLogoChange(media: MediaItem | null): void {
    this.logo = media;
    window.dispatchEvent(new CustomEvent('ciervo-business-logo-updated', {
      detail: { businessId: this.businessId(), mediaId: media?.id ?? null },
    }));
  }

  private loadAdminProfile(): void {
    this.#users.getMe().subscribe({
      next: response => {
        const user = (response.value ?? response.data ?? {}) as Record<string, unknown>;
        this.adminUserId.set(String(user['userId'] ?? user['id'] ?? this.#session.getUserId() ?? ''));
        this.adminName.set(String(user['fullName'] ?? [user['name'], user['lastName']].filter(Boolean).join(' ') ?? ''));
        this.adminEmail.set(String(user['email'] ?? this.#session.getSession()?.email ?? ''));
        this.adminCiervoId.set(String(user['ciervoId'] ?? user['ciervoCode'] ?? ''));
      },
      error: () => {
        const session = this.#session.getSession();
        const userId = this.#session.getUserId();
        this.adminUserId.set(userId ? String(userId) : '');
        this.adminEmail.set(String(session?.email ?? ''));
        this.adminName.set(String(session?.fullName ?? session?.name ?? ''));
        this.profileError.set('No se pudieron cargar los datos del perfil administrativo.');
      },
    });
  }

  private loadBusiness(id: string | number): void {
    this.businessId.set(String(id));
    this.#context.setSelectedBusinessId(id);
    this.#businesses.getBusinessById(id).subscribe({
      next: response => {
        const business = (response.value ?? response.data ?? {}) as Record<string, unknown>;
        this.businessName.set(String(business['name'] ?? ''));
        this.logo = this.toMedia(business['logo'] ?? business['logoMedia'], business['logoId'], business['logoUrl']);
      },
      error: () => {
        this.businessName.set('');
        this.logo = null;
      },
    });
  }

  private toMedia(value: unknown, fallbackId?: unknown, fallbackUrl?: unknown): MediaItem | null {
    const raw = value && typeof value === 'object' ? value as Record<string, unknown> : {};
    const id = raw['id'] ?? fallbackId;
    return id ? { id: id as string | number, isPrimary: raw['isPrimary'] === true, order: Number(raw['order'] ?? 0) } : fallbackUrl ? null : null;
  }
}
