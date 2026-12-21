const BASE = 'https://ciervo-backend-613568140358.southamerica-east1.run.app/api';
const ADMIN = { email: 'admin.panel@ciervoclub.test', password: 'CiervoDev#2026!' };
const OWNER_EMAIL = 'owner.qa.1782619344551@ciervoclub.test';
const STAFF_EMAIL = 'staff.qa.1782619344551@ciervoclub.test';
const PWD = 'CiervoDev#2026!';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function post(path, body, token) {
  const r = await fetch(`${BASE}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  const text = await r.text();
  let json = {};
  try { json = text ? JSON.parse(text) : {}; } catch { json = { raw: text }; }
  return { http: r.status, json };
}
async function get(path, token) {
  const r = await fetch(`${BASE}/${path}`, { headers: { Authorization: `Bearer ${token}` } });
  const text = await r.text();
  let json = {};
  try { json = text ? JSON.parse(text) : {}; } catch { json = { raw: text }; }
  return { http: r.status, json };
}

(async () => {
  await sleep(3000);
  const adminLogin = await post('auth/admin/login', { email: ADMIN.email, user: ADMIN.email, password: ADMIN.password });
  const adminToken = adminLogin.json.value?.accessToken;
  const owners = await get('admin/business-owners', adminToken);
  const raw = owners.json.value ?? owners.json.data ?? [];
  const list = Array.isArray(raw) ? raw : raw?.items ?? [];
  const owner = list.find(o => o.email === OWNER_EMAIL);
  console.log('owner record', owner?.id, owner?.email);
  if (owner?.id) {
    const assign = await post('admin/businesses/9/owner', { userId: owner.id }, adminToken);
    console.log('assign owner', assign.http, assign.json.status, assign.json.msg);
  }

  await sleep(1500);
  const ownerLogin = await post('auth/business/login', { email: OWNER_EMAIL, user: OWNER_EMAIL, password: PWD });
  const ov = ownerLogin.json.value;
  console.log('owner login', ownerLogin.http, ownerLogin.json.status, {
    accountKind: ov?.accountKind,
    businessId: ov?.businessId,
    roleId: ov?.roleId,
  });
  const ot = ov?.accessToken;
  if (!ot) return;

  for (const p of [
    'business-memberships/me',
    'dashboard/summary?businessId=9',
    'businesses/9/delivery-orders?page=1&pageSize=5',
    'businesses/9/delivery-settlements',
    'businesses/9/payments/intents?page=1&pageSize=5',
    'businesses/9/delivery/availability',
  ]) {
    const r = await get(p, ot);
    const j = r.json;
    console.log('OWNER', p, 'HTTP', r.http, 'status', j.status, 'msg', j.msg ?? '-');
  }

  await sleep(1500);
  const staffLogin = await post('auth/staff/login', { email: STAFF_EMAIL, user: STAFF_EMAIL, password: PWD });
  const st = staffLogin.json.value?.accessToken;
  console.log('staff login', staffLogin.http, staffLogin.json.status);
  if (st) {
    for (const p of ['businesses/9/delivery-orders?page=1&pageSize=5', 'businesses/9/payments/transactions?page=1&pageSize=5']) {
      const r = await get(p, st);
      console.log('STAFF', p, 'HTTP', r.http, 'status', r.json.status, 'msg', r.json.msg ?? '-');
    }
  }

  const wallet = await get('admin/wallet/cards', adminToken);
  const cards = wallet.json.value || [];
  if (cards[0]) {
    console.log('WALLET sample', {
      id: cards[0].id,
      balance: cards[0].balance,
      heldBalance: cards[0].heldBalance,
      availableBalance: cards[0].availableBalance,
    });
  }
})();
