/**
 * Smoke test panel admin vs MVP API producción.
 * Uso: node scripts/smoke-test-panel.mjs
 */
const BASE = 'https://ciervo-backend-613568140358.southamerica-east1.run.app/api';
const ADMIN_EMAIL = 'admin.panel@ciervoclub.test';
const ADMIN_PASSWORD = 'CiervoDev#2026!';
const TEST_PASSWORD = 'CiervoDev#2026!';
const TS = Date.now();
const OWNER_EMAIL = `owner.qa.${TS}@ciervoclub.test`;
const STAFF_EMAIL = `staff.qa.${TS}@ciervoclub.test`;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const results = [];

function extractSession(json) {
  return json?.value ?? json?.data ?? json;
}

function sessionMatchesEndpoint(session, path) {
  const kind = String(session?.accountKind ?? '').toLowerCase();
  const roleId = Number(session?.roleId ?? 0);
  const businessRoleId = Number(session?.businessRoleId ?? 0);
  if (path === 'auth/admin/login') return kind === 'platformadmin' || kind === 'superadmin' || roleId === 3;
  if (path === 'auth/business/login') {
    return (kind === 'businessowner' || kind === 'owner' || (kind === 'businessuser' && businessRoleId === 1)) && roleId !== 3;
  }
  if (path === 'auth/staff/login') {
    return (kind === 'businessstaff' || (kind === 'businessuser' && businessRoleId === 2)) && roleId !== 3;
  }
  return false;
}

async function req(method, path, { token, body, label } = {}) {
  const url = `${BASE}/${path.replace(/^\//, '')}`;
  const headers = { Accept: 'application/json', 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    results.push({ label, ok: false, http: 0, msg: String(e.message || e) });
    return { ok: false, error: e };
  }
  let json = null;
  const text = await res.text();
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text.slice(0, 200) };
  }
  const bizOk = res.ok && json?.status !== false;
  results.push({
    label,
    ok: bizOk,
    http: res.status,
    status: json?.status,
    msg: json?.msg ?? json?.message ?? (bizOk ? 'OK' : text.slice(0, 120)),
  });
  return { ok: bizOk, http: res.status, json, res };
}

async function loginPanel(email, password) {
  const body = { email, user: email, password };
  for (const path of ['auth/business/login', 'auth/staff/login', 'auth/admin/login']) {
    await sleep(800);
    const r = await req('POST', path, { body, label: `login panel → ${path}` });
    if (!r.ok) continue;
    const session = extractSession(r.json);
    if (session?.accessToken && sessionMatchesEndpoint(session, path)) {
      results.push({ label: `login panel MATCH ${path}`, ok: true, http: 200, msg: `accountKind=${session.accountKind}` });
      return { token: session.accessToken, session, path };
    }
    results.push({ label: `login panel skip ${path} (rol no coincide)`, ok: true, http: 200, msg: `accountKind=${session?.accountKind} roleId=${session?.roleId}` });
  }
  return null;
}

async function loginDirect(path, email, password, label) {
  await sleep(800);
  const body = { email, user: email, password };
  const r = await req('POST', path, { body, label });
  if (!r.ok) return null;
  const session = extractSession(r.json);
  if (!session?.accessToken || !sessionMatchesEndpoint(session, path)) {
    results.push({ label: `${label} (rol mismatch)`, ok: false, http: r.http, msg: `accountKind=${session?.accountKind}` });
    return null;
  }
  return { token: session.accessToken, session };
}

function extractList(json) {
  const v = json?.value ?? json?.data ?? json;
  if (Array.isArray(v)) return v;
  if (v?.items && Array.isArray(v.items)) return v.items;
  return [];
}

async function main() {
  console.log('=== CIERVO Panel Smoke Test ===\n');
  await sleep(5000);

  const adminPanel = await loginPanel(ADMIN_EMAIL, ADMIN_PASSWORD);
  const adminToken = adminPanel?.token;
  if (!adminToken) {
    console.error('FATAL: no se pudo login admin via panel');
    printResults();
    process.exit(1);
  }
  console.log(`Admin panel OK via ${adminPanel.path}\n`);

  await req('GET', 'admin/dashboard/summary', { token: adminToken, label: 'admin dashboard summary' });
  await req('GET', 'admin/audit-logs?page=1&pageSize=10', { token: adminToken, label: 'admin audit-logs' });
  await req('GET', 'admin/delivery/applications', { token: adminToken, label: 'admin delivery applications' });
  await req('GET', 'admin/delivery/settlement-accounts?status=Pending', { token: adminToken, label: 'admin settlement-accounts' });
  await req('GET', 'admin/payments/intents?page=1&pageSize=10', { token: adminToken, label: 'admin payments intents' });
  await req('GET', 'admin/payments/transactions?page=1&pageSize=10', { token: adminToken, label: 'admin payments transactions' });
  await req('GET', 'admin/wallet/cards', { token: adminToken, label: 'admin wallet cards' });
  await req('GET', 'admin/business-registrations', { token: adminToken, label: 'admin business-registrations' });

  const businessesR = await req('GET', 'businesses', { token: adminToken, label: 'businesses list' });
  const businesses = extractList(businessesR.json);
  const businessId = businesses[0]?.id ?? businesses[0]?.businessId;

  const ownerCreate = await req('POST', 'admin/business-owners', {
    token: adminToken,
    label: 'create business owner QA',
    body: {
      email: OWNER_EMAIL,
      password: TEST_PASSWORD,
      fullName: `Owner QA ${TS}`,
      name: 'Owner',
      lastName: 'QA',
      phone: '+573001234567',
      statusId: 1,
    },
  });
  const ownerUserId = ownerCreate.json?.value?.id ?? ownerCreate.json?.value?.userId;

  if (ownerCreate.ok && businessId && ownerUserId) {
    await req('POST', `admin/businesses/${businessId}/owner`, {
      token: adminToken,
      label: 'assign owner to business',
      body: { userId: ownerUserId },
    });
  }

  let ownerToken = null;
  let ownerSession = null;
  if (ownerCreate.ok) {
    const ownerLogin = await loginDirect('auth/business/login', OWNER_EMAIL, TEST_PASSWORD, 'login owner creado');
    ownerToken = ownerLogin?.token;
    ownerSession = ownerLogin?.session;
  }

  const ownerBusinessId = ownerSession?.businessId ?? businessId;
  if (ownerToken && ownerBusinessId) {
    await req('GET', 'business-memberships/me', { token: ownerToken, label: 'owner membership me' });
    await req('GET', `dashboard/summary?businessId=${ownerBusinessId}`, { token: ownerToken, label: 'owner dashboard summary' });
    await req('GET', `businesses/${ownerBusinessId}/delivery-orders?page=1&pageSize=10`, { token: ownerToken, label: 'owner delivery-orders' });
    await req('GET', `businesses/${ownerBusinessId}/delivery-settlements`, { token: ownerToken, label: 'owner delivery-settlements' });
    await req('GET', `businesses/${ownerBusinessId}/payments/intents?page=1&pageSize=10`, { token: ownerToken, label: 'owner payments intents' });
  }

  let staffToken = null;
  if (businessId) {
    const staffCreate = await req('POST', `admin/businesses/${businessId}/staff`, {
      token: adminToken,
      label: 'create staff QA',
      body: {
        email: STAFF_EMAIL,
        password: TEST_PASSWORD,
        fullName: `Staff QA ${TS}`,
        businessId,
        permissions: ['orders.view', 'delivery.view', 'payments.view', 'qr.scan', 'qr.validate'],
      },
    });
    if (staffCreate.ok) {
      const staffLogin = await loginDirect('auth/staff/login', STAFF_EMAIL, TEST_PASSWORD, 'login staff creado');
      staffToken = staffLogin?.token;
    }
  }

  if (staffToken && businessId) {
    await req('GET', `businesses/${businessId}/delivery-orders?page=1&pageSize=10`, { token: staffToken, label: 'staff delivery-orders' });
    await req('GET', `businesses/${businessId}/payments/transactions?page=1&pageSize=10`, { token: staffToken, label: 'staff payments transactions' });
  }

  console.log('\n--- Credenciales QA ---');
  console.log(`Admin: ${ADMIN_EMAIL}`);
  console.log(`Owner: ${OWNER_EMAIL} (assigned business ${ownerBusinessId ?? 'N/A'})`);
  console.log(`Staff: ${STAFF_EMAIL} (business ${businessId ?? 'N/A'})`);
  console.log(`Password (owner/staff): ${TEST_PASSWORD}\n`);

  printResults();
  const failed = results.filter(r => !r.ok && !r.label.includes('skip'));
  process.exit(failed.length ? 1 : 0);
}

function printResults() {
  console.log('=== RESULTADOS ===');
  for (const r of results) {
    const mark = r.ok ? 'PASS' : 'FAIL';
    console.log(`${mark.padEnd(5)} HTTP ${String(r.http).padStart(3)} | ${r.label} | ${String(r.msg).slice(0, 90)}`);
  }
  const pass = results.filter(r => r.ok).length;
  console.log(`\nTotal: ${pass}/${results.length} PASS`);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
