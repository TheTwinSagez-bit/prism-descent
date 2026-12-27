// Does Apple's own data detector (what turns an address in a message into a link) take the whole address of a challenge for one link?
//   node tests/iphone/detect.js      (on a Mac with Xcode; asks macOS and the iPhone simulator)
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), { pick } = require('./driver'), ROOT = path.join(__dirname, '..', '..');
const vm = require('vm'), sh = (c, a, o = {}) => execFileSync(c, a, { encoding: 'utf8', timeout: 900000, ...o });
// a long link as the game makes one: letters, digits, - and _ in every mixture
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', letters = (n) => Array.from({ length: n }, () => AB[Math.floor(rnd() * 64)]).join('');
const HOSTS = { live: 'https://thetwinsagez-bit.github.io/prism-descent/race/?seed=BLUEFOX7&mode=classic#race=1', localhost: 'http://localhost:8200/p/1/race/?seed=BLUEFOX7&mode=classic#race=1', localhttps: 'https://localhost:8200/p/1/race/?seed=BLUEFOX7&mode=classic#race=1', plain: 'https://example.com/?q=' }, T = [];
const real = process.env.LINK || ''; if (real) T.push({ name: 'a real one, ' + real.length, link: real, text: 'I scored 18,029 in Prism Descent. Can you beat it?\n' + real });
for (const [h, at] of Object.entries(HOSTS)) for (const n of h === 'plain' ? [300, 926, 2000] : [120, 200, 300, 400, 500, 600, 700, 800, 926, 1200, 2000]) { const link = at + letters(n - at.length); T.push({ name: h + ' ' + n, link, text: 'I scored 18,029 in Prism Descent. Can you beat it?\n' + link }); }
for (const n of [300, 926]) { const link = HOSTS.live + letters(n - HOSTS.live.length); T.push({ name: 'live, alone ' + n, link, text: link }, { name: 'live, letters and digits only ' + n, link: link.replace(/[-_](?=[^#]*$)/g, 'x'), text: 'I scored 18,029.\n' + link.replace(/[-_](?=[^#]*$)/g, 'x') }); }
fs.writeFileSync('/tmp/pd-detect.json', JSON.stringify(T));
fs.writeFileSync('/tmp/pd-detect.swift', `import Foundation
let T = try! JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: "/tmp/pd-detect.json"))) as! [[String: String]]
let d = try! NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue)
print(ProcessInfo.processInfo.operatingSystemVersionString)
for t in T {
  let s = t["text"]!, l = t["link"]!, m = d.matches(in: s, options: [], range: NSRange(location: 0, length: (s as NSString).length))
  let found = m.map { "\\($0.range.length) characters" + ((($0.url?.absoluteString) ?? "") == l ? ", the whole link" : ", ANOTHER ADDRESS: " + String((($0.url?.absoluteString) ?? "").prefix(60))) }
  print((found.count == 1 && found[0].hasSuffix("the whole link") ? "ok   " : "NOT  ") + t["name"]! + ": " + (found.isEmpty ? "no link" : found.joined(separator: " | ")))
}
`);
console.log('--- macOS'); console.log(sh('swift', ['/tmp/pd-detect.swift']));
const dev = pick(process.env.DEVICE || 'iPhone 17e', process.env.IOS) || pick('iPhone 16e'); console.log('--- ' + dev.name + ', iOS ' + dev.ios + ' (simulator)');
const arch = sh('uname', ['-m']).trim(), sdk = sh('xcrun', ['--sdk', 'iphonesimulator', '--show-sdk-path']).trim(); sh('xcrun', ['--sdk', 'iphonesimulator', 'swiftc', '-sdk', sdk, '-target', arch + '-apple-ios17.0-simulator', '/tmp/pd-detect.swift', '-o', '/tmp/pd-detect']);
try { sh('xcrun', ['simctl', 'boot', dev.udid]); } catch (e) { /* on already */ } sh('xcrun', ['simctl', 'bootstatus', dev.udid, '-b']);
console.log(sh('xcrun', ['simctl', 'spawn', dev.udid, '/tmp/pd-detect']));
