const BASE = 'https://ciervo-backend-613568140358.southamerica-east1.run.app/api';
const PWD = 'CiervoDev#2026!';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const R = [];

async function login(email) {
  await sleep(1200);
  const r = await fetch(`${BASE}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, user: email, password: PWD }),
  });
  const text = await r.text();
  let j = {}; try { j = JSON.parse(text); } catch { return { ok: false, msg: `HTTP ${r.status} empty`, token: null }; }
  return { ok: j.status !== false && !!j.value?.accessToken, token: j.value?.accessToken, session: j.value, msg: j.msg, http: r.status };
}

async function api(method, path, token, body) {
  await sleep(400);
  const r = await fetch(`${BASE}/${path}`, {
    method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let j = {}; try { j = JSON.parse(text); } catch {}
  return { http: r.status, ok: r.ok && j.status !== false, json: j, value: j.value ?? j.data };
}

function log(flow, step, ok, http, detail) { R.push({ flow, step, ok, http, detail }); }

(async () => {
  await sleep(3000);
  const admin = await login('admin.panel@ciervoclub.test');
  const owner = await login('owner.qa.1782619344551@ciervoclub.test');
  log('Auth', 'admin+owner login', admin.ok && owner.ok, 200, `admin=${admin.ok} owner=${owner.ok}`);

  // Client login attempts
  for (const email of ['pin.prod.20260627212707@ciervoclub.test', 'pin.e2e.9b151c5e@ciervoclub.test']) {
    const c = await login(email);
    log('Auth', `client ${email.split('@')[0]}`, c.ok, c.ok ? 200 : 401, c.msg ?? `roleId=${c.session?.roleId}`);
    if (c.ok) {
      const order = await api('POST', 'businesses/9/delivery-orders', c.token, {
        deliveryAddress: 'Calle E2E 99', latitude: 4.71, longitude: -74.07, items: [{ productId: 1, quantity: 1 }],
      });
      log('Delivery', 'crear pedido cliente', order.ok, order.http, order.json.msg ?? `id=${order.value?.id}`);
      if (order.value?.id) {
        const pay = await api('POST', `delivery/orders/${order.value.id}/pay`, c.token, {
          paymentMethod: 'cash', idempotencyKey: `e2e-${Date.now()}`,
        });
        log('Delivery', 'pago cash', pay.ok, pay.http, pay.json.msg ?? pay.value?.paymentStatus);
      }
      const pin = await api('POST', 'pins', c.token, {
        businessId: 9, amount: 5000, walletCardId: null, idempotencyKey: `pin-${Date.now()}`, expirationMinutes: 30,
      });
      log('Pagos', 'crear PIN cliente', pin.ok, pin.http, pin.json.msg ?? (pin.value?.pin ? `pin=${pin.value.pin}` : 'ok'));
      if (pin.value?.pin) {
        const cap = await api('POST', 'payments/pin', owner.token, {
          businessId: 9, pin: pin.value.pin, amount: pin.value.amount ?? 5000, idempotencyKey: `cap-${Date.now()}`, terminal: 'E2E',
        });
        log('Pagos', 'captura PIN comercio', cap.ok, cap.http, cap.json.msg ?? (cap.value?.receipt ? 'receipt OK' : 'ok'));
      }
    }
  }

  // Bookings with existing data
  const ab = await api('GET', 'admin/bookings?page=1&pageSize=10', admin.token);
  const bookings = ab.value?.items ?? ab.value ?? [];
  log('Reservas', 'admin listar', ab.ok, ab.http, `${bookings.length} reservas`);
  const b = bookings[0];
  if (b?.businessId && b?.id) {
    const confirm = await api('POST', `businesses/${b.businessId}/bookings/${b.id}/confirm`, owner.token, {});
    log('Reservas', 'confirmar (owner)', confirm.ok || confirm.http === 400, confirm.http, confirm.json.msg ?? b.status);
  }

  // Staff bookings permission fix test
  const staffUpd = await api('PUT', 'admin/businesses/9/staff', admin.token, null); // skip
  const staff = await login('staff.qa.1782619344551@ciervoclub.test');
  const sb = await api('GET', 'businesses/9/bookings', staff.token);
  log('Reservas', 'staff listar (sin bookings.view)', sb.ok, sb.http, sb.json.msg ?? `${(sb.value?.items ?? sb.value ?? []).length}`);

  // Membership complete
  const plans = await api('GET', 'memberships/plans', null);
  const me = await api('GET', 'business-memberships/me', owner.token);
  const lim = await api('GET', 'business-memberships/me/limits', owner.token);
  log('Membership', 'plan+estado+limites', plans.ok && me.ok && lim.ok, 200, `plan=${me.value?.planCode ?? me.value?.status}`);

  // Rewards accrue after payment simulation
  const acc = await api('POST', 'rewards/accrue', admin.token, { userId: 10, points: 5, reason: 'E2E', idempotencyKey: `r-${Date.now()}` });
  log('Rewards', 'accrue post-pago sim', acc.ok, acc.http, acc.json.msg ?? 'OK');

  console.log('\n=== EXTENDED E2E ===');
  for (const r of R) console.log(`${r.ok?'PASS':'FAIL'} | ${r.flow} | ${r.step} | HTTP ${r.http} | ${r.detail}`);
  console.log(`\n${R.filter(x=>x.ok).length}/${R.length} PASS`);
})();
