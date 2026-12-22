/* Roast Planner alert server. Runs free on Cloudflare.
   Each phone gets its own Durable Object that holds the job list for one meal, wakes at each time,
   sends the notification, and wipes itself after the last one. No accounts, no passwords, no keys to set up. */
import { DurableObject } from 'cloudflare:workers';

const enc = new TextEncoder();
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length } return o };
const EC = { name: 'ECDH', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', namedCurve: 'P-256' };
// Only real push services, so this can't be used to call other sites
const HOSTS = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;

async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}
// RFC 8291 message encryption
async function encrypt(sub, text) {
  const ua = unb(sub.keys.p256dh), auth = unb(sub.keys.auth);
  const me = await crypto.subtle.generateKey(EC, true, ['deriveBits']);
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', me.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', ua, EC, false, []);
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, me.privateKey, 256));
  const ikm = await hkdf(auth, secret, cat(enc.encode('WebPush: info\0'), ua, pub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, cat(enc.encode(text), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, pub.length]), pub, body);
}
async function vapid(keys, endpoint, subject) {
  const h = b64u(enc.encode('{"typ":"JWT","alg":"ES256"}'));
  const c = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })));
  const k = await crypto.subtle.importKey('jwk', keys.priv, SIG, false, ['sign']);
  const s = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, enc.encode(h + '.' + c));
  return `vapid t=${h}.${c}.${b64u(s)}, k=${keys.pub}`;
}

export class Cook extends DurableObject {
  // The one object named "keys" makes this server's identity the first time it's asked, and keeps it
  async keys() {
    let k = await this.ctx.storage.get('keys');
    if (!k) {
      const p = await crypto.subtle.generateKey(SIG, true, ['sign', 'verify']);
      k = { pub: b64u(await crypto.subtle.exportKey('raw', p.publicKey)), priv: await crypto.subtle.exportKey('jwk', p.privateKey) };
      await this.ctx.storage.put('keys', k);
    }
    return k;
  }
  async setJobs(sub, jobs, url) {
    await this.ctx.storage.put({ sub, jobs, url });
    if (jobs.length) await this.ctx.storage.setAlarm(jobs[0].at); else await this.clear();
  }
  async clear() { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll() }
  async alarm() {
    const [sub, jobs, url] = await Promise.all(['sub', 'jobs', 'url'].map(k => this.ctx.storage.get(k)));
    if (!sub || !jobs) return;
    const now = Date.now() + 500, due = jobs.filter(j => j.at <= now), left = jobs.filter(j => j.at > now);
    // Save first: if sending fails half way, better to miss one than to repeat them all
    await this.ctx.storage.put('jobs', left);
    if (left.length) await this.ctx.storage.setAlarm(left[0].at);
    let gone = false;
    for (const j of due) if (Date.now() - j.at < 20 * 6e4) gone = (await this.push(sub, j, url)) === 'gone' || gone;
    if (gone || !left.length) { const cur = await this.ctx.storage.get('jobs'); if (gone || !cur || !cur.length) await this.clear() }
  }
  async push(sub, j, url) {
    const keys = await this.env.COOK.get(this.env.COOK.idFromName('keys')).keys();
    const text = JSON.stringify({ web_push: 8030, notification: { title: j.title, body: j.body, navigate: url, tag: j.tag, lang: 'en-GB', silent: false } });
    for (let i = 0; i < 3; i++) {
      try {
        const r = await fetch(sub.endpoint, { method: 'POST', body: await encrypt(sub, text), headers: { 'content-type': 'application/octet-stream', 'content-encoding': 'aes128gcm', ttl: '900', urgency: 'high', authorization: await vapid(keys, sub.endpoint, new URL(url).origin) } });
        if (r.status === 404 || r.status === 410) return 'gone';
        if (r.ok) return 'ok';
        console.log('push refused', r.status, (await r.text()).slice(0, 200));
        if (r.status < 500 && r.status !== 429) return 'refused';
      } catch (e) { console.log('push failed', String(e)) }
      await new Promise(f => setTimeout(f, 1500 * (i + 1)));
    }
    return 'failed';
  }
}

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,PUT,DELETE', 'access-control-allow-headers': 'content-type' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...cors } });
const str = (s, n) => typeof s === 'string' ? s.slice(0, n) : '';

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (!u.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (u.pathname === '/api/key') return json({ key: (await env.COOK.get(env.COOK.idFromName('keys')).keys()).pub });
    const id = (u.pathname.match(/^\/api\/jobs\/([0-9a-f]{36})$/) || [])[1];
    if (!id) return json({ error: 'not found' }, 404);
    const cook = env.COOK.get(env.COOK.idFromName('cook:' + id));
    if (req.method === 'DELETE') { await cook.clear(); return json({ ok: true }) }
    if (req.method !== 'PUT') return json({ error: 'method' }, 405);
    let b; try { const t = await req.text(); if (t.length > 1e5) throw 0; b = JSON.parse(t) } catch { return json({ error: 'bad request' }, 400) }
    let host, link; try { const e = new URL(b.sub.endpoint); host = e.hostname; if (e.protocol !== 'https:' && !env.TEST_HOST) throw 0; unb(b.sub.keys.p256dh); unb(b.sub.keys.auth); link = new URL(b.url); if (!/^https?:$/.test(link.protocol)) throw 0 } catch { return json({ error: 'bad subscription' }, 400) }
    if (!HOSTS.test(host) && host !== env.TEST_HOST) return json({ error: 'unknown push service' }, 400);
    const now = Date.now(), jobs = (Array.isArray(b.jobs) ? b.jobs : []).filter(j => j && Number.isFinite(j.at) && j.at > now - 6e4 && j.at < now + 21 * 864e5)
      .slice(0, 160).map(j => ({ at: j.at, title: str(j.title, 120) || 'Roast Planner', body: str(j.body, 600), tag: str(j.tag, 40) })).sort((a, z) => a.at - z.at);
    await cook.setJobs({ endpoint: b.sub.endpoint, keys: { p256dh: b.sub.keys.p256dh, auth: b.sub.keys.auth } }, jobs, link.href);
    return json({ ok: true, jobs: jobs.length });
  }
};
