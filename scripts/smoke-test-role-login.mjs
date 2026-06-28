/**
 * Smoke test: login unificado + redirección por rol de sesión (no por endpoint).
 */
const BASE = 'https://ciervo-backend-613568140358.southamerica-east1.run.app/api';
const ADMIN_EMAIL = 'admin.panel@ciervoclub.test';
const ADMIN_PASSWORD = 'CiervoDev#2026!';
const OWNER_EMAIL = 'owner.qa.1782619344551@ciervoclub.test';
const STAFF_EMAIL = 'staff.qa.1782619344551@ciervoclub.test';
const TEST_PASSWORD = 'CiervoDev#2026!';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const LOGIN_PATHS = ['auth/login', 'auth/business/login', 'auth/staff/login', 'auth/admin/login'];
const results = [];

function extractSession(json) {
  return json?.value ?? json?.data ?? json;
}

function classifyRole(session) {
  if (!session) return 'unknown';
  const kind = String(session.accountKind ?? '').toLowerCase();
  const roleId = Number(session.roleId ?? 0);
  const businessRoleId = Number(session.businessRoleId ?? 0);
  if (kind === 'client' || roleId === 1) return 'client';
  if (kind === 'platformadmin' || kind === 'superadmin' || roleId === 3) return 'superadmin';
  if (kind === 'businessstaff' || businessRoleId === 2) return 'staff';
  if (kind === 'businessowner' || kind === 'owner' || businessRoleId === 1 || (roleId === 2 && kind.includes('business'))) return 'owner';
  return 'unknown';
}

function expectedRoute(role) {
  if (role === 'superadmin') return '/admin/dashboard';
  if (role === 'owner') return '/owner/dashboard';
  if (role === 'staff') return '/staff';
  return '/login (denied)';
}

async function panelLogin(email, password, label) {
  const body = { email, user: email, password };
  for (const path of LOGIN_PATHS) {
    await sleep(600);
    const url = `${BASE}/${path}`;
    let res, json, text;
    try {
      res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      text = await res.text();
      json = text ? JSON.parse(text) : {};
    } catch (e) {
      results.push({ label: `${label} → ${path}`, ok: false, http: 0, msg: String(e.message) });
      continue;
    }
    const session = extractSession(json);
    const role = classifyRole(session);
    const hasToken = !!session?.accessToken;
    const httpOk = res.ok && json.status !== false;

    if (!httpOk || !hasToken) {
      results.push({ label: `${label} → ${path}`, ok: false, http: res.status, msg: json.msg ?? 'sin token' });
      continue;
    }

    if (role === 'client') {
      results.push({ label: `${label} → ${path}`, ok: false, http: res.status, msg: 'cliente — panel denegado' });
      continue;
    }
    if (role === 'unknown') {
      results.push({ label: `${label} → ${path}`, ok: false, http: res.status, msg: 'rol desconocido' });
      continue;
    }

    const route = expectedRoute(role);
    results.push({
      label: `${label} (via ${path})`,
      ok: true,
      http: res.status,
      msg: `role=${role} → ${route} | accountKind=${session.accountKind} roleId=${session.roleId}`,
    });
    return { token: session.accessToken, role, path, session };
  }
  results.push({ label, ok: false, http: 401, msg: 'ningun endpoint devolvio sesion de panel' });
  return null;
}

async function get(path, token, label) {
  const r = await fetch(`${BASE}/${path}`, { headers: { Authorization: `Bearer ${token}` } });
  const text = await r.text();
  let json = {};
  try { json = text ? JSON.parse(text) : {}; } catch { json = {}; }
  const ok = r.ok && json.status !== false;
  results.push({ label, ok, http: r.status, msg: ok ? 'OK' : (json.msg ?? text.slice(0, 60)) });
  return { ok, json };
}

async function main() {
  console.log('=== Smoke: login por rol de sesión ===\n');
  await sleep(3000);

  const admin = await panelLogin(ADMIN_EMAIL, ADMIN_PASSWORD, 'admin.panel');
  if (admin?.token) {
    await get('admin/dashboard/summary', admin.token, 'admin dashboard');
    await get('admin/wallet/cards', admin.token, 'admin wallet cards');
    results.push({
      label: 'admin redirect check',
      ok: admin.role === 'superadmin',
      http: 200,
      msg: admin.role === 'superadmin' ? '→ /admin/dashboard' : `rol inesperado: ${admin.role}`,
    });
  }

  await sleep(1500);
  const owner = await panelLogin(OWNER_EMAIL, TEST_PASSWORD, 'owner QA');
  if (owner?.token) {
    await get('business-memberships/me', owner.token, 'owner membership');
    await get('businesses/9/delivery-orders?page=1&pageSize=5', owner.token, 'owner delivery-orders');
    results.push({
      label: 'owner redirect check',
      ok: owner.role === 'owner',
      http: 200,
      msg: owner.role === 'owner' ? '→ /owner/dashboard' : `rol inesperado: ${owner.role}`,
    });
  }

  await sleep(1500);
  const staff = await panelLogin(STAFF_EMAIL, TEST_PASSWORD, 'staff QA');
  if (staff?.token) {
    await get('businesses/9/delivery-orders?page=1&pageSize=5', staff.token, 'staff delivery-orders');
    results.push({
      label: 'staff redirect check',
      ok: staff.role === 'staff',
      http: 200,
      msg: staff.role === 'staff' ? '→ /staff' : `rol inesperado: ${staff.role}`,
    });
  }

  // Admin puede autenticar por endpoint común (staff) — debe clasificar superadmin
  if (admin?.path) {
    results.push({
      label: 'admin via endpoint comun permitido',
      ok: true,
      http: 200,
      msg: `endpoint=${admin.path} role=${admin.role} (OK si role=superadmin)`,
    });
  }

  console.log('\n=== RESULTADOS ===');
  for (const r of results) {
    console.log(`${r.ok ? 'PASS' : 'FAIL'}  HTTP ${String(r.http).padStart(3)} | ${r.label} | ${r.msg}`);
  }
  const pass = results.filter(r => r.ok).length;
  console.log(`\nTotal: ${pass}/${results.length} PASS`);
  process.exit(results.some(r => !r.ok) ? 1 : 0);
}

main().catch(e => { console.error(e); process.exit(1); });
