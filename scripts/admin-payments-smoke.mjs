/**
 * Smoke admin — docs/ADMIN-PANEL-PROMPT.md
 * node scripts/admin-payments-smoke.mjs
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
    ['Listar pagos 24h', 'admin/payments?page=1&pageSize=5', r => (r.j.value?.items?.length ?? 0) > 0],
    ['Detalle pago', 'admin/payments/136', r => r.j.value?.paymentIntentId],
    ['Kids tarjetas', 'admin/kids/cards?take=5', r => Array.isArray(r.j.value)],
    ['Kids aprobaciones', 'admin/kids/approvals?take=5', r => Array.isArray(r.j.value)],
    ['Vakuply grupos', 'admin/vakupli/groups?page=1&pageSize=5', r => Array.isArray(r.j.value) || Array.isArray(r.j.value?.items)],
    ['Vakuply contributions', 'admin/vakupli/groups/3/contributions', r => Array.isArray(r.j.value) && r.j.value.length >= 1],
    ['Webhooks MP', 'admin/payments/webhook-events?page=1&pageSize=5', r => r.j.value?.items !== undefined || Array.isArray(r.j.value)],
    ['Resumen pagos', 'admin/payments/summary', r => r.j.value != null],
    ['Auditoría financiera', 'admin/financial-audit/logs?page=1&pageSize=5', r => r.j.value?.items !== undefined || Array.isArray(r.j.value)],
  ];

  for (const [name, path, validate] of checks) {
    const r = await get(path, token);
    log(name, r.ok && !!validate(r), r.http, r.msg || '');
  }

  const qr = await get('admin/payments?page=1&pageSize=20', token);
  const qrItem = (qr.j.value?.items ?? []).find(i => String(i.externalReference ?? '').includes('merchant-qr'));
  log('Pago QR reciente', !!qrItem, qr.http, qrItem ? `intent=${qrItem.paymentIntentId}` : 'sin QR');

  const failed = results.filter(r => !r.ok).length;
  console.log(`\n=== ${results.length - failed} PASS / ${failed} FAIL ===`);
  process.exit(failed ? 1 : 0);
})();
