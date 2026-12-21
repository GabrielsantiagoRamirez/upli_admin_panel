const BASE = 'https://ciervo-backend-613568140358.southamerica-east1.run.app/api';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function login(email, pwd) {
  await sleep(1000);
  const r = await fetch(`${BASE}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, user: email, password: pwd }) });
  const j = await r.json();
  return j.value?.accessToken;
}

(async () => {
  await sleep(8000);
  const t = await login('admin.panel@ciervoclub.test', 'CiervoDev#2026!');
  const r = await fetch(`${BASE}/admin/bookings?page=1&pageSize=10`, { headers: { Authorization: `Bearer ${t}` } });
  const j = await r.json();
  const items = j.value?.items ?? j.value ?? [];
  console.log('bookings sample:');
  for (const b of items.slice(0, 5)) {
    console.log({ id: b.id, businessId: b.businessId, status: b.status, publicCode: b.publicCode });
  }
  const b9 = items.filter(b => Number(b.businessId) === 9);
  console.log('business 9 bookings:', b9.length);
})();
