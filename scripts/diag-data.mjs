const BASE = 'https://ciervo-backend-613568140358.southamerica-east1.run.app/api';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function login(email, password) {
  await sleep(800);
  const r = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, user: email, password }),
  });
  const j = await r.json();
  return j.value?.accessToken;
}

async function get(path, token) {
  const r = await fetch(`${BASE}/${path}`, { headers: { Authorization: `Bearer ${token}` } });
  const text = await r.text();
  try { return JSON.parse(text); } catch { return {}; }
}

(async () => {
  await sleep(5000);
  const adminT = await login('admin.panel@ciervoclub.test', 'CiervoDev#2026!');
  const users = await get('admin/users?page=1&pageSize=30', adminT);
  const list = users.value?.items ?? users.value ?? [];
  const clients = (Array.isArray(list) ? list : []).filter(u => Number(u.roleId) === 1);
  console.log('clients found', clients.length, clients.slice(0, 2).map(c => ({ id: c.id ?? c.userId, email: c.email })));

  const prods = await get('businesses/9/products', adminT);
  const pl = prods.value?.items ?? prods.value ?? [];
  console.log('products', (Array.isArray(pl) ? pl : []).slice(0, 2).map(p => ({ id: p.id, name: p.name })));

  const bookings = await get('admin/bookings?page=1&pageSize=5', adminT);
  console.log('admin bookings', bookings.status, (bookings.value?.items ?? bookings.value ?? []).length ?? bookings.msg);
})();
