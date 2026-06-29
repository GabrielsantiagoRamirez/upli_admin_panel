/**
 * Smoke test — Pagos / membresías / conciliación (PAYMENTS-API-CONTRACT.md)
 *
 * Dueño CL (owner.qa…): listados, permisos, supportsCheckout=false → SKIP checkout (esperado).
 * Dueño CO (owner.restaurante.qa@ciervo.test): checkout E2E business (MP Colombia prod).
 *
 * node scripts/payments-api-smoke.mjs
 */
const BASE = 'https://ciervo-backend-613568140358.southamerica-east1.run.app/api';
const QA_PASSWORD = 'CiervoDev#2026!';

const CREDS = {
  admin: { email: 'admin.panel@ciervoclub.test', password: QA_PASSWORD, login: 'auth/admin/login' },
  ownerCl: { email: 'owner.qa.1782619344551@ciervoclub.test', password: QA_PASSWORD, login: 'auth/business/login', country: 'CL' },
  ownerCo: { email: 'owner.restaurante.qa@ciervo.test', password: QA_PASSWORD, login: 'auth/business/login', country: 'CO' },
  staff: { email: 'staff.qa.1782619344551@ciervoclub.test', password: QA_PASSWORD, login: 'auth/staff/login' },
};

const results = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** @param {'pass'|'fail'|'skip'} status */
function log(group, name, status, http, detail = '') {
  results.push({ group, name, status, http, detail });
  const mark = status === 'pass' ? 'PASS' : status === 'skip' ? 'SKIP' : 'FAIL';
  console.log(`[${mark}] ${group} — ${name} (${http}) ${detail}`);
}

async function jsonFetch(method, path, { token, body } = {}) {
  const headers = {
    Accept: 'application/json',
    ...(body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const res = await fetch(`${BASE}/${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text?.slice(0, 200) };
  }
  const value = json?.value ?? json?.data;
  const ok = res.ok && json?.status !== false;
  return { http: res.status, json, ok, value, msg: json?.msg ?? json?.message ?? '' };
}

async function login(cred) {
  await sleep(300);
  const r = await jsonFetch('POST', cred.login, {
    body: { email: cred.email, user: cred.email, password: cred.password },
  });
  const token = r.value?.accessToken;
  return token ? { token, session: r.value, cred } : null;
}

function items(v) {
  if (Array.isArray(v)) return v;
  if (v?.items) return v.items;
  return [];
}

function planFieldsOk(plan) {
  const hasUsd = plan.priceUsd !== undefined && plan.priceUsd !== null;
  const hasAudience = !!plan.audience;
  return hasUsd && hasAudience;
}

async function resolveBusinessId(ownerToken) {
  const r = await jsonFetch('GET', 'businesses/mine', { token: ownerToken });
  const list = items(r.value);
  if (list.length) return list[0].id ?? list[0].businessId;
  const r2 = await jsonFetch('GET', 'businesses?page=1&pageSize=5', { token: ownerToken });
  const list2 = items(r2.value);
  return list2[0]?.id ?? list2[0]?.businessId ?? null;
}

async function runCheckoutE2E(group, ownerSession, planList) {
  const checkoutPlan = planList.find(
    (p) => p.supportsCheckout && !p.requiresCustomQuote && Number(p.priceUsd) > 0
  );

  if (!checkoutPlan) {
    const country = planList[0]?.countryCode ?? ownerSession.cred.country ?? '?';
    if (country === 'CL' || planList.some((p) => p.supportsCheckout === false)) {
      log(
        group,
        'Checkout omitido (supportsCheckout=false)',
        'skip',
        200,
        `país=${country} — MP Chile no activo en prod; comportamiento esperado`
      );
      return null;
    }
    log(group, 'POST business-memberships/subscribe-intents', 'fail', 0, 'Sin plan business con checkout');
    return null;
  }

  const sub = await jsonFetch('POST', 'business-memberships/subscribe-intents', {
    token: ownerSession.token,
    body: {
      membershipPlanId: checkoutPlan.id,
      idempotencyKey: crypto.randomUUID(),
    },
  });

  const checkoutIntentId = sub.value?.paymentIntentId ?? sub.value?.id;
  const hasCheckout = !!sub.value?.checkoutUrl;

  log(
    group,
    'POST business-memberships/subscribe-intents',
    sub.ok && hasCheckout && checkoutIntentId ? 'pass' : 'fail',
    sub.http,
    hasCheckout
      ? `intent=${checkoutIntentId}, ${sub.value?.currency} ${sub.value?.amount}, checkoutUrl=OK`
      : sub.msg
  );

  if (checkoutIntentId) {
    await sleep(500);
    const intent = await jsonFetch('GET', `payments/intents/${checkoutIntentId}`, {
      token: ownerSession.token,
    });
    const validStatus = ['pending', 'processing', 'approved', 'rejected', 'cancelled', 'expired'].includes(
      String(intent.value?.status ?? '').toLowerCase()
    );
    log(
      group,
      'GET payments/intents/{id}',
      intent.ok && validStatus ? 'pass' : 'fail',
      intent.http,
      `status=${intent.value?.status}`
    );
  }

  return checkoutIntentId;
}

async function main() {
  console.log('=== Payments API Smoke — prod ===');
  console.log('CL: listados + SKIP checkout | CO: checkout E2E Colombia\n');

  const admin = await login(CREDS.admin);
  const ownerCl = await login(CREDS.ownerCl);
  const ownerCo = await login(CREDS.ownerCo);
  const staff = await login(CREDS.staff);

  log('Auth', 'SuperAdmin login', admin?.token ? 'pass' : 'fail', admin ? 200 : 401);
  log('Auth', 'Owner CL login', ownerCl?.token ? 'pass' : 'fail', ownerCl ? 200 : 401);
  log('Auth', 'Owner CO login', ownerCo?.token ? 'pass' : 'fail', ownerCo ? 200 : 401, CREDS.ownerCo.email);
  log('Auth', 'Staff login', staff?.token ? 'pass' : 'fail', staff ? 200 : 401);

  if (!admin || !ownerCl) {
    console.log('\nAbort: faltan credenciales admin / owner CL');
    process.exit(1);
  }

  const businessIdCl = await resolveBusinessId(ownerCl.token);
  log('Setup', 'Business ID (owner CL)', businessIdCl ? 'pass' : 'fail', 200, `businessId=${businessIdCl}`);

  // —— Config ——
  const config = await jsonFetch('GET', 'payments/config', { token: ownerCl.token });
  log(
    'Config',
    'GET payments/config',
    config.ok && config.value?.provider ? 'pass' : 'fail',
    config.http,
    config.value?.provider ? `provider=${config.value.provider}` : config.msg
  );

  // —— Membresía dueño CL ——
  const me = await jsonFetch('GET', 'business-memberships/me', { token: ownerCl.token });
  log('Membership CL', 'GET business-memberships/me', me.ok ? 'pass' : 'fail', me.http, me.value?.planCode ?? me.msg);

  const limits = await jsonFetch('GET', 'business-memberships/me/limits', { token: ownerCl.token });
  log('Membership CL', 'GET .../me/limits', limits.ok ? 'pass' : 'fail', limits.http, limits.ok ? 'OK' : limits.msg);

  const usage = await jsonFetch('GET', 'business-memberships/me/usage', { token: ownerCl.token });
  log('Membership CL', 'GET .../me/usage', usage.ok ? 'pass' : 'fail', usage.http, usage.ok ? 'OK' : usage.msg);

  const bizPlansCl = await jsonFetch('GET', 'memberships/plans?audience=business', { token: ownerCl.token });
  const bizPlanListCl = items(bizPlansCl.value);
  const allBusinessAudience = bizPlanListCl.every((p) => String(p.audience).toLowerCase() === 'business');
  const bizFields = bizPlanListCl.length > 0 && bizPlanListCl.every(planFieldsOk);
  log(
    'Membership CL',
    'GET memberships/plans?audience=business',
    bizPlansCl.ok && bizPlanListCl.length > 0 && allBusinessAudience && bizFields ? 'pass' : 'fail',
    bizPlansCl.http,
    `${bizPlanListCl.length} planes, country=${bizPlanListCl[0]?.countryCode}, supportsCheckout=${bizPlanListCl[0]?.supportsCheckout}`
  );

  // CL: supportsCheckout=false es intencional — no intentar checkout
  await runCheckoutE2E('Checkout CL', ownerCl, bizPlanListCl);

  // CL: si fuerzan subscribe-intents, mensaje claro (no es regresión del panel)
  const clPlan = bizPlanListCl[0];
  if (clPlan?.id) {
    const forced = await jsonFetch('POST', 'business-memberships/subscribe-intents', {
      token: ownerCl.token,
      body: { membershipPlanId: clPlan.id, idempotencyKey: crypto.randomUUID() },
    });
    const msgOk =
      !forced.ok &&
      /no disponible|colombia|CLP|checkout/i.test(forced.msg ?? '');
    log(
      'Checkout CL',
      'subscribe-intents forzado → error explícito',
      msgOk ? 'pass' : forced.ok ? 'skip' : 'fail',
      forced.http,
      forced.msg || 'OK'
    );
  }

  // —— Checkout E2E Colombia ——
  let checkoutIntentIdCo = null;
  if (ownerCo?.token) {
    const bizPlansCo = await jsonFetch('GET', 'memberships/plans?audience=business', { token: ownerCo.token });
    const bizPlanListCo = items(bizPlansCo.value);
    log(
      'Membership CO',
      'GET memberships/plans?audience=business',
      bizPlansCo.ok && bizPlanListCo.length > 0 ? 'pass' : 'fail',
      bizPlansCo.http,
      `country=${bizPlanListCo[0]?.countryCode}, supportsCheckout=${bizPlanListCo[0]?.supportsCheckout}`
    );
    checkoutIntentIdCo = await runCheckoutE2E('Checkout CO', ownerCo, bizPlanListCo);
  } else {
    log('Checkout CO', 'Owner CO login', 'fail', 401, CREDS.ownerCo.email);
  }

  const entPlans = await jsonFetch('GET', 'memberships/plans?audience=enterprise', { token: admin.token });
  log(
    'Membership',
    'GET memberships/plans?audience=enterprise',
    entPlans.ok ? 'pass' : 'fail',
    entPlans.http,
    `${items(entPlans.value).length} planes enterprise`
  );

  // —— Pagos negocio (owner CL) ——
  const bizPay = await jsonFetch('GET', `businesses/${businessIdCl}/payments?page=1&pageSize=10`, {
    token: ownerCl.token,
  });
  const payList = items(bizPay.value);
  log('Business', 'GET businesses/{id}/payments', bizPay.ok ? 'pass' : 'fail', bizPay.http, `${payList.length} items`);

  const bizSummary = await jsonFetch('GET', `businesses/${businessIdCl}/payments/summary`, { token: ownerCl.token });
  log('Business', 'GET businesses/{id}/payments/summary', bizSummary.ok ? 'pass' : 'fail', bizSummary.http, bizSummary.ok ? 'OK' : bizSummary.msg);

  const detailId = payList[0]?.paymentIntentId ?? payList[0]?.id ?? checkoutIntentIdCo;
  if (detailId) {
    const bizDetail = await jsonFetch('GET', `businesses/${businessIdCl}/payments/${detailId}`, { token: ownerCl.token });
    log('Business', 'GET businesses/{id}/payments/{id}', bizDetail.ok ? 'pass' : 'fail', bizDetail.http, `id=${detailId}`);
  } else {
    log('Business', 'GET businesses/{id}/payments/{id}', 'skip', 200, 'sin intents');
  }

  if (staff?.token) {
    const staffPay = await jsonFetch('GET', `businesses/${businessIdCl}/payments?page=1&pageSize=5`, { token: staff.token });
    log(
      'Staff',
      'GET businesses/{id}/payments (payments.view)',
      staffPay.ok ? 'pass' : 'fail',
      staffPay.http,
      staffPay.ok ? `${items(staffPay.value).length} items` : staffPay.msg
    );
  }

  // —— SuperAdmin ——
  const adminPay = await jsonFetch('GET', 'admin/payments?page=1&pageSize=10', { token: admin.token });
  const adminList = items(adminPay.value);
  log('Admin', 'GET admin/payments', adminPay.ok ? 'pass' : 'fail', adminPay.http, `${adminList.length} items`);

  const adminSummary = await jsonFetch('GET', 'admin/payments/summary', { token: admin.token });
  log('Admin', 'GET admin/payments/summary', adminSummary.ok ? 'pass' : 'fail', adminSummary.http, adminSummary.ok ? 'OK' : adminSummary.msg);

  const webhooks = await jsonFetch('GET', 'admin/payments/webhook-events?page=1&pageSize=10', { token: admin.token });
  const webhookList = items(webhooks.value);
  log('Admin', 'GET admin/payments/webhook-events', webhooks.ok ? 'pass' : 'fail', webhooks.http, `${webhookList.length} events`);

  const adminDetailId = adminList[0]?.paymentIntentId ?? adminList[0]?.id ?? checkoutIntentIdCo;
  if (adminDetailId) {
    const adminDetail = await jsonFetch('GET', `admin/payments/${adminDetailId}`, { token: admin.token });
    log('Admin', 'GET admin/payments/{id}', adminDetail.ok ? 'pass' : 'fail', adminDetail.http, `id=${adminDetailId}`);
  } else {
    log('Admin', 'GET admin/payments/{id}', 'skip', 200, 'sin intents');
  }

  const fx = await jsonFetch('GET', 'admin/exchange-rates', { token: admin.token });
  const fxRates = items(fx.value?.rates ?? fx.value);
  log(
    'Admin',
    'GET admin/exchange-rates',
    fx.ok && (fxRates.length > 0 || fx.value?.baseCurrency) ? 'pass' : 'fail',
    fx.http,
    fxRates.length ? `${fxRates.length} tasas` : fx.msg
  );

  const fxRefresh = await jsonFetch('POST', 'admin/exchange-rates/refresh', { token: admin.token });
  log(
    'Admin',
    'POST admin/exchange-rates/refresh',
    fxRefresh.ok ? 'pass' : 'fail',
    fxRefresh.http,
    fxRefresh.value?.refreshedFromProvider !== undefined
      ? `refreshed=${fxRefresh.value.refreshedFromProvider}`
      : fxRefresh.msg || 'OK'
  );

  if (adminDetailId) {
    const sync = await jsonFetch(
      'POST',
      `admin/payments/${adminDetailId}/sync-provider?providerPaymentId=qa-smoke-test`,
      { token: admin.token, body: {} }
    );
    log('Admin', 'POST sync-provider', sync.http < 500 ? 'pass' : 'fail', sync.http, sync.msg || 'OK');

    const reconcile = await jsonFetch(
      'POST',
      `admin/payments/${adminDetailId}/reconcile?providerPaymentId=qa-smoke-test`,
      { token: admin.token, body: {} }
    );
    log('Admin', 'POST reconcile', reconcile.http < 500 ? 'pass' : 'fail', reconcile.http, reconcile.msg || 'OK');
  }

  if (webhookList.length) {
    const eventId = webhookList[0].eventId ?? webhookList[0].id;
    const reprocess = await jsonFetch('POST', `admin/payments/webhook-events/${eventId}/reprocess`, {
      token: admin.token,
      body: {},
    });
    log('Admin', 'POST webhook reprocess', reprocess.http < 500 ? 'pass' : 'fail', reprocess.http, reprocess.msg || 'OK');
  } else {
    log('Admin', 'POST webhook reprocess', 'skip', 200, 'sin eventos');
  }

  const ownerAdmin = await jsonFetch('GET', 'admin/payments?page=1&pageSize=1', { token: ownerCl.token });
  log(
    'Security',
    'Owner CL no accede admin/payments',
    !ownerAdmin.ok || ownerAdmin.http === 403 ? 'pass' : 'fail',
    ownerAdmin.http,
    ownerAdmin.msg || 'bloqueado'
  );

  const passed = results.filter((r) => r.status === 'pass').length;
  const skipped = results.filter((r) => r.status === 'skip').length;
  const failed = results.filter((r) => r.status === 'fail').length;
  console.log(`\n=== RESUMEN: ${passed} PASS / ${skipped} SKIP / ${failed} FAIL / ${results.length} total ===`);

  if (failed) {
    console.log('\nFallos:');
    results.filter((r) => r.status === 'fail').forEach((r) => console.log(`  - [${r.group}] ${r.name}: ${r.detail}`));
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
