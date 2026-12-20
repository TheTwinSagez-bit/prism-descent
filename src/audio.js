// audio.js — everything is synthesised with the Web Audio API (no audio files, nothing licensed).
'use strict';
const Sound = {
  ctx: null, ok: false, master: null, bus: {}, cfg: null, noise: null,
  roll: null, wind: null, ducked: false,
  init() {
    if (Sound.ctx) { if (Sound.ctx.state !== 'running' && !Sound.hidden) Sound.ctx.resume().catch(() => {}); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = Sound.ctx = new AC();
      Sound.master = ctx.createGain(); Sound.master.connect(ctx.destination);
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
      // master → brick-wall limiter → speakers: many overlapping effects can't clip
      const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -1; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.1;
      Sound.master.disconnect(); Sound.master.connect(lim); lim.connect(ctx.destination);
      comp.connect(Sound.master);
      for (const k of ['music', 'sfx', 'ui', 'env']) { Sound.bus[k] = ctx.createGain(); Sound.bus[k].connect(comp); }
      const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      Sound.noise = buf;
      Sound._loops();
      Sound.ok = true;
      Sound.apply(Sound.cfg);
      Music.start();
    } catch (e) { Log.err(e, 'audio'); Sound.ok = false; }
  },
  apply(cfg) {
    Sound.cfg = cfg;
    if (!Sound.ok || !cfg) return;
    const t = Sound.ctx.currentTime;
    Sound.master.gain.setTargetAtTime(cfg.muted ? 0 : cfg.master, t, 0.05);
    Sound._musicGain();
    Sound.bus.sfx.gain.setTargetAtTime(cfg.sfxOn ? cfg.sfx : 0, t, 0.05);
    Sound.bus.ui.gain.setTargetAtTime(cfg.uiOn ? cfg.ui : 0, t, 0.05);
    Sound.bus.env.gain.setTargetAtTime(cfg.sfxOn ? cfg.sfx : 0, t, 0.05);
  },
  _musicGain() {
    const c = Sound.cfg;
    if (c) Sound.bus.music.gain.setTargetAtTime(c.musicOn ? c.music * (Sound.ducked ? 0.2 : 0.5) : 0, Sound.ctx.currentTime, 0.1);
  },
  _insideTube(st) {
    const row = Track.rowAt(st.s);
    if (row && row.tubes) {
      for (const [left, right, roof] of row.tubes) {
        if (st.x >= left && st.x <= right && st.h < roof) return true;
      }
    }
    return false;
  },
  _loops() {
    const ctx = Sound.ctx;
    const mk = (type, f, q) => {
      const src = ctx.createBufferSource(); src.buffer = Sound.noise; src.loop = true;
      const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q;
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(flt); flt.connect(g); g.connect(Sound.bus.env); src.start();
      return { src, flt, g };
    };
    Sound.roll = mk('lowpass', 300, 0.8);
    Sound.wind = mk('bandpass', 900, 0.6);
  },
  // continuous rolling / wind sounds from game state
  update(speed, grounded, active, run = null, paused = false) {
    if (!Sound.ok) return;
    const t = Sound.ctx.currentTime, c = Sound.cfg || {};
    if (paused !== Sound.ducked) {
      Sound.ducked = paused;
      Sound._musicGain();
    }
    // Reshape the existing loops so the individual wind and rolling switches still apply.
    const enclosed = active && run && Sound._insideTube(run.st);
    const v = clamp(speed / 80, 0, 1.3);
    Sound.roll.g.gain.setTargetAtTime(active && grounded && c.rollOn !== false ? 0.08 + v * 0.18 : 0, t, 0.05);
    Sound.roll.flt.frequency.setTargetAtTime(enclosed ? 260 + v * 780 : 160 + v * 600, t, 0.1);
    Sound.wind.g.gain.setTargetAtTime(active && c.windOn !== false ? 0.02 + v * v * 0.16 : 0, t, 0.15);
    Sound.wind.flt.frequency.setTargetAtTime(enclosed ? 240 + v * 640 : 500 + v * 2400, t, 0.09);
    Sound.wind.flt.Q.setTargetAtTime(enclosed ? 1.6 : 0.6, t, 0.09);
    Music.chain = active && run ? clamp((run.combo - 1) / 7, 0, 1) : 0;
    Music.intensity = active ? v : 0;
  },
  _env(g, t, a, peak, d, end = 0.0001) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); },
  tone(bus, type, f0, f1, dur, vol, when = 0) {
    if (!Sound.ok) return;
    const ctx = Sound.ctx, t = ctx.currentTime + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    Sound._env(g, t, 0.008, vol, dur);
    o.connect(g); g.connect(Sound.bus[bus]); o.start(t); o.stop(t + dur + 0.05);
  },
  burst(bus, f, q, dur, vol, type = 'bandpass', when = 0, f1) {
    if (!Sound.ok) return;
    const ctx = Sound.ctx, t = ctx.currentTime + when;
    const s = ctx.createBufferSource(); s.buffer = Sound.noise;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); Sound._env(g, t, 0.005, vol, dur);
    s.connect(fl); fl.connect(g); g.connect(Sound.bus[bus]); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  },
  play(name, x = 1) {
    if (!Sound.ok) return;
    switch (name) {
      case 'launch': Sound.tone('sfx', 'triangle', 220, 520, 0.22, 0.25); Sound.burst('sfx', 1200, 1, 0.25, 0.12, 'bandpass', 0, 3000); break;
      case 'jump': Sound.tone('sfx', 'sine', 260, 620, 0.14, 0.2); Sound.burst('sfx', 900, 1.2, 0.1, 0.08, 'bandpass', 0, 2200); break;
      case 'drop': Sound.tone('sfx', 'sine', 520, 160, 0.16, 0.12); Sound.burst('sfx', 1400, 0.7, 0.12, 0.06, 'bandpass', 0, 500); break;
      case 'hop': Sound.tone('sfx', 'sine', 120, 70, 0.1, 0.22); Sound.burst('sfx', 500, 0.9, 0.07, 0.12, 'lowpass'); break;
      case 'roof': { const f = 520 * Math.pow(1.122, Math.min(4, x) - 1); Sound.tone('sfx', 'triangle', f, f * 1.5, 0.14, 0.16); Sound.burst('sfx', 700, 1, 0.08, 0.12, 'lowpass'); break; }
      case 'hurdle': Sound.tone('sfx', 'triangle', 700, 1050, 0.1, 0.14); Sound.tone('sfx', 'triangle', 1050, 1400, 0.12, 0.12, 0.06); break;
      case 'land': Sound.tone('sfx', 'sine', 140, 45, 0.18, clamp(0.2 + x * 0.02, 0.2, 0.6)); Sound.burst('sfx', 400, 0.8, 0.12, 0.2, 'lowpass'); break;
      case 'perfect': Sound.tone('sfx', 'sine', 880, 880, 0.12, 0.18); Sound.tone('sfx', 'sine', 1320, 1320, 0.2, 0.15, 0.07); break;
      case 'nearmiss': Sound.burst('sfx', 600, 2, 0.22, 0.25, 'bandpass', 0, 4000); Sound.tone('sfx', 'sine', 660, 990, 0.12, 0.1); break;
      case 'boost': Sound.tone('sfx', 'sawtooth', 160, 640, 0.35, 0.12); Sound.burst('sfx', 800, 1, 0.4, 0.2, 'bandpass', 0, 5000); break;
      case 'shard': { // a chime that climbs a pentatonic scale along a chain of shards (x = chain length; refinement C1)
        const step = [0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, Math.max(0, (x || 1) - 1))], f = 1175 * 2 ** (step / 12);
        Sound.tone('sfx', 'sine', f, f * 1.01, 0.16, 0.15); Sound.tone('sfx', 'triangle', f * 2, f * 2, 0.09, 0.05, 0.02);
        Sound.tone('sfx', 'sine', f * 1.5, f * 1.5, 0.12, 0.06, 0.05); break; }
      case 'bump': Sound.tone('sfx', 'square', 120, 60, 0.12, 0.12); Sound.burst('sfx', 300, 1, 0.08, 0.15, 'lowpass'); break;
      case 'crash':
        Sound.burst('sfx', 2000, 0.6, 0.5, 0.5, 'lowpass', 0, 200); Sound.tone('sfx', 'sine', 110, 30, 0.6, 0.6);
        Sound.tone('sfx', 'square', 300, 80, 0.25, 0.12); break;
      case 'fall': Sound.tone('sfx', 'triangle', 600, 80, 1.1, 0.3); Sound.burst('sfx', 1500, 1, 1.0, 0.15, 'bandpass', 0, 200); break;
      case 'recover': Sound.tone('sfx', 'sine', 300, 700, 0.3, 0.2); break;
      case 'achieve': [0, 4, 7, 12].forEach((n, i) => Sound.tone('ui', 'triangle', 523 * 2 ** (n / 12), 523 * 2 ** (n / 12), 0.35, 0.18, i * 0.08)); break;
      case 'record': [0, 4, 7, 12, 16].forEach((n, i) => Sound.tone('ui', 'square', 392 * 2 ** (n / 12), 392 * 2 ** (n / 12), 0.25, 0.08, i * 0.09)); break;
      case 'level': [0, 7, 12, 19].forEach((n, i) => Sound.tone('ui', 'sine', 440 * 2 ** (n / 12), 440 * 2 ** (n / 12), 0.4, 0.15, i * 0.1)); break;
      case 'click': Sound.tone('ui', 'square', 900, 700, 0.04, 0.06); break;
      case 'hover': Sound.tone('ui', 'sine', 1400, 1400, 0.025, 0.025); break;
      case 'back': Sound.tone('ui', 'square', 600, 420, 0.05, 0.05); break;
      case 'count': Sound.tone('ui', 'sine', 660, 660, 0.12, 0.2); break;
      case 'go': Sound.tone('ui', 'sine', 990, 990, 0.3, 0.22); break;
      case 'error': Sound.tone('ui', 'square', 200, 150, 0.15, 0.08); break;
    }
  },
};

// Generative music: a lookahead scheduler over a minor progression. Two moods: menu and run.
const Music = {
  mood: 'menu', intensity: 0, chain: 0, step: 0, next: 0, timer: 0,
  prog: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], // Am F C G (MIDI)
  start() {
    if (Music.timer || !Sound.ok) return;
    Music.next = Sound.ctx.currentTime + 0.1;
    Music.timer = setInterval(Music._tick, 30);
  },
  set(mood) { Music.mood = mood; },
  _f(m) { return 440 * 2 ** ((m - 69) / 12); },
  _tick() {
    if (!Sound.ok || Sound.ctx.state !== 'running') return;
    const ctx = Sound.ctx;
    if (Music.next < ctx.currentTime - 0.5) Music.next = ctx.currentTime + 0.05;
    const c = Sound.cfg, silent = c && (c.muted || !(c.master > 0) || !c.musicOn || !(c.music > 0)); // off or at zero: the beat keeps time, no voices are made (pass CU a-P4-5)
    while (Music.next < ctx.currentTime + 0.15) { if (!silent) Music._note(Music.next); const bpm = Music.mood === 'menu' ? 84 : 118 + Music.intensity * 26; Music.next += 60 / bpm / 4; Music.step++; }
  },
  _voice(type, f, t, dur, vol, cutoff) {
    const ctx = Sound.ctx, o = ctx.createOscillator(), g = ctx.createGain(), fl = ctx.createBiquadFilter();
    o.type = type; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = cutoff || 2400;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(fl); fl.connect(g); g.connect(Sound.bus.music); o.start(t); o.stop(t + dur + 0.05);
  },
  _note(t) {
    const s = Music.step, bar = Math.floor(s / 16) % 4, beat = s % 16, ch = Music.prog[bar];
    if (Music.mood === 'menu' || Music.mood === 'zen') {
      if (beat === 0) ch.forEach((m) => { Music._voice('sawtooth', Music._f(m - 12), t, 2.6, 0.035, 700); Music._voice('sawtooth', Music._f(m - 12) * 1.004, t, 2.6, 0.03, 700); });
      if (beat % 2 === 0) Music._voice('triangle', Music._f(ch[(beat / 2) % 3] + 12 + (beat >= 8 ? 12 : 0)), t, 0.35, 0.05, 3000);
      if (beat === 0 || beat === 8) Music._voice('sine', Music._f(ch[0] - 24), t, 0.9, 0.12, 400);
      return;
    }
    const I = Music.intensity;
    // drums
    if (beat % 4 === 0) { Music._kick(t); }
    if (beat % 4 === 2 || (I > 0.5 && beat % 2 === 1)) Music._hat(t, beat % 4 === 2 ? 0.07 : 0.035);
    if (beat === 4 || beat === 12) Music._snare(t);
    // bass: driving eighths
    if (beat % 2 === 0) Music._voice('sawtooth', Music._f(ch[0] - 24 + (beat % 8 === 6 ? 7 : 0)), t, 0.18, 0.12, 500 + I * 900);
    // A soft octave answer between bass notes, building from the second skill move.
    if (Music.chain && beat % 4 === 2) Music._voice('sine', Music._f(ch[(beat >> 2) % ch.length] + 12), t, 0.3, 0.04 * Music.chain, 2400);
    // arp
    const arp = [0, 1, 2, 1, 2, 0, 2, 1];
    if (I > 0.15 || beat % 2 === 0) Music._voice('square', Music._f(ch[arp[beat % 8]] + 12), t, 0.12, 0.028 + I * 0.02, 1800 + I * 2500);
    if (beat === 0) ch.forEach((m) => Music._voice('sawtooth', Music._f(m), t, 1.6, 0.022, 1200));
  },
  _kick(t) { const ctx = Sound.ctx, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.14); g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.connect(g); g.connect(Sound.bus.music); o.start(t); o.stop(t + 0.25); },
  _hat(t, v) { const ctx = Sound.ctx, s = ctx.createBufferSource(); s.buffer = Sound.noise; const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000; const g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); s.connect(f); f.connect(g); g.connect(Sound.bus.music); s.start(t, Math.random()); s.stop(t + 0.08); },
  _snare(t) { const ctx = Sound.ctx, s = ctx.createBufferSource(); s.buffer = Sound.noise; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; const g = ctx.createGain(); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15); s.connect(f); f.connect(g); g.connect(Sound.bus.music); s.start(t, Math.random()); s.stop(t + 0.2); },
};
