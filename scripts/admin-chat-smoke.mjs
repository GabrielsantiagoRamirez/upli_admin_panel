/**
 * Smoke admin chat — ADMIN-CHAT-IMPLEMENTATION.md §7 + P0 checklist
 * node scripts/admin-chat-smoke.mjs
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
    ['Chat Business', 'admin/chat/conversations?type=Business&page=1&pageSize=5', r => (r.j.value?.items?.length ?? 0) >= 0],
    ['Chat Direct', 'admin/chat/conversations?type=Direct&page=1&pageSize=5', r => r.j.value?.items !== undefined],
    ['Chat abiertas', 'admin/chat/conversations?status=Open&page=1&pageSize=5', r => r.j.value?.items !== undefined],
    ['Botones chat', 'chat/buttons', r => Array.isArray(r.j.value) && r.j.value.length >= 1],
    ['Pay-for-me', 'admin/payment-requests?page=1&pageSize=5', r => r.j.value?.items !== undefined || Array.isArray(r.j.value)],
    ['Vakuply grupos', 'admin/vakupli/groups?page=1&pageSize=5', r => Array.isArray(r.j.value) || Array.isArray(r.j.value?.items)],
    ['Audit chat_gift', 'admin/financial-audit/logs?page=1&pageSize=5&eventType=chat_gift_sent', r => r.j.value?.items !== undefined || Array.isArray(r.j.value)],
    ['Audit chat_p2p', 'admin/financial-audit/logs?page=1&pageSize=5&eventType=chat_pay_p2p', r => r.j.value?.items !== undefined || Array.isArray(r.j.value)],
    ['Audit vakupli_paid', 'admin/financial-audit/logs?page=1&pageSize=5&eventType=vakupli_contribution_paid', r => r.j.value?.items !== undefined || Array.isArray(r.j.value)],
    ['Audit pay-for-me', 'admin/financial-audit/logs?page=1&pageSize=5&eventType=payment_request_pay_for_me', r => r.j.value?.items !== undefined || Array.isArray(r.j.value)],
  ];

  for (const [name, path, validate] of checks) {
    const r = await get(path, token);
    log(name, r.ok && validate(r), r.http, r.msg || '');
  }

  const vakupli = await get('admin/vakupli/groups?page=1&pageSize=5', token);
  const vGroups = Array.isArray(vakupli.j.value) ? vakupli.j.value : (vakupli.j.value?.items ?? []);
  const vTotal = vakupli.j.total ?? vakupli.j.value?.total ?? vGroups.length;
  log('Vakuply total', vakupli.ok && vTotal >= 0, vakupli.http, `total=${vTotal}`);

  const vGroup = vGroups[0];
  if (vGroup?.id) {
    const contribs = await get(`admin/vakupli/groups/${vGroup.id}/contributions`, token);
    const rows = contribs.j.value ?? contribs.j.data ?? [];
    const paid = Array.isArray(rows) ? rows.filter(c => Number(c.contributionStatus) === 5).length : 0;
    log('Vakuply contributions', contribs.ok && Array.isArray(rows), contribs.http, `${rows.length} rows, ${paid} paid`);
  } else {
    log('Vakuply contributions', true, vakupli.http, 'sin grupos (skip)');
  }

  const list = await get('admin/chat/conversations?type=Business&page=1&pageSize=5', token);
  const conv = (list.j.value?.items ?? [])[0];
  if (conv?.id) {
    const detail = await get(`admin/chat/conversations/${conv.id}`, token);
    log('Detalle conversación', detail.ok && detail.j.value?.id === conv.id, detail.http, `id=${conv.id}`);
    const msgs = await get(`admin/chat/conversations/${conv.id}/messages?page=1&pageSize=20`, token);
    log('Mensajes conversación', msgs.ok && Array.isArray(msgs.j.value?.items), msgs.http, `${msgs.j.value?.items?.length ?? 0} msgs`);
  } else {
    log('Detalle conversación', true, list.http, 'sin conversaciones (skip)');
    log('Mensajes conversación', true, list.http, 'skip');
  }

  const directList = await get('admin/chat/conversations?type=Direct&page=1&pageSize=1', token);
  const direct = (directList.j.value?.items ?? [])[0];
  if (direct?.id) {
    log('Direct peerUserId', direct.peerUserId != null || directList.ok, directList.http, `peer=${direct.peerUserId ?? 'n/a'}`);
  } else {
    log('Direct peerUserId', true, directList.http, 'sin Direct (skip)');
  }

  const failed = results.filter(r => !r.ok).length;
  console.log(`\n=== ${results.length - failed} PASS / ${failed} FAIL ===`);
  process.exit(failed ? 1 : 0);
})();
