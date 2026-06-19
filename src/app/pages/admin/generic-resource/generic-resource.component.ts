import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';
import { buildApiUrl } from '../../../core/admin-api/api-url.util';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { AlertService } from '../../../services/alert.service';
import { AdminCatalogService } from '../../../core/admin-api/admin-catalog.service';
import { AdminBusinessesService } from '../../../core/admin-api/admin-businesses.service';
import { ProductCategoryService } from '../../../services/product-category.service';
import { ProductCategory } from '../../../interfaces/product-category';

type ResourceKind = 'approvals' | 'products' | 'promotions' | 'discounts';

interface ResourceConfig {
  title: string;
  description: string;
  collectionKey?: string;
  permissionPrefix?: string;
  columns: Array<{ label: string; keys: string[]; type?: 'approval' | 'visibility' | 'status' }>;
}

const CONFIG: Record<ResourceKind, ResourceConfig> = {
  approvals: {
    title: 'Aprobaciones pendientes',
    description: 'Revision de contenido creado por negocios antes de ser visible para clientes.',
    columns: [
      { label: 'ID', keys: ['id'] },
      { label: 'Negocio', keys: ['businessName', 'clubName', 'clubId', 'businessId'] },
      { label: 'Nombre', keys: ['name', 'title'] },
      { label: 'Estado operativo', keys: ['statusId', 'status', 'isActive'], type: 'status' },
      { label: 'Aprobacion', keys: ['approvalStatus'], type: 'approval' },
      { label: 'Visible', keys: ['isVisibleToClient'], type: 'visibility' },
      { label: 'Creacion', keys: ['creationDate', 'createdAt'] },
    ],
  },
  products: {
    title: 'Productos',
    description: 'Catalogo de productos y estados de aprobacion.',
    permissionPrefix: 'products',
    columns: [
      { label: 'ID', keys: ['id'] },
      { label: 'Nombre', keys: ['name', 'title'] },
      { label: 'Categoria', keys: ['productCategoryName', 'productCategory', 'categoryName', 'category'] },
      { label: 'Precio', keys: ['price', 'basePrice'] },
      { label: 'Stock', keys: ['stockQuantity', 'stock', 'inventory'] },
      { label: 'Estado', keys: ['statusId', 'status', 'isActive'], type: 'status' },
      { label: 'Aprobacion', keys: ['approvalStatus'], type: 'approval' },
      { label: 'Visible', keys: ['isVisibleToClient'], type: 'visibility' },
    ],
  },
  promotions: {
    title: 'Promociones',
    description: 'Promociones creadas por negocios y su visibilidad.',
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
  imports: [CommonModule, FormsModule],
  templateUrl: './generic-resource.component.html',
  styleUrl: './generic-resource.component.scss',
})
export class AdminGenericResourceComponent implements OnInit {
  #route = inject(ActivatedRoute);
  #http = inject(HttpClient);
  #apiErrorService = inject(ApiErrorService);
  #alertService = inject(AlertService);
  #sessionService = inject(AdminSessionService);
  #businessContext = inject(BusinessContextService);
  #catalogService = inject(AdminCatalogService);
  #businessesService = inject(AdminBusinessesService);
  #productCategoryService = inject(ProductCategoryService);

  loading = signal(false);
  error = signal('');
  activeTab = signal('businesses');
  items = signal<Record<string, unknown>[]>([]);
  pending = signal<Record<string, Record<string, unknown>[]>>({});
  productCategories = signal<ProductCategory[]>([]);
  productCategoryLoading = signal(false);
  productCategoryError = signal('');
  selectedItemId = '';
  payload: Record<string, unknown> = {};

  resource = computed(() => (this.#route.snapshot.data['resource'] ?? 'products') as ResourceKind);
  config = computed(() => CONFIG[this.resource()]);
  isSuperAdmin = () => this.#sessionService.isSuperAdmin();
  isStaff = () => this.#sessionService.isBusinessStaff();
  isOwner = () => this.#sessionService.isBusinessOwner();
  canView = () => {
    const prefix = this.config().permissionPrefix;
    return !this.isStaff() || !prefix || this.#sessionService.hasPermission(`${prefix}.view`);
  };
  canCreate = () => !this.isStaff() || !this.config().permissionPrefix || this.#sessionService.hasPermission(`${this.config().permissionPrefix}.create`);
  canEdit = () => !this.isStaff() || !this.config().permissionPrefix || this.#sessionService.hasPermission(`${this.config().permissionPrefix}.edit`);
  approvalTabs = ['businesses', 'services', 'events', 'products', 'promotions', 'discounts', 'ads'];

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
    return this.pending()[this.activeTab()] ?? [];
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
      if (value === 1 || value === true || value === 'Active') return 'Activo';
      if (value === 0 || value === false || value === 'Inactive') return 'Inactivo';
    }
    return String(value ?? '-');
  }

  badgeClass(value: unknown, type?: string): string {
    if (type === 'visibility') return value === true ? 'badge-visible' : 'badge-hidden';
    if (type === 'approval') return `badge-approval-${value}`;
    if (type === 'status') return value === 1 || value === true || value === 'Active' ? 'badge-active' : 'badge-inactive';
    return '';
  }

  save(): void {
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
      next: (response) => this.afterMutation(response, 'Registro guardado. Queda pendiente de aprobacion.'),
      error: (err) => this.failMutation(err),
    });
  }

  update(): void {
    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId || !this.selectedItemId || !this.canEdit()) return;
    this.loading.set(true);
    this.resourceRequest('update', businessId, this.selectedItemId).subscribe({
      next: (response) => this.afterMutation(response, 'Registro actualizado. Queda pendiente de aprobacion.'),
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
    this.loadProductCategoriesForActiveBusiness();
  }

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
    this.loadProductCategoriesForActiveBusiness();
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
        this.loading.set(false);
        if (response.status === false || response.success === false) {
          this.error.set(response.message ?? response.msg ?? 'No hay datos para mostrar.');
          return;
        }
        const value = (response.value ?? response.data ?? {}) as Record<string, unknown>;
        this.pending.set(Object.fromEntries(this.approvalTabs.map(tab => [tab, Array.isArray(value[tab]) ? value[tab] : []])) as Record<string, Record<string, unknown>[]>);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  private runApprovalAction(type: string, id: string | number, action: 'approve' | 'reject' | 'suspend', reason?: string): void {
    this.loading.set(true);
    const body = reason ? { reason } : {};
    this.#http.post<ApiResponse<unknown>>(buildApiUrl(`admin/approvals/${type}/${id}/${action}`), body).subscribe({
      next: (response) => {
        this.loading.set(false);
        if (response.status === false || response.success === false) {
          this.#alertService.displayError(response.message ?? response.msg ?? 'No se pudo completar la accion.');
          return;
        }
        this.#alertService.displaySuccess('Accion registrada por el backend.');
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
        price: Number(this.payload['price'] ?? 0),
        stockQuantity: Number(this.payload['stockQuantity'] ?? 0),
      };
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
    this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err));
  }

  private toDateInput(value: unknown): string {
    if (!value) return '';
    const date = new Date(String(value));
    if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
    return date.toISOString().slice(0, 10);
  }

  private approvalType(): string {
    const tab = this.activeTab();
    return tab === 'businesses' ? 'businesses' : tab;
  }

  private itemId(item: Record<string, unknown>): string | number {
    return (item['id'] ?? item['campaignId']) as string | number;
  }

  private loadProductCategoriesForActiveBusiness(): void {
    if (this.resource() !== 'products' || this.isSuperAdmin()) return;
    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId) return;

    this.productCategoryLoading.set(true);
    this.productCategoryError.set('');
    this.#businessesService.getBusinessById(businessId).subscribe({
      next: (response) => {
        const business = (response.value ?? response.data ?? response) as Record<string, unknown>;
        const businessCategoryId = this.numericOrNull(business['category'] ?? business['businessCategoryId'] ?? business['categoryId']);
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

  private extractArray(response: ApiResponse<unknown> | null): Record<string, unknown>[] {
    const data = response?.value ?? response?.data ?? [];
    if (Array.isArray(data)) return data as Record<string, unknown>[];
    if (data && typeof data === 'object' && Array.isArray((data as { items?: unknown[] }).items)) {
      return (data as { items: Record<string, unknown>[] }).items;
    }
    return [];
  }
}
