import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { TimeoutError, of } from 'rxjs';
import { catchError, finalize, timeout } from 'rxjs/operators';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';
import { buildApiUrl } from '../../../core/admin-api/api-url.util';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessMembershipContextService } from '../../../core/admin-api/business-membership-context.service';
import { AdminApiErrorHandler } from '../../../core/admin-api/admin-api-error.handler';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { AlertService } from '../../../services/alert.service';
import { AdminCatalogService } from '../../../core/admin-api/admin-catalog.service';
import { AdminBusinessesService } from '../../../core/admin-api/admin-businesses.service';
import { ProductCategoryService } from '../../../services/product-category.service';
import { MediaUploaderComponent } from '../../../shared/media-uploader/media-uploader.component';
import { MediaItem } from '../../../core/admin-api/media.models';
import { ProductCategory } from '../../../interfaces/product-category';
import { PrivateMediaDirective } from '../../../shared/private-media/private-media.directive';
import { AdminDeliveryService } from '../../../core/admin-api/admin-delivery.service';
import { AdminQrService } from '../../../core/admin-api/admin-qr.service';
import { QrStandardResponse } from '../../../core/admin-api/admin-qr.models';
import { extractQrPayloadFromRecord } from '../../../core/admin-api/admin-qr.util';
import { ModuleRecord } from '../../../core/admin-api/non-financial-modules.service';
import { CiervoQrDisplayComponent } from '../../../shared/ciervo-qr-display/ciervo-qr-display.component';
import { CiervoQrShareContactsComponent } from '../../../shared/ciervo-qr-share-contacts/ciervo-qr-share-contacts.component';

type ResourceKind = 'approvals' | 'products' | 'promotions' | 'discounts';

interface ResourceConfig {
  title: string;
  description: string;
  collectionKey?: string;
  permissionPrefix?: string;
  columns: Array<{ label: string; keys: string[]; type?: 'approval' | 'visibility' | 'status' }>;
}

const UNIFIED_APPROVAL_COLUMNS = [
  { label: 'Tipo', keys: ['resourceType', 'type'] },
  { label: 'ID', keys: ['id', 'resourceId'] },
  { label: 'Negocio', keys: ['businessName', 'clubName', 'clubId', 'businessId'] },
  { label: 'Nombre', keys: ['resourceName', 'name', 'title'] },
  { label: 'Estado operativo', keys: ['statusId', 'status', 'isActive'], type: 'status' as const },
  { label: 'Aprobacion', keys: ['approvalStatus'], type: 'approval' as const },
  { label: 'Visible', keys: ['isVisibleToClient'], type: 'visibility' as const },
  { label: 'Creacion', keys: ['creationDate', 'createdAt'] },
];

const DELIVERY_APPROVAL_COLUMNS = [
  { label: 'ID', keys: ['id', 'deliveryProfileId'] },
  { label: 'Usuario', keys: ['fullName', 'userName', 'name', 'userId'] },
  { label: 'Documento', keys: ['document', 'identityDocument', 'documentNumber'] },
  { label: 'Telefono', keys: ['phone', 'phoneNumber'] },
  { label: 'Vehiculo', keys: ['vehicle', 'vehicleType'] },
  { label: 'Estado', keys: ['status', 'statusName'], type: 'status' as const },
  { label: 'Solicitud', keys: ['applicationDate', 'createdAt'] },
];

const CONFIG: Record<ResourceKind, ResourceConfig> = {
  approvals: {
    title: 'Aprobaciones pendientes',
    description: 'Comercios, contenido y domiciliarios pendientes de revisión del SuperAdmin.',
    columns: UNIFIED_APPROVAL_COLUMNS,
  },
  products: {
    title: 'Productos',
    description: 'Catálogo de productos. Publicación gratuita; visible si el comercio está verificado y activo.',
    permissionPrefix: 'products',
    columns: [
      { label: 'ID', keys: ['id'] },
      { label: 'Nombre', keys: ['name', 'title'] },
      { label: 'Categoria', keys: ['productCategoryName', 'productCategory', 'categoryName', 'category'] },
      { label: 'Precio', keys: ['price', 'basePrice'] },
      { label: 'Disponible', keys: ['isAvailable', 'available'], type: 'visibility' },
      { label: 'Domicilio', keys: ['allowsDelivery'] },
      { label: 'Recoger', keys: ['allowsPickup'] },
      { label: 'Preparacion', keys: ['preparationTimeMinutes'] },
      { label: 'Estado', keys: ['statusId', 'status', 'isActive'], type: 'status' },
      { label: 'Aprobacion', keys: ['approvalStatus'], type: 'approval' },
      { label: 'Visible', keys: ['isVisibleToClient'], type: 'visibility' },
    ],
  },
  promotions: {
    title: 'Promociones',
    description: 'Promociones de negocios. Las promociones pagas se publican automáticamente al confirmar el pago.',
    permissionPrefix: 'promotions',
    columns: [
      { label: 'ID', keys: ['id'] },
      { label: 'Titulo', keys: ['title', 'name'] },
      { label: 'Tipo', keys: ['promotionType', 'type'] },
      { label: 'Ciudad', keys: ['city'] },
      { label: 'Inicio', keys: ['startsAt', 'startDate'] },
      { label: 'Fin', keys: ['endsAt', 'endDate'] },
      { label: 'Aprobacion', keys: ['approvalStatus'], type: 'approval' },
      { label: 'Visible', keys: ['isVisibleToClient'], type: 'visibility' },
    ],
  },
  discounts: {
    title: 'Descuentos',
    description: 'Descuentos creados por negocios y su aprobacion.',
    permissionPrefix: 'discounts',
    columns: [
      { label: 'ID', keys: ['id'] },
      { label: 'Titulo', keys: ['title', 'name'] },
      { label: 'Tipo', keys: ['discountType', 'type'] },
      { label: 'Valor', keys: ['value', 'amount'] },
      { label: 'Inicio', keys: ['startsAt', 'startDate'] },
      { label: 'Fin', keys: ['endsAt', 'endDate'] },
      { label: 'Aprobacion', keys: ['approvalStatus'], type: 'approval' },
      { label: 'Visible', keys: ['isVisibleToClient'], type: 'visibility' },
    ],
  },
};

@Component({
  selector: 'app-admin-generic-resource',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MediaUploaderComponent,
    PrivateMediaDirective,
    CiervoQrDisplayComponent,
    CiervoQrShareContactsComponent,
  ],
  templateUrl: './generic-resource.component.html',
  styleUrl: './generic-resource.component.scss',
})
export class AdminGenericResourceComponent implements OnInit {
  #route = inject(ActivatedRoute);
  #http = inject(HttpClient);
  #apiErrorService = inject(ApiErrorService);
  #alertService = inject(AlertService);
  #sessionService = inject(AdminSessionService);
  #membershipContext = inject(BusinessMembershipContextService);
  #apiErrorHandler = inject(AdminApiErrorHandler);
  #businessContext = inject(BusinessContextService);
  #catalogService = inject(AdminCatalogService);
  #businessesService = inject(AdminBusinessesService);
  #productCategoryService = inject(ProductCategoryService);
  #deliveryService = inject(AdminDeliveryService);
  #qrService = inject(AdminQrService);

  loading = signal(false);
  error = signal('');
  activeTab = signal('businesses');
  items = signal<Record<string, unknown>[]>([]);
  pending = signal<Record<string, Record<string, unknown>[]>>({});
  productCategories = signal<ProductCategory[]>([]);
  productCategoryLoading = signal(false);
  productCategoryError = signal('');
  activeBusinessCategoryId = signal<number | null>(null);
  selectedItemId = '';
  payload: Record<string, unknown> = {};
  selectedMedia: MediaItem | null = null;
  productQrLoading = signal(false);
  productQrError = signal('');
  productQrPayload = signal('');
  productQrName = signal('');
  productQrOpen = signal(false);

  resource = computed(() => (this.#route.snapshot.data['resource'] ?? 'products') as ResourceKind);
  config = computed(() => CONFIG[this.resource()]);
  approvalColumns = computed(() => {
    const tab = this.activeTab();
    if (tab === 'delivery') return DELIVERY_APPROVAL_COLUMNS;
    if (['services', 'events', 'products', 'promotions', 'discounts', 'ads'].includes(tab)) {
      return UNIFIED_APPROVAL_COLUMNS;
    }
    return UNIFIED_APPROVAL_COLUMNS;
  });
  isSuperAdmin = () => this.#sessionService.isSuperAdmin();
  isStaff = () => this.#sessionService.isBusinessStaff();
  isOwner = () => this.#sessionService.isBusinessOwner();
  canView = () => {
    const prefix = this.config().permissionPrefix;
    return !this.isStaff() || !prefix || this.#sessionService.hasPermission(`${prefix}.view`);
  };
  canCreate = () => {
    const staffAllowed = !this.isStaff() || !this.config().permissionPrefix || this.#sessionService.hasPermission(`${this.config().permissionPrefix}.create`);
    const resource = this.membershipResource();
    return resource ? this.#membershipContext.canCreateForStaff(resource, staffAllowed) : staffAllowed;
  };
  canEdit = () => !this.isStaff() || !this.config().permissionPrefix || this.#sessionService.hasPermission(`${this.config().permissionPrefix}.edit`);
  approvalTabs = ['businesses', 'services', 'events', 'products', 'promotions', 'discounts', 'ads', 'delivery', 'identities'];
  approvalTabLabels: Record<string, string> = {
    businesses: 'Comercios',
    services: 'Servicios',
    events: 'Eventos',
    products: 'Productos',
    promotions: 'Promociones',
    discounts: 'Descuentos',
    ads: 'Publicidad',
    delivery: 'Domiciliarios',
    identities: 'Identidades',
  };

  ngOnInit(): void {
    const routeBusinessId = this.#route.snapshot.paramMap.get('businessId') ?? '';
    if (!this.isSuperAdmin() && routeBusinessId) this.#businessContext.setSelectedBusinessId(routeBusinessId);
    this.resetForm();
    this.load();
  }

  load(): void {
    if (!this.canView()) {
      this.items.set([]);
      this.error.set('No tienes permiso para ver este modulo.');
      return;
    }

    if (this.resource() === 'approvals') {
      this.loadPendingApprovals();
      return;
    }

    const endpoint = this.listEndpoint();
    if (!endpoint) {
      this.error.set('Selecciona un negocio para consultar este modulo.');
      return;
    }

    this.loading.set(true);
    this.error.set('');
    this.#http.get<ApiResponse<unknown>>(buildApiUrl(endpoint)).subscribe({
      next: (response) => {
        this.loading.set(false);
        if (response.status === false || response.success === false) {
          this.error.set(response.message ?? response.msg ?? 'No hay datos para mostrar.');
          return;
        }
        this.items.set(this.extractArray(response));
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  currentApprovalItems(): Record<string, unknown>[] {
    return (this.pending()[this.activeTab()] ?? []).filter(item => this.isPendingApproval(item));
  }

  approve(item: Record<string, unknown>): void {
    const id = this.itemId(item);
    const type = this.approvalType();
    if (!id || !type || !confirm('Aprobar este registro.')) return;
    this.runApprovalAction(type, id, 'approve');
  }

  reject(item: Record<string, unknown>): void {
    const reason = prompt('Indica el motivo del rechazo.');
    if (!reason) return;
    const id = this.itemId(item);
    const type = this.approvalType();
    if (!id || !type) return;
    this.runApprovalAction(type, id, 'reject', reason);
  }

  suspend(item: Record<string, unknown>): void {
    const reason = prompt('Indica el motivo de suspension.');
    if (!reason) return;
    const id = this.itemId(item);
    const type = this.approvalType();
    if (!id || !type) return;
    this.runApprovalAction(type, id, 'suspend', reason);
  }

  value(item: Record<string, unknown>, keys: string[]): unknown {
    return keys.map(key => item[key]).find(value => value !== undefined && value !== null && value !== '') ?? '-';
  }

  badgeLabel(value: unknown, type?: string): string {
    if (type === 'visibility') return value === true ? 'Visible al cliente' : 'No visible';
    if (type === 'approval') {
      if (value === 1 || value === 'PendingApproval') return 'Pendiente de aprobacion';
      if (value === 2 || value === 'Approved') return 'Aprobado';
      if (value === 3 || value === 'Rejected') return 'Rechazado';
      if (value === 4 || value === 'Suspended') return 'Suspendido';
    }
    if (type === 'status') {
      const normalized = String(value ?? '').trim().toLowerCase();
      if (value === 1 || value === true || normalized === 'active') return 'Activo';
      if (value === 0 || value === false || normalized === 'inactive') return 'Inactivo';
      if (value === 2 || normalized === 'approved') return 'Aprobado';
      if (normalized === 'pending' || normalized === 'pendingapproval' || normalized === 'pendingreview') return 'Pendiente';
      if (normalized === 'rejected') return 'Rechazado';
      if (normalized === 'suspended') return 'Suspendido';
      if (normalized === 'blocked') return 'Bloqueado';
    }
    return String(value ?? '-');
  }

  badgeClass(value: unknown, type?: string): string {
    if (type === 'visibility') return value === true ? 'badge-visible' : 'badge-hidden';
    if (type === 'approval') return `badge-approval-${value}`;
    if (type === 'status') {
      const normalized = String(value ?? '').trim().toLowerCase();
      if (value === 1 || value === true || normalized === 'active' || normalized === 'approved') return 'badge-active';
      if (normalized === 'pending' || normalized === 'pendingapproval' || normalized === 'pendingreview') return 'badge-approval-1';
      if (normalized === 'rejected' || normalized === 'blocked') return 'badge-approval-3';
      if (normalized === 'suspended') return 'badge-approval-4';
      if (value === 0 || value === false || normalized === 'inactive') return 'badge-inactive';
    }
    return 'badge-inactive';
  }

  generateProductQr(item: Record<string, unknown>): void {
    if (this.resource() !== 'products') return;
    const productId = this.value(item, ['id']);
    const businessId = this.#businessContext.activeBusinessId() ?? this.#sessionService.getBusinessId();
    if (!productId || productId === '-' || !businessId) {
      this.#alertService.displayError('Falta el producto o el negocio para generar el QR.');
      return;
    }

    const name = String(this.value(item, ['name', 'title']) ?? 'Producto');
    this.productQrOpen.set(true);
    this.productQrLoading.set(true);
    this.productQrError.set('');
    this.productQrPayload.set('');
    this.productQrName.set(name);

    this.#qrService.generate({
      type: 'Generic',
      referenceId: String(productId),
      businessId: Number(businessId) || businessId,
      productId: Number(productId) || productId,
      productName: name,
      kind: 'product',
    }).pipe(
      timeout(25000),
      finalize(() => this.productQrLoading.set(false)),
    ).subscribe({
      next: response => {
        if (response.status === false || response.success === false) {
          const message = response.msg ?? response.message ?? 'No se pudo generar el QR del producto.';
          this.productQrError.set(message);
          this.#alertService.displayError(message);
          return;
        }
        const value = (response.value ?? response.data ?? null) as QrStandardResponse | null;
        const payload = extractQrPayloadFromRecord(value as ModuleRecord);
        if (!payload) {
          const message = 'El backend respondio sin qrPayload para el producto.';
          this.productQrError.set(message);
          this.#alertService.displayError(message);
          return;
        }
        this.productQrPayload.set(payload);
        this.#alertService.displaySuccess('QR del producto listo.');
      },
      error: err => {
        const message = err instanceof TimeoutError
          ? 'El backend tardo demasiado en generar el QR del producto.'
          : this.#apiErrorService.getErrorMessage(err);
        this.productQrError.set(message);
        this.#alertService.displayError(message);
      },
    });
  }

  closeProductQr(): void {
    this.productQrOpen.set(false);
    this.productQrLoading.set(false);
    this.productQrError.set('');
    this.productQrPayload.set('');
    this.productQrName.set('');
  }

  save(): void {
    if (this.resource() === 'products' && !this.ensureProductCategorySelected()) return;
    if (this.selectedItemId) {
      this.update();
      return;
    }
    this.create();
  }

  create(): void {
    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId || !this.canCreate()) return;
    this.loading.set(true);
    this.resourceRequest('create', businessId).subscribe({
      next: (response) => this.afterMutation(response, this.resource() === 'products'
        ? 'Registro guardado. Será visible si el comercio está verificado y activo.'
        : this.resource() === 'promotions'
          ? 'Registro guardado. Las promociones pagas se publican al confirmar el pago.'
          : 'Registro guardado.'),
      error: (err) => this.failMutation(err),
    });
  }

  update(): void {
    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId || !this.selectedItemId || !this.canEdit()) return;
    this.loading.set(true);
    this.resourceRequest('update', businessId, this.selectedItemId).subscribe({
      next: (response) => this.afterMutation(response, 'Registro actualizado.'),
      error: (err) => this.failMutation(err),
    });
  }

  remove(item: Record<string, unknown>): void {
    const businessId = this.#businessContext.activeBusinessId();
    const id = this.itemId(item);
    if (!businessId || id === undefined || id === null || !this.canEdit() || !confirm('Eliminar este registro.')) return;
    this.loading.set(true);
    this.resourceRequest('delete', businessId, id).subscribe({
      next: () => {
        this.loading.set(false);
        this.#alertService.displaySuccess('Registro eliminado.');
        this.load();
      },
      error: (err) => this.failMutation(err),
    });
  }

  edit(item: Record<string, unknown>): void {
    this.selectedItemId = String(this.itemId(item) ?? '');
    this.payload = {
      name: item['name'] ?? item['title'] ?? '',
      title: item['title'] ?? item['name'] ?? '',
      description: item['description'] ?? '',
      category: item['category'] ?? '',
      productCategoryId: item['productCategoryId'] ?? item['product_category_id'] ?? null,
      price: item['price'] ?? item['basePrice'] ?? 0,
      currency: item['currency'] ?? 'COP',
      stockQuantity: item['stockQuantity'] ?? item['stock'] ?? item['inventory'] ?? 0,
      isAvailable: item['isAvailable'] ?? item['available'] ?? true,
      allowsDelivery: item['allowsDelivery'] ?? false,
      allowsPickup: item['allowsPickup'] ?? true,
      preparationTimeMinutes: item['preparationTimeMinutes'] ?? 0,
      imageUrl: item['imageUrl'] ?? '',
      isAgeRestricted: item['isAgeRestricted'] ?? false,
      promotionType: item['promotionType'] ?? item['type'] ?? '',
      discountType: item['discountType'] ?? item['type'] ?? '',
      value: item['value'] ?? item['amount'] ?? 0,
      city: item['city'] ?? '',
      isHighlighted: item['isHighlighted'] ?? item['highlighted'] ?? false,
      startsAt: this.toDateInput(item['startsAt'] ?? item['startDate']),
      endsAt: this.toDateInput(item['endsAt'] ?? item['endDate']),
      statusId: item['statusId'] ?? 1,
      isActive: item['isActive'] ?? true,
    };
    this.selectedMedia = this.extractMedia(item);
    this.loadProductCategoriesForActiveBusiness();
  }

  mediaId(item: Record<string, unknown>): number | string | null { return this.extractMedia(item)?.id ?? null; }

  resetForm(): void {
    this.selectedItemId = '';
    this.payload = {
      name: '',
      title: '',
      description: '',
      category: '',
      productCategoryId: null,
      price: 0,
      currency: 'COP',
      stockQuantity: 0,
      isAvailable: true,
      allowsDelivery: false,
      allowsPickup: true,
      preparationTimeMinutes: 0,
      imageUrl: '',
      isAgeRestricted: false,
      promotionType: '',
      discountType: '',
      value: 0,
      city: '',
      isHighlighted: false,
      startsAt: '',
      endsAt: '',
      statusId: 1,
      isActive: true,
    };
    this.selectedMedia = null;
    this.loadProductCategoriesForActiveBusiness();
  }

  productCategoryHint(): string {
    if (this.productCategoryLoading()) return 'Cargando subcategorias del negocio...';
    if (this.productCategoryError()) return this.productCategoryError();
    if (!this.activeBusinessCategoryId()) return 'Selecciona un negocio con categoria principal para cargar subcategorias.';
    if (this.productCategories().length === 0) return `No hay subcategorias configuradas para la categoria principal #${this.activeBusinessCategoryId()}. Backend debe sembrar al menos "Otro".`;
    return 'Selecciona la subcategoria real que enviara el producto al backend.';
  }

  productLegacyCategory(): string {
    const legacy = this.payload['category'];
    const productCategoryId = this.payload['productCategoryId'];
    return !productCategoryId && legacy ? String(legacy) : '';
  }

  private loadPendingApprovals(): void {
    if (!this.isSuperAdmin()) {
      this.error.set('Accion no disponible para tu perfil.');
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.#http.get<ApiResponse<unknown>>(buildApiUrl('admin/approvals/pending')).subscribe({
      next: (response) => {
        if (response.status === false || response.success === false) {
          this.loading.set(false);
          this.error.set(response.message ?? response.msg ?? 'No hay datos para mostrar.');
          return;
        }
        const value = (response.value ?? response.data ?? {}) as Record<string, unknown>;
        const pending = this.buildPendingFromResponse(value);
        this.loadDeliveryFallback(pending);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  private buildPendingFromResponse(value: Record<string, unknown>): Record<string, Record<string, unknown>[]> {
    const pending = Object.fromEntries(
      this.approvalTabs.map(tab => [tab, [] as Record<string, unknown>[]])
    ) as Record<string, Record<string, unknown>[]>;

    const unifiedItems = Array.isArray(value['items']) ? value['items'] as Record<string, unknown>[] : [];
    if (unifiedItems.length) {
      unifiedItems.forEach(item => {
        const normalized = this.normalizeApprovalItem(item);
        if (!this.isPendingApproval(normalized)) return;
        const tab = this.approvalTabForResourceType(normalized['resourceType']);
        pending[tab].push(normalized);
      });
    }

    for (const tab of ['businesses', 'delivery', 'identities'] as const) {
      if (Array.isArray(value[tab]) && pending[tab].length === 0) {
        pending[tab] = (value[tab] as Record<string, unknown>[])
          .map(item => this.normalizeApprovalItem(item))
          .filter(item => this.isPendingApproval(item));
      }
    }

    for (const legacyKey of ['services', 'events', 'products', 'promotions', 'discounts', 'ads'] as const) {
      if (Array.isArray(value[legacyKey]) && pending[legacyKey].length === 0) {
        pending[legacyKey] = (value[legacyKey] as Record<string, unknown>[])
          .map(item => this.normalizeApprovalItem({ ...item, resourceType: legacyKey.slice(0, -1) }))
          .filter(item => this.isPendingApproval(item));
      }
    }

    return pending;
  }

  private normalizeApprovalItem(item: Record<string, unknown>): Record<string, unknown> {
    const business = item['business'];
    const businessRecord =
      business && typeof business === 'object' && !Array.isArray(business)
        ? (business as Record<string, unknown>)
        : {};
    return {
      ...item,
      ...businessRecord,
      businessName: businessRecord['name'] ?? item['businessName'] ?? item['clubName'],
      businessId: businessRecord['businessId'] ?? item['businessId'] ?? item['clubId'],
      businessCiervoId: businessRecord['ciervoId'] ?? item['businessCiervoId'],
      resourceName: item['resourceName'] ?? item['name'] ?? item['title'],
      id: item['id'] ?? item['resourceId'],
    };
  }

  private approvalTabForResourceType(resourceType: unknown): string {
    const key = String(resourceType ?? '').toLowerCase();
    if (key.includes('service')) return 'services';
    if (key.includes('event')) return 'events';
    if (key.includes('product')) return 'products';
    if (key.includes('promotion')) return 'promotions';
    if (key.includes('discount')) return 'discounts';
    if (key.includes('ad') || key.includes('campaign')) return 'ads';
    if (key.includes('business') || key.includes('club')) return 'businesses';
    if (key.includes('identity')) return 'identities';
    if (key.includes('delivery')) return 'delivery';
    return 'businesses';
  }

  private runApprovalAction(type: string, id: string | number, action: 'approve' | 'reject' | 'suspend', reason?: string): void {
    this.loading.set(true);
    const body = reason ? { reason } : {};
    if (type === 'delivery') {
      const request$ = action === 'approve'
        ? this.#deliveryService.approve(id)
        : action === 'reject'
          ? this.#deliveryService.reject(id)
          : this.#deliveryService.suspend(id);
      request$.subscribe({
        next: (response) => {
          this.loading.set(false);
          if (response.status === false || response.success === false) {
            this.#alertService.displayError(response.message ?? response.msg ?? 'No se pudo completar la accion.');
            return;
          }
          this.#alertService.displaySuccess('Accion registrada por el backend.');
          this.pending.update(current => ({ ...current, delivery: (current['delivery'] ?? []).filter(item => String(this.itemId(item)) !== String(id)) }));
          this.load();
        },
        error: (err) => {
          this.loading.set(false);
          this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err));
        },
      });
      return;
    }
    this.#http.post<ApiResponse<unknown>>(buildApiUrl(`admin/approvals/${type}/${id}/${action}`), body).subscribe({
      next: (response) => {
        this.loading.set(false);
        if (response.status === false || response.success === false) {
          this.#alertService.displayError(response.message ?? response.msg ?? 'No se pudo completar la accion.');
          return;
        }
        this.#alertService.displaySuccess('Accion registrada por el backend.');
        this.pending.update(current => ({ ...current, [type]: (current[type] ?? []).filter(item => String(this.itemId(item)) !== String(id)) }));
        this.load();
      },
      error: (err) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  private listEndpoint(): string {
    const resource = this.resource();
    if (this.isSuperAdmin()) return `admin/${resource}`;
    const businessId = this.#businessContext.activeBusinessId();
    return businessId ? `businesses/${businessId}/${resource}` : '';
  }

  private resourceRequest(action: 'create' | 'update' | 'delete', businessId: string, id?: string | number) {
    const payload = this.buildPayload();
    const resource = this.resource();
    if (resource === 'products') {
      if (action === 'create') return this.#catalogService.createProduct(businessId, payload);
      if (action === 'update') return this.#catalogService.updateProduct(businessId, id!, payload);
      return this.#catalogService.deleteProduct(businessId, id!);
    }
    if (resource === 'promotions') {
      if (action === 'create') return this.#catalogService.createPromotion(businessId, payload);
      if (action === 'update') return this.#catalogService.updatePromotion(businessId, id!, payload);
      return this.#catalogService.deletePromotion(businessId, id!);
    }
    if (action === 'create') return this.#catalogService.createDiscount(businessId, payload);
    if (action === 'update') return this.#catalogService.updateDiscount(businessId, id!, payload);
    return this.#catalogService.deleteDiscount(businessId, id!);
  }

  private buildPayload(): Record<string, unknown> {
    const common = {
      ...this.payload,
      statusId: Number(this.payload['statusId'] ?? 1),
      isActive: Number(this.payload['statusId'] ?? 1) === 1,
    };
    if (this.resource() === 'products') {
      const productCategoryId = this.numericOrNull(this.payload['productCategoryId']);
      const productPayload: Record<string, unknown> = {
        ...common,
        name: this.payload['name'],
        description: this.payload['description'],
        price: Number(this.payload['price'] ?? 0),
        stockQuantity: Number(this.payload['stockQuantity'] ?? 0),
        isAvailable: this.payload['isAvailable'] === true,
        allowsDelivery: this.payload['allowsDelivery'] === true,
        allowsPickup: this.payload['allowsPickup'] === true,
        preparationTimeMinutes: Number(this.payload['preparationTimeMinutes'] ?? 0),
      };
      if (this.payload['imageUrl']) productPayload['imageUrl'] = this.payload['imageUrl'];
      if (productCategoryId) {
        productPayload['productCategoryId'] = productCategoryId;
        delete productPayload['category'];
      } else if (!productPayload['category']) {
        delete productPayload['category'];
      }
      return {
        ...productPayload,
      };
    }
    if (this.resource() === 'promotions') {
      return {
        ...common,
        title: this.payload['title'] || this.payload['name'],
        isHighlighted: this.payload['isHighlighted'] === true,
      };
    }
    return {
      ...common,
      title: this.payload['title'] || this.payload['name'],
      value: Number(this.payload['value'] ?? 0),
    };
  }

  private afterMutation(response: ApiResponse<unknown>, successMessage: string): void {
    this.loading.set(false);
    if (response.status === false || response.success === false) {
      this.#alertService.displayError(response.message ?? response.msg ?? 'No se pudo guardar el registro.');
      return;
    }
    this.#alertService.displaySuccess(successMessage);
    this.resetForm();
    this.load();
  }

  private failMutation(err: unknown): void {
    this.loading.set(false);
    this.#apiErrorHandler.fail(err);
  }

  private membershipResource(): string | null {
    const kind = this.resource();
    if (kind === 'products') return 'products';
    if (kind === 'promotions') return 'promotions';
    if (kind === 'discounts') return 'discounts';
    return null;
  }

  private toDateInput(value: unknown): string {
    if (!value) return '';
    const date = new Date(String(value));
    if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
    return date.toISOString().slice(0, 10);
  }

  private approvalType(): string {
    const tab = this.activeTab();
    if (tab === 'identities') return 'identities';
    if (tab === 'delivery') return 'delivery';
    if (tab === 'ads') return 'ads';
    return tab;
  }

  private itemId(item: Record<string, unknown>): string | number {
    return (item['id'] ?? item['resourceId'] ?? item['campaignId']) as string | number;
  }

  private loadDeliveryFallback(pending: Record<string, Record<string, unknown>[]>): void {
    if ((pending['delivery'] ?? []).length > 0) {
      this.pending.set(pending);
      this.loading.set(false);
      return;
    }
    this.#deliveryService.getApplications().pipe(catchError(() => of(null))).subscribe({
      next: delivery => {
        const deliveryValue = delivery ? (delivery.value ?? delivery.data) : null;
        pending['delivery'] = this.extractArray({ value: deliveryValue }).filter(
          item => String(item['status'] ?? item['statusName'] ?? '').toLowerCase() === 'pendingapproval'
        );
        this.pending.set(pending);
        this.loading.set(false);
      },
      error: () => {
        this.pending.set(pending);
        this.loading.set(false);
      },
    });
  }

  private isPendingApproval(item: Record<string, unknown>): boolean {
    const approval = item['approvalStatus'] ?? item['approvalStatusName'] ?? item['status'] ?? item['statusName'];
    if (approval === undefined || approval === null || approval === '') return true;
    const normalized = String(approval).toLowerCase();
    return approval === 1 || normalized === '1' || normalized === 'pendingapproval' || normalized.includes('pendiente');
  }

  private loadProductCategoriesForActiveBusiness(): void {
    if (this.resource() !== 'products' || this.isSuperAdmin()) return;
    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId) return;

    this.productCategoryLoading.set(true);
    this.productCategoryError.set('');
    this.activeBusinessCategoryId.set(null);
    this.#businessesService.getBusinessById(businessId).subscribe({
      next: (response) => {
        const business = (response.value ?? response.data ?? response) as Record<string, unknown>;
        const businessCategoryId = this.businessCategoryId(business);
        this.activeBusinessCategoryId.set(businessCategoryId);
        if (!businessCategoryId) {
          this.productCategoryLoading.set(false);
          this.productCategories.set([]);
          this.productCategoryError.set('Este negocio no tiene categoria asignada.');
          return;
        }
        this.#productCategoryService.getByBusinessCategory(businessCategoryId).subscribe({
          next: (categories) => {
            this.productCategoryLoading.set(false);
            this.productCategories.set(categories);
            if (!categories.length) {
              this.productCategoryError.set(`La categoria principal #${businessCategoryId} no tiene subcategorias sembradas.`);
            }
          },
          error: (err) => {
            this.productCategoryLoading.set(false);
            this.productCategoryError.set(this.#apiErrorService.getErrorMessage(err));
            this.productCategories.set([]);
          },
        });
      },
      error: (err) => {
        this.productCategoryLoading.set(false);
        this.productCategoryError.set(this.#apiErrorService.getErrorMessage(err));
        this.productCategories.set([]);
      },
    });
  }

  private numericOrNull(value: unknown): number | null {
    if (value === undefined || value === null || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }

  private ensureProductCategorySelected(): boolean {
    if (this.productCategoryLoading()) {
      this.#alertService.displayError('Espera a que terminen de cargar las subcategorias.');
      return false;
    }
    if (this.productCategories().length === 0) {
      this.#alertService.displayError(this.productCategoryHint());
      return false;
    }
    const productCategoryId = this.numericOrNull(this.payload['productCategoryId']);
    if (!productCategoryId) {
      this.#alertService.displayError('Selecciona una subcategoria de producto.');
      return false;
    }
    const exists = this.productCategories().some(category => Number(category.id) === productCategoryId);
    if (!exists) {
      this.#alertService.displayError('La subcategoria seleccionada no pertenece al catalogo del negocio.');
      return false;
    }
    return true;
  }

  private businessCategoryId(business: Record<string, unknown>): number | null {
    const category = business['category'] ?? business['businessCategory'];
    const nestedId = category && typeof category === 'object'
      ? (category as Record<string, unknown>)['id'] ?? (category as Record<string, unknown>)['categoryId']
      : category;
    return this.numericOrNull(business['businessCategoryId'] ?? business['categoryId'] ?? nestedId);
  }

  private extractArray(response: ApiResponse<unknown> | null): Record<string, unknown>[] {
    const data = response?.value ?? response?.data ?? [];
    if (Array.isArray(data)) return data as Record<string, unknown>[];
    if (data && typeof data === 'object' && Array.isArray((data as { items?: unknown[] }).items)) {
      return (data as { items: Record<string, unknown>[] }).items;
    }
    return [];
  }

  private extractMedia(item: Record<string, unknown>): MediaItem | null {
    const raw = (item['image'] ?? item['media']) as Record<string, unknown> | undefined;
    const id = raw?.['id'] ?? item['mediaId'] ?? item['imageId'];
    return id ? { id: id as string | number } : null;
  }
}
