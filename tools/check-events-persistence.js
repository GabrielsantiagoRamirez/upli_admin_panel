const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const net = require('net');
const path = require('path');

const CDP_PORT = Number(process.env.CDP_PORT || 9444);
const BASE_URL = process.env.BASE_URL || 'http://localhost:4200';
const OUT_DIR = path.join(process.cwd(), 'validation-artifacts');
const EVENT_TITLE = process.env.EVENT_TITLE;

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
        if (!header.includes('101')) return reject(new Error(header));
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
    const head = payload.length < 126
      ? Buffer.from([0x81, 0x80 | payload.length])
      : Buffer.from([0x81, 0x80 | 126, payload.length >> 8, payload.length & 0xff]);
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
      if ((first & 0x0f) !== 1) continue;
      const message = JSON.parse(payload.toString('utf8'));
      if (message.id && this.pending.has(message.id)) {
        const pending = this.pending.get(message.id);
        this.pending.delete(message.id);
        clearTimeout(pending.timer);
        message.error ? pending.reject(new Error(JSON.stringify(message.error))) : pending.resolve(message.result);
      }
    }
  }

  close() {
    this.socket?.end();
  }
}

async function main() {
  if (!EVENT_TITLE) throw new Error('EVENT_TITLE env var is required');
  const pages = await httpJson('GET', '/json/list');
  const page = pages.find((item) => item.type === 'page' && item.url.startsWith(BASE_URL));
  if (!page) throw new Error(`No local browser page target found for ${BASE_URL}`);

  const cdp = new CdpSocket(page.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Page.navigate', { url: `${BASE_URL}/owner/businesses/1/events` });
  await sleep(2500);
  await cdp.send('Page.reload', { ignoreCache: true });
  await sleep(3500);

  const result = await cdp.send('Runtime.evaluate', {
    expression: `document.body.innerText`,
    returnByValue: true,
  });
  const body = result.result.value || '';
  const screenshot = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  const evidence = path.join(OUT_DIR, '17-events-reload-persistence.png');
  fs.writeFileSync(evidence, Buffer.from(screenshot.data, 'base64'));
  cdp.close();

  console.log(JSON.stringify({
    ok: body.includes(EVENT_TITLE),
    eventTitle: EVENT_TITLE,
    hasTrackingError: body.includes('The instance of entity type'),
    href: `${BASE_URL}/owner/businesses/1/events`,
    evidence,
    excerpt: body.slice(0, 1200),
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
