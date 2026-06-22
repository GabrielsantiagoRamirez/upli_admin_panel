import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminDeliveryService } from '../../../core/admin-api/admin-delivery.service';
import { CreateDeliveryOrderRequest, DeliveryOrder, DeliveryProfile } from '../../../core/admin-api/admin-delivery.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { AlertService } from '../../../services/alert.service';

@Component({ selector: 'app-business-delivery', standalone: true, imports: [CommonModule, FormsModule], templateUrl: './business-delivery.component.html', styleUrl: './business-delivery.component.scss' })
export class BusinessDeliveryComponent implements OnInit {
  #service = inject(AdminDeliveryService); #errors = inject(ApiErrorService); #context = inject(BusinessContextService);
  #session = inject(AdminSessionService); #route = inject(ActivatedRoute); #router = inject(Router); #alerts = inject(AlertService);
  orders = signal<DeliveryOrder[]>([]); available = signal<DeliveryProfile[]>([]); selected = signal<DeliveryOrder | null>(null);
  advancedResult = signal<unknown>(null);
  loading = signal(false); detailLoading = signal(false); saving = signal(false); error = signal('');
  page = signal(1); totalPages = signal(1); businessId = ''; selectedDeliveryProfileId: number | null = null; pickupPin = '';
  rating = 5; ratingComment = '';
  form: CreateDeliveryOrderRequest = { clientUserId: 0, reference: '', pickupAddress: '', deliveryAddress: '', notes: '', totalAmount: null, latitude: null, longitude: null };

  ngOnInit(): void {
    this.businessId = this.#route.snapshot.paramMap.get('businessId') ?? this.#context.activeBusinessId() ?? this.#session.getBusinessId();
    if (!this.businessId) { this.error.set('Selecciona un negocio para consultar domicilios.'); return; }
    this.#context.setSelectedBusinessId(this.businessId); this.loadOrders(); this.loadAvailable();
  }
  loadOrders(page = this.page()): void {
    this.loading.set(true); this.error.set('');
    this.#service.getOrders(this.businessId, page).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: r => { if (r.status === false) return this.error.set(r.msg ?? r.message ?? 'No se pudieron cargar los pedidos.'); const value = r.value ?? r.data; const items = Array.isArray(value) ? value : value?.items ?? []; this.orders.set(items); this.page.set(Array.isArray(value) ? page : value?.page ?? page); this.totalPages.set(Array.isArray(value) ? 1 : value?.totalPages ?? 1); },
      error: e => this.error.set(this.#errors.getErrorMessage(e)),
    });
  }
  loadAvailable(): void { this.#service.getAvailable(this.businessId).subscribe({ next: r => { if (r.status !== false) this.available.set((r.value ?? r.data ?? []) as DeliveryProfile[]); }, error: () => this.available.set([]) }); }
  selectOrder(order: DeliveryOrder): void {
    this.detailLoading.set(true); this.selectedDeliveryProfileId = order.deliveryProfileId ?? null; this.pickupPin = '';
    this.#service.getOrder(this.businessId, order.id).pipe(finalize(() => this.detailLoading.set(false))).subscribe({ next: r => { if (r.status === false) return this.#alerts.displayError(r.msg ?? 'No se pudo cargar el pedido.'); this.selected.set((r.value ?? r.data ?? order) as DeliveryOrder); }, error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)) });
  }
  createOrder(): void {
    if (!this.form.clientUserId || !this.form.deliveryAddress.trim()) return;
    this.saving.set(true); this.#service.createOrder(this.businessId, this.cleanRequest()).pipe(finalize(() => this.saving.set(false))).subscribe({ next: r => { if (r.status === false) return this.#alerts.displayError(r.msg ?? 'No se pudo crear el pedido.'); this.#alerts.displaySuccess(r.msg ?? 'Pedido creado.'); this.resetForm(); this.loadOrders(1); }, error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)) });
  }
  assign(): void {
    const order = this.selected(); if (!order || !this.selectedDeliveryProfileId) return;
    this.saving.set(true); this.#service.assignDelivery(this.businessId, order.id, this.selectedDeliveryProfileId).pipe(finalize(() => this.saving.set(false))).subscribe({ next: r => { if (r.status === false) return this.#alerts.displayError(r.msg ?? 'No se pudo asignar.'); const result = r.value ?? r.data; this.selected.set({ ...order, ...(result?.order ?? {}), deliveryProfileId: this.selectedDeliveryProfileId, conversationId: result?.conversationId ?? order.conversationId, pickupPin: result?.pickupPin ?? order.pickupPin, status: result?.order?.status ?? 'Assigned' }); this.#alerts.displaySuccess('Domiciliario asignado.'); this.loadOrders(); this.loadAvailable(); }, error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)) });
  }
  confirmPickup(): void {
    const order = this.selected(); const pin = this.pickupPin.trim(); if (!order || !/^\d{6}$/.test(pin)) return;
    this.saving.set(true); this.#service.confirmPickupPin(this.businessId, order.id, pin).pipe(finalize(() => this.saving.set(false))).subscribe({ next: r => { if (r.status === false) return this.#alerts.displayError(r.msg ?? 'PIN incorrecto.'); this.selected.set((r.value ?? r.data ?? { ...order, status: 'PickedUp' }) as DeliveryOrder); this.pickupPin = ''; this.#alerts.displaySuccess('Recogida confirmada.'); this.loadOrders(); }, error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)) });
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
  openChat(): void { const conversationId = this.selected()?.conversationId; if (conversationId) this.#router.navigate(['/owner/businesses', this.businessId, 'chat'], { queryParams: { conversationId } }); }
  profileId(item: DeliveryProfile): number | null { return Number(item.deliveryProfileId ?? item.id) || null; }
  profileName(item: DeliveryProfile): string { return String(item.fullName ?? item.name ?? `Perfil ${this.profileId(item) ?? '-'}`); }
  statusLabel(status?: string | null): string {
    return ({
      PendingAssignment: 'Pendiente de asignacion',
      Assigned: 'Asignado',
      Accepted: 'Aceptado',
      ArrivedAtBusiness: 'En el negocio',
      PickedUp: 'Recogido',
      OnTheWay: 'En camino',
      ArrivedAtCustomer: 'En destino',
      Delivered: 'Entregado',
      Cancelled: 'Cancelado',
    } as Record<string, string>)[String(status ?? '')] ?? String(status ?? '-');
  }
  private cleanRequest(): CreateDeliveryOrderRequest { const optionalText = (value: string | null | undefined) => value?.trim() || null; return { ...this.form, clientUserId: Number(this.form.clientUserId), deliveryAddress: this.form.deliveryAddress.trim(), reference: optionalText(this.form.reference), pickupAddress: optionalText(this.form.pickupAddress), notes: optionalText(this.form.notes), totalAmount: this.form.totalAmount === null ? null : Number(this.form.totalAmount), latitude: this.form.latitude === null ? null : Number(this.form.latitude), longitude: this.form.longitude === null ? null : Number(this.form.longitude) }; }
  private resetForm(): void { this.form = { clientUserId: 0, reference: '', pickupAddress: '', deliveryAddress: '', notes: '', totalAmount: null, latitude: null, longitude: null }; }
}
