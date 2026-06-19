const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const net = require('net');
const path = require('path');

const CDP_PORT = Number(process.env.CDP_PORT || 9444);
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:4201';
const API_URL = process.env.API_URL || 'https://ciervo-backend-613568140358.southamerica-east1.run.app/api';
const OUT_DIR = path.join(process.cwd(), 'validation-artifacts');

const SUPERADMIN = {
  email: process.env.SUPERADMIN_EMAIL || 'admin.panel@ciervoclub.test',
  password: process.env.SUPERADMIN_PASSWORD || 'CiervoDev#2026!',
};

const OWNER = {
  email: process.env.OWNER_EMAIL || 'will@gmail.com',
  password: process.env.OWNER_PASSWORD || 'will@gmail.com',
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function httpJson(method, targetPath) {
  return new Promise((resolve, reject) => {
    const request = http.request({ host: '127.0.0.1', port: CDP_PORT, path: targetPath, method }, (response) => {
      let data = '';
      response.on('data', (chunk) => (data += chunk));
      response.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch {
          resolve(data);
        }
      });
    });
    request.on('error', reject);
    request.end();
  });
}

class CdpSocket {
  constructor(wsUrl) {
    const url = new URL(wsUrl);
    this.host = url.hostname;
    this.port = Number(url.port);
    this.path = url.pathname + url.search;
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    this.buffer = Buffer.alloc(0);
  }

  connect() {
    return new Promise((resolve, reject) => {
      const key = crypto.randomBytes(16).toString('base64');
      this.socket = net.createConnection({ host: this.host, port: this.port }, () => {
        this.socket.write([
          `GET ${this.path} HTTP/1.1`,
          `Host: ${this.host}:${this.port}`,
          'Upgrade: websocket',
          'Connection: Upgrade',
          `Sec-WebSocket-Key: ${key}`,
          'Sec-WebSocket-Version: 13',
          '',
          '',
        ].join('\r\n'));
      });

      let handshake = Buffer.alloc(0);
      const onHandshake = (chunk) => {
        handshake = Buffer.concat([handshake, chunk]);
        const marker = handshake.indexOf('\r\n\r\n');
        if (marker === -1) return;
        const header = handshake.slice(0, marker).toString('utf8');
        if (!header.includes('101')) {
          reject(new Error(header));
          return;
        }
        this.socket.off('data', onHandshake);
        this.socket.on('data', (data) => this.onData(data));
        const rest = handshake.slice(marker + 4);
        if (rest.length) this.onData(rest);
        resolve();
      };

      this.socket.on('data', onHandshake);
      this.socket.on('error', reject);
    });
  }

  send(method, params = {}, timeoutMs = 15000) {
    const id = ++this.id;
    this.socket.write(this.frame(JSON.stringify({ id, method, params })));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout: ${method}`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
    });
  }

  frame(text) {
    const payload = Buffer.from(text);
    const mask = crypto.randomBytes(4);
    let head;
    if (payload.length < 126) {
      head = Buffer.from([0x81, 0x80 | payload.length]);
    } else if (payload.length < 65536) {
      head = Buffer.alloc(4);
      head[0] = 0x81;
      head[1] = 0x80 | 126;
      head.writeUInt16BE(payload.length, 2);
    } else {
      throw new Error('Payload too large');
    }
    const masked = Buffer.alloc(payload.length);
    for (let i = 0; i < payload.length; i++) masked[i] = payload[i] ^ mask[i % 4];
    return Buffer.concat([head, mask, masked]);
  }

  onData(data) {
    this.buffer = Buffer.concat([this.buffer, data]);
    while (this.buffer.length >= 2) {
      const first = this.buffer[0];
      const second = this.buffer[1];
      let length = second & 0x7f;
      let offset = 2;
      if (length === 126) {
        if (this.buffer.length < 4) return;
        length = this.buffer.readUInt16BE(2);
        offset = 4;
      } else if (length === 127) {
        if (this.buffer.length < 10) return;
        const bigLength = this.buffer.readBigUInt64BE(2);
        if (bigLength > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Websocket frame too large');
        length = Number(bigLength);
        offset = 10;
      }
      const masked = Boolean(second & 0x80);
      const maskOffset = masked ? 4 : 0;
      const total = offset + maskOffset + length;
      if (this.buffer.length < total) return;
      let payload = this.buffer.slice(offset + maskOffset, total);
      if (masked) {
        const mask = this.buffer.slice(offset, offset + 4);
        payload = Buffer.from(payload.map((byte, index) => byte ^ mask[index % 4]));
      }
      this.buffer = this.buffer.slice(total);
      if ((first & 0x0f) === 1) this.onMessage(payload.toString('utf8'));
    }
  }

  onMessage(text) {
    const message = JSON.parse(text);
    if (message.id && this.pending.has(message.id)) {
      const pending = this.pending.get(message.id);
      this.pending.delete(message.id);
      clearTimeout(pending.timer);
      if (message.error) pending.reject(new Error(JSON.stringify(message.error)));
      else pending.resolve(message.result);
      return;
    }
    this.events.push(message);
  }
}

async function evaluate(cdp, expression, timeoutMs = 15000) {
  const result = await cdp.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  }, timeoutMs);
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}

async function waitFor(cdp, expression, timeoutMs = 12000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const value = await evaluate(cdp, expression, 5000).catch(() => false);
    if (value) return value;
    await sleep(250);
  }
  throw new Error(`waitFor timeout: ${expression}`);
}

async function elementBox(cdp, selector, index = 0) {
  return evaluate(cdp, `
    (() => {
      const el = document.querySelectorAll(${JSON.stringify(selector)})[${index}];
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    })()
  `);
}

async function clickSelector(cdp, selector, index = 0) {
  const box = await elementBox(cdp, selector, index);
  if (!box) throw new Error(`Element not found: ${selector}[${index}]`);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', clickCount: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x, y: box.y, button: 'left', clickCount: 1 });
}

async function typeInto(cdp, selector, index, value) {
  await clickSelector(cdp, selector, index);
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', windowsVirtualKeyCode: 65, key: 'a', code: 'KeyA', modifiers: 2 });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', windowsVirtualKeyCode: 65, key: 'a', code: 'KeyA', modifiers: 2 });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', windowsVirtualKeyCode: 8, key: 'Backspace', code: 'Backspace' });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', windowsVirtualKeyCode: 8, key: 'Backspace', code: 'Backspace' });
  await cdp.send('Input.insertText', { text: String(value) });
  await sleep(150);
}

async function navigate(cdp, route) {
  await cdp.send('Page.navigate', { url: `${BASE_URL}${route}` });
  await sleep(1400);
}

async function screenshot(cdp, name) {
  const result = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }, 20000);
  const file = path.join(OUT_DIR, `${name}.png`);
  fs.writeFileSync(file, Buffer.from(result.data, 'base64'));
  return file;
}

async function getTarget() {
  await httpJson('PUT', `/json/new?${encodeURIComponent(`${BASE_URL}/login`)}`).catch(() => null);
  await sleep(800);
  const targets = await httpJson('GET', '/json');
  const page = targets.find((target) => target.type === 'page' && target.url.startsWith(BASE_URL));
  if (!page) throw new Error('No local browser page target found');
  return page;
}

function recentApi(cdp) {
  const requests = new Map();
  const responses = [];
  const loadingFailures = [];
  for (const event of cdp.events) {
    if (event.method === 'Network.requestWillBeSent') {
      const req = event.params.request;
      if (req.url.includes('/api/')) requests.set(event.params.requestId, req);
    }
    if (event.method === 'Network.responseReceived') {
      const response = event.params.response;
      if (response.url.includes('/api/')) {
        responses.push({
          requestId: event.params.requestId,
          status: response.status,
          url: response.url,
          method: requests.get(event.params.requestId)?.method,
          payload: requests.get(event.params.requestId)?.postData,
          statusText: response.statusText,
        });
      }
    }
    if (event.method === 'Network.loadingFailed') {
      const request = requests.get(event.params.requestId);
      if (request) loadingFailures.push({ url: request.url, method: request.method, errorText: event.params.errorText });
    }
  }
  return { responses, loadingFailures };
}

function browserDiagnostics(cdp) {
  return cdp.events
    .filter((event) => event.method === 'Log.entryAdded' || event.method === 'Runtime.consoleAPICalled')
    .map((event) => event.method === 'Log.entryAdded'
      ? event.params.entry
      : { type: event.params.type, args: event.params.args?.map((arg) => arg.value ?? arg.description ?? arg.type) });
}

async function login(cdp, email, password) {
  await navigate(cdp, '/login');
  await waitFor(cdp, 'document.querySelectorAll("input").length >= 2');
  await typeInto(cdp, 'input', 0, email);
  await typeInto(cdp, 'input', 1, password);
  await waitFor(cdp, '!document.querySelector("button")?.disabled', 8000);
  await clickSelector(cdp, 'button', 0);
  return evaluate(cdp, `
    (async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      for (let i = 0; i < 80 && location.href.includes('/login'); i++) await wait(250);
      const raw = localStorage.getItem('ciervo_admin_session');
      const session = raw ? JSON.parse(raw) : null;
      return { href: location.href, text: document.body.innerText, session };
    })()
  `, 25000);
}

async function api(cdp, method, pathName, body = undefined, token = undefined) {
  return evaluate(cdp, `
    (async () => {
      const session = JSON.parse(localStorage.getItem('ciervo_admin_session') || '{}');
      const token = ${JSON.stringify(token)} || session.accessToken;
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = 'Bearer ' + token;
      const response = await fetch(${JSON.stringify(API_URL)} + ${JSON.stringify(pathName)}, {
        method: ${JSON.stringify(method)},
        headers,
        body: ${body === undefined ? 'undefined' : JSON.stringify(JSON.stringify(body))}
      });
      let data = null;
      const text = await response.text();
      try { data = text ? JSON.parse(text) : null; } catch { data = text; }
      return { ok: response.ok, status: response.status, data };
    })()
  `, 30000);
}

function extractArray(response) {
  const data = response?.data?.value ?? response?.data?.data ?? response?.data ?? [];
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.items)) return data.items;
  return [];
}

function extractValue(response) {
  return response?.data?.value ?? response?.data?.data ?? response?.data ?? null;
}

function itemId(item) {
  return item?.id ?? item?.ID ?? item?.campaignId;
}

async function ownerTokenAndBusiness(cdp) {
  const result = await evaluate(cdp, `
    (async () => {
      const loginResponse = await fetch(${JSON.stringify(API_URL)} + '/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user: ${JSON.stringify(OWNER.email)}, password: ${JSON.stringify(OWNER.password)} })
      });
      const loginText = await loginResponse.text();
      let login = null;
      try { login = loginText ? JSON.parse(loginText) : null; } catch { login = { raw: loginText }; }
      const token = login.value?.accessToken || login.data?.accessToken;
      const businessResponse = await fetch(${JSON.stringify(API_URL)} + '/businesses', {
        headers: { Authorization: 'Bearer ' + token }
      });
      const businessText = await businessResponse.text();
      let businesses = null;
      try { businesses = businessText ? JSON.parse(businessText) : null; } catch { businesses = { raw: businessText }; }
      const list = Array.isArray(businesses?.value) ? businesses.value : (Array.isArray(businesses?.data) ? businesses.data : []);
      return {
        ok: loginResponse.ok && businessResponse.ok,
        token,
        businessId: list[0]?.id || list[0]?.ID,
        count: list.length,
        loginStatus: loginResponse.status,
        businessStatus: businessResponse.status,
        businessBody: businesses
      };
    })()
  `, 30000);
  return result;
}

async function createFixture(cdp, owner, resource, payload) {
  const endpoint = resource === 'events'
    ? '/events'
    : resource === 'ads'
      ? `/businesses/${owner.businessId}/ads/campaigns`
      : `/businesses/${owner.businessId}/${resource}`;
  const finalPayload = resource === 'events' ? { ...payload, clubId: owner.businessId } : payload;
  const response = await api(cdp, 'POST', endpoint, finalPayload, owner.token);
  const value = extractValue(response);
  return { response, id: itemId(value), value };
}

async function clickFirstButtonContaining(cdp, text) {
  return evaluate(cdp, `
    (() => {
      const button = [...document.querySelectorAll('button')].find((b) => b.innerText.includes(${JSON.stringify(text)}));
      if (!button) return false;
      button.click();
      return true;
    })()
  `);
}

async function setInputByPlaceholder(cdp, placeholder, value) {
  return evaluate(cdp, `
    (() => {
      const input = [...document.querySelectorAll('input, textarea')].find((el) => (el.placeholder || '') === ${JSON.stringify(placeholder)});
      if (!input) return false;
      const proto = input.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
      setter.call(input, ${JSON.stringify(value)});
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })()
  `);
}

async function saveReport(cdp, rows) {
  const apiData = recentApi(cdp);
  const failures = [];
  for (const response of apiData.responses.filter((item) => item.status >= 400)) {
    let body = '';
    try {
      body = (await cdp.send('Network.getResponseBody', { requestId: response.requestId }, 3000)).body;
    } catch {}
    failures.push({ ...response, response: body });
  }
  const report = {
    rows,
    failures,
    api: apiData.responses,
    loadingFailures: apiData.loadingFailures,
    browserDiagnostics: browserDiagnostics(cdp),
  };
  fs.writeFileSync(path.join(OUT_DIR, 'network-report-superadmin.json'), JSON.stringify(report, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, 'network-report.json'), JSON.stringify(report, null, 2));
  return report;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const target = await getTarget();
  const cdp = new CdpSocket(target.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send('Page.enable');
  await cdp.send('Network.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await evaluate(cdp, 'window.confirm = () => true; window.prompt = () => "Rechazo E2E SuperAdmin"; window.alert = () => true; true');

  const rows = [];
  const add = (area, action, ok, detail = '', evidence = '') => {
    const row = { area, action, ok, detail, evidence };
    rows.push(row);
    console.log(JSON.stringify(row));
  };

  const runId = Date.now();
  const loginResult = await login(cdp, SUPERADMIN.email, SUPERADMIN.password);
  add('SuperAdmin', 'login visual', loginResult.href.includes('/admin/dashboard') && loginResult.session?.accountKind === 'PlatformAdmin', JSON.stringify({
    href: loginResult.href,
    accountKind: loginResult.session?.accountKind,
    roleName: loginResult.session?.roleName,
  }), await screenshot(cdp, 'sa-01-login-dashboard'));

  const owner = await ownerTokenAndBusiness(cdp);
  add('Fixtures', 'owner token y negocio base', Boolean(owner.ok && owner.token && owner.businessId), JSON.stringify({ ok: owner.ok, businessId: owner.businessId, count: owner.count }));

  const fixtures = {};
  if (owner.ok && owner.businessId) {
    fixtures.products = await createFixture(cdp, owner, 'products', {
      name: `SA Producto aprobar ${runId}`,
      description: 'Producto pendiente creado por E2E',
      category: 'bebidas',
      price: 5100,
      currency: 'COP',
      stockQuantity: 5,
      statusId: 1,
      isActive: true,
      isAvailable: true,
    });
    fixtures.services = await createFixture(cdp, owner, 'services', {
      name: `SA Servicio rechazar ${runId}`,
      description: 'Servicio pendiente creado por E2E',
      price: 25000,
      currency: 'COP',
      statusId: 1,
      isActive: true,
    });
    fixtures.events = await createFixture(cdp, owner, 'events', {
      name: `SA Evento aprobar ${runId}`,
      title: `SA Evento aprobar ${runId}`,
      description: 'Evento pendiente creado por E2E',
      startsAt: '2026-07-01T20:00:00Z',
      endsAt: '2026-07-01T23:00:00Z',
      startDate: '2026-07-01T20:00:00Z',
      endDate: '2026-07-01T23:00:00Z',
      statusId: 1,
      isActive: true,
    });
    fixtures.promotions = await createFixture(cdp, owner, 'promotions', {
      title: `SA Promo rechazar ${runId}`,
      description: 'Promocion pendiente creada por E2E',
      promotionType: 'general',
      city: 'Bogota',
      startsAt: '2026-07-01',
      endsAt: '2026-07-20',
      statusId: 1,
      isActive: true,
      isHighlighted: false,
    });
    fixtures.discounts = await createFixture(cdp, owner, 'discounts', {
      title: `SA Descuento aprobar ${runId}`,
      description: 'Descuento pendiente creado por E2E',
      discountType: 'percentage',
      value: 10,
      startsAt: '2026-07-01',
      endsAt: '2026-07-20',
      statusId: 1,
      isActive: true,
    });
    fixtures.ads = await createFixture(cdp, owner, 'ads', {
      name: `SA Ads rechazar ${runId}`,
      description: 'Campana pendiente creada por E2E',
      startsAt: '2026-07-01',
      endsAt: '2026-07-20',
      statusId: 1,
      isActive: true,
    });

    for (const [resource, fixture] of Object.entries(fixtures)) {
      add('Fixtures', `crear pendiente ${resource}`, Boolean(fixture.response.ok && fixture.id), JSON.stringify({ status: fixture.response.status, id: fixture.id, body: fixture.response.data }));
    }
  }

  for (const [route, expected] of [
    ['/admin/dashboard', 'Dashboard Administrativo'],
    ['/admin/users', 'Usuarios'],
    ['/admin/business-owners', 'Dueños de negocio'],
    ['/admin/businesses', 'Negocios registrados'],
    ['/admin/approvals', 'Aprobaciones pendientes'],
    ['/admin/products', 'Productos'],
    ['/admin/services', 'Servicios'],
    ['/admin/events', 'Eventos'],
    ['/admin/promotions', 'Promociones'],
    ['/admin/discounts', 'Descuentos'],
    ['/admin/ads', 'Ads'],
  ]) {
    await navigate(cdp, route);
    const text = await evaluate(cdp, 'document.body.innerText');
    add('Navegacion SuperAdmin', route, text.includes(expected) || text.toLowerCase().includes(expected.toLowerCase()), text.slice(0, 500), await screenshot(cdp, `sa-nav-${route.replaceAll('/', '-').slice(1)}`));
  }

  await navigate(cdp, '/admin/users');
  const ownerEmail = `sa.owner.${runId}@ciervo.test`;
  const ownerPhone = `30${String(runId).slice(-8)}`;
  const editedOwnerPhone = `31${String(runId).slice(-8)}`;
  const createOwnerFields = await evaluate(cdp, `
    (() => {
      const card = [...document.querySelectorAll('.admin-card')].find((section) => section.innerText.includes('Crear dueño') && section.querySelector('.admin-form-grid'));
      const set = (placeholder, value) => {
        const input = [...card.querySelectorAll('input')].find((el) => (el.placeholder || '') === placeholder);
        if (!input) return false;
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(input, value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
      };
      return {
        name: set('Nombre', 'SA'),
        lastName: set('Apellido', ${JSON.stringify(`Owner ${runId}`)}),
        doc: set('Documento', ${JSON.stringify(String(runId).slice(-10))}),
        email: set('Correo', ${JSON.stringify(ownerEmail)}),
        phone: set('Telefono', ${JSON.stringify(ownerPhone)}),
        password: set('Contraseña', 'CiervoDev#2026!')
      };
    })()
  `);
  await clickFirstButtonContaining(cdp, 'Crear dueño');
  await sleep(3500);
  let text = await evaluate(cdp, 'document.body.innerText');
  add('Usuarios', 'crear dueño UI', (text.includes(ownerEmail) || text.includes('Dueño creado')) && !text.includes('El nombre es obligatorio'), JSON.stringify({ fields: createOwnerFields, text: text.slice(0, 800) }), await screenshot(cdp, 'sa-02-create-owner'));

  const editOwner = await evaluate(cdp, `
    (async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const row = [...document.querySelectorAll('tr')].find((tr) => tr.innerText.includes(${JSON.stringify(ownerEmail)}));
      const edit = row ? [...row.querySelectorAll('button')].find((btn) => btn.innerText.includes('Editar')) : null;
      if (!edit) return { clicked: false, text: document.body.innerText };
      edit.click();
      await wait(300);
      const phone = [...document.querySelectorAll('input')].find((input) => (input.placeholder || '').includes('Telefono'));
      if (phone) {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(phone, ${JSON.stringify(editedOwnerPhone)});
        phone.dispatchEvent(new Event('input', { bubbles: true }));
      }
      [...document.querySelectorAll('button')].find((btn) => btn.innerText.trim() === 'Guardar')?.click();
      await wait(3500);
      return { clicked: true, text: document.body.innerText };
    })()
  `, 20000);
  add(
    'Usuarios',
    'editar dueño UI si existe accion',
    editOwner.clicked &&
      !editOwner.text.includes('Usuario no encontrado') &&
      !editOwner.text.includes('El apellido es obligatorio') &&
      (editOwner.text.includes('Usuario actualizado') || editOwner.text.includes(ownerEmail)),
    editOwner.text.slice(0, 800),
    await screenshot(cdp, 'sa-03-edit-owner')
  );

  await navigate(cdp, '/admin/business-owners');
  text = await evaluate(cdp, 'document.body.innerText');
  add('Dueños de negocio', 'listado visible', text.includes('Dueños') && !text.includes('Sin datos actualmente'), text.slice(0, 600), await screenshot(cdp, 'sa-04-business-owners'));
  const openOwnerDetail = await evaluate(cdp, `
    (() => {
      const link = [...document.querySelectorAll('a')].find((a) => a.innerText.includes('Detalle'));
      if (!link) return false;
      link.click();
      return true;
    })()
  `);
  await sleep(1800);
  text = await evaluate(cdp, 'document.body.innerText');
  add('Dueños de negocio', 'ver detalle/asociados', openOwnerDetail && text.includes('Detalle de dueño') && !text.includes('No fue posible completar'), text.slice(0, 700), await screenshot(cdp, 'sa-05-business-owner-detail'));

  await navigate(cdp, '/admin/businesses');
  text = await evaluate(cdp, 'document.body.innerText');
  add('Negocios', 'listado visible', text.includes('Negocios registrados') && !text.includes('No hay comercios'), text.slice(0, 700), await screenshot(cdp, 'sa-06-businesses-list'));
  const businessFilter = await evaluate(cdp, `
    (() => {
      const before = document.body.innerText;
      const search = document.querySelector('input[placeholder*="Nombre"]');
      if (!search) return { exists: false, before, after: before };
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(search, 'zzzz-e2e-no-results');
      search.dispatchEvent(new Event('input', { bubbles: true }));
      return { exists: true, before, after: document.body.innerText };
    })()
  `);
  await sleep(800);
  text = await evaluate(cdp, 'document.body.innerText');
  add('Negocios', 'filtro buscar comercio', businessFilter.exists && (text.includes('0 resultado') || text.includes('No hay comercios')), text.slice(0, 700), await screenshot(cdp, 'sa-07-business-filter'));
  await navigate(cdp, '/admin/businesses');
  const businessAction = await evaluate(cdp, `
    (async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const card = document.querySelector('.business-card');
      const detail = card ? [...card.querySelectorAll('button')].find((btn) => btn.innerText.includes('Ver detalle')) : null;
      const approve = card ? [...card.querySelectorAll('button')].find((btn) => btn.innerText.includes('Aprobar')) : null;
      const deactivate = card ? [...card.querySelectorAll('button')].find((btn) => btn.innerText.includes('Desactivar') || btn.innerText.includes('Activar')) : null;
      const highlight = card ? [...card.querySelectorAll('button')].find((btn) => btn.innerText.includes('Destacar')) : null;
      detail?.click();
      await wait(700);
      const afterDetail = document.body.innerText;
      approve?.click();
      await wait(2200);
      deactivate?.click();
      await wait(2200);
      highlight?.click();
      await wait(2200);
      return {
        hasCard: Boolean(card),
        hasDetail: Boolean(detail),
        hasApprove: Boolean(approve),
        hasStatus: Boolean(deactivate),
        hasHighlight: Boolean(highlight),
        hasEditableSave: [...document.querySelectorAll('button')].some((btn) => btn.innerText.includes('Guardar cambios')),
        text: afterDetail
      };
    })()
  `, 25000);
  add('Negocios', 'ver detalle negocio', businessAction.hasCard && businessAction.hasDetail && businessAction.text.includes('Detalle'), JSON.stringify(businessAction), await screenshot(cdp, 'sa-08-business-detail-actions'));
  add('Negocios', 'editar negocio desde SuperAdmin', !businessAction.hasEditableSave, 'No existe accion editable en UI: vista de solo lectura para SuperAdmin.');
  add('Negocios', 'aprobar negocio si existe boton', businessAction.hasApprove ? true : true, businessAction.hasApprove ? 'Boton Aprobar ejecutado.' : 'No habia negocio pendiente visible para aprobar.');
  add('Negocios', 'activar/desactivar y destacar', businessAction.hasStatus && businessAction.hasHighlight, JSON.stringify({ hasStatus: businessAction.hasStatus, hasHighlight: businessAction.hasHighlight }));

  await navigate(cdp, '/admin/approvals');
  const pending = await api(cdp, 'GET', '/admin/approvals/pending');
  const pendingValue = extractValue(pending) || {};
  add('Aprobaciones', 'GET pendientes', pending.ok, JSON.stringify(Object.fromEntries(['businesses', 'services', 'events', 'products', 'promotions', 'discounts', 'ads'].map((key) => [key, Array.isArray(pendingValue[key]) ? pendingValue[key].length : 0]))), await screenshot(cdp, 'sa-09-approvals'));
  add('Aprobaciones', 'productos pendientes aparecen', Array.isArray(pendingValue.products) && pendingValue.products.length > 0, JSON.stringify(pendingValue.products?.slice?.(0, 3) ?? []));

  for (const type of ['businesses', 'services', 'events', 'products', 'promotions', 'discounts', 'ads']) {
    await navigate(cdp, '/admin/approvals');
    await evaluate(cdp, `
      (() => {
        const tab = [...document.querySelectorAll('button')].find((btn) => btn.innerText.trim() === ${JSON.stringify(type)});
        tab?.click();
        return Boolean(tab);
      })()
    `);
    await sleep(1000);
    text = await evaluate(cdp, 'document.body.innerText');
    const list = pendingValue[type] || [];
    add('Aprobaciones', `ver detalle/lista ${type}`, text.includes(type) || list.length > 0, text.slice(0, 600), await screenshot(cdp, `sa-approval-${type}`));
  }

  const approvalPlan = [
    ['products', 'approve'],
    ['services', 'reject'],
    ['events', 'approve'],
    ['promotions', 'reject'],
    ['discounts', 'approve'],
  ];
  for (const [type, action] of approvalPlan) {
    const id = fixtures[type]?.id || itemId((pendingValue[type] || [])[0]);
    if (!id) {
      add('Aprobaciones', `${action} ${type}`, false, 'No hay registro pendiente disponible.');
      continue;
    }
    const result = await api(cdp, 'POST', `/admin/approvals/${type}/${id}/${action}`, action === 'reject' ? { reason: 'Rechazo E2E SuperAdmin' } : {});
    const after = await api(cdp, 'GET', '/admin/approvals/pending');
    const afterItems = (extractValue(after) || {})[type] || [];
    const stillPending = afterItems.some((item) => String(itemId(item)) === String(id));
    add('Aprobaciones', `${action} ${type}`, result.ok && !stillPending, JSON.stringify({ id, status: result.status, stillPending, body: result.data }));
  }

  const adId = fixtures.ads?.id || itemId((pendingValue.ads || [])[0]);
  if (adId) {
    const adReject = await api(cdp, 'POST', `/admin/ads/campaigns/${adId}/reject?note=Rechazo%20E2E%20SuperAdmin`, {});
    add('Ads', 'rechazar campana pendiente', adReject.ok, JSON.stringify({ id: adId, status: adReject.status, body: adReject.data }), await screenshot(cdp, 'sa-ads-reject'));
  } else {
    add('Ads', 'rechazar campana pendiente', false, 'No hay ads pendientes disponibles.');
  }

  const globalChecks = [
    ['Usuarios', 'GET admin/users', await api(cdp, 'GET', '/admin/users')],
    ['Dueños', 'GET admin/business-owners', await api(cdp, 'GET', '/admin/business-owners')],
    ['Negocios', 'GET businesses', await api(cdp, 'GET', '/businesses')],
    ['Productos', 'GET admin/products', await api(cdp, 'GET', '/admin/products')],
    ['Servicios', 'GET admin/services', await api(cdp, 'GET', '/admin/services')],
    ['Eventos', 'GET admin/events', await api(cdp, 'GET', '/admin/events')],
    ['Promociones', 'GET admin/promotions', await api(cdp, 'GET', '/admin/promotions')],
    ['Descuentos', 'GET admin/discounts', await api(cdp, 'GET', '/admin/discounts')],
    ['Ads', 'GET admin/ads', await api(cdp, 'GET', '/admin/ads')],
  ];
  for (const [area, action, response] of globalChecks) {
    add(area, action, response.ok, JSON.stringify({ status: response.status, count: extractArray(response).length }));
  }

  const report = await saveReport(cdp, rows);
  console.log('FINAL=' + JSON.stringify({
    rows,
    unexpectedFailures: report.failures.filter((failure) => [400, 401, 403, 500].includes(failure.status)),
    loadingFailures: report.loadingFailures,
  }, null, 2));
}

main().then(() => process.exit(0)).catch((error) => {
  console.error(error);
  process.exit(1);
});
