const BASE = 'https://ciervo-backend-613568140358.southamerica-east1.run.app/api';
const EMAIL = 'admin.panel@ciervoclub.test';
const PWD = 'CiervoDev#2026!';

async function login(path) {
  const r = await fetch(`${BASE}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, user: EMAIL, password: PWD }),
  });
  const text = await r.text();
  let j;
  try { j = JSON.parse(text); } catch { j = { raw: text }; }
  const v = j.value ?? j.data;
  console.log(JSON.stringify({
    path,
    http: r.status,
    status: j.status,
    roleId: v?.roleId,
    roleName: v?.roleName,
    accountKind: v?.accountKind,
    businessRoleId: v?.businessRoleId,
    businessId: v?.businessId,
    msg: j.msg,
  }, null, 2));
  return v?.accessToken;
}

(async () => {
  for (const p of ['auth/business/login', 'auth/staff/login', 'auth/admin/login']) {
    await login(p);
    console.log('---');
  }
})();
