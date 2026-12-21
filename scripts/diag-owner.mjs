const BASE = 'https://ciervo-backend-613568140358.southamerica-east1.run.app/api';
const OWNER = process.argv[2];
const PWD = 'CiervoDev#2026!';

async function main() {
  const lr = await fetch(`${BASE}/auth/business/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: OWNER, user: OWNER, password: PWD }),
  });
  const login = await lr.json();
  const v = login.value ?? login.data;
  console.log('login', { status: login.status, roleId: v?.roleId, accountKind: v?.accountKind, businessId: v?.businessId, msg: login.msg });
  const token = v?.accessToken;
  if (!token) return;

  for (const path of [
    'businesses',
    `dashboard/summary?businessId=${v?.businessId ?? ''}`,
    'business-registration/me',
  ]) {
    const r = await fetch(`${BASE}/${path}`, { headers: { Authorization: `Bearer ${token}` } });
    const j = await r.json();
    console.log(path, 'HTTP', r.status, 'status', j.status, 'msg', j.msg, 'items', Array.isArray(j.value) ? j.value.length : typeof j.value);
  }
}

main();
