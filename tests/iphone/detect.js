// Does Apple's own data detector (what turns an address in a message into a link) take the whole address of a challenge for one link?
//   node tests/iphone/detect.js      (on a Mac with Xcode; asks macOS and the iPhone simulator)
// It is asked about the messages the game itself makes, of fourteen runs of every kind and length; about six hundred more with the
// longest link there can be, in the same form with other letters; about the fourteen without hyphens, as 2.5.0 sent them (it cut those of
// runs of more than about a minute and a half); and about rows of letters and digits without hyphens, to see from where on it cuts them.
// (The first draft made its long links up, with - and _ anywhere in them, and found nothing wrong)
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), { pick } = require('./driver'), ROOT = path.join(__dirname, '..', '..');
const sh = (c, a, o = {}) => execFileSync(c, a, { encoding: 'utf8', timeout: 900000, ...o }), T = [], add = (name, text, must, many = '') => T.push({ name, text, link: text.split('\n').pop(), must: must ? 'yes' : '', many });
console.log(sh(process.execPath, [path.join(ROOT, 'tests', 'race.js')], { env: Object.assign({}, process.env, { LINKS: '/tmp/pd-links.json' }) }).trim());
const G = JSON.parse(fs.readFileSync('/tmp/pd-links.json', 'utf8')), bare = (s) => { const i = s.indexOf('#race=') + 6; return s.slice(0, i) + s.slice(i).replace(/-/g, ''); };
for (const g of G) add(g.name, g.text, true);
for (const g of [G[0], G[3]]) { const link = g.text.split('\n').pop(); add('alone: ' + g.name, link, true); T.push({ name: 'words behind it: ' + g.name, text: g.text + ' Have fun!', link, must: 'yes', many: '' }, { name: 'in one line: ' + g.name, text: g.text.replace('\n', ' '), link, must: 'yes', many: '' }); }
for (const g of G) add('without hyphens, as 2.5.0: ' + g.name, bare(g.text));
// many of a kind are counted: other letters every time (always the same ones: the numbers of two runs can be compared)
let seed = 7; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n, letters = (n) => Array.from({ length: n }, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'[rnd(62)]).join('');
const SAY = 'I scored 18,029 in Prism Descent. Can you beat it?\n', AT = 'https://thetwinsagez-bit.github.io/prism-descent/race/?seed=BLUEFOX7&mode=classic#race=1', form = (n) => (letters(37 + rnd(40)) + '-' + letters(1000).match(/.{60}/g).join('-')).slice(0, n - AT.length).replace(/-$/, 'x');
for (let i = 0; i < 600; i++) add('', SAY + AT + form(940 - (i % 3) * 7), true, 'links of 926 to 940 characters in the form of the game');
for (const n of [1200, 1500, 2000]) for (let i = 0; i < 40; i++) add('', SAY + AT + letters(40) + '-' + letters(2100).match(/.{60}/g).join('-').slice(0, n - AT.length - 41), false, 'the same form, longer than the game makes it: ' + n);
for (const n of [100, 200, 250, 300, 350, 400, 450, 500, 550, 600, 650, 700, 750, 800, 850]) for (let i = 0; i < 40; i++) add('', SAY + AT + letters(n), false, 'letters and digits in a row: ' + n);
fs.writeFileSync('/tmp/pd-detect.json', JSON.stringify(T));
fs.writeFileSync('/tmp/pd-detect.swift', `import Foundation
let T = try! JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: "/tmp/pd-detect.json"))) as! [[String: String]]
let d = try! NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue)
print(ProcessInfo.processInfo.operatingSystemVersionString)
var N: [(String, Bool, Int, Int, String)] = []
for t in T {
  let s = t["text"]!, l = t["link"]!, m = d.matches(in: s, options: [], range: NSRange(location: 0, length: (s as NSString).length))
  let found = m.map { "\\($0.range.length) characters" + ((($0.url?.absoluteString) ?? "") == l ? ", the whole link" : ", ANOTHER ADDRESS: " + String((($0.url?.absoluteString) ?? "").prefix(60))) }
  let whole = found.count == 1 && found[0].hasSuffix("the whole link"), must = t["must"]! == "yes", many = t["many"]!, what = found.isEmpty ? "no link" : found.joined(separator: " | ")
  if many.isEmpty { print((whole ? "ok   " : must ? "FAIL " : "cut  ") + t["name"]! + ": " + what); continue }
  if N.last?.0 != many { N.append((many, must, 0, 0, "")) }
  N[N.count - 1].2 += whole ? 1 : 0; N[N.count - 1].3 += 1; if !whole && N[N.count - 1].4.isEmpty { N[N.count - 1].4 = "; the first other one: " + what }
}
for n in N { print((n.2 == n.3 ? "ok   " : n.1 ? "FAIL " : "cut  ") + n.0 + ": \\(n.2) of \\(n.3) whole" + n.4) }
`);
let out = '', put = (s) => { out += s; console.log(s); }; console.log('--- macOS'); put(sh('swift', ['/tmp/pd-detect.swift']));
const dev = pick(process.env.DEVICE || 'iPhone 17e', process.env.IOS) || pick('iPhone 16e'); console.log('--- ' + dev.name + ', iOS ' + dev.ios + ' (simulator)');
const arch = sh('uname', ['-m']).trim(), sdk = sh('xcrun', ['--sdk', 'iphonesimulator', '--show-sdk-path']).trim(); sh('xcrun', ['--sdk', 'iphonesimulator', 'swiftc', '-sdk', sdk, '-target', arch + '-apple-ios17.0-simulator', '/tmp/pd-detect.swift', '-o', '/tmp/pd-detect']);
try { sh('xcrun', ['simctl', 'boot', dev.udid]); } catch (e) { /* on already */ } sh('xcrun', ['simctl', 'bootstatus', dev.udid, '-b']);
put(sh('xcrun', ['simctl', 'spawn', dev.udid, '/tmp/pd-detect']));
const good = (out.match(/^ok   (?!without|letters and|the same form)/gm) || []).length, bad = (out.match(/^FAIL/gm) || []).length; console.log(`detect: ${good} of its questions about the game's links answered well, ${bad} not`); process.exit(bad || good !== 2 * (G.length + 7) ? 1 : 0);
