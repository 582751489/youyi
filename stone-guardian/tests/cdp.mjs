// 零依赖 CDP 驱动：用 Node 22 内置 WebSocket/fetch 操控 chrome-headless-shell。
const BASE = 'http://127.0.0.1:9222';

export async function openTab(url) {
  let res;
  try {
    res = await fetch(BASE + '/json/new?' + encodeURIComponent(url), { method: 'PUT' });
    if (!res.ok) throw new Error('PUT failed ' + res.status);
  } catch (_) {
    res = await fetch(BASE + '/json/new?' + encodeURIComponent(url));
  }
  const tab = await res.json();
  return tab;
}

export class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.waits = new Map();
    this.events = [];
    this.errors = [];
    this.consoleErrors = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', () => resolve());
      this.ws.addEventListener('error', (e) => reject(e));
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.waits.has(msg.id)) {
        const { resolve, reject } = this.waits.get(msg.id);
        this.waits.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
        if (msg.method === 'Runtime.exceptionThrown') {
          const d = msg.params.exceptionDetails;
          this.errors.push(d.exception ? d.exception.description : d.text);
        } else if (msg.method === 'Runtime.consoleAPICalled' && (msg.params.type === 'error' || msg.params.type === 'warning')) {
          this.consoleErrors.push(msg.params.args.map((a) => a.value || a.description || '').join(' '));
        } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
          this.consoleErrors.push(msg.params.entry.text);
        }
      }
    });
  }

  send(method, params = {}) {
    const id = ++this.id;
    const p = new Promise((resolve, reject) => this.waits.set(id, { resolve, reject }));
    this.ws.send(JSON.stringify({ id, method, params }));
    return p;
  }

  async enable() {
    await this.ready;
    await this.send('Page.enable');
    await this.send('Runtime.enable');
    await this.send('Log.enable');
  }

  async navigate(url) {
    const loaded = this.waitEvent('Page.loadEventFired', 15000);
    await this.send('Page.navigate', { url });
    await loaded;
  }

  waitEvent(name, timeoutMs = 10000) {
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('等待事件超时: ' + name)), timeoutMs);
      const check = () => {
        const ev = this.events.find((e) => e.method === name);
        if (ev) { clearTimeout(t); resolve(ev); return true; }
        return false;
      };
      if (!check()) {
        const timer = setInterval(() => { if (check()) clearInterval(timer); }, 100);
      }
    });
  }

  async eval(expression, awaitPromise = true) {
    const r = await this.send('Runtime.evaluate', {
      expression, awaitPromise, returnByValue: true, timeout: 20000,
    });
    if (r.exceptionDetails) {
      throw new Error(r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text);
    }
    return r.result.value;
  }

  async sleep(ms) {
    await this.eval('new Promise(r => setTimeout(r, ' + ms + '))');
  }

  async screenshot(path) {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    const { writeFileSync } = await import('node:fs');
    writeFileSync(path, Buffer.from(data, 'base64'));
  }

  close() { try { this.ws.close(); } catch (_) {} }
}
