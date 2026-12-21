/**
 * Smoke admin — Envíos Seguros (ADMIN-SECURE-SHIPMENT-IMPLEMENTATION.md §13)
 * node scripts/admin-secure-shipment-smoke.mjs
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
    ['Listar envíos', 'admin/secure-shipments?take=20', r => Array.isArray(r.j.value)],
    ['Disputas abiertas', 'admin/secure-shipments/disputes?take=100', r => Array.isArray(r.j.value)],
    ['Auditoría secure_*', 'admin/secure-shipments/audit?take=20', r => Array.isArray(r.j.value)],
    ['Pagos type secure_shipment', 'admin/payments?page=1&pageSize=5&type=secure_shipment', r => r.j.value?.items !== undefined || Array.isArray(r.j.value)],
  ];

  for (const [name, path, validate] of checks) {
    const r = await get(path, token);
    log(name, r.ok && validate(r), r.http, r.msg || '');
  }

  const list = await get('admin/secure-shipments?take=5', token);
  const first = (list.j.value ?? [])[0];
  if (first?.publicId) {
    const detail = await get(`admin/secure-shipments/${first.publicId}`, token);
    log('Detalle envío', detail.ok && detail.j.value?.publicId === first.publicId, detail.http, first.publicId);
  } else {
    log('Detalle envío', true, list.http, 'sin envíos (skip)');
  }

  const audit = await get('admin/secure-shipments/audit?take=20', token);
  const secureEvent = (audit.j.value ?? []).find(e => String(e.eventType ?? '').startsWith('secure_'));
  log('Evento secure_* en audit', !!secureEvent || (audit.j.value ?? []).length === 0, audit.http, secureEvent?.eventType ?? 'vacío OK');

  const failed = results.filter(r => !r.ok).length;
  console.log(`\n=== ${results.length - failed} PASS / ${failed} FAIL ===`);
  process.exit(failed ? 1 : 0);
})();
