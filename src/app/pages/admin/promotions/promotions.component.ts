import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  TimeoutError,
  concatMap,
  finalize,
  from,
  map,
  timeout,
  toArray,
} from 'rxjs';
import { AdminApiErrorHandler } from '../../../core/admin-api/admin-api-error.handler';
import {
  BENEFIT_DAYS,
  BENEFIT_DAY_LABELS,
  CASHBACK_TYPES,
  CASHBACK_TYPE_LABELS,
  DAY_MODES,
  DAY_MODE_LABELS,
  PAYMENT_METHOD_LABELS,
  PROMOTION_TYPES,
  PROMOTION_TYPE_LABELS,
  PROMO_PAYMENT_METHODS,
  Promotion,
  PromotionAnalytics,
  PromotionMediaBundle,
  PromotionMediaItem,
  PromotionPayload,
  PromotionQuote,
  approvalStatusLabel,
  emptyPromotionPayload,
  marketplaceStatusLabel,
  toDateTimeLocal,
  toIsoFromLocal,
  visibilityHint,
} from '../../../core/admin-api/admin-promotions.models';
import { AdminPromotionsService } from '../../../core/admin-api/admin-promotions.service';
import { AdminQrService } from '../../../core/admin-api/admin-qr.service';
import { QrStandardResponse } from '../../../core/admin-api/admin-qr.models';
import { extractQrPayloadFromRecord } from '../../../core/admin-api/admin-qr.util';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { BusinessMembershipContextService } from '../../../core/admin-api/business-membership-context.service';
import { ModuleRecord } from '../../../core/admin-api/non-financial-modules.service';
import { GeocodingService } from '../../../shared/locations/geocoding.service';
import { CiervoQrDisplayComponent } from '../../../shared/ciervo-qr-display/ciervo-qr-display.component';
import { CiervoQrShareContactsComponent } from '../../../shared/ciervo-qr-share-contacts/ciervo-qr-share-contacts.component';
import { AlertService } from '../../../services/alert.service';
import { BusinessCategoryService } from '../../../services/business-category.service';
import { ProductCategoryService } from '../../../services/product-category.service';
import { ProductCategory } from '../../../interfaces/product-category';
import { BusinessCategory } from '../../../interfaces/business-category';

@Component({
  selector: 'app-promotions',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, CiervoQrDisplayComponent, CiervoQrShareContactsComponent],
  templateUrl: './promotions.component.html',
  styleUrl: './promotions.component.scss',
})
export class PromotionsComponent implements OnInit {
  #api = inject(AdminPromotionsService);
  #qr = inject(AdminQrService);
  #session = inject(AdminSessionService);
  #membershipContext = inject(BusinessMembershipContextService);
  #apiErrorHandler = inject(AdminApiErrorHandler);
  #context = inject(BusinessContextService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);
  #route = inject(ActivatedRoute);
  #geocoding = inject(GeocodingService);
  #businessCategories = inject(BusinessCategoryService);
  #productCategories = inject(ProductCategoryService);

  readonly types = PROMOTION_TYPES;
  readonly cashbackTypes = CASHBACK_TYPES;
  readonly dayModes = DAY_MODES;
  readonly paymentOptions = PROMO_PAYMENT_METHODS;
  readonly benefitDays = BENEFIT_DAYS;
  readonly statusLabel = marketplaceStatusLabel;
  readonly approvalLabel = approvalStatusLabel;
  readonly visibilityHint = visibilityHint;

  loading = signal(false);
  mediaBusy = signal(false);
  qrBusy = signal(false);
  geocoding = signal(false);
  geoMessage = signal('');
  error = signal('');
  items = signal<Promotion[]>([]);
  analytics = signal<PromotionAnalytics | null>(null);
  media = signal<PromotionMediaBundle | null>(null);
  quote = signal<PromotionQuote | null>(null);
  selectedId = signal('');
  categories = signal<BusinessCategory[]>([]);
  subcategories = signal<ProductCategory[]>([]);
  scheduleInicio = '';
  scheduleFin = '';
  benefitHoursInput = '';
  addressLine1 = '';
  addressLine2 = '';
  form: PromotionPayload = emptyPromotionPayload();

  qrModalOpen = signal(false);
  qrModalTitle = signal('');
  qrModalError = signal('');
  qrModalItems = signal<Array<{ label: string; payload: string }>>([]);

  isStaff = () => this.#session.isBusinessStaff();
  canCreate = () =>
    this.#session.isSuperAdmin() ||
    this.#membershipContext.canCreateForStaff(
      'promotions',
      !this.isStaff() || this.#session.hasPermission('promotions.create')
    );
  canEdit = () =>
    this.#session.isSuperAdmin() || !this.isStaff() || this.#session.hasPermission('promotions.edit');

  typeLabel = (value: string) => PROMOTION_TYPE_LABELS[value] ?? value;
  dayModeLabel = (value: string) => DAY_MODE_LABELS[value] ?? value;
  cashbackTypeLabel = (value: string) => CASHBACK_TYPE_LABELS[value] ?? value;
  paymentLabel = (value: string) => PAYMENT_METHOD_LABELS[value] ?? value;
  dayLabel = (value: string) => BENEFIT_DAY_LABELS[value] ?? value;

  marketplacePath = () => {
    const businessId = this.#context.activeBusinessId();
    if (this.#session.isSuperAdmin()) return '/admin/marketplace';
    if (this.#session.isBusinessOwner() && businessId) {
      return `/owner/businesses/${businessId}/marketplace`;
    }
    if (this.#session.isBusinessStaff()) return '/staff/marketplace';
    return '/admin/marketplace';
  };

  ngOnInit(): void {
    const businessId = this.#route.snapshot.paramMap.get('businessId') ?? this.#context.activeBusinessId();
    if (businessId) this.#context.setSelectedBusinessId(businessId);
    this.#businessCategories.load().subscribe({
      next: cats => {
        this.categories.set(cats);
        if (this.form.categoryId) this.loadSubcategories(this.form.categoryId);
      },
    });
    this.load();
  }

  onCategoryChange(categoryId: number | string | null): void {
    const id = categoryId == null || categoryId === '' ? null : Number(categoryId);
    this.form.categoryId = id;
    this.form.subcategoryId = null;
    this.subcategories.set([]);
    if (id != null) this.loadSubcategories(id);
  }

  loadSubcategories(categoryId: number | string): void {
    this.#productCategories.getSubcategories(categoryId).subscribe({
      next: items => this.subcategories.set(items),
      error: () => this.subcategories.set([]),
    });
  }

  load(): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId) {
      this.error.set('Selecciona un negocio para gestionar promociones.');
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.#api.list(businessId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudieron cargar promociones.');
          return;
        }
        const data = response.value ?? response.data ?? [];
        this.items.set(Array.isArray(data) ? data : []);
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });
  }

  save(): void {
    void this.saveAsync();
  }

  async saveAsync(): Promise<void> {
    if (this.addressLine1.trim() && (this.form.latitude == null || this.form.longitude == null)) {
      await this.geocodeAddresses(false);
    }
    if (!this.validateForm()) return;
    this.selectedId() ? this.update() : this.create();
  }

  async geocodeAddresses(showErrors = true): Promise<boolean> {
    const line1 = this.addressLine1.trim();
    const line2 = this.addressLine2.trim();
    if (!line1) {
      if (showErrors) this.geoMessage.set('Escribe la direccion 1 para calcular coordenadas.');
      return false;
    }

    const addressLine = [line1, line2].filter(Boolean).join(', ');
    const city = String(this.form.city ?? '').trim();
    const currency = String(this.form.currency ?? 'COP').toUpperCase();
    const countryCode = currency === 'CLP' ? 'cl' : 'co';

    this.geocoding.set(true);
    this.geoMessage.set('Buscando ubicacion...');
    const result = await this.#geocoding.searchAddress({
      addressLine,
      city,
      countryCode,
      countryName: countryCode === 'cl' ? 'Chile' : 'Colombia',
    });
    this.geocoding.set(false);

    if (!result) {
      this.form.latitude = null;
      this.form.longitude = null;
      this.geoMessage.set('No encontre coordenadas. Revisa ciudad y direccion.');
      if (showErrors) this.#alerts.displayError('No se pudieron calcular las coordenadas.');
      return false;
    }

    this.form.latitude = result.latitude;
    this.form.longitude = result.longitude;
    this.geoMessage.set(`Ubicacion: ${result.displayName}`);
    return true;
  }

  create(): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId || !this.canCreate()) return;
    this.loading.set(true);
    this.#api.create(businessId, this.buildPayload()).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.#alerts.displayError(response.msg ?? 'No se pudo crear la promocion.');
          return;
        }
        const created = (response.value ?? response.data) as Promotion | undefined;
        this.#alerts.displaySuccess('Promocion creada.');
        if (created?.id != null) {
          this.edit(created);
        } else {
          this.resetForm();
        }
        this.load();
      },
      error: err => this.#apiErrorHandler.fail(err),
    });
  }

  update(): void {
    const businessId = this.#context.activeBusinessId();
    const id = this.selectedId();
    if (!businessId || !id || !this.canEdit()) return;
    this.loading.set(true);
    this.#api.update(businessId, id, this.buildPayload()).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.#alerts.displayError(response.msg ?? 'No se pudo actualizar la promocion.');
          return;
        }
        this.#alerts.displaySuccess('Promocion actualizada.');
        this.load();
        this.loadMedia();
      },
      error: err => this.#apiErrorHandler.fail(err),
    });
  }

  edit(item: Promotion): void {
    this.selectedId.set(String(item.id ?? ''));
    this.form = {
      title: String(item.title ?? ''),
      description: String(item.description ?? ''),
      promotionType: String(item.promotionType ?? 'standard'),
      startsAt: toDateTimeLocal(item.startsAt),
      endsAt: toDateTimeLocal(item.endsAt),
      dayMode: String(item.dayMode ?? 'day'),
      city: String(item.city ?? ''),
      isHighlighted: !!item.isHighlighted,
      isActive: item.isActive !== false,
      categoryId: item.categoryId != null ? Number(item.categoryId) : null,
      subcategoryId: item.subcategoryId != null ? Number(item.subcategoryId) : null,
      price: item.price != null ? Number(item.price) : null,
      offerPrice: item.offerPrice != null ? Number(item.offerPrice) : null,
      currency: String(item.currency ?? 'COP'),
      stock: item.stock != null ? Number(item.stock) : null,
      hasDelivery: !!item.hasDelivery,
      hasCashback: !!item.hasCashback,
      cashbackType: String(item.cashbackType ?? 'percentage'),
      cashbackValue: item.cashbackValue != null ? Number(item.cashbackValue) : null,
      pointsEnabled: !!item.pointsEnabled,
      pointsAward: Number(item.pointsAward ?? 0),
      pointsMultiplier: Number(item.pointsMultiplier ?? 1),
      membershipOnly: !!item.membershipOnly,
      premiumOnly: !!item.premiumOnly,
      firstPurchaseBonus: Number(item.firstPurchaseBonus ?? 0),
      ciervoPayBonusPercent: Number(item.ciervoPayBonusPercent ?? 0),
      reservationEnabled: !!item.reservationEnabled,
      pickupEnabled: item.pickupEnabled !== false,
      conditions: String(item.conditions ?? ''),
      paymentMethods: Array.isArray(item.paymentMethods) ? [...item.paymentMethods] : [],
      benefitDays: Array.isArray(item.benefitDays) ? [...item.benefitDays] : [],
      benefitHours: Array.isArray(item.benefitHours) ? [...item.benefitHours] : [],
      latitude: item.latitude != null ? Number(item.latitude) : null,
      longitude: item.longitude != null ? Number(item.longitude) : null,
      ctaType: String(item.ctaType ?? 'buy'),
      ctaValue: item.ctaValue != null ? String(item.ctaValue) : null,
    };
    this.benefitHoursInput = (this.form.benefitHours ?? []).join(', ');
    this.scheduleInicio = this.form.startsAt;
    this.scheduleFin = this.form.endsAt;
    this.addressLine1 = String(item.addressLine1 ?? item.address ?? item['direccion'] ?? '');
    this.addressLine2 = String(item.addressLine2 ?? item['address2'] ?? item['direccion2'] ?? '');
    this.geoMessage.set(
      item.latitude != null && item.longitude != null
        ? `Coords guardadas: ${item.latitude}, ${item.longitude}`
        : ''
    );
    this.analytics.set(null);
    this.quote.set(null);
    this.loadMedia();
    if (this.form.categoryId != null) this.loadSubcategories(this.form.categoryId);
    else this.subcategories.set([]);
  }

  activate(item: Promotion): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId || item.id == null || !this.canEdit()) return;
    this.#api.activate(businessId, item.id).subscribe({
      next: () => { this.#alerts.displaySuccess('Promocion activada.'); this.load(); },
      error: err => this.#apiErrorHandler.fail(err),
    });
  }

  pause(item: Promotion): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId || item.id == null || !this.canEdit()) return;
    this.#api.pause(businessId, item.id).subscribe({
      next: () => { this.#alerts.displaySuccess('Promocion pausada.'); this.load(); },
      error: err => this.#apiErrorHandler.fail(err),
    });
  }

  schedule(item?: Promotion): void {
    const businessId = this.#context.activeBusinessId();
    const id = item?.id != null ? String(item.id) : this.selectedId();
    if (!businessId || !id || !this.canEdit()) return;
    if (!this.scheduleInicio || !this.scheduleFin) {
      this.#alerts.displayError('Define inicio y fin para programar.');
      return;
    }
    this.#api.schedule(businessId, id, {
      inicio: toIsoFromLocal(this.scheduleInicio),
      fin: toIsoFromLocal(this.scheduleFin),
    }).subscribe({
      next: () => { this.#alerts.displaySuccess('Promocion programada.'); this.load(); },
      error: err => this.#apiErrorHandler.fail(err),
    });
  }

  remove(item: Promotion): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId || item.id == null || !this.canEdit() || !confirm('Eliminar promocion?')) return;
    this.#api.delete(businessId, item.id).subscribe({
      next: () => {
        this.#alerts.displaySuccess('Promocion eliminada.');
        if (String(item.id) === this.selectedId()) this.resetForm();
        this.load();
      },
      error: err => this.#apiErrorHandler.fail(err),
    });
  }

  loadAnalytics(item: Promotion): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId || item.id == null) return;
    this.#api.analytics(businessId, item.id).subscribe({
      next: response => this.analytics.set((response.value ?? response.data ?? null) as PromotionAnalytics | null),
      error: err => this.#apiErrorHandler.fail(err),
    });
  }

  loadQuote(): void {
    const businessId = this.#context.activeBusinessId();
    const id = this.selectedId();
    if (!businessId || !id) return;
    this.#api.quote(businessId, id).subscribe({
      next: response => {
        if (response.status === false) {
          this.#alerts.displayError(response.msg ?? 'No se pudo cotizar.');
          return;
        }
        this.quote.set((response.value ?? response.data ?? null) as PromotionQuote | null);
      },
      error: err => this.#apiErrorHandler.fail(err),
    });
  }

  payHighlight(): void {
    const businessId = this.#context.activeBusinessId();
    const id = this.selectedId();
    if (!businessId || !id || !this.canEdit()) return;
    this.#api.createPaymentIntent(businessId, id, {
      paymentMethod: 'MERCADO_PAGO',
      idempotencyKey: `promo-${id}-${Date.now()}`,
    }).subscribe({
      next: response => {
        if (response.status === false) {
          this.#alerts.displayError(response.msg ?? 'No se pudo crear el pago.');
          return;
        }
        const data = (response.value ?? response.data) as Record<string, unknown> | null;
        const checkoutUrl = String(data?.['checkoutUrl'] ?? '');
        this.#alerts.displaySuccess('Payment intent creado para contenido destacado.');
        if (checkoutUrl) window.open(checkoutUrl, '_blank', 'noopener');
      },
      error: err => this.#apiErrorHandler.fail(err),
    });
  }

  loadMedia(): void {
    const businessId = this.#context.activeBusinessId();
    const id = this.selectedId();
    if (!businessId || !id) {
      this.media.set(null);
      return;
    }
    this.#api.listMedia(businessId, id).subscribe({
      next: response => this.media.set((response.value ?? response.data ?? null) as PromotionMediaBundle | null),
      error: () => this.media.set(null),
    });
  }

  onImagesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []).filter(file => file.type.startsWith('image/'));
    input.value = '';
    const businessId = this.#context.activeBusinessId();
    const id = this.selectedId();
    if (!files.length || !businessId || !id || !this.canEdit()) return;

    const current = this.media()?.imagenes ?? this.imageItems().length;
    const slots = Math.max(0, 5 - current);
    if (slots <= 0) {
      this.#alerts.displayError('Maximo 5 imagenes por promocion.');
      return;
    }
    const selected = files.slice(0, slots);
    if (files.length > slots) {
      this.#alerts.displayError(`Solo caben ${slots} imagenes mas. Se subiran las primeras ${slots}.`);
    }

    this.mediaBusy.set(true);
    from(selected).pipe(
      concatMap(file => this.#api.uploadImage(businessId, id, file)),
      toArray(),
      finalize(() => this.mediaBusy.set(false)),
    ).subscribe({
      next: responses => {
        const failed = responses.filter(response => response.status === false);
        if (failed.length && failed.length === responses.length) {
          this.#alerts.displayError(failed[0]?.msg ?? 'No se pudieron subir las imagenes.');
          return;
        }
        const ok = responses.length - failed.length;
        this.#alerts.displaySuccess(ok === 1 ? 'Imagen subida.' : `${ok} imagenes subidas.`);
        this.loadMedia();
      },
      error: err => this.#apiErrorHandler.fail(err),
    });
  }

  onImageSelected(event: Event): void {
    this.onImagesSelected(event);
  }

  onVideoSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    (event.target as HTMLInputElement).value = '';
    const businessId = this.#context.activeBusinessId();
    const id = this.selectedId();
    if (!file || !businessId || !id || !this.canEdit()) return;
    const okType = ['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type) || /\.(mp4|webm|mov)$/i.test(file.name);
    if (!okType || file.size > 50 * 1024 * 1024) {
      this.#alerts.displayError('Video MP4/WEBM/MOV de maximo 50 MB y 20s.');
      return;
    }
    void this.uploadVideoWithDuration(businessId, id, file);
  }

  private async uploadVideoWithDuration(
    businessId: string | number,
    promotionId: string,
    file: File
  ): Promise<void> {
    this.mediaBusy.set(true);
    let durationSeconds: number | null = null;
    try {
      durationSeconds = await this.readVideoDurationSeconds(file);
      if (durationSeconds != null && durationSeconds > 20.5) {
        this.mediaBusy.set(false);
        this.#alerts.displayError('El video supera 20 segundos.');
        return;
      }
    } catch {
      durationSeconds = null;
    }

    this.#api
      .uploadVideo(businessId, promotionId, file, durationSeconds)
      .pipe(finalize(() => this.mediaBusy.set(false)))
      .subscribe({
        next: response => {
          if (response.status === false) {
            this.#alerts.displayError(response.msg ?? 'No se pudo subir el video.');
            return;
          }
          this.#alerts.displaySuccess(
            durationSeconds != null
              ? `Video subido (${durationSeconds.toFixed(1)}s).`
              : 'Video subido.'
          );
          this.loadMedia();
        },
        error: err => this.#apiErrorHandler.fail(err),
      });
  }

  private readVideoDurationSeconds(file: File): Promise<number> {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.onloadedmetadata = () => {
        const duration = Number(video.duration);
        URL.revokeObjectURL(url);
        if (!Number.isFinite(duration) || duration <= 0) {
          reject(new Error('duration'));
          return;
        }
        resolve(duration);
      };
      video.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('metadata'));
      };
      video.src = url;
    });
  }

  generateImagesQr(mode: 'bundle' | 'independent', item?: PromotionMediaItem): void {
    const businessId = this.#context.activeBusinessId();
    const promotionId = this.selectedId();
    if (!businessId || !promotionId) return;

    const images = item ? [item] : this.imageItems();
    if (!images.length) {
      this.#alerts.displayError('No hay imagenes para generar QR.');
      return;
    }

    this.qrModalOpen.set(true);
    this.qrBusy.set(true);
    this.qrModalError.set('');
    this.qrModalItems.set([]);
    this.qrModalTitle.set(
      mode === 'bundle'
        ? `QR conjunto · promocion #${promotionId}`
        : item
          ? `QR imagen #${item.id}`
          : `QR independientes · promocion #${promotionId}`
    );

    if (mode === 'bundle') {
      this.#qr.generate({
        type: 'Generic',
        referenceId: `promo-${promotionId}-media`,
        businessId: Number(businessId) || businessId,
        kind: 'promotion-media-bundle',
        promotionId,
        imageIds: images.map(img => img.id),
        imageCount: images.length,
      }).pipe(
        timeout(25000),
        finalize(() => this.qrBusy.set(false)),
      ).subscribe({
        next: response => {
          if (response.status === false || response.success === false) {
            const message = response.msg ?? response.message ?? 'No se pudo generar el QR del lote.';
            this.qrModalError.set(message);
            this.#alerts.displayError(message);
            return;
          }
          const value = (response.value ?? response.data ?? null) as QrStandardResponse | null;
          const payload = extractQrPayloadFromRecord(value as ModuleRecord);
          if (!payload) {
            this.qrModalError.set('El backend respondio sin qrPayload.');
            return;
          }
          this.qrModalItems.set([{ label: `${images.length} imagenes`, payload }]);
          this.#alerts.displaySuccess('QR conjunto listo.');
        },
        error: err => {
          const message = err instanceof TimeoutError
            ? 'El backend tardo demasiado en generar el QR.'
            : this.#errors.getErrorMessage(err);
          this.qrModalError.set(message);
          this.#alerts.displayError(message);
        },
      });
      return;
    }

    from(images).pipe(
      concatMap((img, index) =>
        this.#qr.generate({
          type: 'Generic',
          referenceId: `promo-${promotionId}-img-${img.id}`,
          businessId: Number(businessId) || businessId,
          kind: 'promotion-media',
          promotionId,
          imageId: img.id,
          imageIndex: index + 1,
        }).pipe(
          timeout(25000),
          map(response => ({ img, response })),
        )
      ),
      toArray(),
      finalize(() => this.qrBusy.set(false)),
    ).subscribe({
      next: rows => {
        const results: Array<{ label: string; payload: string }> = [];
        for (const row of rows) {
          if (row.response.status === false || row.response.success === false) continue;
          const value = (row.response.value ?? row.response.data ?? null) as QrStandardResponse | null;
          const payload = extractQrPayloadFromRecord(value as ModuleRecord);
          if (!payload) continue;
          results.push({ label: `Imagen #${row.img.id}`, payload });
        }
        if (!results.length) {
          this.qrModalError.set('No se pudo generar ningun QR de imagen.');
          return;
        }
        this.qrModalItems.set(results);
        this.#alerts.displaySuccess(`${results.length} QR independientes listos.`);
      },
      error: err => {
        const message = err instanceof TimeoutError
          ? 'El backend tardo demasiado en generar los QR.'
          : this.#errors.getErrorMessage(err);
        this.qrModalError.set(message);
        this.#alerts.displayError(message);
      },
    });
  }

  closeQrModal(): void {
    this.qrModalOpen.set(false);
    this.qrBusy.set(false);
    this.qrModalError.set('');
    this.qrModalItems.set([]);
    this.qrModalTitle.set('');
  }

  removeImage(item: PromotionMediaItem): void {
    const businessId = this.#context.activeBusinessId();
    const id = this.selectedId();
    if (!businessId || !id || item.id == null || !confirm('Eliminar imagen?')) return;
    this.mediaBusy.set(true);
    this.#api.deleteImage(businessId, id, item.id).pipe(finalize(() => this.mediaBusy.set(false))).subscribe({
      next: () => { this.#alerts.displaySuccess('Imagen eliminada.'); this.loadMedia(); },
      error: err => this.#apiErrorHandler.fail(err),
    });
  }

  removeVideo(): void {
    const businessId = this.#context.activeBusinessId();
    const id = this.selectedId();
    if (!businessId || !id || !confirm('Eliminar video?')) return;
    this.mediaBusy.set(true);
    this.#api.deleteVideo(businessId, id).pipe(finalize(() => this.mediaBusy.set(false))).subscribe({
      next: () => { this.#alerts.displaySuccess('Video eliminado.'); this.loadMedia(); },
      error: err => this.#apiErrorHandler.fail(err),
    });
  }

  imageItems(): PromotionMediaItem[] {
    const items = this.media()?.items ?? [];
    return items.filter(item => {
      const type = String(item.mediaType ?? '').toLowerCase();
      if (type.includes('video')) return false;
      return type.includes('image') || !type;
    });
  }

  videoItem(): PromotionMediaItem | null {
    const items = this.media()?.items ?? [];
    return items.find(item => String(item.mediaType ?? '').toLowerCase().includes('video')) ?? null;
  }

  togglePaymentMethod(method: string): void {
    const current = this.form.paymentMethods ?? [];
    this.form.paymentMethods = current.includes(method)
      ? current.filter(m => m !== method)
      : [...current, method];
  }

  toggleBenefitDay(day: string): void {
    const current = this.form.benefitDays ?? [];
    this.form.benefitDays = current.includes(day)
      ? current.filter(d => d !== day)
      : [...current, day];
  }

  hasPayment(method: string): boolean {
    return (this.form.paymentMethods ?? []).includes(method);
  }

  hasBenefitDay(day: string): boolean {
    return (this.form.benefitDays ?? []).includes(day);
  }

  resetForm(): void {
    this.selectedId.set('');
    this.form = emptyPromotionPayload();
    this.benefitHoursInput = '';
    this.scheduleInicio = '';
    this.scheduleFin = '';
    this.addressLine1 = '';
    this.addressLine2 = '';
    this.geoMessage.set('');
    this.analytics.set(null);
    this.media.set(null);
    this.quote.set(null);
    this.closeQrModal();
  }

  formatDate(value: unknown): string {
    if (!value) return '-';
    const date = new Date(String(value));
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('es-CO');
  }

  formatMoney(value: unknown, currency = 'COP'): string {
    const amount = Number(value ?? 0);
    try {
      return new Intl.NumberFormat('es-CO', { style: 'currency', currency }).format(amount);
    } catch {
      return `${amount} ${currency}`;
    }
  }

  private validateForm(): boolean {
    if (!this.form.title.trim()) {
      this.#alerts.displayError('El titulo es obligatorio.');
      return false;
    }
    if (!this.form.startsAt || !this.form.endsAt) {
      this.#alerts.displayError('Define vigencia (inicio y fin).');
      return false;
    }
    if (this.form.startsAt >= this.form.endsAt) {
      this.#alerts.displayError('La fecha de inicio debe ser anterior a la de fin.');
      return false;
    }
    if (
      this.form.offerPrice != null &&
      this.form.price != null &&
      Number(this.form.offerPrice) > Number(this.form.price)
    ) {
      this.#alerts.displayError('El precio oferta no puede ser mayor que el precio.');
      return false;
    }
    return true;
  }

  private buildPayload(): PromotionPayload {
    return {
      ...this.form,
      startsAt: toIsoFromLocal(this.form.startsAt),
      endsAt: toIsoFromLocal(this.form.endsAt),
      paymentMethods: [...(this.form.paymentMethods ?? [])],
      benefitDays: [...(this.form.benefitDays ?? [])],
      benefitHours: this.benefitHoursInput
        .split(/[,;]+/)
        .map(v => v.trim())
        .filter(Boolean),
      categoryId: this.form.categoryId || null,
      subcategoryId: this.form.subcategoryId || null,
      price: this.form.price == null || this.form.price === ('' as unknown) ? null : Number(this.form.price),
      offerPrice:
        this.form.offerPrice == null || this.form.offerPrice === ('' as unknown)
          ? null
          : Number(this.form.offerPrice),
      stock: this.form.stock == null || this.form.stock === ('' as unknown) ? null : Number(this.form.stock),
      cashbackValue:
        this.form.cashbackValue == null || this.form.cashbackValue === ('' as unknown)
          ? null
          : Number(this.form.cashbackValue),
      pointsAward: Number(this.form.pointsAward ?? 0),
      pointsMultiplier: Number(this.form.pointsMultiplier ?? 1),
      firstPurchaseBonus: Number(this.form.firstPurchaseBonus ?? 0),
      ciervoPayBonusPercent: Number(this.form.ciervoPayBonusPercent ?? 0),
      latitude:
        this.form.latitude == null || this.form.latitude === ('' as unknown)
          ? null
          : Number(this.form.latitude),
      longitude:
        this.form.longitude == null || this.form.longitude === ('' as unknown)
          ? null
          : Number(this.form.longitude),
      addressLine1: this.addressLine1.trim() || null,
      addressLine2: this.addressLine2.trim() || null,
      address: [this.addressLine1.trim(), this.addressLine2.trim()].filter(Boolean).join(', ') || null,
    };
  }

  onAddressChange(): void {
    if (this.form.latitude == null && this.form.longitude == null && !this.geoMessage()) return;
    this.form.latitude = null;
    this.form.longitude = null;
    this.geoMessage.set('');
  }
}
