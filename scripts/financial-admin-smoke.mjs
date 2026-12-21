/**
 * Smoke — cierre producción financiero SuperAdmin
 * node scripts/financial-admin-smoke.mjs
 */
const BASE = 'https://ciervo-backend-613568140358.southamerica-east1.run.app/api';
const PWD = 'CiervoDev#2026!';
const results = [];

function log(name, ok, http, detail = '') {
  results.push({ name, ok, http, detail });
  console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name} (${http}) ${detail}`);
}

async function get(path, token) {
  const r = await fetch(`${BASE}/${path}`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } });
  const j = await r.json().catch(() => ({}));
  return { http: r.status, ok: r.ok && j.status !== false, j, msg: j.msg ?? j.message ?? '' };
}

async function put(path, token, body) {
  const r = await fetch(`${BASE}/${path}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  return { http: r.status, ok: r.ok && j.status !== false, j, msg: j.msg ?? j.message ?? '' };
}

(async () => {
  const login = await fetch(`${BASE}/auth/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin.panel@ciervoclub.test', user: 'admin.panel@ciervoclub.test', password: PWD }),
  });
  const token = (await login.json()).value?.accessToken;
  if (!token) { console.error('Login falló'); process.exit(1); }

  const checks = [
    ['GET admin/financial-audit/logs', 'admin/financial-audit/logs?page=1&pageSize=5', r => r.j.value?.total],
    ['GET admin/receipts', 'admin/receipts?page=1&pageSize=5', r => r.j.value?.total],
    ['GET admin/receipts/{id}', 'admin/receipts/56', r => r.j.value?.id],
    ['GET admin/financial-history (userId)', 'admin/financial-history?userId=10&page=1&pageSize=5', r => r.j.value?.total],
    ['GET admin/payment-requests', 'admin/payment-requests?page=1&pageSize=5', r => r.j.value?.total],
    ['GET admin/payment-requests/{id}', 'admin/payment-requests/3', r => r.j.value?.id],
    ['GET admin/payment-approvals', 'admin/payment-approvals?page=1&pageSize=5', r => r.j.value?.total],
    ['GET admin/payment-approvals/{id}', 'admin/payment-approvals/2', r => r.j.value?.id],
    ['GET admin/delivery/country-config', 'admin/delivery/country-config', r => Array.isArray(r.j.value)],
    ['GET chat/buttons', 'chat/buttons', r => Array.isArray(r.j.value) && r.j.value.length >= 10],
    ['GET admin/payments/transactions', 'admin/payments/transactions?page=1&pageSize=3', r => r.j.value?.total],
    ['GET admin/wallet/transactions', 'admin/wallet/transactions?page=1&pageSize=3', r => r.j.value?.total],
    ['GET admin/payments/webhook-events', 'admin/payments/webhook-events?page=1&pageSize=3', r => r.j.value?.total !== undefined],
  ];

  for (const [name, path, validate] of checks) {
    const r = await get(path, token);
    log(name, r.ok && !!validate(r), r.http, r.msg || '');
  }

  const co = await get('admin/delivery/country-config/CO', token);
  if (co.j.value) {
    const upd = await put('admin/delivery/country-config/CO', token, co.j.value);
    log('PUT admin/delivery/country-config/CO', upd.ok, upd.http, upd.msg || 'OK');
  }

  const failed = results.filter(r => !r.ok).length;
  console.log(`\n=== ${results.length - failed} PASS / ${failed} FAIL ===`);
  process.exit(failed ? 1 : 0);
})();
