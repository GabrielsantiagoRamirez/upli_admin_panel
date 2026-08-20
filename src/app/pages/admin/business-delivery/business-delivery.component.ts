import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminDeliveryService } from '../../../core/admin-api/admin-delivery.service';
import { BusinessDeliverySettlement, BusinessSettlementAccount, BusinessSettlementAccountRequest, CreateDeliveryOrderRequest, DeliveryAvailability, DeliveryOrder, DeliveryProfile, DeliveryReturn, FulfillmentType } from '../../../core/admin-api/admin-delivery.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { AlertService } from '../../../services/alert.service';

@Component({ selector: 'app-business-delivery', standalone: true, imports: [CommonModule, FormsModule], templateUrl: './business-delivery.component.html', styleUrl: './business-delivery.component.scss' })
export class BusinessDeliveryComponent implements OnInit {
  #service = inject(AdminDeliveryService); #errors = inject(ApiErrorService); #context = inject(BusinessContextService);
  #session = inject(AdminSessionService); #route = inject(ActivatedRoute); #router = inject(Router); #alerts = inject(AlertService);
  orders = signal<DeliveryOrder[]>([]); available = signal<DeliveryProfile[]>([]); selected = signal<DeliveryOrder | null>(null);
  allOrders = signal<DeliveryOrder[]>([]);
  availability = signal<DeliveryAvailability | null>(null); settlements = signal<BusinessDeliverySettlement[]>([]);
  returns = signal<DeliveryReturn[]>([]);
  advancedResult = signal<unknown>(null);
  deliveryMetrics = signal<Record<string, unknown> | null>(null);
  loading = signal(false); detailLoading = signal(false); saving = signal(false); settlementsLoading = signal(false); error = signal('');
  page = signal(1); totalPages = signal(1); businessId = ''; selectedDeliveryProfileId: number | null = null; pickupPin = '';
  handoverPin = ''; handoverCiervoCode = ''; handoverMode: 'pin' | 'code' = 'pin';
  filters = { status: '', date: '', search: '', fulfillment: '' as '' | FulfillmentType };
  settlementForm: BusinessSettlementAccountRequest = { bank: '', accountType: '', accountNumber: '', accountHolder: '', documentNumber: '' };
  statusNotes = '';
  rating = 5; ratingComment = '';
  form: CreateDeliveryOrderRequest = { clientUserId: 0, reference: '', pickupAddress: '', deliveryAddress: '', notes: '', totalAmount: null, latitude: null, longitude: null };
  readonly orderStatuses = ['pending_business_approval', 'business_accepted', 'accepted', 'preparing', 'ready_for_pickup', 'pending_courier_acceptance', 'courier_assigned', 'accepted_by_courier', 'arrived_at_business', 'picked_up', 'on_the_way', 'arrived_at_customer', 'delivered', 'rejected_by_business', 'courier_not_found', 'cancelled'];
  readonly fulfillmentFilters: Array<{ value: '' | FulfillmentType; label: string }> = [
    { value: '', label: 'Todos' },
    { value: 'pickup', label: 'Retiro' },
    { value: 'delivery', label: 'Delivery' },
  ];

  ngOnInit(): void {
    this.businessId = this.#route.snapshot.paramMap.get('businessId') ?? this.#context.activeBusinessId() ?? this.#session.getBusinessId();
    if (!this.businessId) { this.error.set('Selecciona un negocio para consultar domicilios.'); return; }
    if (!this.canView()) { this.error.set('No tienes permiso para ver pedidos.'); return; }
    this.#context.setSelectedBusinessId(this.businessId);
    this.loadOrders();
    this.loadAvailability();
    this.loadSettlements();
    this.loadDeliveryMetrics();
  }

  loadDeliveryMetrics(): void {
    this.#service.getMetrics(this.businessId).subscribe({
      next: r => this.deliveryMetrics.set((r.value ?? r.data ?? null) as Record<string, unknown> | null),
      error: () => this.deliveryMetrics.set(null),
    });
  }

  loadOrders(page = this.page()): void {
    if (!this.canView()) { this.error.set('No tienes permiso para ver pedidos.'); return; }
    this.loading.set(true); this.error.set('');
    this.#service.getOrders(this.businessId, page, 50, this.filters).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: r => {
        if (r.status === false) return this.error.set(r.msg ?? r.message ?? 'No se pudieron cargar los pedidos.');
        const value = r.value ?? r.data;
        const items = Array.isArray(value) ? value : value?.items ?? [];
        this.allOrders.set(items);
        this.applyFulfillmentFilter();
        this.page.set(Array.isArray(value) ? page : value?.page ?? page);
        this.totalPages.set(Array.isArray(value) ? 1 : value?.totalPages ?? 1);
      },
      error: e => this.error.set(this.#errors.getErrorMessage(e)),
    });
  }
  loadAvailable(): void { this.#service.getAvailable(this.businessId).subscribe({ next: r => { if (r.status !== false) this.available.set((r.value ?? r.data ?? []) as DeliveryProfile[]); }, error: () => this.available.set([]) }); }
  loadAvailability(): void {
    this.#service.getAvailability(this.businessId).subscribe({
      next: r => {
        if (r.status === false) return;
        const value = (r.value ?? r.data ?? null) as DeliveryAvailability | null;
        this.availability.set(value);
        const account = value?.settlementAccount;
        if (account) this.patchSettlementForm(account);
      },
      error: () => this.availability.set(null),
    });
  }
  loadSettlements(): void {
    this.settlementsLoading.set(true);
    this.#service.getBusinessSettlements(this.businessId).pipe(finalize(() => this.settlementsLoading.set(false))).subscribe({
      next: r => { if (r.status !== false) this.settlements.set((r.value ?? r.data ?? []) as BusinessDeliverySettlement[]); },
      error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)),
    });
  }
  selectOrder(order: DeliveryOrder): void {
    this.detailLoading.set(true); this.selectedDeliveryProfileId = order.deliveryProfileId ?? null;
    this.pickupPin = ''; this.handoverPin = ''; this.handoverCiervoCode = ''; this.handoverMode = 'pin'; this.returns.set([]);
    this.#service.getOrder(this.businessId, order.id).pipe(finalize(() => this.detailLoading.set(false))).subscribe({ next: r => { if (r.status === false) return this.#alerts.displayError(r.msg ?? 'No se pudo cargar el pedido.'); this.selected.set((r.value ?? r.data ?? order) as DeliveryOrder); this.loadReturns(order.id); }, error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)) });
  }
  loadReturns(orderId: number): void {
    this.#service.getOrderReturns(orderId).subscribe({
      next: r => { if (r.status !== false) this.returns.set((r.value ?? r.data ?? []) as DeliveryReturn[]); },
      error: () => this.returns.set([]),
    });
  }
  autoAssignSelected(): void {
    const order = this.selected(); if (!this.canManage() || !order) return;
    this.saving.set(true);
    this.#service.autoAssign(this.businessId, order.id).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: r => {
        if (r.status === false) return this.#alerts.displayError(r.msg ?? 'No se pudo asignar automaticamente.');
        const result = r.value ?? r.data;
        const updated = (result?.order ?? result) as DeliveryOrder;
        this.selected.set({ ...order, ...updated, pickupPin: result?.pickupPin ?? order.pickupPin });
        this.#alerts.displaySuccess('Asignacion automatica iniciada.');
        this.loadOrders();
      },
      error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)),
    });
  }
  createOrder(): void {
    if (!this.canManage() || !this.form.clientUserId || !this.form.deliveryAddress.trim()) return;
    this.saving.set(true); this.#service.createOrder(this.businessId, this.cleanRequest()).pipe(finalize(() => this.saving.set(false))).subscribe({ next: r => { if (r.status === false) return this.#alerts.displayError(r.msg ?? 'No se pudo crear el pedido.'); this.#alerts.displaySuccess(r.msg ?? 'Pedido creado.'); this.resetForm(); this.loadOrders(1); }, error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)) });
  }
  assign(): void {
    const order = this.selected(); if (!this.canManage() || !order || !this.selectedDeliveryProfileId) return;
    this.saving.set(true); this.#service.assignDelivery(this.businessId, order.id, this.selectedDeliveryProfileId).pipe(finalize(() => this.saving.set(false))).subscribe({ next: r => { if (r.status === false) return this.#alerts.displayError(r.msg ?? 'No se pudo asignar.'); const result = r.value ?? r.data; this.selected.set({ ...order, ...(result?.order ?? {}), deliveryProfileId: this.selectedDeliveryProfileId, conversationId: result?.conversationId ?? order.conversationId, pickupPin: result?.pickupPin ?? order.pickupPin, status: result?.order?.status ?? 'Assigned' }); this.#alerts.displaySuccess('Domiciliario asignado.'); this.loadOrders(); this.loadAvailable(); }, error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)) });
  }
  updateStatus(status: string, confirm = true): void {
    const order = this.selected(); if (!this.canManage() || !order) return;
    if (confirm && !window.confirm(`Cambiar estado a ${this.statusLabel(status)}.`)) return;
    this.saving.set(true);
    this.#service.updateOrderStatus(this.businessId, order.id, status, this.statusNotes.trim()).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: r => { if (r.status === false) return this.#alerts.displayError(r.msg ?? 'No se pudo actualizar el estado.'); this.selected.set((r.value ?? r.data ?? { ...order, status }) as DeliveryOrder); this.#alerts.displaySuccess('Estado del pedido actualizado.'); this.loadOrders(); },
      error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)),
    });
  }
  businessDecision(approved: boolean): void {
    const order = this.selected(); if (!this.canManage() || !order) return;
    this.updateStatus(approved ? 'business_accepted' : 'rejected_by_business');
  }
  saveSettlementAccount(): void {
    if (!this.canManage() || !this.settlementForm.bank.trim() || !this.settlementForm.accountNumber.trim() || !this.settlementForm.accountHolder.trim() || !this.settlementForm.documentNumber.trim()) return;
    this.saving.set(true);
    this.#service.saveBusinessSettlementAccount(this.businessId, this.cleanSettlementAccount()).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: r => { if (r.status === false) return this.#alerts.displayError(r.msg ?? 'No se pudo guardar la cuenta.'); const account = (r.value ?? r.data ?? this.settlementForm) as BusinessSettlementAccount; this.patchSettlementForm(account); this.availability.update(value => ({ ...(value ?? {}), settlementAccount: account })); this.#alerts.displaySuccess(r.msg ?? 'Cuenta de liquidacion guardada.'); },
      error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)),
    });
  }
  confirmPickup(): void {
    const order = this.selected(); const pin = this.pickupPin.trim(); if (!this.canManage() || !order || !this.isDelivery(order) || !/^\d{6}$/.test(pin)) return;
    this.saving.set(true); this.#service.confirmPickupPin(this.businessId, order.id, pin).pipe(finalize(() => this.saving.set(false))).subscribe({ next: r => { if (r.status === false) return this.#alerts.displayError(r.msg ?? 'PIN incorrecto.'); this.selected.set((r.value ?? r.data ?? { ...order, status: 'PickedUp' }) as DeliveryOrder); this.pickupPin = ''; this.#alerts.displaySuccess('Recogida confirmada.'); this.loadOrders(); }, error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)) });
  }
  confirmHandover(): void {
    const order = this.selected();
    if (!this.canManage() || !order || !this.isPickup(order)) return;
    const request = this.handoverMode === 'pin'
      ? { pin: this.handoverPin.trim() }
      : { ciervoCode: this.handoverCiervoCode.trim() };
    if (this.handoverMode === 'pin' && !/^\d{4,8}$/.test(request.pin ?? '')) return;
    if (this.handoverMode === 'code' && !request.ciervoCode) return;
    this.saving.set(true);
    this.#service.handover(this.businessId, order.id, request).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: r => {
        if (r.status === false) return this.#alerts.displayError(r.msg ?? 'No se pudo confirmar la entrega.');
        this.selected.set((r.value ?? r.data ?? { ...order, status: 'delivered' }) as DeliveryOrder);
        this.handoverPin = ''; this.handoverCiervoCode = '';
        this.#alerts.displaySuccess('Entrega en mostrador confirmada.');
        this.loadOrders();
      },
      error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)),
    });
  }
  advancePickupStatus(status: 'preparing' | 'ready_for_pickup'): void {
    const order = this.selected();
    if (!this.canManage() || !order || !this.isPickup(order)) return;
    this.updateStatus(status, false);
  }
  setFulfillmentFilter(value: '' | FulfillmentType): void {
    this.filters.fulfillment = value;
    this.applyFulfillmentFilter();
  }
  applyFulfillmentFilter(): void {
    const type = this.filters.fulfillment;
    const items = this.allOrders();
    this.orders.set(type ? items.filter(order => this.fulfillmentType(order) === type) : items);
  }
  rateSelected(): void {
    const order = this.selected(); if (!order) return;
    this.saving.set(true);
    this.#service.rateOrder(order.id, Number(this.rating), this.ratingComment.trim() || undefined).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: r => { if (r.status === false) return this.#alerts.displayError(r.msg ?? 'No se pudo calificar.'); this.advancedResult.set(r.value ?? r.data ?? r); this.#alerts.displaySuccess(r.msg ?? 'Calificacion registrada.'); },
      error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)),
    });
  }
  loadTracking(): void {
    const order = this.selected(); if (!order) return;
    this.detailLoading.set(true);
    this.#service.orderTracking(order.id).pipe(finalize(() => this.detailLoading.set(false))).subscribe({
      next: r => { if (r.status === false) return this.#alerts.displayError(r.msg ?? 'No se pudo cargar tracking.'); this.advancedResult.set(r.value ?? r.data ?? r); },
      error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)),
    });
  }
  loadMyRatings(): void {
    this.detailLoading.set(true);
    this.#service.myRatings().pipe(finalize(() => this.detailLoading.set(false))).subscribe({
      next: r => { if (r.status === false) return this.#alerts.displayError(r.msg ?? 'No se pudieron cargar ratings.'); this.advancedResult.set(r.value ?? r.data ?? r); },
      error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)),
    });
  }
  loadMyPerformance(): void {
    this.detailLoading.set(true);
    this.#service.myPerformance().pipe(finalize(() => this.detailLoading.set(false))).subscribe({
      next: r => { if (r.status === false) return this.#alerts.displayError(r.msg ?? 'No se pudo cargar performance.'); this.advancedResult.set(r.value ?? r.data ?? r); },
      error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)),
    });
  }
  openChat(): void {
    const conversationId = this.selected()?.conversationId;
    if (!conversationId) return;
    if (this.#session.isBusinessStaff()) {
      this.#router.navigate(['/staff/chat'], { queryParams: { conversationId } });
      return;
    }
    this.#router.navigate(['/owner/businesses', this.businessId, 'chat'], { queryParams: { conversationId } });
  }
  profileId(item: DeliveryProfile): number | null { return Number(item.deliveryProfileId ?? item.id) || null; }
  profileName(item: DeliveryProfile): string { return String(item.fullName ?? item.name ?? `Perfil ${this.profileId(item) ?? '-'}`); }
  statusLabel(status?: string | null): string {
    return ({
      PendingAssignment: 'Pendiente de asignacion',
      PendingBusinessApproval: 'Pendiente aprobacion negocio',
      RejectedByBusiness: 'Rechazado por negocio',
      PendingCourierAcceptance: 'Buscando domiciliario',
      CourierAssigned: 'Domiciliario asignado',
      AcceptedByCourier: 'Aceptado por domiciliario',
      CourierNotFound: 'Sin domiciliario',
      pending_business_approval: 'Pendiente aprobacion negocio',
      rejected_by_business: 'Rechazado por negocio',
      pending_courier_acceptance: 'Buscando domiciliario',
      courier_assigned: 'Domiciliario asignado',
      accepted_by_courier: 'Aceptado por domiciliario',
      courier_not_found: 'Sin domiciliario',
      Assigned: 'Asignado',
      Accepted: 'Aceptado',
      ArrivedAtBusiness: 'En el negocio',
      PickedUp: 'Recogido',
      OnTheWay: 'En camino',
      ArrivedAtCustomer: 'En destino',
      Delivered: 'Entregado',
      Cancelled: 'Cancelado',
      pending: 'Pendiente',
      accepted: 'Aceptado',
      business_accepted: 'Aceptado por negocio',
      preparing: 'En preparacion',
      arrived_at_business: 'En el negocio',
      on_the_way: 'En camino',
      arrived_at_customer: 'En destino',
      ready_for_pickup: 'Listo para recoger',
      assigned: 'Asignado',
      picked_up: 'Recogido',
      delivered: 'Entregado',
      cancelled: 'Cancelado',
      rejected: 'Rechazado',
    } as Record<string, string>)[String(status ?? '')] ?? String(status ?? '-');
  }
  itemLabel(item: Record<string, unknown>): string { return String(item['productName'] ?? item['name'] ?? item['productId'] ?? 'Producto'); }
  itemQty(item: Record<string, unknown>): number { return Number(item['quantity'] ?? 1); }
  itemUnitPrice(item: Record<string, unknown>): number { return Number(item['unitPrice'] ?? item['price'] ?? 0); }
  itemTotalPrice(item: Record<string, unknown>): number { return Number(item['totalPrice'] ?? item['total'] ?? this.itemUnitPrice(item) * this.itemQty(item)); }
  phone(order: DeliveryOrder): string { return String(order.customerPhone ?? order.clientPhone ?? order.phone ?? '-'); }
  money(order: DeliveryOrder, ...keys: string[]): number { for (const key of keys) { const value = order[key]; if (value !== undefined && value !== null && value !== '') return Number(value); } return 0; }
  productSubtotal(order: DeliveryOrder): number { return this.money(order, 'productSubtotal', 'subtotalAmount', 'productsAmount', 'productAmount'); }
  fulfillmentType(order: DeliveryOrder): FulfillmentType {
    const raw = String(order.fulfillmentType ?? order['fulfillmentType'] ?? 'delivery').toLowerCase();
    return raw === 'pickup' ? 'pickup' : 'delivery';
  }
  isPickup(order: DeliveryOrder): boolean { return this.fulfillmentType(order) === 'pickup'; }
  isDelivery(order: DeliveryOrder): boolean { return this.fulfillmentType(order) === 'delivery'; }
  fulfillmentLabel(order: DeliveryOrder): string { return this.isPickup(order) ? 'Retiro' : 'Delivery'; }
  fulfillmentIcon(order: DeliveryOrder): string { return this.isPickup(order) ? '🏪' : '🛵'; }
  customerCode(order: DeliveryOrder): string { return String(order.customerCiervoCode ?? order['customerCiervoCode'] ?? '-'); }
  paymentStatusLabel(order: DeliveryOrder): string { return String(order.paymentStatus ?? order['paymentStatus'] ?? '-'); }
  isPickupAccepted(status?: string | null): boolean {
    return ['accepted', 'business_accepted', 'Accepted'].includes(String(status ?? ''));
  }
  isPickupPreparing(status?: string | null): boolean { return ['preparing', 'Preparing'].includes(String(status ?? '')); }
  isPickupReady(status?: string | null): boolean { return ['ready_for_pickup', 'ReadyForPickup'].includes(String(status ?? '')); }
  canConfirmHandover(order: DeliveryOrder): boolean { return this.isPickup(order) && this.isPickupReady(order.status); }
  settlementMoney(item: BusinessDeliverySettlement, ...keys: string[]): number { for (const key of keys) { const value = item[key]; if (value !== undefined && value !== null && value !== '') return Number(value); } return 0; }
  currencyCode(value?: string | null): string { return value || 'COP'; }
  isBusinessApproval(status?: string | null): boolean { return ['pending_business_approval', 'PendingBusinessApproval', 'pending'].includes(String(status ?? '')); }
  isCourierSearch(status?: string | null): boolean { return ['pending_courier_acceptance', 'PendingCourierAcceptance'].includes(String(status ?? '')); }
  hasCourier(status?: string | null): boolean { return ['courier_assigned', 'CourierAssigned', 'accepted_by_courier', 'AcceptedByCourier', 'Assigned', 'Accepted', 'assigned'].includes(String(status ?? '')); }
  courierLabel(order: DeliveryOrder): string { return String(order.courierName ?? order.deliveryName ?? order.deliveryProfileId ?? '-'); }
  accountVerification(): string { const account = this.availability()?.settlementAccount; return String(account?.verificationStatus ?? account?.status ?? 'Pendiente'); }
  availabilityCount(): number | null {
    const value = this.availability();
    const count = value?.availableCouriers ?? value?.['eligibleCouriers'] ?? value?.['availableDeliveryProfiles'];
    return count === undefined || count === null || count === '' ? null : Number(count);
  }
  canView(): boolean { return !this.#session.isBusinessStaff() || ['orders.view', 'delivery.view', 'products.view'].some(permission => this.#session.hasPermission(permission)); }
  canManage(): boolean { return !this.#session.isBusinessStaff() || ['orders.manage', 'delivery.manage', 'products.edit'].some(permission => this.#session.hasPermission(permission)); }
  setStatusFilter(status: string): void { this.filters.status = status; this.loadOrders(1); }
  isReadOnlyStatus(status?: string | null): boolean { return ['delivered', 'cancelled', 'rejected'].includes(String(status ?? '').toLowerCase()); }
  private cleanRequest(): CreateDeliveryOrderRequest { const optionalText = (value: string | null | undefined) => value?.trim() || null; return { ...this.form, clientUserId: Number(this.form.clientUserId), deliveryAddress: this.form.deliveryAddress.trim(), reference: optionalText(this.form.reference), pickupAddress: optionalText(this.form.pickupAddress), notes: optionalText(this.form.notes), totalAmount: this.form.totalAmount === null ? null : Number(this.form.totalAmount), latitude: this.form.latitude === null ? null : Number(this.form.latitude), longitude: this.form.longitude === null ? null : Number(this.form.longitude) }; }
  private cleanSettlementAccount(): BusinessSettlementAccountRequest { return { bank: this.settlementForm.bank.trim(), accountType: this.settlementForm.accountType.trim(), accountNumber: this.settlementForm.accountNumber.trim(), accountHolder: this.settlementForm.accountHolder.trim(), documentNumber: this.settlementForm.documentNumber.trim() }; }
  private patchSettlementForm(account: BusinessSettlementAccount): void {
    this.settlementForm = {
      bank: String(account.bank ?? account.bankName ?? ''),
      accountType: String(account.accountType ?? ''),
      accountNumber: String(account.accountNumber ?? ''),
      accountHolder: String(account.accountHolder ?? account.holderName ?? ''),
      documentNumber: String(account.documentNumber ?? account.nit ?? ''),
    };
  }
  private resetForm(): void { this.form = { clientUserId: 0, reference: '', pickupAddress: '', deliveryAddress: '', notes: '', totalAmount: null, latitude: null, longitude: null }; }
}
