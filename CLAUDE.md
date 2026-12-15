# CLAUDE.md — contributor / agent guide

Prism Descent: an original single-page 3D endless downhill game (Three.js r149, Web Audio, LocalStorage). Independent from every other project.

## Ground rules
- `src/*.js` are classic scripts in one global scope — no ES modules, no bundler, no runtime npm dependencies; must run from `file://`.
- Top-level `const` globals are **not** properties of `window`: test for them with `typeof Main !== 'undefined'`, never `window.Main`.
- Never write a literal closing script tag inside `src/*.js` (the build refuses it).
- No external assets or network calls at runtime. Art and audio are procedural.
- After changing `src/`, run `node tools/build.js`; `index.html`, `dist/PrismDescent.html` and `sw.js` are committed build outputs and CI checks they are in sync.
- Cosmetics are visual only — the collision radius is `PHYS.R`.
- Every course row must keep a reachable safe corridor: run `node tests/unit.js`, `node tests/reach.js` and `node tests/tunnels.js` after touching `track.js` or `physics.js`. Courses must stay completable without jumping; tunnel rooftop routes must stay completable for every speed / gravity / jump-height profile.
- Don't mark anything verified that was not executed; hardware-only checks go under "Needs real hardware" in DEVELOPMENT.md.

## Layout (load order = `ORDER` in `tools/build.js`)
util → themes → cosmetics → save → audio → track → physics → render → modes → progression → input → ui → studio → main. Page template: `src/shell.html`; styles: `src/style.css`.

## Tests
`bash tests/run-all.sh` — see TESTING.md.
