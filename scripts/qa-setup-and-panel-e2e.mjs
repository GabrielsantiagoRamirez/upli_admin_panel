/**
 * QA Setup + Panel E2E (producción)
 * node scripts/qa-setup-and-panel-e2e.mjs
 */
const BASE = 'https://ciervo-backend-613568140358.southamerica-east1.run.app/api';
const PWD = 'CiervoDev#2026!';
const BUSINESS_ID = 9;
const TS = Date.now();
const QA = {
  clientEmail: `client.admin.qa.${TS}@ciervoclub.test`,
  ownerEmail: 'owner.qa.1782619344551@ciervoclub.test',
  staffEmail: 'staff.qa.1782619344551@ciervoclub.test',
  adminEmail: 'admin.panel@ciervoclub.test',
  courierEmail: 'delivery.qa@ciervo.test',
  walletDonorEmail: 'pin.prod.20260627212707@ciervoclub.test',
};

const setup = [];
const panel = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function log(arr, phase, step, ok, http, owner, detail) {
  arr.push({ phase, step, ok, http, owner, detail });
}

async function req(method, path, { token, body } = {}) {
  await sleep(700);
  const headers = {
    Accept: 'application/json',
    ...(body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const res = await fetch(`${BASE}/${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text?.slice(0, 120) };
  }
  return { http: res.status, json, ok: res.ok && json?.status !== false, value: json?.value ?? json?.data };
}

async function loginPanel(email, retries = 4) {
  for (let i = 0; i < retries; i += 1) {
    const r = await req('POST', 'auth/login', { body: { email, user: email, password: PWD } });
    if (r.ok) return { token: r.value?.accessToken, session: r.value };
    if (r.http === 429 || !r.json) await sleep(8000);
  }
  return null;
}

async function loginClient(email, retries = 4) {
  for (let i = 0; i < retries; i += 1) {
    const r = await req('POST', 'auth/user/login', { body: { email, user: email, password: PWD } });
    if (r.ok) return { token: r.value?.accessToken, session: r.value };
    if (r.http === 429 || !r.json) await sleep(8000);
  }
  return null;
}

function items(v) {
  if (Array.isArray(v)) return v;
  if (v?.items) return v.items;
  return [];
}

async function ensureBusinessReady(admin, owner) {
  await req('PUT', `businesses/${BUSINESS_ID}/status?statusId=1`, { token: admin });
  await req('POST', `admin/approvals/businesses/${BUSINESS_ID}/approve`, { token: admin, body: {} });
  const fix = await req('PUT', `businesses/${BUSINESS_ID}`, {
    token: admin,
    body: {
      name: 'ciervo club QA',
      description: 'ciervo club',
      phone: '+56942255924',
      whatsapp: '+56942255924',
      address: 'isabel la catolica con americo vespucio 43-94 oficina 718 las condes',
      latitude: 4.711,
      longitude: -74.0721,
      city: 'Las Condes',
      country: 'CL',
      category: 103,
      statusId: 1,
      isVisibleToClient: true,
    },
  });
  log(setup, 'setup', '0. Negocio #9 activo/aprobado', fix.ok, fix.http, 'Angular/Backend', fix.json?.msg ?? 'status=1, coords OK');
}

async function setupPhase(tokens) {
  const { admin, owner } = tokens;

  await ensureBusinessReady(admin, owner);

  // 1 Staff permissions — payload es array JSON directo
  const staffList = await req('GET', `admin/businesses/${BUSINESS_ID}/staff`, { token: admin });
  const staff = items(staffList.value).find((s) => String(s.email).toLowerCase() === QA.staffEmail);
  const staffUserId = staff?.userId ?? staff?.id;
  if (staffUserId) {
    const perms = [
      ...new Set([
        ...(staff?.permissions ?? []),
        'bookings.view',
        'bookings.edit',
        'bookings.validate',
        'delivery.view',
        'delivery.manage',
        'orders.view',
        'payments.view',
        'qr.scan',
        'qr.validate',
        'products.view',
      ]),
    ];
    const permR = await req('PUT', `admin/businesses/${BUSINESS_ID}/staff/${staffUserId}/permissions`, {
      token: admin,
      body: perms,
    });
    log(setup, 'setup', '1. Staff bookings.view + permisos panel', permR.ok, permR.http, 'Angular', permR.json?.msg ?? `${perms.length} permisos`);
  } else {
    log(setup, 'setup', '1. Staff permisos', false, 0, 'Angular', 'staff QA no encontrado');
  }

  // 4 Cliente QA — admin/users + auth/user/login
  let clientToken = null;
  let clientUserId = null;
  const createClient = await req('POST', 'admin/users', {
    token: admin,
    body: {
      name: 'Cliente',
      lastName: 'AdminQA',
      email: QA.clientEmail,
      phone: `+57300${String(TS).slice(-7)}`,
      password: PWD,
      documentType: 'CC',
      identityDocument: String(TS),
      roleId: 1,
      statusId: 1,
    },
  });
  clientUserId = createClient.value?.id;
  const clientLogin = clientUserId ? await loginClient(QA.clientEmail) : null;
  clientToken = clientLogin?.token ?? null;
  log(
    setup,
    'setup',
    '4. Cliente QA (admin/users)',
    !!clientToken,
    createClient.http,
    'Flutter',
    clientToken ? `id=${clientUserId}` : (createClient.json?.msg ?? 'sin token')
  );

  // 3 Producto
  const prod = await req('POST', `businesses/${BUSINESS_ID}/products`, {
    token: owner,
    body: {
      name: `Producto QA ${TS}`,
      description: 'E2E panel delivery',
      price: 15000,
      stockQuantity: 100,
      statusId: 1,
      isActive: true,
      isAvailable: true,
      allowsDelivery: true,
      allowsPickup: true,
      preparationTimeMinutes: 15,
      currency: 'COP',
    },
  });
  const productId = prod.value?.id;
  if (productId) {
    await req('POST', `admin/approvals/products/${productId}/approve`, { token: admin, body: {} });
  }
  log(setup, 'setup', '3. Producto negocio #9', prod.ok && !!productId, prod.http, 'Angular', prod.json?.msg ?? `id=${productId}`);

  // 2 Reserva
  const booking = await req('POST', `businesses/${BUSINESS_ID}/bookings`, {
    token: owner,
    body: {
      clientUserId: clientUserId ?? 10,
      bookingType: 'General',
      bookingDate: new Date(Date.now() + 86400000).toISOString(),
      peopleCount: 2,
      currency: 'COP',
      notes: `Reserva QA ${TS}`,
      totalAmount: 50000,
    },
  });
  const bookingId = booking.value?.id;
  log(setup, 'setup', '2. Reserva negocio #9', booking.ok, booking.http, 'Angular', booking.json?.msg ?? `id=${bookingId}`);

  // 6 Courier online cerca del negocio
  const courierLogin = await loginClient(QA.courierEmail);
  if (courierLogin?.token) {
    const online = await req('POST', 'delivery/online', {
      token: courierLogin.token,
      body: { deviceId: `qa-panel-${TS}`, imei: '123456789012345' },
    });
    const loc = await req('PUT', 'delivery/location', {
      token: courierLogin.token,
      body: { latitude: 4.711, longitude: -74.0721 },
    });
    log(
      setup,
      'setup',
      '6. Courier aprobado y online',
      online.ok && loc.ok,
      loc.http,
      'Courier',
      online.value?.isOnline ? 'online @ negocio #9' : (online.json?.msg ?? 'OK')
    );
  } else {
    log(setup, 'setup', '6. Courier online', false, 0, 'Courier', 'login delivery.qa@ciervo.test falló');
  }

  // 4 Delivery order (Flutter) — antes del PIN para obtener ciervoUserCode
  let orderId = null;
  let clientCiervoCode = null;
  if (clientToken && productId) {
    const order = await req('POST', `businesses/${BUSINESS_ID}/delivery-orders`, {
      token: clientToken,
      body: {
        deliveryAddress: 'Calle QA Panel 100',
        latitude: 4.711,
        longitude: -74.0721,
        items: [{ productId, quantity: 1 }],
        notes: `Pedido QA ${TS}`,
      },
    });
    orderId = order.value?.id;
    clientCiervoCode = order.value?.customerCiervoCode ?? null;
    if (orderId && !clientCiervoCode) {
      await sleep(2000);
      const list = await req('GET', `businesses/${BUSINESS_ID}/delivery-orders?page=1&pageSize=20`, { token: owner });
      clientCiervoCode = items(list.value).find((o) => Number(o.id) === Number(orderId))?.customerCiervoCode ?? null;
    }
    log(setup, 'setup', '4. Pedido delivery cliente', order.ok, order.http, 'Flutter', order.json?.msg ?? `id=${orderId} status=${order.value?.status}`);
    if (orderId) {
      const pay = await req('POST', `delivery/orders/${orderId}/pay`, {
        token: clientToken,
        body: { paymentMethod: 'cash', idempotencyKey: `qa-pay-${orderId}-${TS}` },
      });
      log(setup, 'setup', '4b. Pago delivery cash', pay.ok, pay.http, 'Flutter', pay.json?.msg ?? pay.value?.paymentStatus);
    }
  } else {
    log(setup, 'setup', '4. Pedido delivery', false, 0, 'Flutter', 'sin cliente token o producto');
  }

  // 5 PIN — fondear wallet vía transfer P2P (Flutter)
  let pinCode = null;
  let pinAmount = 5000;
  if (clientToken) {
    const cards = await req('GET', 'wallet/cards', { token: clientToken });
    const card = items(cards.value)[0];
    const cardId = card?.id;
    log(setup, 'setup', '5a. Wallet cliente', cards.ok, cards.http, 'Flutter', cardId ? `cardId=${cardId}` : 'sin tarjeta');

    if ((card?.availableBalance ?? 0) < pinAmount) {
      const donor = await loginClient(QA.walletDonorEmail);
      const dCards = donor?.token ? items((await req('GET', 'wallet/cards', { token: donor.token })).value) : [];
      let targetCode = clientCiervoCode ?? card?.ciervoUserCode;
      if (!targetCode && clientUserId) {
        const adminCards = items((await req('GET', 'admin/wallet/cards?page=1&pageSize=100', { token: admin })).value);
        targetCode = adminCards.find((c) => Number(c.userId) === Number(clientUserId))?.ciervoUserCode ?? targetCode;
      }
      if (donor?.token && dCards[0]?.id && targetCode) {
        const tr = await req('POST', 'wallet/transfer', {
          token: donor.token,
          body: {
            targetCiervoUserCode: targetCode,
            amount: 50000,
            walletCardId: dCards[0].id,
            idempotencyKey: `qa-fund-${TS}`,
          },
        });
        log(setup, 'setup', '5a2. Fondeo wallet P2P', tr.ok, tr.http, 'Flutter', tr.json?.msg ?? `+50000 → ${targetCode}`);
      } else {
        log(setup, 'setup', '5a2. Fondeo wallet P2P', false, 0, 'Flutter', 'sin donor/targetCode');
      }
    }

    const cards2 = await req('GET', 'wallet/cards', { token: clientToken });
    const card2 = items(cards2.value)[0];
    const pin = await req('POST', 'pins', {
      token: clientToken,
      body: {
        businessId: BUSINESS_ID,
        amount: pinAmount,
        walletCardId: card2?.id,
        idempotencyKey: `qa-pin-${TS}`,
        expirationMinutes: 30,
        currency: 'COP',
      },
    });
    pinCode = pin.value?.pin;
    pinAmount = pin.value?.amount ?? pinAmount;
    log(setup, 'setup', '5. PIN CIERVO cliente', pin.ok && !!pinCode, pin.http, 'Flutter', pin.json?.msg ?? (pinCode ? `pin=${pinCode}` : 'ok'));
  }

  // 7 RewardId
  let rewardId = null;
  const catalog = await req('GET', 'rewards/catalog', { token: admin });
  const rewards = items(catalog.value);
  rewardId = rewards[0]?.id;
  if (!rewardId) {
    const created = await req('POST', 'rewards', {
      token: admin,
      body: { Title: 'QA Reward E2E', Description: 'Panel test', PointsCost: 5, IsActive: true, Currency: 'COP' },
    });
    rewardId = created.value?.id;
  }
  log(setup, 'setup', '7. RewardId catalogo', !!rewardId, catalog.http, 'Angular/Backend', rewardId ? `rewardId=${rewardId}` : (catalog.json?.msg ?? 'catalogo vacio'));

  return { clientToken, clientUserId, clientCiervoCode, productId, bookingId, orderId, pinCode, pinAmount, rewardId, staffUserId };
}

async function panelPhase(tokens, data) {
  const { admin, owner, staff } = tokens;
  const { bookingId, orderId, pinCode, pinAmount, rewardId, clientUserId } = data;

  const listOwner = await req('GET', `businesses/${BUSINESS_ID}/bookings`, { token: owner });
  log(panel, 'panel', 'Reservas: listar owner', listOwner.ok, listOwner.http, 'Angular', `${items(listOwner.value).length} reservas`);

  const listStaff = await req('GET', `businesses/${BUSINESS_ID}/bookings`, { token: staff });
  log(panel, 'panel', 'Reservas: listar staff', listStaff.ok, listStaff.http, 'Angular', listStaff.json?.msg ?? `${items(listStaff.value).length} reservas`);

  if (bookingId) {
    const confirm = await req('POST', `businesses/${BUSINESS_ID}/bookings/${bookingId}/confirm`, { token: owner, body: {} });
    log(panel, 'panel', 'Reservas: confirmar owner', confirm.ok, confirm.http, 'Angular', confirm.json?.msg ?? 'OK');
  }

  const adminBk = await req('GET', 'admin/bookings?page=1&pageSize=20', { token: admin });
  log(panel, 'panel', 'Reservas: listar admin', adminBk.ok, adminBk.http, 'Angular', `${items(adminBk.value).length} reservas`);

  const listOrders = await req('GET', `businesses/${BUSINESS_ID}/delivery-orders?page=1&pageSize=20`, { token: owner });
  const orders = items(listOrders.value);
  log(panel, 'panel', 'Delivery: listar pedidos', listOrders.ok, listOrders.http, 'Angular', `${orders.length} pedidos`);

  const oid = orderId ?? orders.find((o) => String(o.status ?? '').includes('pending_business'))?.id ?? orders[0]?.id;
  if (oid) {
    const accept = await req('PUT', `businesses/${BUSINESS_ID}/delivery-orders/${oid}/status`, {
      token: owner,
      body: { status: 'business_accepted', notes: 'QA panel accept' },
    });
    log(panel, 'panel', 'Delivery: aceptar negocio', accept.ok, accept.http, 'Angular', accept.json?.msg ?? accept.value?.status);

    const assign = await req('POST', `businesses/${BUSINESS_ID}/delivery-orders/${oid}/auto-assign`, { token: owner, body: {} });
    log(panel, 'panel', 'Delivery: auto-assign', assign.ok, assign.http, 'Angular', assign.json?.msg ?? 'OK');

    const detail = await req('GET', `businesses/${BUSINESS_ID}/delivery-orders/${oid}`, { token: owner });
    log(panel, 'panel', 'Delivery: detalle pedido', detail.ok, detail.http, 'Angular', `status=${detail.value?.status} payment=${detail.value?.paymentStatus}`);

    const settlements = await req('GET', `businesses/${BUSINESS_ID}/delivery-settlements`, { token: owner });
    log(panel, 'panel', 'Delivery: liquidaciones', settlements.ok, settlements.http, 'Angular', `${items(settlements.value).length} items`);

    const returns = await req('GET', `delivery/orders/${oid}/returns`, { token: owner });
    log(panel, 'panel', 'Delivery: devoluciones', returns.ok, returns.http, 'Angular', `${items(returns.value).length} returns`);
  } else {
    log(panel, 'panel', 'Delivery: flujo pedido', false, 0, 'Angular', 'sin pedido — prereq Flutter');
  }

  if (pinCode) {
    const cap = await req('POST', 'payments/pin', {
      token: owner,
      body: {
        businessId: BUSINESS_ID,
        pin: String(pinCode),
        amount: Number(pinAmount),
        idempotencyKey: `qa-cap-${TS}`,
        terminal: 'QA-PANEL',
      },
    });
    log(panel, 'panel', 'Pagos: captura PIN', cap.ok, cap.http, 'Angular', cap.json?.msg ?? (cap.value?.receipt ? 'receipt OK' : 'OK'));
  } else {
    log(panel, 'panel', 'Pagos: captura PIN', false, 0, 'Angular', 'sin PIN — prereq Flutter');
  }

  const walletAdmin = await req('GET', 'admin/wallet/cards', { token: admin });
  log(panel, 'panel', 'Pagos: wallet admin', walletAdmin.ok, walletAdmin.http, 'Angular', items(walletAdmin.value)[0] ? 'balance/held/available OK' : 'OK');

  const plansR = await req('GET', 'memberships/plans', {});
  log(panel, 'panel', 'Membership: planes', plansR.ok, plansR.http, 'Angular', `${items(plansR.value).length} planes`);
  const meR = await req('GET', 'business-memberships/me', { token: owner });
  log(panel, 'panel', 'Membership: owner me', meR.ok, meR.http, 'Angular', meR.value?.planCode ?? meR.value?.status ?? 'OK');
  const limR = await req('GET', 'business-memberships/me/limits', { token: owner });
  log(panel, 'panel', 'Membership: limites', limR.ok, limR.http, 'Angular', 'OK');
  const featR = await req('GET', 'business-memberships/me/features', { token: owner });
  log(panel, 'panel', 'Membership: features', featR.ok, featR.http, 'Angular', 'OK');

  const acc = await req('POST', 'rewards/accrue', {
    token: admin,
    body: { userId: clientUserId ?? 10, points: 10, reason: 'QA panel', idempotencyKey: `acc-${TS}` },
  });
  log(panel, 'panel', 'Rewards: accrue admin', acc.ok, acc.http, 'Angular', acc.json?.msg ?? 'OK');

  if (rewardId) {
    const clientSession = await loginClient(QA.clientEmail);
    const red = await req('POST', 'rewards/redeem', {
      token: clientSession?.token ?? owner,
      body: { rewardId, idempotencyKey: `red-${TS}` },
    });
    log(panel, 'panel', 'Rewards: redeem', red.ok, red.http, 'Angular', red.json?.msg ?? 'OK');
  }

  if (oid) {
    log(panel, 'courier-only', 'Pickup PIN confirm', true, 0, 'Courier', 'POST delivery/orders/{id}/pickup-confirm — fuera panel');
    log(panel, 'courier-only', 'Delivery PIN entrega', true, 0, 'Courier', 'POST delivery/orders/{id}/deliver — fuera panel');
  }
  log(panel, 'flutter-only', 'MP recharge/webhook', true, 0, 'Flutter', 'ClientOnly — fuera panel');
  log(panel, 'flutter-only', 'Kids tutor', true, 0, 'Flutter', 'ClientOnly — fuera panel');
}

function printSection(title, rows) {
  console.log(`\n## ${title}`);
  for (const r of rows) {
    const tag = r.ok ? 'PASS' : 'FAIL';
    console.log(`  ${tag} | [${r.owner}] ${r.step} | HTTP ${r.http} | ${r.detail}`);
  }
  const pass = rows.filter((r) => r.ok).length;
  console.log(`  → ${pass}/${rows.length} PASS`);
}

async function main() {
  console.log('=== QA Setup + Panel E2E ===\n');
  console.log(`Cliente QA email: ${QA.clientEmail}\n`);
  await sleep(5000);

  const admin = await loginPanel(QA.adminEmail);
  const owner = await loginPanel(QA.ownerEmail);
  const staff = await loginPanel(QA.staffEmail);
  if (!admin || !owner || !staff) {
    console.error('Login fallido', { admin: !!admin, owner: !!owner, staff: !!staff });
    process.exit(1);
  }

  const data = await setupPhase({ admin: admin.token, owner: owner.token });
  await sleep(3000);
  const staff2 = await loginPanel(QA.staffEmail);
  await panelPhase({ admin: admin.token, owner: owner.token, staff: staff2?.token ?? staff.token }, data);

  printSection('SETUP (datos QA — prereqs)', setup);
  printSection('PANEL E2E (solo Angular — PASS/FAIL)', panel.filter((r) => r.phase === 'panel'));
  printSection('CourierOnly (informativo — no cuenta como FAIL panel)', panel.filter((r) => r.phase === 'courier-only'));
  printSection('FlutterOnly (informativo — no cuenta como FAIL panel)', panel.filter((r) => r.phase === 'flutter-only'));

  const panelRows = panel.filter((r) => r.phase === 'panel');
  const panelPass = panelRows.filter((r) => r.ok).length;
  console.log(`\n=== PANEL ANGULAR: ${panelPass}/${panelRows.length} PASS ===`);
  console.log('\nQA_DATA:', JSON.stringify({ ...QA, ...data }, null, 2));

  process.exit(panelRows.some((r) => !r.ok) ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
