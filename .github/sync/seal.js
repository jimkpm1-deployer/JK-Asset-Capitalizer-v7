// Locks the GitHub token of the device sync (secret ACAP_SYNC) with the sync password (secret ACAP_KEY) into sync.enc, which the app opens on each device.
// Same format as the app: iv(12) + AES-256-GCM(gzip(JSON)), key = PBKDF2-SHA256(password, "acap-sync-v1", 600 000). Prints nothing about the contents (public logs).
const fs = require('fs'), zlib = require('zlib'), {webcrypto: {subtle}, randomBytes} = require('crypto');
(async () => {
  const pw = (process.env.ACAP_KEY || '').trim(), tok = (process.env.ACAP_SYNC || '').trim(), repo = process.env.DATA_REPO || 'jimkpm1-deployer/jk-asset-data';
  if (pw.length < 12) throw Error('ACAP_KEY (the sync password) is missing or shorter than 12 characters.');
  if (!tok) throw Error('ACAP_SYNC (the GitHub token) is missing.');
  const m = await subtle.importKey('raw', Buffer.from(pw), 'PBKDF2', false, ['deriveKey']);
  const k = await subtle.deriveKey({name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: Buffer.from('acap-sync-v1')}, m, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
  const body = JSON.stringify({t: tok, r: repo});
  if (fs.existsSync('sync.enc')) try {
    const b = fs.readFileSync('sync.enc');
    if (zlib.gunzipSync(Buffer.from(await subtle.decrypt({name: 'AES-GCM', iv: b.subarray(0, 12)}, k, b.subarray(12)))).toString() === body) return console.log('The locked key is up to date.');
  } catch (e) {}
  const iv = randomBytes(12);
  fs.writeFileSync('sync.enc', Buffer.concat([iv, Buffer.from(await subtle.encrypt({name: 'AES-GCM', iv}, k, zlib.gzipSync(body)))]));
  console.log('The key was locked again.');
})().catch(e => { console.log(`::error::${e.message}`); process.exit(1); });
