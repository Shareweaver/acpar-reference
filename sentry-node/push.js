/**
 * Pop-up messages for the owner's phone, sent straight from this gate with Web Push.
 *
 * Apple, Google, Mozilla or Microsoft carries each message to the phone, whichever made its browser.
 * The message is encrypted for that phone (RFC 8291) and always the same length, so the carrier
 * learns that something was sent and when, but not what. There is no account and no server of ours.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/** The only places a message can go. A phone's browser picks one of them. */
const CARRIERS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)$/;
// Carriers want a contact for the sender. This names the software, not you.
const CONTACT = 'https://github.com/shareweaver/acpar-reference';
const LENGTH = 1024;
const RETRY_SECONDS = [5, 30, 120, 600, 1800, 3600];

const now = () => Math.floor(Date.now() / 1000);
const b64 = (data) => Buffer.from(data).toString('base64url');
const hkdf = (secret, salt, info, length) => Buffer.from(crypto.hkdfSync('sha256', secret, salt, info, length));
const isBytes = (value, length) => typeof value === 'string' && /^[A-Za-z0-9_-]+$/.test(value) && Buffer.from(value, 'base64url').length === length;

/** RFC 8291 with one RFC 8188 record. `length` hides how long the message is. */
export function encrypt(message, { p256dh, auth }, { length = 0, salt = crypto.randomBytes(16), privateKey } = {}) {
  const phoneKey = Buffer.from(p256dh, 'base64url');
  const once = crypto.createECDH('prime256v1');
  if (privateKey) once.setPrivateKey(privateKey);
  else once.generateKeys();
  const mine = once.getPublicKey();
  const secret = hkdf(once.computeSecret(phoneKey), Buffer.from(auth, 'base64url'), Buffer.concat([Buffer.from('WebPush: info\0'), phoneKey, mine]), 32);
  const cipher = crypto.createCipheriv('aes-128-gcm', hkdf(secret, salt, 'Content-Encoding: aes128gcm\0', 16), hkdf(secret, salt, 'Content-Encoding: nonce\0', 12));
  const text = Buffer.concat([Buffer.from(message), Buffer.from([2])]);
  if (text.length > (length || 4000)) throw new Error('The message is too long.');
  const padded = Buffer.concat([text, Buffer.alloc(Math.max(0, length - text.length))]);
  const recordSize = Buffer.alloc(4);
  recordSize.writeUInt32BE(4096);
  return Buffer.concat([salt, recordSize, Buffer.from([mine.length]), mine, cipher.update(padded), cipher.final(), cipher.getAuthTag()]);
}

/**
 * dir:    DATA_DIR
 * phones: () => ids of the owner's devices. A device that was removed gets nothing more
 */
export function openPush({ dir, phones, retrySeconds = RETRY_SECONDS }) {
  const listFile = path.join(dir, 'phone-alerts.json');
  const keyFile = path.join(dir, 'phone-alerts-key.json');

  const readAll = () => (fs.existsSync(listFile) ? JSON.parse(fs.readFileSync(listFile, 'utf8')) : []);
  const read = () => {
    const known = phones();
    return readAll().filter((s) => known.includes(s.phone));
  };
  function write(list) {
    fs.writeFileSync(`${listFile}.new`, `${JSON.stringify(list, null, 2)}\n`, { mode: 0o600 });
    fs.renameSync(`${listFile}.new`, listFile);
  }

  let key;
  /** Made when a phone first asks for it, so a gate that never uses this has no such key. */
  function ownKey() {
    if (key) return key;
    if (!fs.existsSync(keyFile)) {
      const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
      fs.writeFileSync(keyFile, JSON.stringify(privateKey.export({ format: 'jwk' })), { mode: 0o600, flag: 'wx' });
    }
    const jwk = JSON.parse(fs.readFileSync(keyFile, 'utf8'));
    key = {
      privateKey: crypto.createPrivateKey({ key: jwk, format: 'jwk' }),
      publicKey: b64(Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')])),
    };
    return key;
  }

  // Apple asks senders not to make a new token more than once an hour.
  const tokens = new Map();
  function token(carrier) {
    const old = tokens.get(carrier);
    if (old && old.exp > now() + 3600) return old.text;
    const exp = now() + 12 * 3600;
    const body = `${b64('{"typ":"JWT","alg":"ES256"}')}.${b64(JSON.stringify({ aud: carrier, exp, sub: CONTACT }))}`;
    const text = `${body}.${b64(crypto.sign('sha256', Buffer.from(body), { key: ownKey().privateKey, dsaEncoding: 'ieee-p1363' }))}`;
    tokens.set(carrier, { text, exp });
    return text;
  }

  function add(phone, origin, subscription) {
    const { endpoint, keys } = subscription || {};
    let url;
    try {
      url = new URL(endpoint);
    } catch {
      return false;
    }
    if (url.protocol !== 'https:' || url.port || url.username || url.password || endpoint.length > 1000 || !CARRIERS.test(url.hostname)) return false;
    if (!isBytes(keys?.p256dh, 65) || !isBytes(keys?.auth, 16)) return false;
    try {
      encrypt('', keys); // Refuses a key that is not a point on the curve.
    } catch {
      return false;
    }
    write([...read().filter((s) => s.phone !== phone), { phone, origin, endpoint: url.href, p256dh: keys.p256dh, auth: keys.auth }]);
    return true;
  }

  const remove = (endpoint) => write(read().filter((s) => s.endpoint !== endpoint));

  /** One try. Resolves to ok, gone, later or refused. */
  async function deliver(s, { title, body }, ttl) {
    // The newer kind of message, which iPhones show by themselves. Other browsers hand it to our page's worker.
    const message = JSON.stringify({ web_push: 8030, notification: { title, body, navigate: `${s.origin}/acpar/owner`, lang: 'en', dir: 'ltr', silent: false } });
    const carrier = new URL(s.endpoint).origin;
    try {
      const res = await fetch(s.endpoint, {
        method: 'POST',
        headers: {
          Authorization: `vapid t=${token(carrier)}, k=${ownKey().publicKey}`,
          'Content-Encoding': 'aes128gcm',
          'Content-Type': 'application/octet-stream',
          TTL: String(ttl),
          Urgency: 'high',
        },
        body: encrypt(message, s, { length: LENGTH }),
        redirect: 'manual',
        signal: AbortSignal.timeout(10_000),
      });
      await res.body?.cancel();
      if (res.ok) {
        console.log(JSON.stringify({ event: 'phone_alert_accepted', carrier: new URL(carrier).hostname }));
        return { result: 'ok' };
      }
      if (res.status === 404 || res.status === 410) {
        remove(s.endpoint);
        console.error(JSON.stringify({ event: 'phone_alert_failed', error: `${new URL(carrier).hostname} no longer knows this phone. Turn notifications on again there.` }));
        return { result: 'gone' };
      }
      return { result: res.status === 429 || res.status >= 500 ? 'later' : 'refused', why: `HTTP ${res.status}` };
    } catch (err) {
      return { result: 'later', why: String(err.cause?.code || err.name) };
    }
  }

  /** Sends to every phone. If the internet is down, it keeps trying until the message is out of date. */
  function send(message, { ttl }) {
    const until = now() + ttl;
    const attempt = async (s, tries) => {
      // The phone may have been removed, or its alerts switched off, since the last try.
      if (!read().some((x) => x.endpoint === s.endpoint)) return;
      const left = until - now();
      if (left <= 0) return;
      const { result, why } = await deliver(s, message, left);
      if (result === 'ok' || result === 'gone') return;
      console.error(JSON.stringify({ event: 'phone_alert_failed', error: why }));
      if (result === 'later') setTimeout(() => attempt(s, tries + 1).catch(failed), retrySeconds[Math.min(tries, retrySeconds.length - 1)] * 1000).unref();
    };
    const failed = (err) => console.error(JSON.stringify({ event: 'phone_alert_failed', error: String(err) }));
    for (const s of read()) attempt(s, 0).catch(failed);
  }

  return {
    publicKey: () => ownKey().publicKey,
    add,
    send,
    isOn: (phone) => read().some((s) => s.phone === phone),
    any: () => read().length > 0,
    off: (phone) => write(read().filter((s) => s.phone !== phone)),
    async test(phone) {
      const s = read().find((x) => x.phone === phone);
      return s ? deliver(s, { title: 'Important alert from your AI server (test)', body: 'Nothing is wrong. Notifications work on this phone.' }, 300) : { result: 'gone' };
    },
  };
}
