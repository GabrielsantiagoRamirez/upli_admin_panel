const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const net = require('net');
const path = require('path');

const CDP_PORT = Number(process.env.CDP_PORT || 9444);
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:4201';
const OUT_DIR = path.join(process.cwd(), 'validation-artifacts');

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

  send(method, params = {}, timeoutMs = 12000) {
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
        if (bigLength > BigInt(Number.MAX_SAFE_INTEGER)) {
          throw new Error('Websocket frame too large');
        }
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

async function evaluate(cdp, expression, timeoutMs = 12000) {
  const result = await cdp.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  }, timeoutMs);
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}

async function waitFor(cdp, expression, timeoutMs = 10000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const value = await evaluate(cdp, expression, 4000).catch(() => false);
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
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
        width: rect.width,
        height: rect.height
      };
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
  await sleep(1200);
}

async function screenshot(cdp, name) {
  const result = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }, 15000);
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
          headers: response.headers,
        });
      }
    }
    if (event.method === 'Network.loadingFailed') {
      const request = requests.get(event.params.requestId);
      if (request) {
        loadingFailures.push({
          requestId: event.params.requestId,
          url: request.url,
          method: request.method,
          payload: request.postData,
          errorText: event.params.errorText,
          blockedReason: event.params.blockedReason,
          corsErrorStatus: event.params.corsErrorStatus,
        });
      }
    }
  }
  return { responses, loadingFailures };
}

function browserDiagnostics(cdp) {
  return cdp.events
    .filter((event) => event.method === 'Log.entryAdded' || event.method === 'Runtime.consoleAPICalled')
    .map((event) => {
      if (event.method === 'Log.entryAdded') return event.params.entry;
      return {
        type: event.params.type,
        args: event.params.args?.map((arg) => arg.value ?? arg.description ?? arg.type),
      };
    });
}

async function login(cdp, email, password) {
  await navigate(cdp, '/login');
  await waitFor(cdp, 'document.querySelectorAll("input").length >= 2');
  await typeInto(cdp, 'input', 0, email);
  await typeInto(cdp, 'input', 1, password);
  await waitFor(cdp, '!document.querySelector("button")?.disabled', 8000);
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', windowsVirtualKeyCode: 13, key: 'Enter', code: 'Enter' });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', windowsVirtualKeyCode: 13, key: 'Enter', code: 'Enter' });
  await sleep(1000);
  await clickSelector(cdp, 'button', 0);
  return evaluate(cdp, `
    (async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      for (let i = 0; i < 60 && location.href.includes('/login'); i++) await wait(250);
      return {
        href: location.href,
        text: document.body.innerText,
        values: [...document.querySelectorAll('input')].map(input => input.value),
        buttonDisabled: document.querySelector('button')?.disabled ?? null
      };
    })()
  `, 20000);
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

  await cdp.send('Page.setDownloadBehavior', { behavior: 'deny' }).catch(() => null);
  await evaluate(cdp, 'window.confirm = () => true; window.alert = () => true; true');

  const rows = [];
  const add = (area, action, ok, detail = '', evidence = '') => {
    const row = { area, action, ok, detail, evidence };
    rows.push(row);
    console.log(JSON.stringify(row));
  };
  const saveReport = async () => {
    const apiData = recentApi(cdp);
    const api = apiData.responses;
    const failures = [];
    for (const response of api.filter((item) => item.status >= 400)) {
      let body = '';
      try {
        body = (await cdp.send('Network.getResponseBody', { requestId: response.requestId }, 3000)).body;
      } catch {}
      failures.push({ ...response, response: body });
    }
    fs.writeFileSync(path.join(OUT_DIR, 'network-report.json'), JSON.stringify({
      rows,
      failures,
      api,
      loadingFailures: apiData.loadingFailures,
      browserDiagnostics: browserDiagnostics(cdp),
    }, null, 2));
    return { rows, failures, loadingFailures: apiData.loadingFailures };
  };

  let ownerLoginOk = false;
  if (process.env.SESSION_JSON) {
    await navigate(cdp, '/login');
    await evaluate(cdp, `
      localStorage.setItem('ciervo_admin_session', ${JSON.stringify(process.env.SESSION_JSON)});
      true
    `);
    await navigate(cdp, '/owner/businesses');
    const href = await evaluate(cdp, 'location.href');
    ownerLoginOk = href.includes('/owner/');
    add('Login Dueño', 'sesion inyectada para aislar CORS', ownerLoginOk, href, await screenshot(cdp, '01-owner-login'));
  } else {
    try {
      const owner = await login(cdp, 'will@gmail.com', 'will@gmail.com');
      ownerLoginOk = owner.href.includes('/owner/');
      add('Login Dueño', 'login visual', ownerLoginOk, JSON.stringify(owner), await screenshot(cdp, '01-owner-login'));
      const sessionCheck = await evaluate(cdp, `
        (() => {
          const raw = localStorage.getItem('ciervo_admin_session');
          const session = raw ? JSON.parse(raw) : null;
          return {
            hasSession: Boolean(session),
            hasAccessToken: Boolean(session?.accessToken),
            hasRefreshToken: Boolean(session?.refreshToken),
            accountKind: session?.accountKind,
            businessRoleId: session?.businessRoleId,
            accessTokenExpiresAt: session?.accessTokenExpiresAt,
            refreshTokenExpiresAt: session?.refreshTokenExpiresAt
          };
        })()
      `);
      add('Login Dueño', 'tokens guardados', Boolean(sessionCheck.hasAccessToken && sessionCheck.hasRefreshToken), JSON.stringify(sessionCheck), await screenshot(cdp, '01-owner-login'));
    } catch (error) {
      add('Login Dueño', 'login visual', false, error.message, await screenshot(cdp, '01-owner-login-error').catch(() => ''));
    }
  }

  if (!ownerLoginOk) {
    console.log('FINAL=' + JSON.stringify(await saveReport(), null, 2));
    return;
  }

  await navigate(cdp, '/owner/businesses');
  let text = await evaluate(cdp, 'document.body.innerText');
  const hubShot = await screenshot(cdp, '02-owner-hub');
  add('Hub Mis Negocios', 'pantalla visible', text.includes('Mis comercios') || text.includes('Mis negocios'), text.slice(0, 300), hubShot);
  ['Staff', 'Servicios', 'Eventos', 'Reservas', 'Pagos', 'Productos', 'Promociones', 'Descuentos', 'Ads'].forEach((label) => {
    add('Hub Mis Negocios', `acceso ${label}`, text.includes(label), '', hubShot);
  });

  for (const [route, label] of [
    ['services', 'Servicios'],
    ['events', 'Eventos'],
    ['bookings', 'Reservas'],
    ['products', 'Productos'],
    ['promotions', 'Promociones'],
    ['discounts', 'Descuentos'],
    ['payments', 'Pagos'],
    ['staff', 'Personal'],
    ['ads', 'Ads'],
  ]) {
    await navigate(cdp, `/owner/businesses/1/${route}`);
    text = await evaluate(cdp, 'document.body.innerText');
    add('Navegación Dueño', route, text.includes(label), text.slice(0, 250), await screenshot(cdp, `nav-${route}`));
  }

  await navigate(cdp, '/owner/businesses/1/services');
  const serviceName = `Servicio UI ${Date.now()}`;
  const serviceCreate = await evaluate(cdp, `
    (async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const set = (idx, value) => {
        const input = [...document.querySelectorAll('.editor input')][idx];
        if (!input) return;
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(input, value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      };
      set(0, ${JSON.stringify(serviceName)});
      set(1, 'Servicio creado desde UI E2E');
      set(2, '25000');
      set(3, 'COP');
      [...document.querySelectorAll('button')].find(b => b.innerText.includes('Crear servicio'))?.click();
      await wait(2500);
      return document.body.innerText;
    })()
  `, 15000);
  add('Servicios', 'crear servicio UI', serviceCreate.includes(serviceName) || serviceCreate.includes('guardado'), serviceCreate.slice(0, 500), await screenshot(cdp, '10-service-create'));

  const serviceEdit = await evaluate(cdp, `
    (async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const card = [...document.querySelectorAll('.service-item')].find(item => item.innerText.includes(${JSON.stringify(serviceName)}));
      [...card?.querySelectorAll('button') ?? []].find(b => b.innerText.includes('Editar'))?.click();
      await wait(300);
      const input = [...document.querySelectorAll('.editor input')][0];
      if (input) {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(input, ${JSON.stringify(`${serviceName} editado`)});
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
      [...document.querySelectorAll('button')].find(b => b.innerText.includes('Guardar cambios'))?.click();
      await wait(2500);
      return document.body.innerText;
    })()
  `, 15000);
  add('Servicios', 'editar servicio UI', serviceEdit.includes('editado') || serviceEdit.includes('actualizado'), serviceEdit.slice(0, 500), await screenshot(cdp, '11-service-edit'));

  const serviceDelete = await evaluate(cdp, `
    (async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      window.confirm = () => true;
      const card = [...document.querySelectorAll('.service-item')].find(item => item.innerText.includes(${JSON.stringify(serviceName)}));
      [...card?.querySelectorAll('button') ?? []].find(b => b.innerText.includes('Eliminar'))?.click();
      await wait(2500);
      return document.body.innerText;
    })()
  `, 15000);
  add('Servicios', 'eliminar servicio UI', !serviceDelete.includes(serviceName) || serviceDelete.includes('eliminado'), serviceDelete.slice(0, 500), await screenshot(cdp, '12-service-delete'));

  await navigate(cdp, '/owner/businesses/1/events');
  const eventName = `Evento UI ${Date.now()}`;
  const eventCreate = await evaluate(cdp, `
    (async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const values = [${JSON.stringify(eventName)}, 'Evento creado desde UI E2E', '2026-07-01T20:00', '2026-07-01T23:00'];
      [...document.querySelectorAll('.editor input')].forEach((input, idx) => {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(input, values[idx] ?? '');
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
      [...document.querySelectorAll('button')].find(b => b.innerText.includes('Crear evento'))?.click();
      await wait(3000);
      return document.body.innerText;
    })()
  `, 18000);
  add('Eventos', 'crear evento UI', eventCreate.includes(eventName) || eventCreate.includes('guardado'), eventCreate.slice(0, 500), await screenshot(cdp, '13-event-create'));

  const eventEdit = await evaluate(cdp, `
    (async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const card = [...document.querySelectorAll('.event-item')].find(item => item.innerText.includes(${JSON.stringify(eventName)}));
      [...card?.querySelectorAll('button') ?? []].find(b => b.innerText.includes('Editar'))?.click();
      await wait(300);
      const input = [...document.querySelectorAll('.editor input')][0];
      if (input) {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(input, ${JSON.stringify(`${eventName} editado`)});
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
      [...document.querySelectorAll('button')].find(b => b.innerText.includes('Guardar cambios'))?.click();
      await wait(3000);
      return document.body.innerText;
    })()
  `, 18000);
  add('Eventos', 'editar evento UI', eventEdit.includes('editado') || eventEdit.includes('actualizado'), eventEdit.slice(0, 500), await screenshot(cdp, '14-event-edit'));

  const eventPublishCancel = await evaluate(cdp, `
    (async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      let card = [...document.querySelectorAll('.event-item')].find(item => item.innerText.includes(${JSON.stringify(eventName)}));
      [...card?.querySelectorAll('button') ?? []].find(b => b.innerText.includes('Publicar'))?.click();
      await wait(2200);
      card = [...document.querySelectorAll('.event-item')].find(item => item.innerText.includes(${JSON.stringify(eventName)}));
      [...card?.querySelectorAll('button') ?? []].find(b => b.innerText.includes('Cancelar'))?.click();
      await wait(2500);
      return document.body.innerText;
    })()
  `, 18000);
  add('Eventos', 'publicar/cancelar evento UI', eventPublishCancel.includes(eventName) || eventPublishCancel.includes('Evento'), eventPublishCancel.slice(0, 500), await screenshot(cdp, '15-event-publish-cancel'));

  await navigate(cdp, '/owner/businesses/1/products');
  const productName = `Producto UI ${Date.now()}`;
  const productCreate = await evaluate(cdp, `
    (async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const inputs = [...document.querySelectorAll('input')];
      const set = (idx, value) => {
        if (!inputs[idx]) return;
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(inputs[idx], value);
        inputs[idx].dispatchEvent(new Event('input', { bubbles: true }));
      };
      set(0, ${JSON.stringify(productName)});
      set(1, 'Producto creado desde UI E2E');
      set(2, 'bebidas');
      set(3, '5100');
      set(4, 'COP');
      set(5, '7');
      [...document.querySelectorAll('button')].find(b => b.innerText.includes('Crear'))?.click();
      await wait(2500);
      return document.body.innerText;
    })()
  `, 15000);
  add('Productos', 'crear producto UI', productCreate.includes(productName) || productCreate.includes('Registro guardado'), productCreate.slice(0, 500), await screenshot(cdp, '03-product-create'));

  const productEdit = await evaluate(cdp, `
    (async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      window.confirm = () => true;
      const rows = [...document.querySelectorAll('tr')];
      const row = rows.find(r => r.innerText.includes(${JSON.stringify(productName)}));
      row?.querySelector('button')?.click();
      await wait(400);
      const inputs = [...document.querySelectorAll('input')];
      if (inputs[0]) {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(inputs[0], ${JSON.stringify(`${productName} editado`)});
        inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
      }
      [...document.querySelectorAll('button')].find(b => b.innerText.includes('Guardar cambios'))?.click();
      await wait(2200);
      return document.body.innerText;
    })()
  `, 15000);
  add('Productos', 'editar producto UI', productEdit.includes('editado') || productEdit.includes('actualizado'), productEdit.slice(0, 500), await screenshot(cdp, '04-product-edit'));

  const productDelete = await evaluate(cdp, `
    (async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      window.confirm = () => true;
      const row = [...document.querySelectorAll('tr')].find(r => r.innerText.includes(${JSON.stringify(productName)}));
      const del = row ? [...row.querySelectorAll('button')].find(b => b.innerText.includes('Eliminar')) : null;
      del?.click();
      await wait(2200);
      return document.body.innerText;
    })()
  `, 15000);
  add('Productos', 'eliminar producto UI', !productDelete.includes(productName) || productDelete.includes('Registro eliminado'), productDelete.slice(0, 500), await screenshot(cdp, '05-product-delete'));

  await navigate(cdp, '/owner/businesses/1/bookings');
  text = await evaluate(cdp, 'document.body.innerText');
  add('Reservas', 'ver reserva QA/listado', text.includes('Reservas') && !text.includes('No hay reservas'), text.slice(0, 500), await screenshot(cdp, '06-bookings'));
  const bookingChange = await evaluate(cdp, `
    (async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      window.confirm = () => true;
      const btn = [...document.querySelectorAll('button')].find(b => b.innerText.includes('Confirmar')) 
        || [...document.querySelectorAll('button')].find(b => b.innerText.includes('Cancelar'));
      btn?.click();
      await wait(2200);
      return { clicked: Boolean(btn), text: document.body.innerText };
    })()
  `, 15000);
  add('Reservas', 'cambiar estado UI', bookingChange.clicked && (bookingChange.text.includes('confirmed') || bookingChange.text.includes('cancelled') || bookingChange.text.includes('actualizado')), bookingChange.text.slice(0, 500), await screenshot(cdp, '07-booking-status'));

  await navigate(cdp, '/login');
  const staff = await login(cdp, 'qa.staff@ciervo.test', 'CiervoDev#2026!');
  text = staff.text || await evaluate(cdp, 'document.body.innerText');
  const staffShot = await screenshot(cdp, '08-staff-login');
  add('Login Staff QA', 'login visual', staff.href.includes('/staff'), staff.href, staffShot);
  ['Servicios', 'Reservas', 'Pagos'].forEach((label) => add('Permisos Staff', `ve ${label}`, text.includes(label), '', staffShot));
  ['Mis negocios', 'Crear negocio', 'Staff'].forEach((label) => add('Permisos Staff', `oculta ${label}`, !text.includes(label), '', staffShot));

  await login(cdp, 'will@gmail.com', 'will@gmail.com');
  await navigate(cdp, '/owner/businesses/new');
  const createBiz = await evaluate(cdp, `
    (async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const input = [...document.querySelectorAll('input')].find(i => i.closest('.filter-group')?.innerText.includes('Nombre comercio'));
      if (input) {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(input, 'Negocio UI Sin Ubicacion');
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
      [...document.querySelectorAll('button')].find(b => b.innerText.includes('Crear comercio') || b.innerText.includes('Guardar cambios'))?.click();
      await wait(2000);
      return document.body.innerText;
    })()
  `, 15000);
  add('Crear negocio', 'mensaje ubicación faltante', createBiz.includes('Completa') || createBiz.includes('obligatoria') || createBiz.includes('ubicacion') || createBiz.includes('coorden'), createBiz.slice(0, 800), await screenshot(cdp, '09-create-business-location'));

  await login(cdp, 'will@gmail.com', 'will@gmail.com');
  const apiCountBeforeRefreshTest = recentApi(cdp).responses.length;
  await evaluate(cdp, `
    (() => {
      const raw = localStorage.getItem('ciervo_admin_session');
      const session = raw ? JSON.parse(raw) : {};
      session.accessToken = 'expired.invalid.token';
      localStorage.setItem('ciervo_admin_session', JSON.stringify(session));
      return true;
    })()
  `);
  await navigate(cdp, '/owner/businesses');
  await sleep(2500);
  const refreshAfter = recentApi(cdp).responses.slice(apiCountBeforeRefreshTest);
  const refreshUrls = refreshAfter.map(item => item.url).filter(url => /refresh/i.test(url));
  const refreshState = await evaluate(cdp, `({
    href: location.href,
    hasSession: Boolean(localStorage.getItem('ciervo_admin_session')),
    body: document.body.innerText.slice(0, 300)
  })`);
  add('Auth Refresh', 'accessToken expirado usa refreshToken', refreshUrls.length > 0 && !refreshState.href.includes('/login'), JSON.stringify({ refreshUrls, refreshState, api: refreshAfter }), await screenshot(cdp, '16-refresh-token'));

  console.log('FINAL=' + JSON.stringify(await saveReport(), null, 2));
}

main().then(() => {
  process.exit(0);
}).catch((error) => {
  console.error(error);
  process.exit(1);
});
