# CLAUDE.md — contributor / agent guide

Prism Descent: an original single-page 3D endless downhill game (Three.js r149, Web Audio, LocalStorage). Independent from every other project.

## Ground rules
- `src/*.js` are classic scripts in one global scope — no ES modules, no bundler, no runtime npm dependencies; must run from `file://`.
- Top-level `const` globals are **not** properties of `window`: test for them with `typeof Main !== 'undefined'`, never `window.Main`.
- Never write a literal closing script tag inside `src/*.js` (the build refuses it).
- No external assets or network calls at runtime. Art and audio are procedural. **Owner exception (2026-12-16):** optional online competitive features (the ranked leaderboard) may use a free-tier backend and accounts. Solo play must stay account-free and fully offline, and the game must behave identically when the service is unreachable. See AUTONOMOUS_DEVELOPMENT.md → *Online leaderboard*.
- After changing `src/`, run `node tools/build.js`; `index.html`, `race/index.html`, `dist/PrismDescent.html` and `sw.js` are committed build outputs and CI checks they are in sync. (`race/index.html` is where every challenge link leads: it stays for ever, also in a rollback, DEVELOPMENT.md.)
- When the look of the game changes, run `node tools/preview.js`: it draws `icons/preview.jpg`, the picture that messages show with a link to the game.
- **The Android app** (`android/`, `app/PrismDescent.apk`, read `android/README.md` first) shows the live page: a release of the game needs no new app, but every version of the page has to work in it. `window.PrismApp` is used in `src/app.js` alone, no frame of another site may appear inside the app, and the signing key belongs to the owner: never into the repository, a log or a GitHub secret.
- **Safari and WebKit:** no machine here has them, but two workflows on GitHub do, started by hand (`gh api -X POST repos/<owner>/<repo>/actions/workflows/iphone.yml/dispatches -f ref=<branch>`, `webkit.yml` in the same way): the game in Apple's iPhone simulator, and the suites in Playwright's WebKit and Firefox with a short test in nine older versions of the two (TESTING.md). Run them before a release that changes screens, touch or drawing. `node -r ./tests/iphone/typeface.js tests/layout.js` draws everything in letters as wide as the iPhone's, on any machine.
- Cosmetics are visual only — the collision radius is `PHYS.R`.
- Every course row must keep a reachable safe corridor: run `node tests/unit.js`, `node tests/reach.js` and `node tests/tunnels.js` after touching `track.js` or `physics.js`. Courses must stay completable without jumping; tunnel rooftop routes must stay completable for every speed / gravity / jump-height profile.
- Don't mark anything verified that was not executed; hardware-only checks go under "Needs real hardware" in DEVELOPMENT.md.

## Layout (load order = `ORDER` in `tools/build.js`)
util → themes → cosmetics → save → audio → track → biomes → physics → render → modes → progression → race → online → ads → input → ui → studio → app → main. Page template: `src/shell.html`; styles: `src/style.css`. `modes.js` also holds `Ghost` (ghost race) and `CourseCode` (`PC1.` codes); `biomes.js` the seeded biome schedule. `race.js` is Challenge a friend: its tables, steps, odds and lists are the format of links that have been sent, so any change to them needs a new `Race.V`, and `race/index.html` (written by `tools/build.js`) must never go away.

## Tests
`bash tests/run-all.sh` — see TESTING.md. To compare two builds' speed, use `node tests/abbench.js <url A> <url B>`. It is slot-balanced: a naive two-page A/B carries about 4 ms of page-slot bias.
If a Pages deploy fails on GitHub's side, start a fresh run with `workflow_dispatch`; never "re-run failed jobs" (see AUTONOMOUS_DEVELOPMENT.md).

## Standing directive: continuous development
Prism Descent is developed continuously, with no final version. Each session:
1. Read `AUTONOMOUS_DEVELOPMENT.md` first: current state, next task, continuation steps. Then read `SESSION_PROGRESS.md`, `PRODUCT_BACKLOG.md` and `KNOWN_ISSUES.md`.
2. Work the cycle: audit → prioritise (P0–P4) → implement → test (add a regression test for every defect) → review screenshots and metrics → document → commit → release → verify the deploy → reassess.
3. Use semantic versioning. Patch = fixes, balance, performance. Minor = new mechanics, modes, content or systems. Major = substantial evolution. Never bump the version without a real change. `VERSION` lives in `src/util.js`; the daily seed uses major.minor.
4. A release needs all quality gates: code, gameplay, regression, performance, interface, production. That means the full suite green (`bash tests/run-all.sh`) and CI green. Then:
   - Tag `vX.Y.Z` on main and create a GitHub Release where allowed.
   - Update CHANGELOG, RELEASE_HISTORY, QUALITY_METRICS, ROADMAP, PRODUCT_BACKLOG and AUTONOMOUS_DEVELOPMENT.
5. Never force-push, rewrite history or delete releases. Never touch other repositories (Domain Breaker, slope). No paid services, ads or third-party assets; no external accounts created without the owner's approval. Never fabricate test or hardware results.
6. Owner commands: PAUSE / RESUME / STOP DEVELOPMENT, STATUS REPORT, PRIORITIZE: X, STABILITY MODE / FEATURE MODE, FREEZE / RESUME RELEASES.
7. Run heavy suites one at a time. In-container parallel runs slow the headless game about 20× and break timing-based waits.
8. The repository is shared. Another contributor (the owner calls them Astra; commits authored "Brian .") also pushes to `main`. Owner's rule (2026-12-22): their changes come first. Before any work and before every push, fetch `origin/main`; if it moved, merge it unchanged, run their tests (`tests/publisher.js`, `tests/rewards.js`) with the rest, and only then add your own. Never revert, rewrite or restyle their work. The owner likes their home, guide (`/guide/`) and guide play (`/guide/play/`) pages: leave them as they are.
