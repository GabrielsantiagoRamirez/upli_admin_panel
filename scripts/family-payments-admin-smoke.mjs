/**
 * Smoke — Family Payments admin
 * node scripts/family-payments-admin-smoke.mjs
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

(async () => {
  const login = await fetch(`${BASE}/auth/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin.panel@ciervoclub.test', user: 'admin.panel@ciervoclub.test', password: PWD }),
  });
  const token = (await login.json()).value?.accessToken;
  if (!token) { console.error('Login falló'); process.exit(1); }

  const checks = [
    ['GET admin/family-payments/cards', 'admin/family-payments/cards?page=1&pageSize=5', r => r.j.value !== undefined],
    ['GET admin/family-payments/payments', 'admin/family-payments/payments?page=1&pageSize=5', r => r.j.value !== undefined],
    ['GET admin/family-payments/approvals', 'admin/family-payments/approvals?page=1&pageSize=5', r => r.j.value !== undefined],
    ['GET admin/family-payments/audit-logs', 'admin/family-payments/audit-logs?page=1&pageSize=5', r => r.j.value !== undefined],
    ['GET admin/family-payments/notification-events', 'admin/family-payments/notification-events?page=1&pageSize=5', r => r.j.value !== undefined],
    ['GET admin/family-payments/stats', 'admin/family-payments/stats', r => r.j.value !== undefined],
  ];

  for (const [name, path, validate] of checks) {
    const r = await get(path, token);
    log(name, r.ok && !!validate(r), r.http, r.msg || '');
  }

  const failed = results.filter(r => !r.ok).length;
  console.log(`\n=== ${results.length - failed} PASS / ${failed} FAIL ===`);
  process.exit(failed ? 1 : 0);
})();
