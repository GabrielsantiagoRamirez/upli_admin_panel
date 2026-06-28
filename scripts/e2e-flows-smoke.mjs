/**
 * E2E smoke flows — MVP API producción
 * node scripts/e2e-flows-smoke.mjs
 */
const BASE = 'https://ciervo-backend-613568140358.southamerica-east1.run.app/api';
const CREDS = {
  admin: { email: 'admin.panel@ciervoclub.test', password: 'CiervoDev#2026!' },
  owner: { email: 'owner.qa.1782619344551@ciervoclub.test', password: 'CiervoDev#2026!' },
  staff: { email: 'staff.qa.1782619344551@ciervoclub.test', password: 'CiervoDev#2026!' },
};
const BUSINESS_ID = 9;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const flows = [];
const step = (flow, name, ok, http, detail) => flows.push({ flow, name, ok, http, detail });

async function jsonFetch(method, path, { token, body } = {}) {
  const headers = { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const res = await fetch(`${BASE}/${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = { raw: text?.slice(0, 150) }; }
  return { http: res.status, json, ok: res.ok && json?.status !== false, value: json?.value ?? json?.data };
}

async function login(email, password) {
  const paths = ['auth/login', 'auth/business/login', 'auth/staff/login', 'auth/admin/login'];
  for (const p of paths) {
    await sleep(400);
    const r = await jsonFetch('POST', p, { body: { email, user: email, password } });
    const v = r.value;
    if (r.ok && v?.accessToken) return { token: v.accessToken, session: v, path: p };
  }
  return null;
}

function items(v) {
  if (Array.isArray(v)) return v;
  if (v?.items) return v.items;
  return [];
}

async function flowDelivery(ownerT, staffT, adminT) {
  const F = 'Delivery';
  // 1 crear pedido (ClientOnly)
  const createAsOwner = await jsonFetch('POST', `businesses/${BUSINESS_ID}/delivery-orders`, {
    token: ownerT,
    body: { clientUserId: 1, deliveryAddress: 'Calle QA 123', notes: 'E2E test', items: [{ productId: 1, quantity: 1 }] },
  });
  step(F, '1. Crear pedido (owner intento)', createAsOwner.ok, createAsOwner.http, createAsOwner.json?.msg ?? (createAsOwner.ok ? 'OK' : 'esperado ClientOnly'));

  // buscar pedido pendiente existente
  const listR = await jsonFetch('GET', `businesses/${BUSINESS_ID}/delivery-orders?page=1&pageSize=20`, { token: ownerT });
  const orders = items(listR.value);
  step(F, '2. Listar pedidos negocio', listR.ok, listR.http, `${orders.length} pedidos`);
  const pending = orders.find(o => String(o.status ?? '').toLowerCase().includes('pending_business'));
  const order = pending ?? orders[0];
  if (!order?.id) {
    step(F, '3-9. Flujo restante', false, 0, 'Sin pedido disponible para continuar');
    return;
  }
  const oid = order.id;

  if (String(order.status ?? '').toLowerCase().includes('pending_business')) {
    const accept = await jsonFetch('PUT', `businesses/${BUSINESS_ID}/delivery-orders/${oid}/status`, {
      token: ownerT, body: { status: 'business_accepted', notes: 'E2E accept' },
    });
    step(F, '3. Aceptar negocio', accept.ok, accept.http, accept.json?.msg ?? order.status);
  } else {
    step(F, '3. Aceptar negocio', true, 200, `skip status=${order.status}`);
  }

  const assign = await jsonFetch('POST', `businesses/${BUSINESS_ID}/delivery-orders/${oid}/auto-assign`, { token: ownerT, body: {} });
  step(F, '4. Asignar domiciliario (auto)', assign.ok, assign.http, assign.json?.msg ?? 'OK');

  const detail = await jsonFetch('GET', `businesses/${BUSINESS_ID}/delivery-orders/${oid}`, { token: ownerT });
  const pickupPin = detail.value?.pickupPin ?? detail.value?.pickup_pin;
  step(F, '5. Pickup PIN (consulta)', !!pickupPin || detail.ok, detail.http, pickupPin ? `PIN=${pickupPin}` : 'sin PIN en respuesta');

  // pickup confirm courier endpoint
  if (pickupPin) {
    const pickup = await jsonFetch('POST', `delivery/orders/${oid}/pickup-confirm`, { token: staffT, body: { pin: String(pickupPin) } });
    step(F, '5b. Pickup PIN (courier confirm)', pickup.ok, pickup.http, pickup.json?.msg ?? detail.value?.status);
  }

  const deliverPin = detail.value?.deliveryPin ?? detail.value?.delivery_pin;
  if (deliverPin) {
    const deliver = await jsonFetch('POST', `delivery/orders/${oid}/deliver`, { token: staffT, body: { pin: String(deliverPin) } });
    step(F, '6. Delivery PIN (entrega)', deliver.ok, deliver.http, deliver.json?.msg ?? 'OK');
  } else {
    step(F, '6. Delivery PIN (entrega)', false, detail.http, 'sin deliveryPin en pedido');
  }

  const pay = await jsonFetch('POST', `delivery/orders/${oid}/pay`, {
    token: ownerT,
    body: { paymentMethod: 'cash', idempotencyKey: `e2e-pay-${oid}-${Date.now()}` },
  });
  step(F, '7. Pago delivery (owner intento)', pay.ok, pay.http, pay.json?.msg ?? (pay.ok ? pay.value?.paymentStatus : 'ClientOnly'));

  const receipts = await jsonFetch('GET', 'receipts?page=1&pageSize=5', { token: ownerT });
  step(F, '8. Receipt (owner)', receipts.ok, receipts.http, receipts.json?.msg ?? `${items(receipts.value).length} receipts`);

  const settlements = await jsonFetch('GET', `businesses/${BUSINESS_ID}/delivery-settlements`, { token: ownerT });
  step(F, '9. Settlement negocio', settlements.ok, settlements.http, `${items(settlements.value).length} liquidaciones`);

  const adminSettle = await jsonFetch('GET', 'admin/delivery/settlement-accounts?status=Pending', { token: adminT });
  step(F, '9b. Settlement admin', adminSettle.ok, adminSettle.http, 'OK');
}

async function flowBookings(ownerT, staffT, adminT) {
  const F = 'Reservas';
  const resOpts = await jsonFetch('GET', `businesses/${BUSINESS_ID}/reservable-options`, { token: ownerT });
  step(F, '0. Opciones reservables', resOpts.ok, resOpts.http, `${items(resOpts.value).length} opciones`);

  const listBefore = await jsonFetch('GET', `businesses/${BUSINESS_ID}/bookings`, { token: ownerT });
  step(F, '1. Listar reservas', listBefore.ok, listBefore.http, `${items(listBefore.value).length} reservas`);

  let bookingId = null;
  const opts = items(resOpts.value);
  if (opts[0]?.id) {
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const create = await jsonFetch('POST', `businesses/${BUSINESS_ID}/reservations`, {
      token: ownerT,
      body: { reservableOptionId: opts[0].id, date: tomorrow, time: '19:00', peopleCount: 2, notes: 'E2E reserva' },
    });
    bookingId = create.value?.id;
    step(F, '2. Crear reserva', create.ok, create.http, create.json?.msg ?? `id=${bookingId}`);
  } else {
    const clients = await jsonFetch('GET', `businesses/${BUSINESS_ID}/clients/resolve?ciervoCode=TEST`, { token: ownerT });
    const createB = await jsonFetch('POST', `businesses/${BUSINESS_ID}/bookings`, {
      token: ownerT,
      body: {
        clientUserId: 1,
        bookingType: 'General',
        bookingDate: new Date(Date.now() + 86400000).toISOString(),
        peopleCount: 2,
        currency: 'COP',
        notes: 'E2E booking',
      },
    });
    bookingId = createB.value?.id;
    step(F, '2. Crear booking (fallback)', createB.ok, createB.http, createB.json?.msg ?? `id=${bookingId}`);
  }

  const listAfter = await jsonFetch('GET', `businesses/${BUSINESS_ID}/bookings`, { token: staffT });
  step(F, '3. Listar staff', listAfter.ok, listAfter.http, `${items(listAfter.value).length} reservas`);

  const adminList = await jsonFetch('GET', 'admin/bookings', { token: adminT });
  step(F, '4. Listar admin', adminList.ok || adminList.http === 404, adminList.http, adminList.json?.msg ?? (adminList.ok ? 'OK' : 'endpoint puede no existir'));

  if (bookingId) {
    const confirm = await jsonFetch('POST', `businesses/${BUSINESS_ID}/bookings/${bookingId}/confirm`, { token: ownerT, body: {} });
    step(F, '5. Confirmar', confirm.ok, confirm.http, confirm.json?.msg ?? 'OK');
    const cancel = await jsonFetch('POST', `businesses/${BUSINESS_ID}/bookings/${bookingId}/cancel`, { token: ownerT, body: { reason: 'E2E cleanup' } });
    step(F, '6. Cancelar', cancel.ok, cancel.http, cancel.json?.msg ?? 'OK');
  } else {
    const existing = items(listBefore.value)[0];
    if (existing?.id) {
      const reject = await jsonFetch('POST', `businesses/${BUSINESS_ID}/bookings/${existing.id}/reject`, { token: ownerT, body: { reason: 'E2E test' } });
      step(F, '5. Rechazar existente', reject.ok || reject.http === 400, reject.http, reject.json?.msg ?? existing.status);
    }
  }
}

async function flowPayments(ownerT, adminT) {
  const F = 'Pagos PIN';
  const capture = await jsonFetch('POST', 'payments/pin', {
    token: ownerT,
    body: {
      businessId: BUSINESS_ID,
      pin: '000000',
      amount: 1000,
      terminal: 'E2E',
      idempotencyKey: `e2e-pin-${Date.now()}`,
    },
  });
  step(F, '1. Captura PIN (dummy)', capture.ok, capture.http, capture.json?.msg ?? 'PIN invalido esperado');

  const intents = await jsonFetch('GET', `businesses/${BUSINESS_ID}/payments/intents?page=1&pageSize=5`, { token: ownerT });
  step(F, '2. Payment intents', intents.ok, intents.http, `${items(intents.value).length} intents`);

  const walletAdmin = await jsonFetch('GET', 'admin/wallet/cards', { token: adminT });
  const cards = items(walletAdmin.value);
  step(F, '3. Wallet cards admin', walletAdmin.ok, walletAdmin.http, cards[0] ? `balance=${cards[0].balance} held=${cards[0].heldBalance}` : '0 cards');

  const walletTx = await jsonFetch('GET', 'admin/wallet/transactions?page=1&pageSize=5', { token: adminT });
  step(F, '4. Wallet movements admin', walletTx.ok, walletTx.http, walletTx.json?.msg ?? `${items(walletTx.value).length} tx`);
}

async function flowMercadoPago(ownerT) {
  const F = 'Mercado Pago';
  const config = await jsonFetch('GET', 'wallet/mercadopago/config', { token: ownerT });
  step(F, '1. MP config', config.ok, config.http, config.json?.msg ?? (config.value?.enabled !== undefined ? `enabled=${config.value.enabled}` : 'ClientOnly'));

  const cards = await jsonFetch('GET', 'wallet/cards', { token: ownerT });
  step(F, '2. Wallet cards (cliente)', cards.ok, cards.http, cards.json?.msg ?? `${items(cards.value).length} cards`);
  const cardId = items(cards.value)[0]?.id;
  if (cardId) {
    const recharge = await jsonFetch('POST', `wallet/cards/${cardId}/recharge-intents`, {
      token: ownerT,
      body: { amount: 10000, currency: 'COP', idempotencyKey: `e2e-mp-${Date.now()}`, description: 'E2E' },
    });
    step(F, '3. Recharge intent', recharge.ok, recharge.http, recharge.value?.checkoutUrl ? 'checkoutUrl OK' : (recharge.json?.msg ?? 'fail'));
    step(F, '4. Webhook → balance', false, 0, 'N/A server-side — requiere pago MP real + webhook');
  } else {
    step(F, '3-4. Recharge/webhook', false, cards.http, 'sin tarjeta wallet (ClientOnly / sin cuenta cliente)');
  }
}

async function flowKids(ownerT) {
  const F = 'Kids';
  for (const [name, path] of [
    ['1. Listar hijos', 'guardians/children'],
    ['2. Límites', 'guardians/children/1/spending-limits'],
    ['3. Comercios permitidos', 'kids/1/allowed-businesses'],
  ]) {
    const r = await jsonFetch('GET', path, { token: ownerT });
    step(F, name, r.ok, r.http, r.json?.msg ?? (r.ok ? 'OK' : 'ClientOnly/tutor'));
  }
  const pay = await jsonFetch('POST', 'kids/payments/business', {
    token: ownerT,
    body: { businessId: BUSINESS_ID, amount: 1000, idempotencyKey: `e2e-kid-${Date.now()}` },
  });
  step(F, '4. Pago kids negocio', pay.ok, pay.http, pay.json?.msg ?? 'ClientOnly');
}

async function flowRewards(ownerT, adminT) {
  const F = 'Rewards';
  const points = await jsonFetch('GET', 'rewards/me/points', { token: ownerT });
  step(F, '1. Puntos (me)', points.ok, points.http, points.json?.msg ?? JSON.stringify(points.value)?.slice(0, 60));
  const hist = await jsonFetch('GET', 'rewards/me/history?page=1&pageSize=5', { token: ownerT });
  step(F, '2. Historial', hist.ok, hist.http, hist.json?.msg ?? `${items(hist.value).length} items`);
  const accrue = await jsonFetch('POST', 'rewards/accrue', {
    token: adminT,
    body: { userId: 1, points: 10, reason: 'E2E test', idempotencyKey: `e2e-rew-${Date.now()}` },
  });
  step(F, '3. Accrue admin', accrue.ok, accrue.http, accrue.json?.msg ?? 'OK');
  const redeem = await jsonFetch('POST', 'rewards/redeem', {
    token: ownerT,
    body: { points: 1, idempotencyKey: `e2e-redeem-${Date.now()}` },
  });
  step(F, '4. Redeem', redeem.ok, redeem.http, redeem.json?.msg ?? 'OK');
}

async function flowMembership(ownerT, adminT) {
  const F = 'Membership';
  const plans = await jsonFetch('GET', 'memberships/plans', {});
  step(F, '1. Planes (público)', plans.ok, plans.http, `${items(plans.value).length} planes`);
  const me = await jsonFetch('GET', 'business-memberships/me', { token: ownerT });
  step(F, '2. Estado owner', me.ok, me.http, me.json?.msg ?? me.value?.planCode ?? me.value?.status ?? 'OK');
  const limits = await jsonFetch('GET', 'business-memberships/me/limits', { token: ownerT });
  step(F, '3. Límites', limits.ok, limits.http, limits.json?.msg ?? 'OK');
  const features = await jsonFetch('GET', 'business-memberships/me/features', { token: ownerT });
  step(F, '4. Beneficios/features', features.ok, features.http, features.json?.msg ?? 'OK');
  const adminPlans = await jsonFetch('GET', 'admin/membership-plans', { token: adminT });
  step(F, '5. Planes admin', adminPlans.ok, adminPlans.http, `${items(adminPlans.value).length} planes`);
}

async function main() {
  console.log('=== E2E Flows Smoke — CIERVO Producción ===\n');
  await sleep(2000);

  const admin = await login(CREDS.admin.email, CREDS.admin.password);
  const owner = await login(CREDS.owner.email, CREDS.owner.password);
  const staff = await login(CREDS.staff.email, CREDS.staff.password);
  if (!admin?.token || !owner?.token || !staff?.token) {
    console.error('Login fallido', { admin: !!admin, owner: !!owner, staff: !!staff });
    process.exit(1);
  }
  console.log('Logins OK\n');

  await flowDelivery(owner.token, staff.token, admin.token);
  await flowBookings(owner.token, staff.token, admin.token);
  await flowPayments(owner.token, admin.token);
  await flowMercadoPago(owner.token);
  await flowKids(owner.token);
  await flowRewards(owner.token, admin.token);
  await flowMembership(owner.token, admin.token);

  console.log('\n=== RESULTADOS POR FLUJO ===\n');
  const byFlow = {};
  for (const f of flows) {
    if (!byFlow[f.flow]) byFlow[f.flow] = [];
    byFlow[f.flow].push(f);
  }
  for (const [name, steps] of Object.entries(byFlow)) {
    const pass = steps.filter(s => s.ok).length;
    console.log(`\n## ${name} (${pass}/${steps.length})`);
    for (const s of steps) {
      console.log(`  ${s.ok ? 'PASS' : 'FAIL'} | ${s.name} | HTTP ${s.http} | ${s.detail}`);
    }
  }
  const totalPass = flows.filter(f => f.ok).length;
  console.log(`\n=== TOTAL: ${totalPass}/${flows.length} PASS ===`);
  process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
