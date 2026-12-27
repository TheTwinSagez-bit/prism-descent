// The app's own window, without Android: node tests/android/window.js. It compiles MainActivity.java together with the stand-ins and the cases in tests/android/window/ and
// runs them (a few seconds). Needs a JDK: JAVA_HOME, or javac in the PATH.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const HERE = path.join(__dirname, 'window'), APP = path.join(__dirname, '..', '..', 'android', 'java', 'io', 'github', 'thetwinsagez_bit', 'prismdescent', 'MainActivity.java');
const bin = (n) => (process.env.JAVA_HOME && fs.existsSync(path.join(process.env.JAVA_HOME, 'bin', n)) ? path.join(process.env.JAVA_HOME, 'bin', n) : n);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'window-')), files = [path.join(HERE, 'Drive.java'), process.argv[2] ? path.resolve(process.argv[2]) : APP];
try {
  for (const part of fs.readFileSync(path.join(HERE, 'stand-ins.txt'), 'utf8').split(/^=== /m).slice(1)) { const [name, ...text] = part.split('\n'), f = path.join(dir, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text.join('\n')); files.push(f); }
  const said = (r) => (r.stdout + r.stderr).split('\n').filter((l) => l && !/^(Picked up|Note:)/.test(l)).join('\n');
  const c = spawnSync(bin('javac'), ['-nowarn', '-d', path.join(dir, 'out'), ...files], { encoding: 'utf8' }); if (c.error) throw new Error('no Java compiler: ' + c.error.message); if (c.status) throw new Error(said(c));
  const r = spawnSync(bin('java'), ['-cp', path.join(dir, 'out'), 'io.github.thetwinsagez_bit.prismdescent.Drive'], { encoding: 'utf8', timeout: 60000, cwd: dir }); console.log(said(r)); process.exitCode = r.status === 0 ? 0 : 1;
} catch (e) { console.log(e.message); process.exitCode = 1; } finally { fs.rmSync(dir, { recursive: true, force: true }); }
