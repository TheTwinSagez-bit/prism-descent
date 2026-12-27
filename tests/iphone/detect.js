// Does Apple's own data detector (what turns an address in a message into a link) take the whole address of a challenge for one link?
//   node tests/iphone/detect.js      (on a Mac with Xcode; asks macOS and the iPhone simulator)
// It is asked about the messages the game itself makes, of fourteen runs of every kind and length, and about the same ones without
// hyphens, as 2.5.0 sent them. (The first draft made its long links up, with - and _ in them, and found nothing wrong)
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), { pick } = require('./driver'), ROOT = path.join(__dirname, '..', '..');
const sh = (c, a, o = {}) => execFileSync(c, a, { encoding: 'utf8', timeout: 900000, ...o }), T = [], add = (name, text, must) => T.push({ name, text, link: text.split('\n').pop(), must: must ? 'yes' : '' });
console.log(sh(process.execPath, [path.join(ROOT, 'tests', 'race.js')], { env: Object.assign({}, process.env, { LINKS: '/tmp/pd-links.json' }) }).trim());
const G = JSON.parse(fs.readFileSync('/tmp/pd-links.json', 'utf8')), bare = (s) => { const i = s.indexOf('#race=') + 6; return s.slice(0, i) + s.slice(i).replace(/-/g, ''); };
for (const g of G) add(g.name, g.text, true);
for (const g of [G[0], G[3]]) { const link = g.text.split('\n').pop(); add('alone: ' + g.name, link, true); T.push({ name: 'words behind it: ' + g.name, text: g.text + ' Have fun!', link, must: 'yes' }, { name: 'in one line: ' + g.name, text: g.text.replace('\n', ' '), link, must: 'yes' }); }
for (const g of G) add('without hyphens, as 2.5.0: ' + g.name, bare(g.text));
// how many letters and digits in a row are too many?
const AT = 'https://thetwinsagez-bit.github.io/prism-descent/race/?seed=BLUEFOX7&mode=classic#race='; for (const n of [100, 150, 200, 220, 240, 248, 252, 254, 255, 256, 257, 258, 260, 270, 300]) add('in a row: ' + n, 'I scored 18,029 in Prism Descent. Can you beat it?\n' + AT + 'a1B2c3D4e5'.repeat(30).slice(0, n));
fs.writeFileSync('/tmp/pd-detect.json', JSON.stringify(T));
fs.writeFileSync('/tmp/pd-detect.swift', `import Foundation
let T = try! JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: "/tmp/pd-detect.json"))) as! [[String: String]]
let d = try! NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue)
print(ProcessInfo.processInfo.operatingSystemVersionString)
for t in T {
  let s = t["text"]!, l = t["link"]!, m = d.matches(in: s, options: [], range: NSRange(location: 0, length: (s as NSString).length))
  let found = m.map { "\\($0.range.length) characters" + ((($0.url?.absoluteString) ?? "") == l ? ", the whole link" : ", ANOTHER ADDRESS: " + String((($0.url?.absoluteString) ?? "").prefix(60))) }
  let whole = found.count == 1 && found[0].hasSuffix("the whole link")
  print((whole ? "ok   " : t["must"]! == "yes" ? "FAIL " : "cut  ") + t["name"]! + ": " + (found.isEmpty ? "no link" : found.joined(separator: " | ")))
}
`);
let out = '', put = (s) => { out += s; console.log(s); }; console.log('--- macOS'); put(sh('swift', ['/tmp/pd-detect.swift']));
const dev = pick(process.env.DEVICE || 'iPhone 17e', process.env.IOS) || pick('iPhone 16e'); console.log('--- ' + dev.name + ', iOS ' + dev.ios + ' (simulator)');
const arch = sh('uname', ['-m']).trim(), sdk = sh('xcrun', ['--sdk', 'iphonesimulator', '--show-sdk-path']).trim(); sh('xcrun', ['--sdk', 'iphonesimulator', 'swiftc', '-sdk', sdk, '-target', arch + '-apple-ios17.0-simulator', '/tmp/pd-detect.swift', '-o', '/tmp/pd-detect']);
try { sh('xcrun', ['simctl', 'boot', dev.udid]); } catch (e) { /* on already */ } sh('xcrun', ['simctl', 'bootstatus', dev.udid, '-b']);
put(sh('xcrun', ['simctl', 'spawn', dev.udid, '/tmp/pd-detect']));
const good = (out.match(/^ok   (?!without|in a row)/gm) || []).length, bad = (out.match(/^FAIL/gm) || []).length; console.log(`detect: ${good} links of the game whole, ${bad} not`); process.exit(bad || good !== 2 * (G.length + 6) ? 1 : 0);
