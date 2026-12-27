// Builds the Android app from android/ (no Gradle, nothing downloaded): node tools/android.js <command>
//   build <out.apk>            compile, link, pack: the app without a signature. Needs the Android SDK (ANDROID_HOME)
//   sign <in.apk> <out.apk>    sign it with the owner's key: ANDROID_KEY (a .p12 file) and ANDROID_KEY_PASS (a file with its password)
//   same <a.apk> <b.apk>       do both hold the same files, byte for byte? (without the signature, and without the page: that is the one of the day)
//   facts <app.apk>            what is in it, as JSON: size, files, SHA-256, the certificate's SHA-256, what its manifest says
// The published file is app/PrismDescent.apk. How a new one is made, and who holds the key: android/README.md
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib'), crypto = require('crypto'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), SRC = path.join(ROOT, 'android');
const TOOLS = '36.0.0', PLATFORM = 'android-36'; // (fixed, or the same source would not give the same file)
const run = (cmd, args, opt) => execFileSync(cmd, args, Object.assign({ stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 26 }, opt)).toString();
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const sdk = () => { const s = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT; if (!s) throw new Error('ANDROID_HOME is not set: where is the Android SDK?'); for (const p of [`build-tools/${TOOLS}/aapt2`, `platforms/${PLATFORM}/android.jar`]) if (!fs.existsSync(path.join(s, p))) throw new Error(`the Android SDK lacks ${p}: sdkmanager "build-tools;${TOOLS}" "platforms;${PLATFORM}"`); return s; };

// ---------- zip: read, and write so that the same content always gives the same bytes ----------
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; return c; });
const crc = (b) => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function unzip(b) {
  let e = b.length - 22; while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--; if (e < 0) throw new Error('not a zip file');
  const out = []; let p = b.readUInt32LE(e + 16);
  for (let i = b.readUInt16LE(e + 10); i > 0; i--) {
    const how = b.readUInt16LE(p + 10), size = b.readUInt32LE(p + 20), nl = b.readUInt16LE(p + 28), xl = b.readUInt16LE(p + 30), cl = b.readUInt16LE(p + 32), at = b.readUInt32LE(p + 42), name = b.toString('utf8', p + 46, p + 46 + nl);
    const from = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28), raw = b.subarray(from, from + size);
    out.push({ name, how, from, data: how ? zlib.inflateRawSync(raw) : Buffer.from(raw) }); p += 46 + nl + xl + cl;
  }
  return out;
}
function zip(list) { // [{ name, data, store }], a stored file begins at a multiple of 4 bytes, as Android wants it
  const parts = [], dir = []; let at = 0;
  for (const f of list) {
    const n = Buffer.from(f.name), body = f.store ? f.data : zlib.deflateRawSync(f.data, { level: 9 }), pad = f.store ? (4 - ((at + 30 + n.length) % 4)) % 4 : 0, h = Buffer.alloc(30), c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(f.store ? 0 : 8, 8); h.writeUInt16LE(0, 10); h.writeUInt16LE(0x21, 12); h.writeUInt32LE(crc(f.data), 14); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(f.data.length, 22); h.writeUInt16LE(n.length, 26); h.writeUInt16LE(pad, 28);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); h.copy(c, 6, 4, 28); c.writeUInt16LE(0, 30); c.writeUInt32LE(at, 42);
    parts.push(h, n, Buffer.alloc(pad), body); dir.push(c, n); at += 30 + n.length + pad + body.length;
  }
  const d = Buffer.concat(dir), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(list.length, 8); end.writeUInt16LE(list.length, 10); end.writeUInt32LE(d.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, d, end]);
}

function build(out) {
  const s = sdk(), bt = path.join(s, 'build-tools', TOOLS), jar = path.join(s, 'platforms', PLATFORM, 'android.jar'), T = fs.mkdtempSync(path.join(os.tmpdir(), 'prism-android-'));
  try {
    run(path.join(bt, 'aapt2'), ['compile', '--dir', path.join(SRC, 'res'), '-o', path.join(T, 'res.zip')]);
    fs.mkdirSync(path.join(T, 'gen')); fs.mkdirSync(path.join(T, 'classes')); fs.mkdirSync(path.join(T, 'dex'));
    run(path.join(bt, 'aapt2'), ['link', '-I', jar, '--manifest', path.join(SRC, 'AndroidManifest.xml'), '--java', path.join(T, 'gen'), '-o', path.join(T, 'base.apk'), path.join(T, 'res.zip')]);
    run('javac', ['-encoding', 'UTF-8', '-source', '8', '-target', '8', '-Xlint:-options', '-bootclasspath', jar + ':' + path.join(bt, 'core-lambda-stubs.jar'), '-d', path.join(T, 'classes'), ...walk(path.join(SRC, 'java')), ...walk(path.join(T, 'gen'))]);
    run(path.join(bt, 'd8'), ['--release', '--min-api', '26', '--lib', jar, '--output', path.join(T, 'dex'), ...walk(path.join(T, 'classes'))]);
    // the game's page, for a first start without a connection; what it loads beside itself (icons for the browser) an app does not need
    const page = fs.readFileSync(path.join(ROOT, 'index.html'));
    const files = unzip(fs.readFileSync(path.join(T, 'base.apk'))).map((f) => ({ name: f.name, data: f.data, store: f.name === 'resources.arsc' })); // (Android 11 wants this one stored)
    files.push({ name: 'classes.dex', data: fs.readFileSync(path.join(T, 'dex', 'classes.dex')) }, { name: 'assets/index.html', data: page });
    files.sort((a, b) => (a.name < b.name ? -1 : 1)); fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, zip(files));
    console.log(`${out}: ${fs.statSync(out).size} bytes, ${files.length} files, not signed`);
  } finally { fs.rmSync(T, { recursive: true, force: true }); }
}

function sign(from, to) {
  const key = process.env.ANDROID_KEY, pass = process.env.ANDROID_KEY_PASS; if (!key || !pass) throw new Error('ANDROID_KEY and ANDROID_KEY_PASS name the two files of the owner’s key');
  const own = process.env.ANDROID_HOME && path.join(process.env.ANDROID_HOME, 'build-tools', TOOLS, 'apksigner'), tool = own && fs.existsSync(own) ? own : 'apksigner';
  fs.mkdirSync(path.dirname(path.resolve(to)), { recursive: true });
  run(tool, ['sign', '--ks', key, '--ks-type', 'PKCS12', '--ks-pass', 'file:' + pass, '--v1-signing-enabled', 'false', '--v2-signing-enabled', 'true', '--v3-signing-enabled', 'true', '--v4-signing-enabled', 'false', '--min-sdk-version', '26', '--out', to, from]);
  console.log(run(tool, ['verify', '--verbose', '--print-certs', '--min-sdk-version', '26', to]).split('\n').filter((l) => /^Verif|v2|v3|SHA-256/.test(l)).join('\n'));
}

// the signature (Android's scheme v2, first signer): what it is about, the digests in there, the signatures, the public key, the certificate
const piece = (b, p = 0) => b.subarray(p + 4, p + 4 + b.readUInt32LE(p)), pieces = (b) => { const out = []; for (let p = 0; p < b.length; p += 4 + b.readUInt32LE(p)) out.push(piece(b, p)); return out; };
function signer(b) {
  let end = b.length - 22; while (b.readUInt32LE(end) !== 0x06054b50) end--; const dir = b.readUInt32LE(end + 16);
  if (b.toString('latin1', dir - 16, dir) !== 'APK Sig Block 42') return null;
  const start = dir - Number(b.readBigUInt64LE(dir - 24)) - 8;
  for (let p = start + 8, n; p < dir - 24; p += 8 + n) { n = Number(b.readBigUInt64LE(p)); if (b.readUInt32LE(p + 8) !== 0x7109871a) continue;
    const [data, sigs, key] = pieces(piece(piece(b, p + 12))), [digests, certs] = pieces(data); return { start, dir, end, data, digests: pieces(digests), sigs: pieces(sigs), key, cert: piece(certs) }; }
  return null;
}
// is the file as it was signed? The digests cover all of it in pieces of a megabyte, except for the signature itself
function intact(b) {
  const s = signer(b), S = s && s.sigs.find((x) => [0x103, 0x104].includes(x.readUInt32LE(0))); if (!S) return false;
  const id = S.readUInt32LE(0), how = id === 0x103 ? 'sha256' : 'sha512', hash = (...x) => { const h = crypto.createHash(how); x.forEach((y) => h.update(y)); return h.digest(); }, head = (n, x) => { const h = Buffer.alloc(5); h[0] = n; h.writeUInt32LE(x, 1); return h; };
  const end = Buffer.from(b.subarray(s.end)); end.writeUInt32LE(s.start, 16); const parts = [b.subarray(0, s.start), b.subarray(s.dir, s.end), end].flatMap((x) => Array.from({ length: Math.ceil(x.length / 1048576) }, (_, i) => x.subarray(i * 1048576, (i + 1) * 1048576)));
  const all = hash(head(0x5a, parts.length), ...parts.map((x) => hash(head(0xa5, x.length), x))), said = s.digests.find((x) => x.readUInt32LE(0) === id);
  return !!said && piece(said, 4).equals(all) && crypto.verify(how, s.data, { key: s.key, format: 'der', type: 'spki' }, piece(S, 4)) && new crypto.X509Certificate(s.cert).publicKey.export({ type: 'spki', format: 'der' }).equals(s.key);
}
// the manifest inside a finished file (Android's binary XML): [{ name, at: { attribute: value } }]
function elements(b) {
  const strings = [], out = []; const len = (p, wide) => (wide ? (b.readUInt16LE(p) & 0x8000 ? [((b.readUInt16LE(p) & 0x7fff) << 16) | b.readUInt16LE(p + 2), 4] : [b.readUInt16LE(p), 2]) : b[p] & 0x80 ? [((b[p] & 0x7f) << 8) | b[p + 1], 2] : [b[p], 1]);
  for (let p = b.readUInt16LE(2); p < b.length; p += b.readUInt32LE(p + 4)) {
    const type = b.readUInt16LE(p);
    if (type === 1) { const n = b.readUInt32LE(p + 8), utf8 = b.readUInt32LE(p + 16) & 0x100, start = p + b.readUInt32LE(p + 20); for (let i = 0; i < n; i++) { let q = start + b.readUInt32LE(p + 28 + i * 4), l = len(q, !utf8); q += l[1]; if (utf8) { l = len(q); q += l[1]; } strings.push(utf8 ? b.toString('utf8', q, q + l[0]) : b.toString('utf16le', q, q + l[0] * 2)); } }
    if (type === 0x102) { const e = { name: strings[b.readUInt32LE(p + 20)], at: {} }; for (let i = 0, q = p + 36; i < b.readUInt16LE(p + 28); i++, q += 20) { const kind = b[q + 15], v = b.readUInt32LE(q + 16); e.at[strings[b.readUInt32LE(q + 4)]] = kind === 3 ? strings[v] : kind === 0x12 ? v !== 0 : v; } out.push(e); }
  }
  return out;
}
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const PAGE = 'assets/index.html';
function facts(file) {
  const b = fs.readFileSync(file), S = signer(b), list = unzip(b), m = elements(list.find((f) => f.name === 'AndroidManifest.xml').data), one = (n) => (m.find((e) => e.name === n) || { at: {} }).at, p = list.find((f) => f.name === PAGE), dex = list.find((f) => f.name === 'classes.dex'), app = dex && /PrismDescentApp\/(\d+)/.exec(dex.data.toString('latin1'));
  return { bridge: app ? +app[1] : 0, bytes: b.length, sha256: sha(b), certificate: S && sha(S.cert), intact: intact(b), package: one('manifest').package, versionCode: one('manifest').versionCode, versionName: one('manifest').versionName, minSdk: one('uses-sdk').minSdkVersion, targetSdk: one('uses-sdk').targetSdkVersion, debuggable: one('application').debuggable === true, game: 'appCategory' in one('application'),
    permissions: m.filter((e) => /^uses-permission/.test(e.name)).map((e) => e.at.name).sort(), page: p && (/const VERSION = '([^']+)'/.exec(p.data.toString()) || [])[1], files: Object.fromEntries(list.map((f) => [f.name, sha(f.data)])) };
}
function same(a, b) {
  const x = facts(a), y = facts(b), all = [...new Set([...Object.keys(x.files), ...Object.keys(y.files)])].filter((n) => n !== PAGE).sort(), no = all.filter((n) => x.files[n] !== y.files[n]);
  console.log(no.length ? 'different: ' + no.join(', ') : `the same ${all.length} files; the page inside is that of ${x.page} and of ${y.page}`); return !no.length;
}

module.exports = { unzip, zip, facts, intact, elements, same };
if (require.main === module) {
  const [cmd, a, b] = process.argv.slice(2);
  try {
    if (cmd === 'build' && a) build(a); else if (cmd === 'sign' && b) sign(a, b); else if (cmd === 'same' && b) process.exit(same(a, b) ? 0 : 1); else if (cmd === 'facts' && a) console.log(JSON.stringify(facts(a), null, 1));
    else { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(0, 6).map((l) => l.slice(3)).join('\n')); process.exit(2); }
  } catch (e) { console.error(String(e.message || e)); process.exit(1); }
}
