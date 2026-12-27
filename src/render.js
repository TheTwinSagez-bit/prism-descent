// render.js — Three.js presentation: track, obstacles, sphere, trail, particles, sky, skyline, post.
// Everything is instanced / pooled; per-frame work writes into preallocated buffers.
'use strict';

const GLSL_NOISE = `
float hash13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hash13(i), hash13(i+vec3(1,0,0)), f.x), mix(hash13(i+vec3(0,1,0)), hash13(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i+vec3(0,0,1)), hash13(i+vec3(1,0,1)), f.x), mix(hash13(i+vec3(0,1,1)), hash13(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }
vec2 voro(vec3 p){ vec3 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
  for (int x=-1;x<=1;x++) for (int y=-1;y<=1;y++) for (int z=-1;z<=1;z++){ vec3 g = vec3(x,y,z); vec3 o = vec3(hash13(i+g), hash13(i+g+17.1), hash13(i+g+41.7));
    float d = length(g + o - f); if (d < d1){ d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return vec2(d1, d2); }
vec3 hue2rgb(float h){ return clamp(abs(mod(h*6.0+vec3(0,4,2),6.0)-3.0)-1.0, 0.0, 1.0); }
`;
const GLSL_FOG = `float fogF(float d, float dens){ return 1.0 - exp(-dens*dens*d*d); }`;
// the ball as a soft point light (refinement A1): tints and lifts surfaces within a few metres, fading with the
// square of distance; on a pale track it also deepens the tint so the pool reads on bright themes too
const GLSL_BALL_LIGHT = `vec3 ballLight(vec3 c, vec3 w){ vec3 d = w - ballP; float k = lightAmt / (1.0 + dot(d, d) * 0.14);
  return mix(c, c * (0.55 + cBallL * 0.9) + cBallL * 0.22, clamp(k, 0.0, 1.0) * 0.5); }`;

const GFX_PRESETS = {
  ultralow: { scale: 0.45, dist: 115, particles: 0.3, aa: false, bloom: false, glow: false, shadows: false, reflections: false, detail: 0, motionBlur: false },
  low: { scale: 0.62, dist: 140, particles: 0.6, aa: false, bloom: false, glow: true, shadows: true, reflections: false, detail: 1, motionBlur: false },
  medium: { scale: 0.8, dist: 160, particles: 1, aa: true, bloom: false, glow: true, shadows: true, reflections: false, detail: 2, motionBlur: false },
  high: { scale: 1, dist: 220, particles: 1.3, aa: true, bloom: true, glow: true, shadows: true, reflections: true, detail: 2, motionBlur: false },
  ultra: { scale: 1.25, dist: 300, particles: 2, aa: true, bloom: true, glow: true, shadows: true, reflections: true, detail: 3, motionBlur: false },
};

const Render = {
  ok: false, renderer: null, scene: null, camera: null, canvas: null, host: null,
  origin: [0, 0, 0], W: 1, H: 1, gfx: null, colors: null, ranges: null, autoScale: 1,
  camPos: new Float64Array(3), camLook: new Float64Array(3), camVel: 0, shake: 0, fovKick: 0, camMode: 'follow', orbitA: 0, photo: { yaw: 0, pitch: 0.3, dist: 7, y: 0, p: 0.3, d: 7, up: 0, lo: 0, f: 1, g: 0, look: [0, 0, 0], left: 1 }, BEHIND: 320, // BEHIND: m of course kept behind the sphere, for photo mode's look back: as far as it can be seen (Custom graphics)
  camUp: 2.5, lookH: 0, fadeA: 0, fadeS0: 0, fadeS1: 0, photoThin: 0.92, // photoThin: how much of a roof between the camera and the sphere is left out in photo mode
  px: { value: 1 }, // what is measured in pixels (stars, sparks, dust, the glow's width) is this much larger: more than 1 only in a sharp picture (screenshot)
  stats: { calls: 0, tris: 0, objects: 0 },
  _p: [0, 0, 0], _b: new Float64Array(9),

  init(host) {
    Render.host = host;
    try {
      Render._createRenderer(true);
    } catch (e) { Log.err(e, 'webgl'); Render.ok = false; return false; }
    const scene = Render.scene = new THREE.Scene();
    Render.camera = new THREE.PerspectiveCamera(72, 16 / 9, 0.1, 2000);
    Render._buildSky(); Render._buildTrack(); Render._buildSphere(); Render._buildGhost(); Render._buildTrail(); Render._buildParticles(); Render._buildRings(); Render._buildStreaks(); Render._buildFragments(); Render._buildEnv();
    Render._tA = new THREE.Color(); Render._tB = new THREE.Color();
    Render.ok = true;
    window.addEventListener('resize', Render.resize);
    Render.resize();
    return true;
  },
  _createRenderer(aa) {
    const old = Render.canvas;
    const canvas = el('canvas', { id: 'gl', 'aria-label': 'Prism Descent game view' });
    const r = new THREE.WebGLRenderer({ canvas, antialias: aa, powerPreference: 'high-performance', preserveDrawingBuffer: false, alpha: false });
    if (!r.getContext()) throw new Error('no WebGL context');
    r.outputEncoding = THREE.LinearEncoding;
    r.setClearColor(0x000000, 1);
    // only the live canvas may report a loss (a replaced canvas losing its context must not freeze the game)
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (canvas !== Render.canvas) return; Render.lost = true; if (typeof Main !== 'undefined') Main.autoPause(); /* never keep a run going blind (pass AL-b) */ if ((typeof UI !== 'undefined')) UI.toast('Graphics were reset by the browser — recovering…'); });
    canvas.addEventListener('webglcontextrestored', () => { if (canvas === Render.canvas) { Render.lost = false; Render.dirty = true; } });
    if (old) {
      old.replaceWith(canvas);
      // release the old context now: browsers cap live WebGL contexts (~16) and kill the oldest otherwise
      const P = Render._post; if (P) for (const k of Object.keys(P)) if (P[k] && P[k].isWebGLRenderTarget) P[k].dispose();
      if (Render.renderer) { Render.renderer.dispose(); try { Render.renderer.forceContextLoss(); } catch (e) { /* ignore */ } }
    } else Render.host.prepend(canvas);
    Render.lost = false;
    Render.canvas = canvas; Render.renderer = r; Render.aa = aa;
    Render._post = null;
  },
  resize() {
    Render.dirty = true;
    if (!Render.ok) return;
    const w = Render.host.clientWidth || window.innerWidth, h = Render.host.clientHeight || window.innerHeight;
    Render.W = w; Render.H = h;
    const g = Render.gfx || GFX_PRESETS.medium;
    const pr = clamp(Math.min(window.devicePixelRatio || 1, 2) * g.scale * Render.autoScale, 0.3, 2.5);
    Render.renderer.setPixelRatio(pr);
    Render.renderer.setSize(w, h, false);
    Render.canvas.style.width = '100%'; Render.canvas.style.height = '100%';
    Render.camera.aspect = w / Math.max(1, h);
    Render.camera.updateProjectionMatrix();
    if (Render._post) Render._sizePost();
  },

  // ------------------------------------------------------------------ track
  _buildTrack() {
    const tileGeo = new THREE.BoxGeometry(1, 1, 1);
    const mk = (geo, count, attrs) => {
      const g = geo.clone();
      for (const [n, sz] of attrs) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(count * sz), sz).setUsage(THREE.DynamicDrawUsage));
      return g;
    };
    const U = Render.U = {
      time: { value: 0 }, fogD: { value: 0.01 }, drawD: { value: 160 }, cFog: { value: new THREE.Color() }, cAmb: { value: new THREE.Color() }, cSun: { value: new THREE.Color() },
      sunDir: { value: new THREE.Vector3(0.3, 0.9, 0.35).normalize() }, cSky: { value: new THREE.Color() }, cHor: { value: new THREE.Color() },
      cA: { value: new THREE.Color() }, cB: { value: new THREE.Color() }, cGrid: { value: new THREE.Color() }, cBorder: { value: new THREE.Color() },
      cUnder: { value: new THREE.Color() }, cGlow: { value: new THREE.Color() }, cRamp: { value: new THREE.Color() }, cBoost: { value: new THREE.Color() },
      cTunnel: { value: new THREE.Color() }, cHaz: { value: new THREE.Color() }, cHaz2: { value: new THREE.Color() }, cMoving: { value: new THREE.Color() },
      cHazEdge: { value: new THREE.Color() }, cHazGlow: { value: new THREE.Color() }, cWarn: { value: new THREE.Color() }, cTrail2: { value: new THREE.Color() },
      glowAmt: { value: 0.5 }, hazGlow: { value: 0.5 }, reflect: { value: 0 }, flash: { value: 0 },
      cTunExt: { value: new THREE.Color() }, cTunInt: { value: new THREE.Color() }, cRoof: { value: new THREE.Color() }, cRoofGrid: { value: new THREE.Color() },
      cTunLight: { value: new THREE.Color() }, cTunEdge: { value: new THREE.Color() }, cRoofEdge: { value: new THREE.Color() },
      // lighting depth (refinement A1): the ball lights the track and obstacles around it; depthQ turns the extra
      // shading on (0 on Ultra Low, which keeps the plain look)
      ballP: { value: new THREE.Vector3(0, -1e4, 0) }, cBallL: { value: new THREE.Color() }, lightAmt: { value: 0 }, depthQ: { value: 1 },
      mvScroll: { value: 1 }, // moving-platform chevrons scroll (0 with reduced motion: they still point the way)
    };
    const T = Render.T = {};
    const MAXT = 3000;
    // tiles
    const tileMat = new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: `
        attribute vec4 iData; attribute vec4 iData2;
        varying vec3 vL; varying vec3 vLN; varying vec3 vN; varying vec4 vD; varying vec4 vD2; varying float vDist; varying vec3 vV; varying vec3 vW;
        void main(){ vec4 wp = modelMatrix * instanceMatrix * vec4(position,1.0); vL = position; vLN = normal; vD = iData; vD2 = iData2; vW = wp.xyz;
          vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); vec4 mv = viewMatrix * wp; vDist = -mv.z; vV = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        uniform vec3 cA,cB,cGrid,cBorder,cUnder,cGlow,cRamp,cBoost,cHaz,cHaz2,cFog,cAmb,cSun,cSky,cMoving,cTrail2; uniform vec3 sunDir;
        uniform vec3 cTunExt,cTunInt,cRoof,cRoofGrid,cTunLight,cTunEdge,cRoofEdge;
        uniform float glowAmt, fogD, drawD, time, reflect, lightAmt, depthQ, mvScroll; uniform vec3 ballP, cBallL;
        varying vec3 vL; varying vec3 vLN; varying vec3 vN; varying vec4 vD; varying vec4 vD2; varying float vDist; varying vec3 vV; varying vec3 vW;
        ${GLSL_FOG}
        ${GLSL_BALL_LIGHT}
        void main(){
          // see-through (dithered) while a roof sits between the camera and the sphere
          if (vD2.w > 0.0) { float dn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (dn < vD2.w) discard; }
          vec2 p = vec2(vL.x * vD.x, vL.z * vD.y);
          float kind = vD.z;
          bool roof = kind > 7.5;
          float edge = min(vD.x * 0.5 - abs(p.x), vD.y * 0.5 - abs(p.y));
          float lat = p.x + vD.w;
          vec3 col; vec3 emis = vec3(0.0); float edgeLit = 0.0; float chev = 0.0;
          if (vLN.y > 0.5) {
            float chk = mod(floor(lat / 1.6 + 1000.0) + vD2.x, 2.0);
            col = mix(cA, cB, chk);
            float gx = abs(fract(lat / 1.6) - 0.5) * 1.6;
            float gy = abs(fract(p.y + 0.5) - 0.5);
            float line = 1.0 - smoothstep(0.02, 0.07, min(gx, gy));
            col = mix(col, cGrid, line * 0.75);
            // material definition: each cell is shaded like a slightly raised panel, darker toward its seams
            float cell = smoothstep(0.0, 1.0, min(gx / 0.8, gy / 0.5));
            col *= 1.0 - depthQ * 0.13 * (1.0 - cell);
            if (kind > 2.5 && kind < 3.5) { // ramp: chevrons
              float ch = step(0.5, fract(p.y * 1.2 + abs(p.x) * 0.6 - time * 1.5));
              col = mix(cRamp, mix(cRamp, cA, 0.45), ch); }
            else if (kind > 1.5 && kind < 2.5) { // collapsing: cracks + warning tint
              float cr = smoothstep(0.08, 0.0, abs(fract(p.x * 0.9 + p.y * 1.7 + sin(p.y * 4.0) * 0.2) - 0.5));
              col = mix(mix(col, cHaz2, 0.25), cHaz, cr * 0.8) * (1.0 - vD2.z * 0.6); }
            else if (kind > 3.5 && kind < 4.5) { // moving platform: tinted, with chevrons pointing the way it slides (D1)
              col = mix(col, cMoving, 0.35);
              float mvv = (kind - 4.0) / 0.4, dir = mvv >= 0.0 ? 1.0 : -1.0; // lateral speed -1..1 (0 as it turns)
              float cv = fract((p.x * dir + abs(p.y) * 0.8) * 0.75 - time * 1.4 * mvScroll); // tip leads: x = c - 0.8|y| (pass CJ a-F1)
              chev = smoothstep(0.0, 0.05, cv) * (1.0 - smoothstep(0.16, 0.22, cv)) * smoothstep(0.1, 0.5, abs(mvv)); }
            else if (kind > 4.5 && kind < 5.5) { // raised wall platform: hazard stripes
              float st = step(0.5, fract((p.x + p.y) * 0.9)); col = mix(cHaz, cHaz2, st); }
            else if (kind > 6.5 && kind < 7.5) { col = mix(col, cTrail2, 0.25 + 0.15 * sin(time * 6.0 + p.y)); }
            else if (roof) { // tunnel rooftop: its own surface + grid
              col = mix(cRoof, mix(cRoof, cRoofGrid, 0.16), chk);
              col = mix(col, cRoofGrid, line * 0.85); }
            float b = 1.0 - smoothstep(0.05, roof ? 0.22 : 0.16, edge);
            col = mix(col, roof ? cRoofEdge : cBorder, max(b, chev * 0.75)); // moving-platform chevrons in the edge colour
            emis = (roof ? cRoofEdge * (b * 1.3 + line * 0.2) : cGlow * (b * 0.9 + line * 0.25 + chev * 0.5)) * glowAmt;
            float dif = max(dot(vN, sunDir), 0.0);
            col = col * (cAmb * 0.62 + cSun * dif * 0.5) + emis;
            if (reflect > 0.0) { float fr = pow(1.0 - max(dot(vN, vV), 0.0), 3.0); col = mix(col, cSky, fr * 0.45 * reflect); }
            col = ballLight(col, vW);
            edgeLit = b;
          } else if (vLN.y < -0.5) {
            if (roof) { // tunnel ceiling: interior colour with a light strip down the middle and cross lights
              float ls = 1.0 - smoothstep(0.08, 0.22, abs(p.x));
              float cl = 1.0 - smoothstep(0.04, 0.1, abs(fract(p.y * 0.5) - 0.5));
              col = cTunInt * (cAmb * 0.5 + 0.2) + cTunLight * (ls * (0.35 + 0.35 * glowAmt) + cl * 0.12);
            } else col = cUnder * (cAmb * 0.5 + 0.1);
          } else {
            float b = smoothstep(0.38, 0.5, vL.y + 0.0);
            if (roof) {
              col = cTunExt * (cAmb * 0.6 + 0.25) + cRoofEdge * glowAmt * b * 0.9;
              float m = vLN.z > 0.5 ? mod(vD2.y, 2.0) : (vLN.z < -0.5 ? step(1.5, vD2.y) : 0.0);
              float e = min((0.5 - abs(vL.x)) * vD.x, (0.5 - abs(vL.y)) * 0.5);
              float o = (1.0 - smoothstep(0.03, 0.1, e)) * m;
              col = mix(col, cTunEdge, o) + cTunEdge * glowAmt * o * 0.8;
            } else {
              col = mix(cBorder * 0.55, cBorder, b) * (cAmb * 0.6 + 0.25) + cGlow * glowAmt * b * 0.6;
              if (kind > 4.5 && kind < 5.5) col = mix(col, cHaz, 0.6);
              col = ballLight(col, vW);
              edgeLit = b;
            }
          }
          // glowing edges carry further through the fog than the surface, so the track's outline reads far ahead
          // the edges' relief from fog fades out toward the end of the drawn track, so a new row's border does not appear
          // at 40 % strength (pass CK a-P4)
          float farE = 1.0 - smoothstep(0.78, 0.97, vDist / drawD);
          col = mix(col, cFog, fogF(vDist, fogD) * (1.0 - depthQ * 0.4 * edgeLit * min(glowAmt * 1.5, 1.0) * farE));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    T.tiles = new THREE.InstancedMesh(mk(tileGeo, MAXT, [['iData', 4], ['iData2', 4]]), tileMat, MAXT);
    // obstacles (boxes: blocks, sliders, spinner bars) and pillars share one shader
    const obsMat = new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: `
        attribute vec4 iData; varying vec3 vL; varying vec3 vN; varying vec4 vD; varying float vDist; varying vec3 vW;
        void main(){ vec4 wp = modelMatrix * instanceMatrix * vec4(position,1.0); vL = position; vD = iData; vW = wp.xyz;
          vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); vec4 mv = viewMatrix * wp; vDist = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        uniform vec3 cHaz,cHaz2,cMoving,cHazEdge,cHazGlow,cFog,cAmb,cSun; uniform vec3 sunDir; uniform float hazGlow, fogD, drawD, time;
        uniform float lightAmt, depthQ; uniform vec3 ballP, cBallL;
        varying vec3 vL; varying vec3 vN; varying vec4 vD; varying float vDist; varying vec3 vW;
        ${GLSL_FOG}
        ${GLSL_BALL_LIGHT}
        void main(){
          vec3 sz = vD.xyz; vec3 lp = vL * sz;
          float moving = vD.w;
          vec3 base = moving > 0.5 ? cMoving : cHaz;
          // hazard stripes: a pattern, not just a colour, so hazards read for every viewer
          float st = step(0.5, fract((lp.x + lp.y + lp.z) * 1.4 + (moving > 0.5 ? time * 1.5 : 0.0)));
          vec3 col = mix(base, cHaz2, st * 0.55);
          vec3 a = abs(vL) * 2.0; // 0..1 toward faces
          float e = max(max(min(a.x, a.y), min(a.y, a.z)), min(a.x, a.z));
          float edge = smoothstep(0.86, 0.95, e);
          col = mix(col, cHazEdge, edge);
          float dif = max(dot(vN, sunDir), 0.0);
          col = col * (cAmb * 0.6 + cSun * dif * 0.55) + cHazGlow * hazGlow * (edge * 0.7 + 0.12 + 0.1 * sin(time * 5.0));
          // silhouette: a rim of hazard glow where the surface turns away from the camera
          float rim = 1.0 - abs(dot(vN, normalize(cameraPosition - vW)));
          col += cHazGlow * (rim * rim * 0.45 * depthQ);
          col = ballLight(col, vW);
          col = mix(col, cFog, fogF(vDist, fogD) * 0.85 * (1.0 - 0.35 * edge * (1.0 - smoothstep(0.78, 0.97, vDist / drawD)))); // hazard outlines carry through fog on every preset (D1), fading in at the far end (pass CK a-P4)
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const MAXO = 600;
    T.boxes = new THREE.InstancedMesh(mk(tileGeo, MAXO, [['iData', 4]]), obsMat, MAXO);
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 14, 1);
    T.pillars = new THREE.InstancedMesh(mk(cyl, 400, [['iData', 4]]), obsMat, 400);
    // warning diamonds, shards, pads (simple emissive)
    const flatMat = (vtx, frag, extra = {}) => new THREE.ShaderMaterial(Object.assign({ uniforms: U, vertexShader: vtx, fragmentShader: frag }, extra));
    const flatV = `attribute vec4 iData; varying vec4 vD; varying vec3 vL; varying float vDist; void main(){ vD = iData; vL = position; vec4 mv = viewMatrix * modelMatrix * instanceMatrix * vec4(position,1.0); vDist = -mv.z; gl_Position = projectionMatrix * mv; }`;
    const oct = new THREE.OctahedronGeometry(1, 0);
    // warning diamonds: two-tone, in the theme's own warning colour with every other facet in a contrasting tone of it (dark
    // for a light warning colour, pale for a dark one), so a diamond reads against the sky and the pale track alike (D1;
    // passes BY P2-1, CA a-1: a single substitute colour helped against the sky and hurt against the track)
    T.warns = new THREE.InstancedMesh(mk(oct, 600, [['iData', 4]]), flatMat(flatV, `uniform vec3 cWarn,cFog; uniform float time, fogD, depthQ; varying vec4 vD; varying vec3 vL; varying float vDist; ${GLSL_FOG}
      void main(){ float p = 0.65 + 0.35 * sin(time * 7.0 + vD.x);
        float f = 0.85 + 0.15 * sign(vL.y) * sign(vL.x + vL.z);
        float lum = dot(cWarn, vec3(0.2126, 0.7152, 0.0722));
        // a pale tone only under a dark sky: on a light-fog theme (Whiteout) pale facets faded into the sky (pass CJ CI)
        vec3 tone = lum > 0.3 || dot(cFog, vec3(0.2126, 0.7152, 0.0722)) > 0.5 ? cWarn * 0.16 : mix(cWarn, vec3(1.0), 0.72);
        vec3 c = vL.x * vL.y * vL.z > 0.0 ? cWarn * p * mix(1.0, f, depthQ) : tone * (0.85 + 0.15 * p);
        gl_FragColor = vec4(mix(c, cFog, fogF(vDist, fogD) * 0.6), 1.0); }`), 600);
    T.shards = new THREE.InstancedMesh(mk(oct, 300, [['iData', 4]]), flatMat(flatV, `uniform vec3 cBoost,cFog; uniform float time, fogD; varying vec4 vD; varying vec3 vL; varying float vDist; ${GLSL_FOG}
      void main(){ float s = 0.75 + 0.25 * sin(time * 9.0 + vD.x + vL.y * 3.0); gl_FragColor = vec4(mix(cBoost * s + 0.15, cFog, fogF(vDist, fogD) * 0.5), 1.0); }`), 300);
    T.pads = new THREE.InstancedMesh(mk(tileGeo, 300, [['iData', 4]]), flatMat(flatV, `uniform vec3 cBoost,cFog,cA; uniform float time, fogD; varying vec4 vD; varying vec3 vL; varying float vDist; ${GLSL_FOG}
      void main(){ float ch = step(0.5, fract(vL.z * 3.0 + abs(vL.x) * 1.5 + time * 3.0)); vec3 c = mix(cBoost, cBoost * 0.35 + cA * 0.2, ch);
        gl_FragColor = vec4(mix(c, cFog, fogF(vDist, fogD) * 0.8), 1.0); }`), 300);
    // rideable tunnels: walls (the roof is a tile); open tunnels: ribs
    const wallMat = new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: tileMat.vertexShader,
      fragmentShader: `
        uniform vec3 cTunExt,cTunInt,cTunLight,cTunEdge,cRoofEdge,cFog,cAmb,cSun; uniform vec3 sunDir; uniform float glowAmt, fogD, time;
        varying vec3 vL; varying vec3 vLN; varying vec3 vN; varying vec4 vD; varying vec4 vD2; varying float vDist; varying vec3 vV;
        ${GLSL_FOG}
        void main(){
          if (vD2.w > 0.0) { float dn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (dn < vD2.w) discard; }
          vec3 sz = vD.xyz; vec3 lp = vL * sz; float side = vD.w;
          float dif = max(dot(vN, sunDir), 0.0);
          vec3 col;
          if (vLN.x * side < -0.5) { // inside face: light strip under the roof, faint ribs
            float y = vL.y + 0.5;
            float strip = 1.0 - smoothstep(0.015, 0.05, abs(y - 0.84));
            float rib = 1.0 - smoothstep(0.03, 0.08, abs(fract(lp.z * 0.5) - 0.5));
            col = cTunInt * (cAmb * 0.55 + 0.2) + cTunLight * (strip * (0.4 + 0.35 * glowAmt) + rib * 0.2 * glowAmt * y);
          } else if (abs(vLN.z) > 0.5) { // end faces: entrance outlines
            float m = vLN.z > 0.5 ? mod(vD2.y, 2.0) : step(1.5, vD2.y);
            float e = min((0.5 - abs(vL.x)) * sz.x, (0.5 - abs(vL.y)) * sz.y);
            float o = (1.0 - smoothstep(0.03, 0.1, e)) * m;
            col = cTunExt * (cAmb * 0.6 + cSun * dif * 0.4);
            col = mix(col, cTunEdge, o) + cTunEdge * glowAmt * o * 0.8;
          } else {
            float pan = 1.0 - smoothstep(0.02, 0.06, abs(fract(lp.z * 0.25) - 0.5));
            float topE = smoothstep(0.46, 0.5, vL.y);
            col = cTunExt * (cAmb * 0.6 + cSun * dif * 0.5) * (1.0 - pan * 0.25) + cRoofEdge * glowAmt * topE * 0.4;
          }
          col = mix(col, cFog, fogF(vDist, fogD));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    T.walls = new THREE.InstancedMesh(mk(tileGeo, 1200, [['iData', 4], ['iData2', 4]]), wallMat, 1200);
    const ribGeo = new THREE.TorusGeometry(1, 0.035, 5, 22, Math.PI);
    T.ribs = new THREE.InstancedMesh(mk(ribGeo, 500, [['iData', 4]]), flatMat(flatV, `uniform vec3 cTunnel,cGlow,cFog; uniform float fogD, glowAmt; varying float vDist; ${GLSL_FOG}
      void main(){ gl_FragColor = vec4(mix(mix(cTunnel, cGlow, 0.35 * glowAmt + 0.2), cFog, fogF(vDist, fogD)), 1.0); }`), 500);
    // debug: corridor strips
    T.corr = new THREE.InstancedMesh(mk(tileGeo, MAXT, [['iData', 4]]), flatMat(flatV, `varying vec4 vD; void main(){ gl_FragColor = vec4(vD.x > 0.5 ? vec3(1.0,0.2,0.2) : vec3(0.2,1.0,0.4), 0.45); }`, { transparent: true, depthWrite: false }), MAXT);
    T.corr.visible = false;
    for (const k in T) { T[k].frustumCulled = false; T[k].count = 0; T[k].instanceMatrix.setUsage(THREE.DynamicDrawUsage); Render.scene.add(T[k]); }
    T.corr.renderOrder = 3;
  },
  // write a box instance: centre (s, x, h) in track space, sizes, optional ramp tilt / yaw about U
  _m: new Float64Array(16),
  _box(mesh, i, s, x, h, sx, sy, sz, tilt, yaw) {
    const p = Track.world(s, x, h, Render._p, Render._b), b = Render._b, O = Render.origin;
    let fx = b[0], fy = b[1], fz = b[2], Rx = b[3], Ry = b[4], Rz = b[5], Ux = b[6], Uy = b[7], Uz = b[8];
    if (tilt) { const c = Math.cos(tilt), sn = Math.sin(tilt); const nfx = fx * c + Ux * sn, nfy = fy * c + Uy * sn, nfz = fz * c + Uz * sn; Ux = Ux * c - fx * sn; Uy = Uy * c - fy * sn; Uz = Uz * c - fz * sn; fx = nfx; fy = nfy; fz = nfz; }
    if (yaw) { const c = Math.cos(yaw), sn = Math.sin(yaw); const nRx = Rx * c + fx * sn, nRy = Ry * c + fy * sn, nRz = Rz * c + fz * sn; fx = fx * c - Rx * sn; fy = fy * c - Ry * sn; fz = fz * c - Rz * sn; Rx = nRx; Ry = nRy; Rz = nRz; }
    const a = mesh.instanceMatrix.array, o = i * 16;
    a[o] = Rx * sx; a[o + 1] = Ry * sx; a[o + 2] = Rz * sx; a[o + 3] = 0;
    a[o + 4] = Ux * sy; a[o + 5] = Uy * sy; a[o + 6] = Uz * sy; a[o + 7] = 0;
    a[o + 8] = -fx * sz; a[o + 9] = -fy * sz; a[o + 10] = -fz * sz; a[o + 11] = 0;
    a[o + 12] = p[0] - O[0]; a[o + 13] = p[1] - O[1]; a[o + 14] = p[2] - O[2]; a[o + 15] = 1;
  },
  _attr(mesh, name, i, a, b, c, d) { const arr = mesh.geometry.attributes[name].array, o = i * 4; arr[o] = a; arr[o + 1] = b; arr[o + 2] = c; arr[o + 3] = d; },
  // the highest the sphere's top can be over open-tunnel row i: the apex of a jump from any surface in the
  // 30 rows before it, launched with that surface's climb rate at 1.3 x top speed (gravity eased for pitch), plus a margin
  _ribNeed(i) {
    const P = Track.P || {}, g = PHYS.GRAV * (P.gravity || 1) * 0.9, vj = Physics.jumpSpeed(P), vs = (P.vmax || 60) * 1.3;
    let top = Math.max(0.3, P.jumpH || 1.6);
    for (let j = i - 30; j <= i; j++) {
      const q = Track.row(j); if (!q) continue;
      for (const t of q.tiles) { const vu = Math.min(40, Math.max(0, (t.h1 - t.h0) / ROW) * vs) + vj; top = Math.max(top, Math.max(t.h0, t.h1) + vu * vu / (2 * g)); }
    }
    return top + 2 * PHYS.R + 0.5;
  },
  // the spheres a decoration must not cut through: the player's (Render._ball, set by frame) and the ghost's
  // (Render.ghost, [s, x, h]); each as [s, x, centre height]. Shared buffers: no garbage per frame
  // ---- mid-ground towers (refinement B2) ----
  // MID_LOOK rows (340 m) cover the longest drawn range: Custom's 320 m draw distance plus 10 m behind (pass CD a-P4-2)
  MID_EVERY: 12, MID_CLEAR: 14, MID_LOOK: 170, MID_SIGHT: 80, midPops: 0,
  midAhead() { return Render.ok && Render.mid && Render.mid.visible && Render.midMax ? Render.MID_LOOK * ROW : 0; },
  _rowHW(r) { if (r._hw == null) { let m = 3; for (const t of r.tiles) m = Math.max(m, Math.abs(t.x0), Math.abs(t.x1)); if (r.tubes) for (const tb of r.tubes) m = Math.max(m, Math.abs(tb[0]), Math.abs(tb[1])); r._hw = m + TUN.WT; } return r._hw; },
  _midPlan(i, r) {
    if (r._mid) return r._mid;
    // seeded per course, so courses do not all open with the same towers (pass CB a-P4-1)
    const sk = Render._midSeedK != null && Render._midSeed === Track.seed ? Render._midSeedK : (Render._midSeed = Track.seed, Render._midSeedK = (hashStr('mid|' + Track.seed) % 9973) / 9973 * 61.7);
    const hs = (k) => { const x = Math.sin(i * 12.9898 + k * 78.233 + sk) * 43758.5453; return x - Math.floor(x); };
    let top = -1e9; for (const t of r.tiles) top = Math.max(top, t.h0, t.h1); if (top < -1e8) top = 0;
    const hw = Render._rowHW(r), s = r.s0 + ROW / 2, out = [];
    for (const sd of [-1, 1]) {
      if (hs(sd + 3) < 0.3) continue; // irregular spacing
      const w = 3 + hs(sd + 5) * 6, d = 3 + hs(sd + 7) * 6, rho = Math.hypot(w, d) * 0.5 * 1.45; // 1.45: the widest biome (wMul 1.4)
      const x = sd * (hw + Render.MID_CLEAR + rho + hs(sd + 9) * 45);
      const p = { s, x, top: top - 3 - hs(sd + 11) * 9, w, h: 70 + hs(sd + 13) * 90, d, rho, ok: true, lo: i + 1, hi: i - 1, wp: [0, 0, 0], rh: [0, 0] };
      const b = Render._b2 || (Render._b2 = new Array(9).fill(0));
      Track.world(s, 0, p.top, p.wp, b); const rl = Math.hypot(b[3], b[5]) || 1; p.rh[0] = b[3] / rl; p.rh[1] = b[5] / rl;
      p.wp[0] += p.rh[0] * x; p.wp[2] += p.rh[1] * x;
      out.push(p);
    }
    return (r._mid = out);
  },
  // a tower stays only if no part of the track within MID_LOOK rows either way comes within MID_CLEAR m of it
  // (horizontally), and its top is lowered below any track within MID_SIGHT m of it, so it cannot stand between the
  // camera and track seen across a curve (pass CB a-P3-2). It is drawn only once that whole window has been checked
  // (the game generates the track far enough ahead), so a tower never vanishes in view (pass CB a-P3-1)
  _midClear(p, i) {
    if (!p.ok) return false;
    const base = Track.base, last = base + Track.rows.length - 1, c = Render._cp || (Render._cp = [0, 0, 0]);
    const chk = (k) => { const r = Track.row(k); if (!r) return true;
      let lo = 1e9; for (const t of r.tiles) lo = Math.min(lo, t.h0, t.h1); if (lo > 1e8) lo = 0;
      Track.world(r.s0 + ROW / 2, 0, lo, c);
      const d = Math.hypot(c[0] - p.wp[0], c[2] - p.wp[2]), hw = Render._rowHW(r);
      if (d < hw + Render.MID_SIGHT + p.rho && c[1] - 2 < p.wp[1]) { if (p.drawn) Render.midPops++; p.wp[1] = c[1] - 2; }
      return d >= hw + Render.MID_CLEAR + p.rho; };
    const fail = () => { if (p.drawn) Render.midPops++; return (p.ok = false); };
    // a tower not yet drawn is checked over a few frames (a row budget per frame: the whole window in one frame cost up to
    // 0.5–0.7 ms on desktop, several times a second at speed: pass CE a-2); one already drawn only checks new rows, and
    // always, so it never drops out for a frame
    const more = () => p.drawn || Render._midBudget-- > 0;
    for (let k = p.lo - 1, k0 = Math.max(base, i - Render.MID_LOOK); k >= k0; k--) { if (!more()) return false; if (!chk(k)) return fail(); p.lo = k; }
    for (let k = p.hi + 1, k1 = Math.min(last, i + Render.MID_LOOK); k <= k1; k++) { if (!more()) return false; if (!chk(k)) return fail(); p.hi = k; }
    return p.hi >= i + Render.MID_LOOK; // the whole window ahead exists and was checked
  },
  tileKind(tl, time) { return tl.mv && tl.kind === 4 ? 4 + 0.4 * Track.tileVel(tl, time) / (tl.mv * tl.mf) : tl.kind; }, // (D1, above)
  _midRow(i, r, nm, MAXM, sTo, fadeL, sFrom) {
    const M = Render.mid, a = M.instanceMatrix.array, O = Render.origin;
    for (const p of Render._midPlan(i, r)) {
      if (nm >= MAXM || !Render._midClear(p, i)) continue;
      // the sphere (or ghost) never passes through one: hidden meanwhile, like other decorations; compared in the world,
      // so a banked row's tilt is included (pass CB a-P4-2)
      let near = false; const q = Render._mq || (Render._mq = [0, 0, 0]);
      for (const b of Render._bodies()) { Track.world(b[0], b[1], b[2], q); if (Math.hypot(q[0] - p.wp[0], q[2] - p.wp[2]) < p.rho + 1.5 && q[1] < p.wp[1] + 1) near = true; }
      if (near) continue;
      p.drawn = true;
      const o = nm * 16, rx = p.rh[0], rz = p.rh[1];
      a[o] = rx * p.w; a[o + 1] = 0; a[o + 2] = rz * p.w; a[o + 3] = 0;
      a[o + 4] = 0; a[o + 5] = p.h; a[o + 6] = 0; a[o + 7] = 0;
      a[o + 8] = -rz * p.d; a[o + 9] = 0; a[o + 10] = rx * p.d; a[o + 11] = 0;
      a[o + 12] = p.wp[0] - O[0]; a[o + 13] = p.wp[1] - p.h - O[1]; a[o + 14] = p.wp[2] - O[2]; a[o + 15] = 1;
      // w: fade-in, along the track at the far end of the drawn range (pass CC a-2) and over half a second from the
      // first frame it is drawn, so towers that appear together (an Automatic quality step, a preset change) fade in
      // instead of popping in near the camera (pass CD a-P3-1)
      // ... and again whenever it was not drawn on the previous frame (hidden near the sphere, a preset change to Ultra Low
      // and back), so it never comes back at full strength (pass CE a-1)
      const now = Render._clk || 0; if (p.lastF !== Render._fn - 1 || now < p.t0) p.t0 = Render._midFreshNow || Render._midStill ? now - 1 : now; p.lastF = Render._fn; // (photo mode: the clock stands still, and the towers behind the sphere are drawn for the first time)
      // the studio's orbiting camera also looks back past the drawn range: there towers fade out before they leave it
      // behind the sphere (pass CF a-F2); the chase camera never sees that far back
      const back = Render.camMode !== 'follow' ? clamp((p.s - sFrom) / 40, 0, 1) : 1; // (photo mode looks back as well)
      Render._attr(M, 'iData', nm, p.w, p.h, p.d, Math.min(clamp((sTo - p.s) / fadeL, 0, 1), clamp((now - p.t0) / 0.5, 0, 1), back)); nm++;
    }
    return nm;
  },
  _bodies() {
    const out = Render._bod || (Render._bod = []), b = Render._ball, g = Render.ghost; out.length = 0;
    if (b) { const p = Render._bp || (Render._bp = [0, 0, 0]); p[0] = b.s; p[1] = b.x; p[2] = b.h + PHYS.R; out.push(p); }
    if (g) { const p = Render._gq || (Render._gq = [0, 0, 0]); p[0] = g[0]; p[1] = g[1]; p[2] = g[2] + PHYS.R; out.push(p); }
    return out;
  },
  // does a sphere touch the rib arch at s with half-width W and height H? (passes AZ, BA: the ghost too)
  _ribTouch(s, W, H) {
    const th = 0.035 * Math.max(W, H), lim = PHYS.R + th + 0.05;
    for (const b of Render._bodies()) {
      if (Math.abs(b[0] - s) > lim) continue;
      const y = b[2] + 0.2;
      for (let k = 0; k <= 64; k++) { const a = Math.PI * k / 64; if (Math.hypot(b[1] - W * Math.cos(a), y - H * Math.sin(a)) < lim) return true; }
    }
    return false;
  },
  // does a sphere touch a small decoration of radius rad centred at (s, x, y)? (pass BA)
  _near(s, x, y, rad) {
    for (const b of Render._bodies()) if (Math.hypot(b[0] - s, b[1] - x, b[2] - y) < rad + PHYS.R) return true;
    return false;
  },
  _ball: null,
  updateTrack(sFrom, sTo, time) {
    const T = Render.T;
    let nt = 0, nb = 0, np = 0, nw = 0, ns = 0, npad = 0, nwl = 0, nrib = 0, nc = 0, nm = 0;
    const MAXM = Render.mid && Render.mid.visible ? Render.midMax || 0 : 0;
    Render._midBudget = 160; // rows of tower clearance checks per frame for towers not yet drawn (pass CE a-2)
    // the first frame of a run (or a restored checkpoint, the menu demo) is a new picture: every tower in range is checked
    // and shown at once, as the track is; they used to fade in 30 m away over the first 0.6 s of an instant restart (CG a-F1)
    Render._midFreshNow = !!Render._midFresh; Render._midFresh = false; if (Render._midFreshNow || Render._midStill) Render._midBudget = 1e9;
    const MAXT = T.tiles.instanceMatrix.count, MAXW = T.walls.instanceMatrix.count, WT = TUN.WT;
    const i0 = Math.max(Track.base, Math.floor(sFrom / ROW)), i1 = Math.min(Track.base + Track.rows.length - 1, Math.floor(sTo / ROW));
    const debug = T.corr.visible && Render.routeOn !== false;
    // (photo mode looks back as well: the towers ahead come first, or those behind would take their places where many are drawn)
    const sA = Render.camMode === 'photo' ? sTo - Render.drawDist - 10 : sFrom, iA = Math.max(i0, Math.floor(sA / ROW)), fadeL = Math.max(1, Math.min(60, (sTo - sA) * 0.35)); // (from there on it is the picture of the run)
    for (let i = i0; i <= i1; i++) {
      const r = Track.row(i); if (!r) continue;
      const sm = r.s0 + ROW / 2;
      const ext = Math.abs(r.curv) * ROW * 5 + Math.abs(r.bank1 - r.bank0) * 4;
      const fade = Render.fadeA > 0.01 && r.s0 + ROW > Render.fadeS0 && r.s0 < Render.fadeS1 ? Render.fadeA : 0;
      for (const tl of r.tiles) {
        if (nt >= MAXT) break;
        if (tl.fall > 30) continue;
        const off = tl.mv ? Track.tileX(tl, time) : 0;
        const w = tl.x1 - tl.x0, dh = tl.h1 - tl.h0, len = Math.hypot(ROW, dh);
        const hm = (tl.h0 + tl.h1) / 2 - (tl.fall || 0), TH = tl.th || PHYS.THICK;
        // centre of the box is half a thickness below the surface (along the tilted up axis)
        Render._box(T.tiles, nt, sm, (tl.x0 + tl.x1) / 2 + off, hm - TH / 2, w, TH, len + ext + 0.02, Math.atan2(dh, ROW), 0);
        // a moving tile carries its lateral speed in the kind (4 ± 0.4) for the direction chevrons (D1); presentation only
        const kd = Render.tileKind(tl, time);
        Render._attr(T.tiles, 'iData', nt, w, len + ext, kd, (tl.x0 + tl.x1) / 2 + off);
        Render._attr(T.tiles, 'iData2', nt, i & 1, tl.mouth || 0, clamp((tl.fall || 0) / 3, 0, 1), tl.roof ? fade : 0);
        nt++;
      }
      if (MAXM && i >= iA && i % Render.MID_EVERY === 0 && nm < MAXM) nm = Render._midRow(i, r, nm, MAXM, sTo, fadeL, sFrom);
      for (const o of r.obs) {
        if (o.broken) continue;
        const os = r.s0 + o.so;
        if (o.type === 'pillar') {
          if (np < 400) { Render._box(T.pillars, np, os, o.x, o.hb + o.ht / 2, o.r, o.ht, o.r); Render._attr(T.pillars, 'iData', np, o.r * 2, o.ht, o.r * 2, 0); np++; }
        } else if (o.type === 'spinner') {
          const a = time * o.freq + o.ph;
          // yaw +a: the bar lies along (x, s) = (cos a, sin a), exactly the bar Physics._obsDist collides with (pass AA)
          // the bar collides as a capsule reaching len + th/2, so draw it that long (pass AD)
          const bl = o.len * 2 + o.th;
          if (nb < 600) { Render._box(T.boxes, nb, os, o.x, o.hb + o.ht / 2, bl, o.ht, o.th, 0, a); Render._attr(T.boxes, 'iData', nb, bl, o.ht, o.th, 1); nb++; }
          // the hub is no wider or taller than the bar, so nothing is drawn that does not collide (pass AA)
          const hr = o.th / 2, hh = o.hb + o.ht;
          if (np < 400) { Render._box(T.pillars, np, os, o.x, hh / 2, hr, hh, hr); Render._attr(T.pillars, 'iData', np, hr * 2, hh, hr * 2, 1); np++; }
        } else if (nb < 600) {
          const x = Physics._obsX(o, time);
          Render._box(T.boxes, nb, os, x, o.hb + o.ht / 2, o.w, o.ht, o.d); Render._attr(T.boxes, 'iData', nb, o.w, o.ht, o.d, o.amp ? 1 : 0); nb++;
        }
        if (nw < 600 && !o.hit) {
          const wx = o.type === 'slider' ? Physics._obsX(o, time) : o.x;
          const sc = 0.22 + 0.04 * Math.sin(time * 6 + i);
          // a warning diamond the sphere (or ghost) passes through while hurdling is not drawn meanwhile (pass BA)
          if (!Render._near(os, wx, o.hb + o.ht + 0.65, sc * 1.4 + 0.02)) { /* its tips reach 1.4 sc from the centre (pass BB) */
          Render._box(T.warns, nw, os, wx, o.hb + o.ht + 0.65, sc, sc * 1.4, sc, 0, time * 2 + i);
          Render._attr(T.warns, 'iData', nw, i, 0, 0, 0); nw++;
          }
        }
      }
      for (const p of r.pads) {
        if (npad >= 300) break;
        const hh = p.h != null ? p.h : Track.surface(sm, (p.x0 + p.x1) / 2, time, r, 1) ? Track._h : 0;
        Render._box(T.pads, npad, sm, (p.x0 + p.x1) / 2, hh + 0.025, p.x1 - p.x0, 0.04, ROW * 0.85); Render._attr(T.pads, 'iData', npad, 0, 0, 0, 0); npad++;
      }
      for (const sh of r.shards) {
        if (sh.taken || ns >= 300) continue;
        Render._box(T.shards, ns, sm, sh.x, sh.h + 0.1 * Math.sin(time * 3 + i), 0.3, 0.42, 0.3, 0, time * 2.5 + i);
        Render._attr(T.shards, 'iData', ns, i, 0, 0, 0); ns++;
      }
      if (r.tubes) {
        for (const tb of r.tubes) {
          if (nwl > MAXW - 2) break;
          const base = tb[3] - PHYS.THICK, ht = tb[2] - base;
          for (let sd = -1; sd <= 1; sd += 2) {
            // (2 cm further out than the side of the floor under it: two faces in one plane flicker, seen from outside)
            Render._box(T.walls, nwl, sm, sd < 0 ? tb[0] - WT / 2 - 0.01 : tb[1] + WT / 2 + 0.01, base + ht / 2, WT + 0.02, ht, ROW + ext + 0.02);
            Render._attr(T.walls, 'iData', nwl, WT, ht, ROW + ext, sd);
            Render._attr(T.walls, 'iData2', nwl, 0, r.tm || 0, 0, fade); nwl++;
          }
        }
      } else if (r.tunnel === 2 && i % 2 === 0 && nrib < 500) {
        if (r._tw == null) { let m = 3; for (const t of r.tiles) m = Math.max(m, Math.abs(t.x0), Math.abs(t.x1)); r._tw = m + 0.3; }
        // decorative arch: its feet 2 m outside the track and high enough at the track edge to clear the highest apex
        // the sphere can reach there, a jump from a rising ramp before the tunnel included (passes AY, AZ)
        if (r._rn == null) r._rn = Render._ribNeed(i);
        const w = r._tw, W = w + 2, need = r._rn;
        const H = Math.min(W * 3, Math.max(W * 0.85, (need + 0.2) / Math.sqrt(1 - (w / W) * (w / W))));
        // and a rib the sphere would still touch (leaving the track sideways, or an unusually high flight) is not drawn
        // while it is there, so the sphere never passes through a rib it cannot collide with (pass AZ)
        if (!Render._ribTouch(sm, W, H)) { Render._box(T.ribs, nrib, sm, 0, -0.2, W, H, W); Render._attr(T.ribs, 'iData', nrib, 0, 0, 0, 0); nrib++; }
      }
      if (debug && nc < MAXT) {
        const c = (r.safe0 + r.safe1) / 2, hh = r.gap ? 0 : Track._corrH(r, 0.5);
        Render._box(T.corr, nc, sm, c, (hh > -1e8 ? hh : 0) + 0.06, r.safe1 - r.safe0, 0.02, ROW * 0.92);
        Render._attr(T.corr, 'iData', nc, r.gap ? 1 : 0, 0, 0, 0); nc++;
      }
    }
    // upload only the live instances (the buffers are sized for the worst case: whole-array uploads cost ~0.7 MB a frame)
    const up = (at, n) => { at.updateRange.offset = 0; at.updateRange.count = n * at.itemSize; at.needsUpdate = true; };
    const fin = (m, n, attrs) => { m.count = n; up(m.instanceMatrix, n); for (const a of attrs) up(m.geometry.attributes[a], n); };
    fin(T.tiles, nt, ['iData', 'iData2']); fin(T.boxes, nb, ['iData']); fin(T.pillars, np, ['iData']); fin(T.warns, nw, ['iData']);
    fin(T.shards, ns, ['iData']); fin(T.pads, npad, ['iData']); fin(T.walls, nwl, ['iData', 'iData2']); fin(T.ribs, nrib, ['iData']); fin(T.corr, nc, ['iData']);
    if (MAXM) for (let i = iA - 1; i >= i0; i--) { const r = i % Render.MID_EVERY === 0 ? Track.row(i) : null; if (r) nm = Render._midRow(i, r, nm, Render.mid.instanceMatrix.count, sTo, fadeL, sFrom); }
    if (Render.mid) fin(Render.mid, nm, ['iData']);
    Render.stats.objects = nt + nb + np + nw + ns + npad + nwl + nrib;
  },

  // ------------------------------------------------------------------ sphere
  // translucent sphere for the ghost race; theme glow colour, drawn after the track without writing depth
  _buildGhost() {
    const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(PHYS.R * 1.05, PHYS.R * 1.25, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(PHYS.R, 20, 14), m);
    // a dark rim around a friend's: in some themes the ghost is as light as the track and differs from it in the hue alone (Prism, 1.06:1), which not everybody sees
    const rim = new THREE.Mesh(new THREE.RingGeometry(PHYS.R * 1.25, PHYS.R * 1.36, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }));
    const group = new THREE.Group(); group.add(mesh); group.add(ring); group.add(rim); group.visible = false;
    // over the player's trail, and under the player's outline (3), glow, shadow and sphere (4): in the first seconds both roll on one line, and there
    // the ghost lay over the sphere that is steered (2.5.0). The group itself has no order: it would count before that of everything else
    for (const x of [mesh, ring, rim]) x.renderOrder = 2;
    Render.scene.add(group);
    Render.G = { group, mesh, ring, rim, p: [0, 0, 0], b: new Array(9).fill(0) };
  },
  // the name over a friend's ghost (race.js): white letters with a dark edge, readable on every theme, the same size at any distance
  _ghostTag(name) {
    const G = Render.G; if ((G.name || '') === name) return; G.name = name;
    if (G.tag) { Render.scene.remove(G.tag); G.tag.material.map.dispose(); G.tag.material.dispose(); G.tag = null; }
    if (!name) return;
    const cv = document.createElement('canvas'), g = cv.getContext('2d'), font = '700 48px ' + getComputedStyle(document.body).fontFamily;
    g.font = font; for (let n = name.length; n > 1 && g.measureText(name).width > 330; ) name = name.slice(0, --n).trim() + '…'; // (110 px on the screen at most: a long one lay across the whole course)
    cv.width = Math.ceil(g.measureText(name).width) + 24; cv.height = 72;
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = 'rgba(0,0,0,.72)'; g.strokeText(name, cv.width / 2, 38); g.fillStyle = '#fff'; g.fillText(name, cv.width / 2, 38);
    const map = new THREE.CanvasTexture(cv); map.generateMipmaps = false; map.minFilter = THREE.LinearFilter;
    G.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: false, fog: false })); G.tag.renderOrder = -1; /* drawn before the player's sphere with its outline and glow, which it must not cover: it would name the player */ G.tag.center.set(0.5, 0); G.tag.k = cv.width / cv.height;
    Render.scene.add(G.tag);
  },
  _updGhost(st) {
    const G = Render.G, g = Render.ghost, friend = !!Render.ghostName;
    Render._ghostTag(Render.ghostName || ''); if (G.tag) G.tag.visible = false;
    if (!g || !Track.rowAt(g[0]) || !Track.rowAt(g[0] + 1)) { G.group.visible = false; return; }
    const p = Track.world(g[0], g[1], g[2] + PHYS.R, G.p, G.b), O = Render.origin;
    G.group.visible = true;
    G.group.position.set(p[0] - O[0], p[1] - O[1], p[2] - O[2]);
    G.ring.quaternion.copy(Render.camera.quaternion); // faces the camera as posed last frame: no lookAt to a point 400 m off at a rebase (pass CL a-P4)
    // ring and rim are larger than the ball: around its middle the track cut them off straight at the bottom. So 0.6 m towards the camera (camPos: of this
    // frame), further away 8 % of the way, and as much smaller: they look the same from there
    const C = Render.camPos, dx = C[0] - p[0], dy = C[1] - p[1], dz = C[2] - p[2], f = Math.max(0.08, 0.6 / Math.max(1.2, Math.hypot(dx, dy, dz)));
    for (const x of [G.ring, G.rim]) { x.position.set(dx * f, dy * f, dz * f); x.scale.setScalar(1 - f); }
    const c = Render.colors;
    // (the own ghost has the colour of the sphere's glow. A friend's has the colour in which the HUD names the score to beat; where a
    // theme gives the sphere itself that colour, the colour of the score)
    const col = c && (!friend ? c.ballGlow : c.hudAccent.toLowerCase() !== c.ballPrimary.toLowerCase() ? c.hudAccent : c.score);
    if (col && G._c !== col) { G._c = col; G.mesh.material.color.set(col); G.ring.material.color.set(col); }
    // a friend's ghost is what the race is about: more solid than the own one. It fades where it is behind the sphere: there it
    // rolls between the camera and the player
    const ds = g[0] - st.s, k = friend ? clamp((ds + 4) / 3, 0, 1) : 1;
    G.mesh.material.opacity = (friend ? 0.5 : 0.32) * k; G.ring.material.opacity = (friend ? 0.9 : 0.55) * k;
    G.rim.visible = friend; if (friend) { G.rim.quaternion.copy(Render.camera.quaternion); G.rim.material.opacity = 0.6 * k; }
    if (!G.tag || Render.H < 240 * Save.data.settings.access.hudScale) return; // (a low window with a large display: the name would lie over the line that says how far away the friend is)
    // only near the player: further ahead it stood where the course comes from, over the opening of the next obstacle (the display says how
    // far away the friend is). And not while the two spheres are one, or the friend's is right behind the player's (seen from the camera the
    // name stands on top of that one then): it would name the player's own
    const near = Math.hypot(ds, g[1] - st.x, g[2] - st.h), side = clamp(Math.abs(g[1] - st.x) - 1, 0, 1), a = clamp((near - 1) / 0.8, 0, 1) * clamp((ds + 1 + 1.5 * side) / (1 + 0.5 * side), 0, 1) * clamp((14 - ds) / 8, 0, 1);
    if (a <= 0) return;
    const b = G.b, up = PHYS.R * 1.4, h = 48 / (Render.camera.projectionMatrix.elements[5] * Render.H); // 24 px high, the letters 16
    G.tag.visible = true; G.tag.material.opacity = a; G.tag.scale.set(h * G.tag.k, h, 1);
    G.tag.position.set(p[0] - O[0] + b[6] * up, p[1] - O[1] + b[7] * up, p[2] - O[2] + b[8] * up);
  },
  _buildSphere() {
    const U = Render.SU = {
      cP: { value: new THREE.Color() }, cS: { value: new THREE.Color() }, cGrid: { value: new THREE.Color() }, cGlow: { value: new THREE.Color() },
      cSky: { value: new THREE.Color() }, cHor: { value: new THREE.Color() }, cAmb: Render.U.cAmb, cSun: Render.U.cSun, sunDir: Render.U.sunDir,
      alpha: { value: 1 }, mat: { value: 0 }, pat: { value: 0 }, time: Render.U.time, glowAmt: { value: 0.6 },
      gC: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color()] }, gP: { value: [0, 0.33, 0.66, 1] }, gN: { value: 2 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: U, transparent: true, extensions: { derivatives: true },
      vertexShader: `varying vec3 vO; varying vec3 vN; varying vec3 vV; varying vec3 vWP;
        void main(){ vO = normalize(position); vec4 wp = modelMatrix * vec4(position,1.0); vWP = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `
        uniform vec3 cP,cS,cGrid,cGlow,cSky,cHor,cAmb,cSun; uniform vec3 sunDir; uniform float alpha, mat, pat, time, glowAmt;
        uniform vec3 gC[4]; uniform float gP[4]; uniform int gN;
        varying vec3 vO; varying vec3 vN; varying vec3 vV; varying vec3 vWP;
        ${GLSL_NOISE}
        vec3 grad(float t){ vec3 c = gC[0]; for (int i = 1; i < 4; i++){ if (i >= gN) break; float a = gP[i-1], b = gP[i]; c = mix(c, gC[i], clamp((t - a) / max(b - a, 0.001), 0.0, 1.0)); } return c; }
        vec3 env(vec3 r){ return mix(cHor, cSky, clamp(r.y * 1.4 + 0.2, 0.0, 1.0)); }
        void main(){
          vec3 q = vO; float u = atan(q.z, q.x) / 6.2831853 + 0.5; float v = acos(clamp(q.y, -1.0, 1.0)) / 3.14159265;
          float line = 0.0; float two = 0.0; int P = int(pat + 0.5);
          if (P == 0) { vec2 g = abs(fract(vec2(u * 16.0, v * 8.0)) - 0.5); line = 1.0 - smoothstep(0.03, 0.09, min(g.x, g.y)); two = step(0.5, fract(v * 2.0)) * 0.0; }
          else if (P == 1) { vec2 h = vec2(u * 18.0, v * 9.0); vec2 r = vec2(1.0, 1.732); vec2 a = mod(h, r) - r * 0.5, b = mod(h - r * 0.5, r) - r * 0.5; vec2 gv = dot(a,a) < dot(b,b) ? a : b;
            float d = max(abs(gv.x) * 0.866 + abs(gv.y) * 0.5, abs(gv.y)); line = smoothstep(0.38, 0.46, d); }
          else if (P == 2) { two = step(0.5, fract(v * 7.0)); line = 1.0 - smoothstep(0.0, 0.05, abs(fract(v * 7.0) - 0.5) - 0.44); }
          else if (P == 3) { two = mod(floor(u * 12.0) + floor(v * 6.0), 2.0); }
          else if (P == 4) { float s = fract(u * 3.0 + v * 5.0); two = step(0.5, s); line = 1.0 - smoothstep(0.02, 0.06, abs(s - 0.5)); }
          else if (P == 5) { vec2 c = vec2(u * 24.0, v * 12.0); vec2 id = floor(c), f = fract(c); float rnd = hash13(vec3(id, 3.0));
            float tr = rnd > 0.5 ? abs(f.y - 0.5) : abs(f.x - 0.5); line = (1.0 - smoothstep(0.05, 0.1, tr)) * step(0.25, hash13(vec3(id, 7.0)));
            line = max(line, 1.0 - smoothstep(0.12, 0.18, length(f - 0.5)) * step(0.7, rnd)); }
          else if (P == 6) { float n = fbm(q * 3.0 + vec3(0.0, time * 0.3, 0.0)); line = 1.0 - smoothstep(0.0, 0.035, abs(n - 0.5)); two = 0.0; }
          else if (P == 7) { vec2 vd = voro(q * 3.2); line = 1.0 - smoothstep(0.02, 0.07, vd.y - vd.x); two = step(0.5, hash13(floor(q * 3.2))); }
          else if (P == 8) { vec2 vd = voro(q * 5.0); line = 1.0 - smoothstep(0.05, 0.11, vd.x); line = max(line, 0.35 * (1.0 - smoothstep(0.01, 0.03, abs(vd.y - vd.x - 0.25)))); }
          else if (P == 10) { float d = length(q.xz); float r = fract(d * 5.0 - time * 0.4); line = 1.0 - smoothstep(0.03, 0.09, abs(r - 0.5)); two = step(0.5, fract(d * 2.5 - time * 0.2)); }
          else if (P == 11) { float c = fract(v * 6.0 + abs(fract(u * 8.0) - 0.5) * 1.6); two = step(0.5, c); line = 1.0 - smoothstep(0.02, 0.06, abs(c - 0.5)); }
          vec3 base = (P == 9) ? grad(1.0 - v) : mix(cP, cS, two);
          base = mix(base, cGrid, line);
          vec3 n = normalize(vN); int M = int(mat + 0.5);
          if (M == 9) { vec3 fn = normalize(cross(dFdx(vWP), dFdy(vWP))); if (dot(fn, n) < 0.0) fn = -fn; n = normalize(mix(n, fn, 0.85)); }
          float dif = max(dot(n, sunDir), 0.0);
          vec3 h = normalize(sunDir + vV); float spec = pow(max(dot(n, h), 0.0), 48.0);
          float fr = pow(1.0 - max(dot(n, vV), 0.0), 3.0);
          vec3 refl = env(reflect(-vV, n));
          vec3 col = base * (cAmb * 0.55 + cSun * dif * 0.6) + cSun * spec * 0.5;
          float a = alpha; vec3 emis = cGlow * fr * glowAmt * 0.6;
          if (M == 1) { if (line < 0.35 && fwidth(two) < 0.01) discard; col = mix(cGrid, cP, two * 0.3); emis += cGrid * 0.6; }
          else if (M == 2) { col = mix(base * 0.4, refl, 0.4) + cSun * spec; a = alpha * (0.28 + 0.6 * fr); emis += cGlow * fr * 0.6; }
          else if (M == 3) { col = mix(base * (cAmb * 0.5 + dif * 0.5), refl * base * 1.4, 0.55) + cSun * spec * 0.9; }
          else if (M == 4) { col = refl * mix(vec3(1.0), base, 0.25) + cSun * pow(max(dot(n, h), 0.0), 120.0) * 1.2; }
          else if (M == 5) { col = base * (cAmb * 0.6 + cSun * dif * 0.5); }
          else if (M == 6) { col = base * 0.15 + cGrid * line * 1.4; emis += mix(cP, cGrid, line) * (0.4 + line); }
          else if (M == 7) { vec3 ir = hue2rgb(fract(fr * 1.4 + dot(q, vec3(0.3, 0.5, 0.2)) + time * 0.15)); col = mix(base, ir, 0.55 + 0.3 * fr) * (0.6 + dif * 0.5) + spec; }
          else if (M == 8) { float nn = fbm(q * 2.5 + vec3(time * 0.6, -time * 0.4, time * 0.3)); col = mix(cP, cS, smoothstep(0.35, 0.65, nn)); emis += col * 0.7 + cGrid * line * 0.5; col *= 0.4; }
          else if (M == 9) { col = mix(base, refl, 0.35 + 0.4 * fr) + cSun * spec * 1.5; a = alpha * (0.72 + 0.28 * fr); }
          else if (M == 10) { vec2 vd = voro(q * 3.5 + vec3(0.0, time * 0.15, 0.0)); float crack = 1.0 - smoothstep(0.0, 0.08, vd.y - vd.x);
            col = cS * 0.25 * (0.6 + dif * 0.5); emis += cP * crack * (1.2 + 0.3 * sin(time * 4.0)); }
          else if (M == 11) { float st = step(0.985, hash13(floor(q * 60.0))); float neb = fbm(q * 2.0 + time * 0.05);
            col = mix(vec3(0.02, 0.02, 0.05), mix(cP, cS, neb), neb * 0.7); emis += vec3(st) + col * 0.4 + cGrid * line * 0.3; }
          gl_FragColor = vec4(col + emis, clamp(a, 0.0, 1.0));
        }`,
    });
    const S = Render.S = {};
    S.mat = mat;
    S.mesh = new THREE.Mesh(new THREE.SphereGeometry(PHYS.R, 40, 28), mat);
    S.outline = new THREE.Mesh(new THREE.SphereGeometry(PHYS.R * 1.07, 28, 18), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide, transparent: true }));
    const gc = el('canvas', { width: 64, height: 64 }); const gx = gc.getContext('2d');
    const rg = gx.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, 'rgba(255,255,255,0.9)'); rg.addColorStop(0.35, 'rgba(255,255,255,0.35)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    gx.fillStyle = rg; gx.fillRect(0, 0, 64, 64);
    Render.glowTex = new THREE.CanvasTexture(gc);
    S.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: Render.glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    S.shadow = new THREE.Mesh(new THREE.CircleGeometry(PHYS.R * 1.15, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
    S.group = new THREE.Group(); S.group.add(S.mesh); S.group.add(S.outline);
    S.outline.renderOrder = 3; S.glow.renderOrder = 3.5; S.shadow.renderOrder = 3.7; // (after a ghost, before the sphere, and among themselves as ever: the glow over the outline, for it lights a sphere of glass or wire from inside; the shadow over the glow, which lit it beside the sphere in 2.5.1)
    Render.scene.add(S.group); Render.scene.add(S.glow); Render.scene.add(S.shadow);
    S.quat = new THREE.Quaternion(); S.axis = new THREE.Vector3();
  },

  // ------------------------------------------------------------------ trail
  _buildTrail() {
    const N = 56;
    const pos = new Float32Array(N * 2 * 3), at = new Float32Array(N * 2), side = new Float32Array(N * 2), idx = [];
    for (let i = 0; i < N; i++) { at[i * 2] = at[i * 2 + 1] = i / (N - 1); side[i * 2] = -1; side[i * 2 + 1] = 1; if (i < N - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aT', new THREE.BufferAttribute(at, 1)); g.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
    g.setIndex(idx);
    const TU = Render.TU = { c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, style: { value: 0 }, time: Render.U.time, fade: { value: 1 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: TU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute float aT; attribute float aSide; varying float vT; varying float vS; void main(){ vT = aT; vS = aSide; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 c1,c2; uniform float style, time, fade; varying float vT; varying float vS;
        ${GLSL_NOISE}
        void main(){ int S = int(style + 0.5); float t = vT; vec3 c = mix(c2, c1, t); float a = t * t * fade; float e = 1.0 - abs(vS);
          if (S == 1) { a *= 0.35 + 0.65 * smoothstep(0.0, 0.25, e) ; c = mix(c, vec3(1.0), smoothstep(0.6, 1.0, e) * 0.5); }
          else if (S == 2) { float n = vnoise(vec3(vS * 2.0, t * 14.0 - time * 12.0, 1.0)); float h = clamp(n * t * 1.3 + e * 0.25, 0.0, 1.0); vec3 heat = mix(mix(vec3(0.55, 0.04, 0.0), vec3(1.0, 0.42, 0.0), smoothstep(0.0, 0.55, h)), vec3(1.0, 0.92, 0.45), smoothstep(0.55, 1.0, h)); c = mix(heat, mix(c2, c1, n * t), 0.25); a *= smoothstep(0.2, 0.7, n + e * 0.6) * 1.3; }
          else if (S == 3) { float zz = abs(vS - sin(t * 40.0 + time * 50.0) * 0.6); a *= (1.0 - smoothstep(0.05, 0.22, zz)) * 1.6; c = mix(c1, vec3(1.0), 0.4); }
          else if (S == 4) { a *= 0.45 * e * (0.6 + 0.4 * vnoise(vec3(vS * 3.0, t * 8.0 - time * 3.0, 2.0))); }
          else if (S == 5 || S == 6) { a *= 0.5 * e; }
          else if (S == 7) { c = hue2rgb(fract(t * 1.5 - time * 0.5)); }
          else if (S == 8) { float q = floor(t * 14.0) / 14.0; a = q * q * fade * step(0.3, hash13(vec3(floor(t * 14.0), floor(vS * 2.0), floor(time * 8.0)))); }
          else if (S == 9) { a *= 0.4 + 0.6 * smoothstep(0.4, 1.0, sin(t * 30.0 - time * 20.0)); }
          else if (S == 11) { float band = 0.5 + 0.5 * sin(t * 16.0 - time * 5.0 + vS * 2.5); float sh = 0.5 + 0.5 * vnoise(vec3(vS * 4.0, t * 10.0 - time * 2.0, 3.0)); c = mix(c2, c1, band) + 0.25 * band * sh; a *= (0.35 + 0.65 * e) * (0.45 + 0.55 * band * sh) * 1.2; }
          else { a *= e * 0.9 + 0.1; }
          a = clamp(a, 0.0, 1.0); gl_FragColor = vec4(c * a, a); }`,
    });
    const R = Render.R = { N, pts: new Float64Array(N * 3), rights: new Float64Array(N * 3), n: 0, mesh: new THREE.Mesh(g, mat), acc: 0 };
    R.mesh.frustumCulled = false;
    Render.scene.add(R.mesh);
  },
  resetTrail() { Render.R.n = 0; Render.R.ptAcc = 0; },

  // ------------------------------------------------------------------ particles
  _buildParticles() {
    const N = 2400;
    const g = new THREE.BufferGeometry();
    const P = Render.P = { N, pos: new Float32Array(N * 3), col: new Float32Array(N * 3), size: new Float32Array(N), alpha: new Float32Array(N), vel: new Float32Array(N * 3), life: new Float32Array(N), max: new Float32Array(N), grav: new Float32Array(N), live: 0, cursor: 0 };
    g.setAttribute('position', new THREE.BufferAttribute(P.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(P.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(P.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(P.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
      uniforms: { scale: { value: 300 }, px: Render.px },
      vertexShader: `attribute float aSize; attribute float aAlpha; varying vec3 vC; varying float vA; uniform float scale, px;
        void main(){ vC = color; vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = px * clamp(aSize * scale / max(-mv.z, 0.1), 1.0, 64.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d, d); if (r > 0.25) discard; float a = vA * (1.0 - r * 4.0); gl_FragColor = vec4(vC * a, a); }`,
    });
    P.mat = mat;
    P.points = new THREE.Points(g, mat); P.points.frustumCulled = false;
    Render.scene.add(P.points);
    P.tmp = new THREE.Color();
  },
  // spawn n particles at world point (absolute coords) with velocity spread
  emit(n, x, y, z, color, o = {}) {
    const P = Render.P, dens = Render.gfx ? Render.gfx.particles : 1;
    n = Math.round(n * dens);
    if (n <= 0) return;
    const c = P.tmp.set(color), O = Render.origin;
    const sp = o.spread ?? 4, up = o.up ?? 2, life = o.life ?? 0.8, size = o.size ?? 0.18;
    if (n > 0) P.emitted = true;
    for (let k = 0; k < n; k++) {
      const i = P.cursor; P.cursor = (P.cursor + 1) % P.N;
      P.pos[i * 3] = x - O[0] + (o.jit || 0) * (Math.random() - 0.5); P.pos[i * 3 + 1] = y - O[1] + (o.jit || 0) * (Math.random() - 0.5); P.pos[i * 3 + 2] = z - O[2] + (o.jit || 0) * (Math.random() - 0.5);
      P.vel[i * 3] = (Math.random() - 0.5) * sp + (o.vx || 0); P.vel[i * 3 + 1] = Math.random() * up + (o.vy || 0); P.vel[i * 3 + 2] = (Math.random() - 0.5) * sp + (o.vz || 0);
      const m = 0.75 + Math.random() * 0.5;
      P.col[i * 3] = Math.min(1, c.r * m); P.col[i * 3 + 1] = Math.min(1, c.g * m); P.col[i * 3 + 2] = Math.min(1, c.b * m);
      P.size[i] = size * (0.6 + Math.random() * 0.8); P.life[i] = P.max[i] = life * (0.6 + Math.random() * 0.6); P.grav[i] = o.grav ?? 9; P.alpha[i] = 1;
    }
  },
  _updParticles(dt) {
    const P = Render.P;
    let live = 0;
    for (let i = 0; i < P.N; i++) {
      if (P.life[i] <= 0) { if (P.alpha[i] !== 0) P.alpha[i] = 0; continue; }
      live++;
      P.life[i] -= dt;
      P.vel[i * 3 + 1] -= P.grav[i] * dt;
      P.pos[i * 3] += P.vel[i * 3] * dt; P.pos[i * 3 + 1] += P.vel[i * 3 + 1] * dt; P.pos[i * 3 + 2] += P.vel[i * 3 + 2] * dt;
      P.alpha[i] = Math.max(0, P.life[i] / P.max[i]);
    }
    // upload only while something is alive (plus one frame to clear); colours / sizes only change on emit
    const a = P.points.geometry.attributes;
    if (live || P.wasLive) { a.position.needsUpdate = a.aAlpha.needsUpdate = true; }
    if (P.emitted) { a.color.needsUpdate = a.aSize.needsUpdate = true; P.emitted = false; }
    P.wasLive = live > 0;
    P.mat.uniforms.scale.value = Render.H * Render.renderer.getPixelRatio() * 0.6;
  },
  clearParticles() { const P = Render.P; P.life.fill(0); P.alpha.fill(0); Render.F.live = 0; Render.F.mesh.count = 0; for (const r of Render.rings) { r.t = -1; r.mesh.visible = false; } },
  // pickup rings (refinement C1): a flat glow ring that faces the camera, expands from the ball and fades.
  // A small fixed pool, world-space positions (they survive origin rebasing), cleared with the particles
  rings: [],
  _buildRings() {
    const geo = new THREE.RingGeometry(0.86, 1, 40);
    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 5; Render.scene.add(mesh);
      Render.rings.push({ mesh, t: -1, dur: 0.4, size: 2, follow: false, w: [0, 0, 0] });
    }
    Render._ringNext = 0;
  },
  ring(x, y, z, color, o = {}) {
    if (!Render.ok || !Render.rings.length) return null;
    const r = Render.rings[Render._ringNext]; Render._ringNext = (Render._ringNext + 1) % Render.rings.length;
    r.t = 0; r.dur = o.dur || 0.4; r.size = o.size || 2; r.follow = !!o.follow; r.w[0] = x; r.w[1] = y; r.w[2] = z;
    r.mesh.material.color.set(color); r.mesh.visible = true;
    return r;
  },
  // speed streaks (refinement C2): thin lines that rush past the camera above ~170 km/h, thicker in number and longer
  // with speed. Camera-space positions kept outside a clear middle (the track and the ball stay unobstructed);
  // one draw call, 2 vertices each; off with reduced motion, on Ultra Low and while the speed is low
  streaks: null, streakOK: false,
  _buildStreaks() {
    // each streak is a thin ribbon widened in screen space (4 vertices, 2 triangles), not a GL line: lines are one
    // device pixel wide everywhere, so on a 2x phone screen they were half as thick and faint (backlog: streak visibility)
    const N = 36, pa = new Float32Array(N * 12), pb = new Float32Array(N * 12), cr = new Float32Array(N * 8), idx = [];
    const geo = new THREE.BufferGeometry();
    for (let i = 0; i < N; i++) {
      for (let k = 0; k < 4; k++) { cr[(i * 4 + k) * 2] = k >> 1; cr[(i * 4 + k) * 2 + 1] = k & 1 ? 1 : -1; } // along (0 tail, 1 head), side
      const v = i * 4; idx.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pa, 3).setUsage(THREE.DynamicDrawUsage)); // the tail
    geo.setAttribute('pB', new THREE.BufferAttribute(pb, 3).setUsage(THREE.DynamicDrawUsage)); // the head
    geo.setAttribute('cr', new THREE.BufferAttribute(cr, 2));
    geo.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      uniforms: { c: { value: new THREE.Color() }, amt: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, hw: { value: 0.7 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, // winding follows the streak's direction
      vertexShader: `attribute vec3 pB; attribute vec2 cr; uniform vec2 res; uniform float hw; varying float vA; varying float vS;
        void main(){ vA = cr.x; vS = cr.y;
          vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.0), b = projectionMatrix * modelViewMatrix * vec4(pB, 1.0);
          vec2 d = (b.xy / b.w - a.xy / a.w) * res; float l = length(d); d = l > 1e-4 ? d / l : vec2(1.0, 0.0);
          vec4 p = cr.x > 0.5 ? b : a; p.xy += vec2(-d.y, d.x) * cr.y * hw * 2.0 / res * p.w; gl_Position = p; }`,
      fragmentShader: 'uniform vec3 c; uniform float amt; varying float vA; varying float vS; void main(){ gl_FragColor = vec4(c * amt * vA * (1.0 - vS * vS), 1.0); }',
    });
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 6;
    Render.scene.add(mesh);
    const p = []; // per streak: camera-space x, y, z (z < 0 is ahead)
    for (let i = 0; i < N; i++) p.push(Render._streakSpawn([0, 0, 0], true));
    Render.streaks = { mesh, mat, pa, pb, p, N, amt: 0 };
  },
  _streakSpawn(q, anywhere) {
    // above the camera's eye line, or low but well to the side: never over the track or the ball ahead (pass BZ a-1)
    const a = Math.random() * Math.PI, r = 4 + Math.random() * 7, side = Math.random() < 0.3;
    q[0] = Math.cos(a) * r * 1.4; q[1] = Math.sin(a) * r * 0.8 + 1.5;
    if (side) { q[0] = (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 8); q[1] = -2 + Math.random() * 3; } q[2] = anywhere ? -2 - Math.random() * 45 : -35 - Math.random() * 12;
    return q;
  },
  _updStreaks(st, g, dt) {
    const K = Render.streaks; if (!K) return;
    const kmh = st ? st.vs * KMH : 0;
    // only during play: a run that ended alive keeps a still picture behind its results (pass BY P3-1)
    const allow = g.detail >= 1 && g.particles > 0 && !g.reducedMotion && Render.camMode === 'follow' && st && st.alive && Render.streakOK;
    const want = allow ? clamp((kmh - 170) / 110, 0, 1) : 0;
    K.amt += (want - K.amt) * Math.min(1, dt * 4);
    if ((!allow && K.amt < 0.01) || !Render.streakOK) K.amt = 0; // results, pause and menus: gone at once, no moving lines
    K.mesh.visible = K.amt > 0.01;
    if (!K.mesh.visible) return;
    K.mat.uniforms.amt.value = K.amt * 0.5;
    const cam = Render.camera; cam.updateMatrixWorld();
    const m = cam.matrixWorld.elements, v = st.vs * dt, len = 1.5 + st.vs * 0.06;
    const active = Math.round(K.N * (0.4 + 0.6 * K.amt));
    // ribbon width: 1.4 CSS pixels at any pixel ratio (the brightness falls off across it, so about as bright as the old line)
    const pr = Render.renderer.getPixelRatio(); K.mat.uniforms.hw.value = Math.max(0.7 * pr, 0.75); // at least 1.5 device pixels: thinner broke up on 1x Low (pass CH a-F2)
    K.mat.uniforms.res.value.set(Math.max(1, Render.W * pr), Math.max(1, Render.H * pr));
    for (let i = 0; i < K.N; i++) {
      const q = K.p[i];
      q[2] += v;
      if (q[2] > 1) Render._streakSpawn(q, false);
      const o = i * 12;
      // both ends kept in front of the camera (a ribbon is widened after projection, which needs w > 0)
      const zh = Math.min(q[2], -0.5), zt = q[2] - len;
      if (i >= active || zt >= zh - 0.05) { K.pa.fill(0, o, o + 12); K.pb.fill(0, o, o + 12); continue; }
      const x = q[0], y = q[1];
      for (let e = 0; e < 2; e++) {
        const z = e ? zh : zt, A = e ? K.pb : K.pa;
        const wx = m[0] * x + m[4] * y + m[8] * z + m[12], wy = m[1] * x + m[5] * y + m[9] * z + m[13], wz = m[2] * x + m[6] * y + m[10] * z + m[14];
        for (let k = 0; k < 4; k++) { A[o + k * 3] = wx; A[o + k * 3 + 1] = wy; A[o + k * 3 + 2] = wz; }
      }
    }
    K.mesh.geometry.attributes.pB.needsUpdate = true;
    K.mesh.geometry.attributes.position.needsUpdate = true;
  },
  _updRings(dt) {
    const O = Render.origin;
    for (const r of Render.rings) {
      if (r.t < 0) continue;
      r.t += dt;
      const k = r.t / r.dur;
      if (k >= 1) { r.t = -1; r.mesh.visible = false; continue; }
      const e = 1 - (1 - k) * (1 - k); // ease out
      if (r.follow) r.mesh.position.copy(Render.S.group.position); // a pulse around the ball: never left behind for the camera to fly through
      else r.mesh.position.set(r.w[0] - O[0], r.w[1] - O[1], r.w[2] - O[2]);
      r.mesh.quaternion.copy(Render.camera.quaternion);
      r.mesh.scale.setScalar(PHYS.R * 1.2 + r.size * e);
      r.mesh.material.opacity = 0.6 * (1 - k) * (1 - k);
    }
  },

  // ------------------------------------------------------------------ fragments (death + obstacle shatter)
  _buildFragments() {
    const N = 90;
    const geo = new THREE.TetrahedronGeometry(1, 0);
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const mesh = new THREE.InstancedMesh(geo, mat, N);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
    mesh.count = 0; mesh.frustumCulled = false;
    Render.scene.add(mesh);
    Render.F = { N, mesh, p: new Float32Array(N * 3), v: new Float32Array(N * 3), r: new Float32Array(N * 3), w: new Float32Array(N * 3), s: new Float32Array(N), life: new Float32Array(N), live: 0, m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), sv: new THREE.Vector3(), pv: new THREE.Vector3(), c: new THREE.Color() };
    Render.lights = { amb: new THREE.AmbientLight(0xffffff, 0.6), dir: new THREE.DirectionalLight(0xffffff, 0.8) };
    Render.lights.dir.position.set(0.3, 0.9, 0.35);
    Render.scene.add(Render.lights.amb); Render.scene.add(Render.lights.dir);
  },
  shatter(x, y, z, colors, n, speed, size) {
    const F = Render.F, O = Render.origin;
    for (let k = 0; k < n; k++) {
      if (F.live >= F.N) break;
      const i = F.live++;
      F.p[i * 3] = x - O[0] + (Math.random() - 0.5) * 0.6; F.p[i * 3 + 1] = y - O[1] + (Math.random() - 0.5) * 0.6; F.p[i * 3 + 2] = z - O[2] + (Math.random() - 0.5) * 0.6;
      F.v[i * 3] = (Math.random() - 0.5) * speed; F.v[i * 3 + 1] = Math.random() * speed * 0.8 + 2; F.v[i * 3 + 2] = (Math.random() - 0.5) * speed;
      for (let j = 0; j < 3; j++) { F.r[i * 3 + j] = Math.random() * 6; F.w[i * 3 + j] = (Math.random() - 0.5) * 14; }
      F.s[i] = size * (0.5 + Math.random()); F.life[i] = 2.2 + Math.random();
      F.c.set(colors[k % colors.length]); F.mesh.setColorAt(i, F.c);
    }
    F.mesh.instanceColor.needsUpdate = true;
  },
  _updFragments(dt) {
    const F = Render.F;
    for (let i = 0; i < F.live; i++) {
      F.life[i] -= dt;
      F.v[i * 3 + 1] -= 22 * dt;
      for (let j = 0; j < 3; j++) { F.p[i * 3 + j] += F.v[i * 3 + j] * dt; F.r[i * 3 + j] += F.w[i * 3 + j] * dt; }
      const sc = F.s[i] * clamp(F.life[i], 0, 1);
      F.e.set(F.r[i * 3], F.r[i * 3 + 1], F.r[i * 3 + 2]); F.q.setFromEuler(F.e);
      F.m.compose(F.pv.set(F.p[i * 3], F.p[i * 3 + 1], F.p[i * 3 + 2]), F.q, F.sv.set(sc, sc, sc));
      F.mesh.setMatrixAt(i, F.m);
    }
    // compact dead ones
    let w = 0;
    for (let i = 0; i < F.live; i++) if (F.life[i] > 0) { if (w !== i) { F.mesh.instanceMatrix.array.copyWithin(w * 16, i * 16, i * 16 + 16); /* the matrix moves with its fragment (pass CL a-P4) */ for (let j = 0; j < 3; j++) { F.p[w * 3 + j] = F.p[i * 3 + j]; F.v[w * 3 + j] = F.v[i * 3 + j]; F.r[w * 3 + j] = F.r[i * 3 + j]; F.w[w * 3 + j] = F.w[i * 3 + j]; } F.s[w] = F.s[i]; F.life[w] = F.life[i]; const c = F.mesh.instanceColor.array; c[w * 3] = c[i * 3]; c[w * 3 + 1] = c[i * 3 + 1]; c[w * 3 + 2] = c[i * 3 + 2]; } w++; }
    F.live = w; F.mesh.count = w;
    F.mesh.instanceMatrix.needsUpdate = true; F.mesh.instanceColor.needsUpdate = true;
  },

  // ------------------------------------------------------------------ sky, stars, skyline, motes
  _buildSky() {
    const SKU = Render.SKU = { gC: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Color()) }, gP: { value: [0, 0.2, 0.4, 0.6, 0.8, 1] }, gN: { value: 3 }, cFog: { value: new THREE.Color() }, time: { value: 0 },
      tint: { value: new THREE.Color() }, tintAmt: { value: 0 }, aurora: { value: 0 }, flash: { value: 0 }, cAur1: { value: new THREE.Color() }, cAur2: { value: new THREE.Color() } };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 24, 16), new THREE.ShaderMaterial({
      uniforms: SKU, side: THREE.BackSide, depthWrite: false,
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 gC[6]; uniform float gP[6]; uniform int gN; uniform vec3 cFog, tint, cAur1, cAur2; uniform float time, tintAmt, aurora, flash; varying vec3 vD;
        void main(){ float t = clamp(vD.y * 1.6, 0.0, 1.0); vec3 c = gC[0];
          for (int i = 1; i < 6; i++){ if (i >= gN) break; c = mix(c, gC[i], clamp((t - gP[i-1]) / max(gP[i] - gP[i-1], 0.001), 0.0, 1.0)); }
          c = mix(c, tint, tintAmt);
          if (aurora > 0.001) { // biome: slow ribbons of light (colours from the theme)
            float a = atan(vD.z, vD.x), rib = sin(a * 3.0 + time * 0.12 + sin(a * 7.0 + time * 0.27) * 0.7);
            float y = vD.y - 0.15 - 0.05 * rib, band = exp(-y * y / 0.0035) + 0.6 * exp(-(y - 0.08) * (y - 0.08) / 0.0015);
            c += mix(cAur1, cAur2, 0.5 + 0.5 * rib) * band * aurora * 0.5 * (0.75 + 0.25 * sin(a * 23.0 + time * 0.5)); }
          float below = smoothstep(0.0, -0.25, vD.y); c = mix(c, cFog, below * 0.85);
          c = mix(c, vec3(1.0), flash * 0.28 * (1.0 - below));
          gl_FragColor = vec4(c, 1.0); }`,
    }));
    sky.renderOrder = 100; sky.frustumCulled = false; // drawn after the track: depth test skips covered pixels
    Render.sky = sky; Render.scene.add(sky);
    // stars
    const N = 700, sp = new Float32Array(N * 3), ss = new Float32Array(N);
    const rng = RNG(7);
    for (let i = 0; i < N; i++) {
      const a = rng.next() * TAU, y = 0.05 + rng.next() * 0.95, r = Math.sqrt(1 - y * y);
      sp[i * 3] = Math.cos(a) * r * 1400; sp[i * 3 + 1] = y * 1400; sp[i * 3 + 2] = Math.sin(a) * r * 1400; ss[i] = rng.next();
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aS', new THREE.BufferAttribute(ss, 1));
    Render.starU = { c: { value: new THREE.Color() }, time: { value: 0 }, amt: { value: 1 }, px: Render.px };
    Render.stars = new THREE.Points(sg, new THREE.ShaderMaterial({
      uniforms: Render.starU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aS; varying float vS; uniform float time, px; void main(){ vS = 0.5 + 0.5 * sin(time * (1.0 + aS * 3.0) + aS * 40.0); gl_PointSize = px * (1.0 + aS * 2.2); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 c; uniform float amt; varying float vS; void main(){ gl_FragColor = vec4(c * vS * amt, 1.0); }`,
    }));
    Render.stars.frustumCulled = false; Render.stars.renderOrder = -9;
    Render.scene.add(Render.stars);
  },
  _buildEnv() {
    // skyline: instanced buildings on a ring around the camera, sitting below the horizon
    const N = 160;
    const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
    geo.setAttribute('iData', new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4));
    Render.cityU = { cBody: { value: new THREE.Color() }, cEdge: { value: new THREE.Color() }, cWin: { value: new THREE.Color() }, cFog: { value: new THREE.Color() }, fogD: { value: 0.004 }, time: Render.U.time,
      spire: { value: 0 }, hMul: { value: 1 }, wMul: { value: 1 }, win: { value: 1 }, edge: { value: 1 }, band: { value: 0 } };
    const city = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({
      uniforms: Render.cityU,
      vertexShader: `attribute vec4 iData; uniform float spire, hMul, wMul; varying vec3 vL; varying vec4 vD; varying float vDist; varying vec3 vN;
        void main(){ vL = position; vD = iData; vN = normal;
          vec3 p = position; p.y *= hMul; p.xz *= wMul * mix(1.0, max(0.04, 1.0 - 0.96 * position.y), spire); // biome silhouettes
          vec4 mv = viewMatrix * modelMatrix * instanceMatrix * vec4(p,1.0); vDist = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 cBody,cEdge,cWin,cFog; uniform float fogD, time, win, edge, band; varying vec3 vL; varying vec4 vD; varying float vDist; varying vec3 vN;
        ${GLSL_NOISE}
        void main(){ vec3 sz = vD.xyz; vec3 c = cBody;
          vec2 f = abs(vN.x) > 0.5 ? vec2(vL.z * sz.z, vL.y * sz.y) : vec2(vL.x * sz.x, vL.y * sz.y);
          if (abs(vN.y) < 0.5) { vec2 cell = floor(f / vec2(4.0, 5.0)); vec2 w = fract(f / vec2(4.0, 5.0));
            float lit = step(0.55, hash13(vec3(cell, vD.w))) * step(0.25, w.x) * step(w.x, 0.75) * step(0.3, w.y) * step(w.y, 0.75);
            lit *= 0.75 + 0.25 * sin(time * 0.7 + vD.w * 13.0 + cell.x);
            c = mix(c, cWin, lit * win);
            if (band > 0.001) { float bl = smoothstep(0.80, 0.9, fract(f.y / 11.0 + vD.w)) * (0.7 + 0.3 * sin(time * 1.3 + vD.w * 5.0)); c = mix(c, cEdge, band * bl); c += cEdge * band * bl * 0.5; } }
          vec3 a = abs(vL - vec3(0.0, 0.5, 0.0)) * 2.0; float e = max(max(min(a.x, a.y), min(a.y, a.z)), min(a.x, a.z));
          float el = smoothstep(0.97, 0.995, e);
          c = mix(c, cEdge, el * min(1.0, edge)); c += cEdge * el * max(0.0, edge - 1.0) * 0.6;
          gl_FragColor = vec4(mix(c, cFog, 1.0 - exp(-fogD * fogD * vDist * vDist)), 1.0); }`,
    }), N);
    const rng = RNG(99), m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU + rng.range(-0.02, 0.02), rad = rng.range(380, 640);
      const w = rng.range(18, 46), h = rng.range(60, 260), d = rng.range(18, 46);
      m.compose(v.set(Math.cos(a) * rad, rng.range(-190, -150), Math.sin(a) * rad), q.setFromAxisAngle(s.set(0, 1, 0), -a), s.set(w, h, d));
      city.setMatrixAt(i, m);
      geo.attributes.iData.setXYZW(i, w, h, d, rng.next() * 100);
    }
    city.frustumCulled = false; city.renderOrder = 99; // after the track, before the sky (early-z saves fill)
    Render.city = city; Render.scene.add(city);
    // mid-ground towers (refinement B2): anchored to the course beside it, rising out of the void with their tops below
    // the track, so they stream past at speed; same biome shapes and theme colours as the skyline, faded like the track.
    // Presentation only: placed with their own hash (never the course RNG) and kept clear of every part of the track.
    // No lit windows or bands (dark monoliths with lit edges): window shading cost about 3 % of frame time in software GL
    const MN = 64, mgeo = geo.clone(); mgeo.setAttribute('iData', new THREE.InstancedBufferAttribute(new Float32Array(MN * 4), 4));
    const mmat = city.material.clone(); mmat.uniforms = Object.assign({}, Render.cityU, { fogD: Render.U.fogD, win: { value: 0 }, band: { value: 0 } });
    // taller biomes extend these downward (into the void), so the tops stay below the track and never block the view ahead
    mmat.vertexShader = mmat.vertexShader.replace('p.y *= hMul;', 'p.y = 1.0 - (1.0 - p.y) * hMul;');
    mmat.fragmentShader = mmat.fragmentShader.replace('if (abs(vN.y) < 0.5) {', 'if (win > 0.001 && abs(vN.y) < 0.5) {').replace('uniform vec3 cBody', GLSL_FOG + '\n uniform vec3 cBody')
      // iData.w (unused here: no windows or bands) is how far the tower has faded in at the far end of the drawn track:
      // on a curve the fog (by straight distance) is thinner there than the along-track draw range (pass CC a-2)
      .replace('1.0 - exp(-fogD * fogD * vDist * vDist)', 'max(clamp(fogF(vDist, fogD) * 1.1 + 0.1, 0.0, 1.0), 1.0 - vD.w)');
    const mid = new THREE.InstancedMesh(mgeo, mmat, MN); mid.count = 0; mid.frustumCulled = false; mid.renderOrder = 98;
    Render.mid = mid; Render.scene.add(mid);
    // ambient motes around the camera
    const M = 260, mp = new Float32Array(M * 3);
    for (let i = 0; i < M * 3; i++) mp[i] = (Math.random() - 0.5) * 60;
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3).setUsage(THREE.DynamicDrawUsage));
    Render.moteU = { c: { value: new THREE.Color() }, scale: { value: 300 }, size: { value: 1 }, px: Render.px };
    Render.motes = new THREE.Points(mg, new THREE.ShaderMaterial({
      uniforms: Render.moteU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float scale, size, px; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vA = clamp(1.0 - (-mv.z) / 30.0, 0.0, 1.0); gl_PointSize = px * clamp(0.09 * size * scale / max(-mv.z, 0.5), 1.0, 10.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 c; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; if (dot(d,d) > 0.25) discard; gl_FragColor = vec4(c * vA * 0.7, vA); }`,
    }));
    Render.motes.frustumCulled = false; Render.motesP = mp;
    Render.scene.add(Render.motes);
  },

  // ------------------------------------------------------------------ theme / cosmetics / gfx
  applyTheme(colors, ranges, gradient) {
    Render.dirty = true;
    if (!Render.ok) return;
    Render.colors = colors; Render.ranges = ranges; Render.gradient = gradient; // applyGfx re-applies all three (pass CK a-P4)
    const U = Render.U, c = colors;
    const set = (u, k) => u.value.set(c[k]);
    set(U.cA, 'trackPrimary'); set(U.cB, 'trackSecondary'); set(U.cGrid, 'trackGrid'); set(U.cBorder, 'trackBorder'); set(U.cUnder, 'trackUnder');
    set(U.cGlow, 'trackGlow'); set(U.cRamp, 'ramp'); set(U.cBoost, 'boost'); set(U.cTunnel, 'tunnel'); set(U.cTunExt, 'tunnelExt'); set(U.cTunInt, 'tunnelInt'); set(U.cRoof, 'roof'); set(U.cRoofGrid, 'roofGrid'); set(U.cTunLight, 'tunnelLight'); set(U.cTunEdge, 'tunnelEdge'); set(U.cRoofEdge, 'roofEdge'); set(U.cHaz, 'hazard'); set(U.cHaz2, 'hazard2');
    set(U.cMoving, 'moving'); set(U.cHazEdge, 'hazardEdge'); set(U.cHazGlow, 'hazardGlow'); set(U.cWarn, 'warning'); set(U.cFog, 'fog');
    set(U.cAmb, 'ambient'); set(U.cSun, 'sun'); set(U.cSky, 'sky'); set(U.cHor, 'horizon'); set(U.cTrail2, 'trail2');
    U.glowAmt.value = Render.gfx && !Render.gfx.glow ? ranges.trackGlowAmt * 0.3 : ranges.trackGlowAmt;
    U.hazGlow.value = ranges.hazardGlowAmt; Render.themeFog = ranges.fogDensity; Render._applyFog();
    const S = Render.SU;
    S.cP.value.set(c.ballPrimary); S.cS.value.set(c.ballSecondary); S.cGrid.value.set(c.ballGrid); S.cGlow.value.set(c.ballGlow);
    S.cSky.value.set(c.sky); S.cHor.value.set(c.horizon); S.alpha.value = ranges.ballAlpha; S.glowAmt.value = ranges.ballGlowAmt;
    U.cBallL.value.set(c.ballGlow);
    Render.S.outline.material.color.set(c.ballOutline); Render.S.outline.material.opacity = Math.min(1, ranges.ballAlpha + 0.2);
    Render.S.glow.material.color.set(c.ballGlow); Render.S.glow.material.opacity = Math.min(1, ranges.ballGlowAmt * 0.8);
    const sh = '#000000';
    Render.S.shadow.material.color.set(sh);
    Render.TU.c1.value.set(c.trail); Render.TU.c2.value.set(c.trail2);
    const g = gradient && gradient.length >= 2 ? gradient : [{ p: 0, c: c.horizon }, { p: 1, c: c.sky }];
    const SK = Render.SKU; SK.gN.value = Math.min(6, g.length);
    for (let i = 0; i < 6; i++) { const st = g[Math.min(i, g.length - 1)]; SK.gC.value[i].set(st.c); SK.gP.value[i] = st.p; }
    SK.cFog.value.set(c.fog);
    Render.starU.c.value.set(c.stars);
    Render.starBase = Color.lum(c.sky) > 0.45 ? 0.25 : 1; Render.starU.amt.value = Render.starBase;
    SK.cAur1.value.set(c.boost); SK.cAur2.value.set(c.trackGlow); Render._bKey = '';
    const CU = Render.cityU; CU.cBody.value.set(c.skyline); CU.cEdge.value.set(c.buildingEdge); CU.cWin.value.set(c.windows); CU.cFog.value.set(c.fog);
    Render.cityFogBase = Math.max(0.0012, ranges.fogDensity * 0.18); CU.fogD.value = Render.cityFogBase * (Render.fogMul || 1);
    Render.moteU.c.value.set(c.envParticles);
    if (Render.streaks) Render.streaks.mat.uniforms.c.value.set(Color.mix(c.envParticles, '#ffffff', 0.4));
    Render.lights.amb.color.set(c.ambient); Render.lights.dir.color.set(c.sun);
    Render.renderer.setClearColor(c.fog, 1);
  },
  applyCosmetics(cos) {
    Render.dirty = true;
    if (!Render.ok) return;
    const S = Render.SU;
    S.mat.value = Cosmetics.idx(MATERIALS, cos.material);
    S.pat.value = Cosmetics.idx(PATTERNS, cos.pattern);
    const g = cos.gradient || COSMETIC_DEFAULT.gradient;
    S.gN.value = Math.min(4, g.length);
    for (let i = 0; i < 4; i++) { const st = g[Math.min(i, g.length - 1)]; S.gC.value[i].set(st.c); S.gP.value[i] = st.p; }
    const ti = Cosmetics.idx(TRAILS, cos.trail);
    Render.trailStyle = cos.trail; Render.trailShape = cos.trailShape || TRAIL_SHAPE_DEFAULT;
    Render.TU.style.value = ti;
    Render.R.mesh.visible = cos.trail !== 'none';
    // premultiplied 'over' blending keeps trails visible on light tracks (additive washes out to white)
    Render.R.mesh.material.blending = cos.trail === 'smoke' ? THREE.NormalBlending : THREE.CustomBlending;
    Render.R.mesh.material.needsUpdate = true;
    // glass/crystal need transparency sorting; others render opaque-ish
    Render.S.mesh.renderOrder = 4;
  },
  applyGfx(g) {
    Render.dirty = true;
    Render.gfx = g;
    if (!Render.ok) return;
    if (g.aa !== Render.aa) { try { Render._createRenderer(g.aa); if ((typeof Main !== 'undefined')) Main.rebindCanvas(); } catch (e) { Log.err(e, 'aa'); } }
    Render.U.reflect.value = g.reflections ? 1 : 0;
    Render.U.depthQ.value = g.detail >= 1 ? 1 : 0;
    Render.S.shadow.visible = g.shadows;
    Render.S.glow.visible = g.glow;
    Render.stars.visible = g.detail >= 1;
    Render.city.visible = g.detail >= 1;
    Render.city.count = [0, 60, 110, 160][g.detail];
    Render.mid.visible = g.detail >= 1; Render.midMax = [0, 24, 44, 64][g.detail];
    Render.motes.visible = g.detail >= 2 && g.particles > 0;
    // rebuild GPU resources only when what they depend on changed: dragging the FOV, text-size or HUD sliders calls
    // this on every input event (pass V)
    const seg = [16, 24, 36, 48][g.detail];
    if (Render._seg !== seg) { Render._seg = seg; Render.S.mesh.geometry.dispose(); Render.S.mesh.geometry = new THREE.SphereGeometry(PHYS.R, seg, Math.round(seg * 0.7)); }
    Render.camera.far = Math.max(1600, Render.PREVIEW_MAX * 3, g.dist * 3); Render.camera.updateProjectionMatrix();
    Render.drawDist = 0; Render._fogAt = 0; // re-derived from speed on the next frame
    if (Render.colors) Render.applyTheme(Render.colors, Render.ranges, Render.gradient);
    Render._applyFog();
    const sig = [g.scale, Render.autoScale, Render.aa, g.bloom, g.motionBlur].join();
    if (sig !== Render._sizeSig) { Render._sizeSig = sig; Render.resize(); }
  },

  // fog must reach ~80 % by the end of the drawn track (no hard pop-in edge), whatever the theme's density
  // speed-based preview: at high speed the drawn track (and the fog that hides its end) reaches further, so the
  // course ahead always shows at least PREVIEW_T seconds, up to PREVIEW_MAX metres (within every preset's instance budget)
  PREVIEW_T: 1.2, PREVIEW_MAX: 220, drawDist: 0,
  // a new course (menu demo, run): the preview distance starts again from the preset's (pass T)
  // the camera as it was when the run paused: screens shown over a paused run (Customise, Settings) may move it,
  // and returning to the pause screen or resuming puts it back exactly, with no jump in the chase lag (pass AJ)
  saveCam(st) { const c = Render._camSave || (Render._camSave = { pos: new Float64Array(3), look: new Float64Array(3) }); c.pos.set(Render.camPos); c.look.set(Render.camLook); c.up = Render.camUp; c.lookH = Render.lookH; c.fadeA = Render.fadeA; c.fov = Render.camera ? Render.camera.fov : 0; c.fovT = Render.fovTarget(st); c.ok = true; },
  restoreCam(st) { const c = Render._camSave; if (!c || !c.ok) return false; Render.camPos.set(c.pos); Render.camLook.set(c.look); Render.camUp = c.up; Render.lookH = c.lookH; Render.fadeA = c.fadeA;
    // the paused zoom, moved by however much the FOV target changed meanwhile (FOV setting, reduced motion, window shape) (passes AK, AL)
    if (Render.camera && c.fov) { Render.camera.fov = clamp(c.fov + (Render.fovTarget(st) - c.fovT), 20, 120); Render.camera.updateProjectionMatrix(); }
    return true; },
  // the FOV the camera eases towards: setting + speed zoom + boost kick, widened on portrait / narrow screens so at
  // least ~62° stays visible horizontally (capped at 108°). Shared by play and the paused-camera restore (pass AL)
  // absolute touch steering: the lateral track position x at which the sphere is drawn under screen x px (CSS px).
  // While touch steers, the follow camera tracks the sphere only partly sideways (anchor TOUCH_K × x, kept inside the
  // tunnel tube the sphere is in), so a held finger has a fixed point: for each sampled x the camera is posed as it
  // settles for a sphere at x, the sphere is projected with the current field of view, aspect ratio and view offset,
  // and the x whose projection meets the finger is interpolated (every screen size and orientation maps the same way;
  // outside the sampled range the mapping is extended linearly). With mirror (Mirror World) the position is mirrored
  // before it is kept on the track. Returns null without a 3D view. (passes BH, BI, BJ)
  TOUCH_L: 12, TOUCH_K: 0.3, camK: 1, touchCam: false, _tube: null,
  // Preserve the original 60 Hz chase distance independently of frame spacing.
  followLag: (1 / 60) / Math.expm1(11 / 60),
  aimLag: (1 / 60) / Math.expm1(9 / 60),
  camKT() { return Render.touchCam ? Render.TOUCH_K : 1; },
  camAnchor(x, K) { const a = K * x, t = Render._tube; return t ? clamp(a, t[0], t[1]) : a; },
  touchTarget(st, px, mirror) {
    const cam = Render.camera, cv = Render.renderer && Render.renderer.domElement;
    if (!cam || !cv || !st) return null;
    const rc = cv.getBoundingClientRect(); if (!(rc.width > 0)) return null;
    const T = Render._tt || (Render._tt = { cam: new THREE.PerspectiveCamera(), v: new THREE.Vector3(), p: [0, 0, 0], b: [0, 0, 0, 0, 0, 0, 0, 0, 0], a: [0, 0, 0], ab: [0, 0, 0, 0, 0, 0, 0, 0, 0], q: [0, 0, 0] });
    const C = T.cam, O = Render.origin, up = Render.camUp, h = st.h + PHYS.R, K = Render.camKT();
    // Touch mapping must predict the same steady-state lag as the chase camera.
    const back = 6.4, sc = st.s - st.vs * Render.followLag, sl = st.s + 14 - st.vs * Render.aimLag;
    C.copy(cam, false);
    const u = (px - rc.left) / rc.width * 2 - 1, L = Render.TOUCH_L, N = 17;
    let u0 = null, x0 = 0, u1 = null, x1 = 0;
    for (let i = 0; i < N; i++) {
      const x = -L + 2 * L * i / (N - 1), xa = Render.camAnchor(x, K);
      const p = Track.world(sc, xa, h, T.p, T.b), b = T.b;
      C.position.set(p[0] - b[0] * back + b[6] * up - O[0], p[1] - b[1] * back + b[7] * up + 0.4 - O[1], p[2] - b[2] * back + b[8] * up - O[2]);
      const a = Track.world(sl, xa * 0.5, 0.4 + Render.lookH * 0.85, T.a);
      C.lookAt(a[0] - O[0], a[1] - O[1], a[2] - O[2]); C.updateMatrixWorld(true);
      const q = Track.world(st.s, x, h, T.q);
      const ux = T.v.set(q[0] - O[0], q[1] - O[1], q[2] - O[2]).project(C).x;
      if (i === 0) { u0 = ux; x0 = x; }
      if (u1 !== null && (u - u1) * (u - ux) <= 0 && ux !== u1) return Render._touchKeep(st, mirror, x1 + (x - x1) * (u - u1) / (ux - u1));
      u1 = ux; x1 = x;
    }
    // outside the sampled range: extend the end segments linearly
    if (u1 === u0) return Render._touchKeep(st, mirror, 0);
    const slope = (x1 - x0) / (u1 - u0);
    return Render._touchKeep(st, mirror, x0 + (u - u0) * slope);
  },
  // Mirror World mirrors the finger's position first; only then is it kept on the track (pass BJ)
  _touchKeep(st, mirror, x) { return Render.touchClamp(st, mirror ? -x : x); },
  // a finger beside the track holds the sphere inside the track rather than steering it off: the target is kept within
  // the narrowest stretch of the rows ahead (nearest rows first: the window stops at a row that would leave less than a
  // sphere's width), moving tiles where they will be when the sphere gets there, gaps skipped, with a margin for the
  // sphere's radius and its overshoot. A nearest row narrower than that holds the target at its middle; over a long
  // gap the landing rows are used. (passes BH, BI)
  // TOUCH_LEAD: the stretch is looked at from where the sphere will be once the controller has responded (about its
  // time constant), so at high speed a zigzag's next rows are already in the window (pass BK)
  TOUCH_AHEAD: 12, TOUCH_MARGIN: 0.3, TOUCH_LEAD: 0.15,
  touchClamp(st, x) {
    const m = PHYS.R + Render.TOUCH_MARGIN, need = 2 * m + 0.2, v = Math.max(st.vs, 1);
    // in the air the window reaches about as far as the flight, so a hop from the edge lands on track that is still
    // there (air steering is too weak to correct late; pass BN)
    const ahead = st.grounded ? Render.TOUCH_AHEAD : Math.max(Render.TOUCH_AHEAD, Math.min(40, v * 0.8));
    // from the lead point; if no row with tiles is found from there (a long low-gravity gap at speed), from the sphere's
    // own position, so the target never falls back to ±TOUCH_L while the track is still under or behind it (pass BL)
    // only tiles the sphere can roll onto count (pass BM): a tile is reachable when its near end is at most a step above
    // the highest reachable tile end of the row before (from the sphere's own height), so a tunnel side ramp or roof that
    // is already above the sphere's lane never widens the window (with no floor under it there, the sphere fell)
    // a last pass ignores heights: with the sphere already below the track (falling beside it), the window still points
    // back over the track instead of falling back to ±TOUCH_L
    const G = PHYS.GRAV * ((typeof Main !== 'undefined' && Main.run && Main.run.st === st && Main.run.P && Main.run.P.gravity) || 1);
    for (const [s0, h0] of [[st.s + st.vs * Render.TOUCH_LEAD, st.h], [st.s, st.h], [st.s, Infinity]]) {
      let lo = -Infinity, hi = Infinity, n = 0, ref = h0, first = true, wl = -Infinity, wr = Infinity; const bans = [];
      // in the air, a tile beside the sphere is judged from the height the sphere will have by the time it has moved over
      // to it (pass BP5: coming down from a high flight, a raised lane that was below the sphere is a wall by the time the
      // sphere gets there), never from higher than now
      const hAt = (t, d) => {
        if (st.grounded || !isFinite(h0)) return h0;
        const dx = Math.max(0, t.x0 + d - st.x, st.x - (t.x1 + d)); if (dx <= 0) return h0;
        const tau = dx / Math.max(3, Math.abs(st.vx)); return Math.min(h0, h0 + st.vh * tau - 0.5 * G * tau * tau);
      };
      for (let s = s0 - ROW * Math.ceil((s0 - st.s) / ROW - 1e-9); s <= s0 + 60; s += ROW) { // steps land exactly on s0
        if (n && s > s0 + ahead) break;
        const r = Track.rowAt(s); if (!r || !r.tiles.length) continue;
        const tm = st.t + (s - st.s) / v, f = first ? clamp((st.s - r.s0) / ROW, 0, 1) : 0;
        let a = Infinity, b = -Infinity, top = -Infinity;
        for (const t of r.tiles) {
          const d = t.mv ? Track.tileX(t, tm) : 0;
          if (t.h0 + (t.h1 - t.h0) * f > (ref === h0 ? hAt(t, d) : ref) + PHYS.STEP + 1e-6) continue;
          if (t.x0 + d < a) a = t.x0 + d; if (t.x1 + d > b) b = t.x1 + d;
          if (t.h1 > top) top = t.h1;
        }
        first = false;
        if (top === -Infinity) continue; // nothing reachable in this row (a drop or gap): keep the last height
        const pref = ref; ref = top;
        if (s < s0 - 1e-9) { // rows between the sphere and the lead point carry the height forward, and a tile there that is
          // more than a step above the sphere is a wall beside it: the target stays on the sphere's side (pass BN: a raised
          // terrace lane ending within the lead distance let the target cross its side face)
          for (const t of r.tiles) {
            const d = t.mv ? Track.tileX(t, tm) : 0;
            if (t.h0 + (t.h1 - t.h0) * f <= hAt(t, d) + PHYS.STEP + 1e-6) continue;
            if (t.x1 + d <= st.x) wl = Math.max(wl, t.x1 + d); else if (t.x0 + d >= st.x) wr = Math.min(wr, t.x0 + d);
            else { // a raised block across the sphere's own line (pass BO: an elevated lane shorter than the lead distance at
              // 72+ u/s): if it rises more than a step above the row before and its slab reaches the sphere, keep the target off it
              const ht = t.h0 + (t.h1 - t.h0) * f;
              if (ht > pref + PHYS.STEP + 1e-6 && ht - (t.th || PHYS.THICK) < h0 + 2 * PHYS.R) bans.push([t.x0 + d, t.x1 + d]);
            }
          }
          continue;
        }
        if (!n && b - a < need) return (a + b) / 2;
        const na = Math.max(lo, a), nb = Math.min(hi, b);
        if (nb - na < need) break;
        lo = na; hi = nb; n++;
      }
      if (n) {
        let y = clamp(clamp(x, lo + m, hi - m), wl + m, wr - m);
        for (const [a, b] of bans) if (y > a - m && y < b + m) { // move to the nearer side of the block that is still in the window
          const L = a - m, R = b + m; y = (Math.abs(y - L) <= Math.abs(y - R) && L >= lo + m) || R > hi - m ? L : R;
        }
        return y;
      }
    }
    return clamp(x, -Render.TOUCH_L, Render.TOUCH_L);
  },
  fovTarget(st) {
    const g = Render.gfx || GFX_PRESETS.medium;
    let f = g.fov + (g.reducedMotion ? 0 : clamp(((st ? st.vs : 0) - 25) * 0.18, 0, 14) + Render.fovKick);
    const asp = Render.camera ? Render.camera.aspect : 16 / 9;
    if (asp < 1.2) f = Math.min(108, Math.max(f, 2 * Math.atan(Math.tan(31 * Math.PI / 180) / asp) * 180 / Math.PI));
    return f;
  },
  dropCam() { if (Render._camSave) Render._camSave.ok = false; },
  resetView() { if (Render.streaks) { Render.streaks.amt = 0; Render.streaks.mesh.visible = false; } /* pass BY P3-2 */ Render.drawDist = 0; Render._fogAt = 0; Render._applyFog(); Render.shake = 0; Render.shakeTime = 0; Render.fovKick = 0; Render._fovSnap = true; Render._midFresh = true; }, // no crash shake / boost zoom / speed FOV carried into a new run (passes AE, AF)
  viewDist(speed) {
    const base = (Render.gfx && Render.gfx.dist) || 160;
    return Math.max(base, Math.min(Render.PREVIEW_MAX, (speed || 0) * Render.PREVIEW_T));
  },
  _applyFog() {
    if (!Render.U) return;
    const dist = Render.drawDist || (Render.gfx && Render.gfx.dist) || 160;
    Render.U.fogD.value = Math.max((Render.themeFog || 0.01) * (Render.fogMul || 1), 1.3 / dist); Render.U.drawD.value = dist;
  },
  // ------------------------------------------------------------------ post-processing (bloom, motion blur)
  _initPost() {
    const mk = (w, h, o) => new THREE.WebGLRenderTarget(w, h, Object.assign({ depthBuffer: false }, o));
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    quad.frustumCulled = false;
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const sc = new THREE.Scene(); sc.add(quad);
    const V = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
    const bright = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, th: { value: 0.62 } }, vertexShader: V, depthTest: false,
      // bright and coloured: neon edges, shards, streaks and the sky's glow bloom; pale, nearly white surfaces (a light
      // track) bloom a quarter as much, so High no longer washes the near track out to white (A2 assessment)
      fragmentShader: `uniform sampler2D t; uniform float th; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb; float l = max(c.r, max(c.g, c.b));
        float ch = (l - min(c.r, min(c.g, c.b))) / max(l, 1e-3); gl_FragColor = vec4(c * smoothstep(th, th + 0.3, l) * mix(0.25, 1.0, smoothstep(0.12, 0.45, ch)), 1.0); }` });
    const blur = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: V, depthTest: false,
      fragmentShader: `uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb * 0.227;
        c += (texture2D(t, vUv + d * 1.38).rgb + texture2D(t, vUv - d * 1.38).rgb) * 0.316; c += (texture2D(t, vUv + d * 3.23).rgb + texture2D(t, vUv - d * 3.23).rgb) * 0.07; gl_FragColor = vec4(c, 1.0); }` });
    const comp = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, b: { value: null }, prev: { value: null }, bloom: { value: 0.9 }, mb: { value: 0 } }, vertexShader: V, depthTest: false,
      fragmentShader: `uniform sampler2D t, b, prev; uniform float bloom, mb; varying vec2 vUv; void main(){ vec3 c0 = texture2D(t, vUv).rgb, g = texture2D(b, vUv).rgb * bloom;
        vec3 c = c0 + g * (1.0 - c0); // screen blend: the glow lifts dark and mid tones and never clips bright ones to white
        if (mb > 0.0) c = mix(c, texture2D(prev, vUv).rgb, mb); gl_FragColor = vec4(c, 1.0); }` });
    const copy = new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: V, depthTest: false, fragmentShader: `uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = texture2D(t, vUv); }` });
    Render._post = { mk, quad, cam, sc, bright, blur, comp, copy };
    Render._sizePost();
  },
  _sizePost(at) {
    const P = Render._post, r = Render.renderer;
    const w = at ? at.w : Math.max(2, Math.floor(Render.W * r.getPixelRatio())), h = at ? at.h : Math.max(2, Math.floor(Render.H * r.getPixelRatio()));
    for (const k of ['main', 'a', 'b', 'out', 'prev']) if (P[k]) P[k].dispose();
    P.main = P.mk(w, h, { depthBuffer: true, samples: Render.aa && r.capabilities.isWebGL2 ? 4 : 0 });
    const bw = Math.max(1, w >> 2), bh = Math.max(1, h >> 2);
    P.a = P.mk(bw, bh); P.b = P.mk(bw, bh);
    P.out = P.mk(w, h); P.prev = P.mk(w, h); P.fresh = true;
    P.w = w; P.h = h;
  },
  _pass(mat, target) { const P = Render._post; P.quad.material = mat; Render.renderer.setRenderTarget(target); Render.renderer.render(P.sc, P.cam); },
  // out: a target of its own size instead of the screen (moment)
  _render(out = null) {
    const r = Render.renderer, g = Render.gfx || GFX_PRESETS.medium;
    const blur = g.motionBlur && !(g.reducedMotion) && !out;
    if (!g.bloom && !blur) { if (Render._post) Render._post.fresh = true; r.setRenderTarget(out); r.render(Render.scene, Render.camera); return; }
    if (!Render._post) Render._initPost();
    const P = Render._post;
    // a frozen picture (pause screen, its screenshot) or a just re-created history (resize, new post chain) is drawn
    // unblended, so it never shows an earlier view or a black history (pass AK)
    const mb = blur && !Render.still && !P.fresh ? 0.42 : 0;
    r.setRenderTarget(P.main); r.render(Render.scene, Render.camera);
    if (g.bloom) {
      P.bright.uniforms.t.value = P.main.texture; Render._pass(P.bright, P.a);
      for (let i = 0, n = Math.min(24, Math.round(2 * Render.px.value ** 2)); i < n; i++) { // (each one widens the glow by its square root)
        P.blur.uniforms.t.value = P.a.texture; P.blur.uniforms.d.value.set(1 / P.a.width, 0); Render._pass(P.blur, P.b);
        P.blur.uniforms.t.value = P.b.texture; P.blur.uniforms.d.value.set(0, 1 / P.a.height); Render._pass(P.blur, P.a);
      }
    }
    P.comp.uniforms.t.value = P.main.texture; P.comp.uniforms.b.value = P.a.texture; P.comp.uniforms.bloom.value = g.bloom ? 0.92 : 0;
    P.comp.uniforms.mb.value = mb;
    // Only temporal blur needs a full-size history. Composite bloom straight to the canvas.
    if (!blur) {
      P.comp.uniforms.prev.value = P.main.texture;
      Render._pass(P.comp, out);
      P.fresh = true;
      return;
    }
    P.comp.uniforms.prev.value = P.prev.texture;
    Render._pass(P.comp, P.out);
    P.copy.uniforms.t.value = P.out.texture; Render._pass(P.copy, null);
    const t = P.prev; P.prev = P.out; P.out = t;
    P.fresh = false;
  },

  // ------------------------------------------------------------------ per frame
  _rebase(cx, cy, cz) {
    const O = Render.origin, dx = cx - O[0], dy = cy - O[1], dz = cz - O[2];
    if (dx * dx + dy * dy + dz * dz < 400 * 400) return;
    O[0] = cx; O[1] = cy; O[2] = cz;
    const P = Render.P;
    for (let i = 0; i < P.N; i++) { P.pos[i * 3] -= dx; P.pos[i * 3 + 1] -= dy; P.pos[i * 3 + 2] -= dz; }
    const F = Render.F;
    for (let i = 0; i < F.live; i++) { F.p[i * 3] -= dx; F.p[i * 3 + 1] -= dy; F.p[i * 3 + 2] -= dz; }
    // ambient motes too: left behind, they walked back 60 m a frame and every one was gone for 4-5 frames (pass CG a-F2)
    const mp = Render.motesP; if (mp) for (let i = 0; i < mp.length; i += 3) { mp[i] -= dx; mp[i + 1] -= dy; mp[i + 2] -= dz; }
  },
  // biome scenery at the sphere's distance (Biomes.at blends parameters; colours come from the theme)
  biomesOn: true, flashOK: true, fogMul: 1, _flash: 0, _bKey: '',
  _biome(st, dt) {
    const B = Biomes.at(st.s, Render.biomesOn && !!Render.colors), P = B.p, c = Render.colors;
    Render.biome = B.idx;
    const CU = Render.cityU, SK = Render.SKU;
    CU.spire.value = P.spire; CU.hMul.value = P.hMul; CU.wMul.value = P.wMul; CU.win.value = P.win; CU.edge.value = P.edge; CU.band.value = P.band;
    if (c) {
      const key = B.a + '|' + B.b;
      if (key !== Render._bKey) { Render._bKey = key; Render._tA.set(c[BIOMES[B.a].tint] || c.horizon); Render._tB.set(c[BIOMES[B.b].tint] || c.horizon); }
      SK.tint.value.copy(Render._tA).lerp(Render._tB, B.t);
    }
    SK.tintAmt.value = P.tintAmt; SK.aurora.value = P.aurora;
    // storm: an occasional distant flash (never with reduced flashes / reduced motion)
    if (P.storm > 0.5 && Render.flashOK && Math.random() < dt * 0.12 * P.storm) Render._flash = 1;
    Render._flash = Math.max(0, Render._flash - dt * 3.5);
    SK.flash.value = Render.flashOK ? Render._flash * Math.min(1, P.storm * 2) : 0;
    Render.starU.amt.value = (Render.starBase || 1) * P.stars;
    if (Math.abs(P.fogMul - Render.fogMul) > 1e-3) { Render.fogMul = P.fogMul; Render._applyFog(); CU.fogD.value = (Render.cityFogBase || 0.004) * P.fogMul; }
    return P;
  },
  _tA: null, _tB: null,
  // st: physics state; view: { dt, time, demo, dead }; draw: instead of showing it on the screen (moment)
  frame(st, view, draw) {
    // (the context can be lost a frame before its event arrives: pass CX a2-P4-4)
    if (!Render.ok || Render.lost || (Render.renderer && Render.renderer.getContext().isContextLost())) return;
    const dt = view.dt, time = view.time;
    // the render clock and frame count towers fade in on: the clock stands still while the paused picture is frozen, so
    // a fade does not complete during a pause and pop on resume (Main.time runs on: pass CF a-F1)
    Render._clk = (Render._clk || 0) + (Render.still ? 0 : Math.min(Math.max(dt, 0), 0.1)); Render._fn = (Render._fn || 0) + 1;
    const g = Render.gfx || GFX_PRESETS.medium;
    const tw = time % 3600; // keep shader time small: mediump GPUs lose precision after ~30 min
    Render.U.time.value = tw; Render.SKU.time.value = tw; Render.starU.time.value = tw; Render.U.mvScroll.value = g.reducedMotion ? 0 : 1;
    Render._pose(st, view, dt);
    // sphere position
    const p = Render._p, b = Render._b;
    const bx = p[0], by = p[1], bz = p[2];
    const rx = b[3], ry = b[4], rz = b[5];
    Render._frameView();
    Render._rebase(Render.camPos[0], Render.camPos[1], Render.camPos[2]);
    const O = Render.origin;
    const S = Render.S;
    const alive = st.alive || view.showDead;
    S.group.visible = alive && !view.hideBall; S.glow.visible = alive && g.glow && !view.hideBall;
    S.group.position.set(bx - O[0], by - O[1], bz - O[2]);
    // rolling rotation about the track's right axis, plus lateral roll
    S.axis.set(rx, ry, rz);
    const dq = S.quat.setFromAxisAngle(S.axis, -(st.spin - (Render._lastSpin ?? st.spin)));
    Render._lastSpin = st.spin;
    S.mesh.quaternion.premultiply(dq); S.mesh.quaternion.normalize();
    S.glow.position.copy(S.group.position);
    Render.U.ballP.value.copy(S.group.position);
    Render.U.lightAmt.value = S.group.visible && Render.U.depthQ.value ? 0.55 + 0.45 * Render.SU.glowAmt.value : 0;
    Render._updGhost(st);
    const gs = PHYS.R * (3.2 + Render.SU.glowAmt.value * 2.2) * (1 + 0.04 * Math.sin(time * 8));
    S.glow.scale.set(gs, gs, 1);
    // blob shadow on the surface below
    if (g.shadows && alive) {
      const tl = Track.surface(st.s, st.x, view.trackT != null ? view.trackT : st.t, null, st.h + 0.35); // the clock the tiles are drawn with (pass AR)
      if (tl && st.h - Track._h < 12) {
        const sp = Track.world(st.s, st.x, Track._h + 0.03, Render._p, Render._b);
        S.shadow.visible = true; S.shadow.position.set(sp[0] - O[0], sp[1] - O[1], sp[2] - O[2]);
        const B = Render._b; S.shadow.lookAt(S.shadow.position.x + B[6], S.shadow.position.y + B[7], S.shadow.position.z + B[8]);
        const k = clamp(1 - (st.h - Track._h) / 10, 0.2, 1); S.shadow.scale.setScalar(0.7 + 0.5 * k); S.shadow.material.opacity = 0.38 * k;
      } else S.shadow.visible = false;
    } else S.shadow.visible = false;
    // track instances
    // grow quickly with speed, shrink slowly (no visible pumping); re-fit the fog only when the distance really moves
    const want = Render.viewDist(st.vs), cur = Render.drawDist || g.dist;
    const next = want > cur ? Math.min(want, cur + 120 * dt) : Math.max(want, cur - 20 * dt);
    if (Math.abs(next - (Render._fogAt || 0)) > 2) { Render.drawDist = next; Render._applyFog(); Render._fogAt = next; } else Render.drawDist = next;
    // moving tiles, spinners and sliders use the physics clock, so what is drawn is exactly what collides (pass Z)
    Render._ball = view.hideBall ? null : st; // a shattered, hidden sphere hides no decorations; a falling one still does (passes BC, BD)
    Render._midStill = Render.camMode === 'photo' && dt === 0;
    Render.updateTrack(st.s - (Render.camMode === 'photo' ? Math.min(Render.BEHIND, Render.drawDist) : 10), st.s + Render.drawDist, view.trackT != null ? view.trackT : st.t); // after a run: the render clock (pass AP)
    // trail
    Render._updTrail(st, bx, by, bz, rx, ry, rz, view.still ? 0 : dt, alive && !view.hideBall);
    const fxDt = view.fxDt != null ? view.fxDt : dt; // Customise / Settings over a paused run still play effect previews (pass Z)
    Render._updParticles(fxDt); Render._updRings(fxDt); Render._updFragments(fxDt);
    // sky / stars / skyline / motes follow the camera
    const cx = Render.camPos[0] - O[0], cy = Render.camPos[1] - O[1], cz = Render.camPos[2] - O[2];
    Render.sky.position.set(cx, cy, cz); Render.stars.position.set(cx, cy, cz); Render.city.position.set(cx, cy, cz);
    const BP = Render._biome(st, dt);
    if (Render.motes.visible) {
      const mp = Render.motesP, n = mp.length / 3, vy = BP.vy * dt, vx = BP.vx * dt, wob = BP.wob * dt;
      const wrap = (k, c) => { const d = mp[k] - c; if (d > 30 || d < -30) mp[k] -= 60 * Math.round(d / 60); }; // in one step, however far the camera jumped (a run start, Quit, a checkpoint: pass CH a-F1)
      for (let i = 0; i < n; i++) {
        const k = i * 3;
        mp[k] += vx; mp[k + 1] += vy + Math.sin(time * 0.5 + i) * wob;
        wrap(k, cx); wrap(k + 1, cy); wrap(k + 2, cz);
      }
      Render.motes.geometry.attributes.position.needsUpdate = true;
      Render.moteU.scale.value = Render.H * Render.renderer.getPixelRatio() * 0.6;
      Render.moteU.size.value = BP.size;
    }
    Render.camera.position.set(cx, cy, cz);
    Render.camera.lookAt(Render.camLook[0] - O[0], Render.camLook[1] - O[1], Render.camLook[2] - O[2]);
    // A damped impact follows the same clock as the chase camera. Repeated frames
    // between physics ticks keep the same offset. Paused pictures stay clean.
    const impactDt = view.followDt != null && st.alive ? view.followDt : dt;
    Render.shakeTime = Render.shake > 0 ? (Render.shakeTime || 0) + impactDt : 0;
    Render.shake = Math.max(0, Render.shake - impactDt * 2.5);
    if (Render.shake > 0 && dt > 0 && g.shake && !g.reducedMotion) {
      const phase = Render.shakeTime * Math.PI * 2;
      Render.camera.position.x += Math.sin(phase * 5) * Render.shake * 0.035;
      Render.camera.position.y += Math.sin(phase * 7) * Render.shake * 0.085;
    }
    Render._updStreaks(st, g, dt); // after the camera is posed in this frame's origin (pass BY P3-3)
    if (view.snap && Render._post) Render._post.fresh = true; // a snapped view does not blend the previous picture (pass AL)
    const fovT = Render.fovTarget(st), fT0 = Render._fovT0; Render._fovT0 = fovT;
    Render.fovKick = Math.max(0, Render.fovKick - dt * 12);
    if (Render._fovSnap) { Render._fovSnap = false; Render.camera.fov = fovT; Render.camera.updateProjectionMatrix(); } // a new run starts at its own FOV (pass AF)
    // time frozen on the pause screen: no easing, but the zoom still follows a changed target (window resized or rotated) (pass AM)
    else if (dt === 0 && view.fxDt == null) { if (fT0 != null && Math.abs(fovT - fT0) > 1e-9) { Render.camera.fov = clamp(Render.camera.fov + fovT - fT0, 20, 120); Render.camera.updateProjectionMatrix(); } }
    else if (Math.abs(Render.camera.fov - fovT) > 0.05) { Render.camera.fov += (fovT - Render.camera.fov) * Math.min(1, (view.camDt != null ? view.camDt : view.fxDt != null ? view.fxDt : dt) * 4); Render.camera.updateProjectionMatrix(); }
    if (draw) { draw(); return; }
    Render._render();
    const info = Render.renderer.info.render; Render.stats.calls = info.calls; Render.stats.tris = info.triangles;
  },
  // centre the picture on a page region (the studio's preview strip) instead of the whole canvas
  _frameView() {
    const v = Render.viewEl, cam = Render.camera, cv = Render.renderer && Render.renderer.domElement;
    // a replay: centred on what its controls leave free, or they would cover the sphere on a small phone (2.3.0)
    const u = Render.barEl, free = u && u.isConnected && cv ? cv.getBoundingClientRect() : null; if (u && !u.isConnected) Render.barEl = null;
    if (free && free.height > 2) { cam.setViewOffset(free.width, free.height, 0, clamp((free.bottom - u.getBoundingClientRect().top) / 2, 0, free.height / 3), free.width, free.height); return; }
    if (!v || !v.isConnected || !cv) { if (cam.view && cam.view.enabled) cam.clearViewOffset(); if (v && !v.isConnected) Render.viewEl = null; return; }
    const r = v.getBoundingClientRect(), c = cv.getBoundingClientRect(), W = c.width, H = c.height;
    if (W < 2 || H < 2 || r.width < 2 || r.height < 2) return;
    const dx = W / 2 - (r.left - c.left + r.width / 2), dy = H / 2 - (r.top - c.top + r.height / 2) + (Render.camMode === 'follow' ? 0.12 * (H - r.height) : 0); // (behind it the sphere rides below the middle of the picture)
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) { if (cam.view && cam.view.enabled) cam.clearViewOffset(); return; }
    cam.setViewOffset(W, H, dx, dy, W, H);
  },
  // ---- photo mode's camera: around the sphere, as far round (yaw, from straight behind), up (pitch) and away (dist) as the
  // player has moved it. Round is around the vertical, and up is above the horizon: measured from the track, which slopes, the
  // way up led past the vertical above the sphere, where the picture turns upside down (review of 2.2.0, 1)
  // It begins where the camera of the paused picture is, so it only turns to the sphere (and is not in the roof of a tunnel)
  photoStart(st) {
    const C = Render.camPos, L = Render.camLook, O = Track.world(st.s, st.x, st.h + PHYS.R, Render._p, Render._b), d = [C[0] - O[0], C[1] - O[1], C[2] - O[2]], n = Math.hypot(...d) || 1;
    const B = Render._b, m = Math.hypot(B[0], B[2]) || 1, F = Render.photo.f = B[0] / m, G = Render.photo.g = B[2] / m, y = clamp(Math.atan2(d[2] * F - d[0] * G, -d[0] * F - d[2] * G), -2.5, 2.5);
    const p = clamp(Math.asin(clamp(d[1] / n, -1, 1)), Render.photoLow(y), 1.45), k = clamp(n, 2.4, 20);
    return Object.assign(Render.photo, { yaw: y, pitch: p, dist: k, y, p, d: k, up: 0, out: false, lo: Render.photoLow(y), look: [L[0] - O[0], L[1] - O[1], L[2] - O[2]], left: 1 }); // y, p, d, up, lo, look: where it is on its way there; f, g: the way ahead that yaw is measured from
  },
  // the direction from the sphere to the camera
  _photoDir(yaw, pitch, out) {
    const F = Render.photo.f, G = Render.photo.g, c = Math.cos(pitch), a = -Math.cos(yaw) * c, b = Math.sin(yaw) * c;
    out[0] = a * F - b * G; out[1] = Math.sin(pitch); out[2] = a * G + b * F; return out;
  },
  // the lowest pitch there: 0.04 rad above the track, which rises behind the sphere and falls away in front of it
  photoLow(yaw, B = Render._b) {
    const h = Render._photoDir(yaw, 0, Render._pl || (Render._pl = [0, 0, 0])), a = h[0] * B[6] + h[2] * B[8];
    return Math.asin(0.04 / Math.hypot(a, B[7])) - Math.atan2(a, B[7]);
  },
  _photoCam(st, view, bx, by, bz) {
    const P = Render.photo, C = Render.camPos, L = Render.camLook, B = Render._b, t = view.trackT != null ? view.trackT : st.t, S = st.s, X = st.x, H = st.h + PHYS.R;
    const dt = view.camDt != null ? view.camDt : view.dt, k = view.snap ? 1 : 1 - Math.exp(-dt * 11);
    // the angles and the distance are eased, not the place: it cuts no corner, and goes along with a sphere that moves
    P.y += (P.yaw - P.y) * k; P.p += (P.pitch - P.p) * k;
    // in a replay the sphere goes on: the camera swings into a curve a moment after it, as the one of the run does (tied to
    // the track under the sphere it swung from one frame to the next), and passes a block instead of dodging it
    const m = Math.hypot(B[0], B[2]) || 1, F = B[0] / m, G = B[2] / m, w = view.snap ? 1 : 1 - Math.exp(-Math.max(dt, view.dt) * 8), going = st.alive && view.dt > 0;
    P.f += (F - P.f) * w; P.g += (G - P.g) * w; const n = Math.hypot(P.f, P.g) || 1; P.f /= n; P.g /= n;
    // (the lowest it may stand jumps where a bank begins: it goes up a moment before the sphere is there)
    const q = P.at || (P.at = [0, 0, 0]), Q = P.on || (P.on = new Float64Array(9)); let lo = Render.photoLow(P.y); if (going) for (const a of [0.08, 0.16, 0.24]) { Track.world(S + st.vs * a, X, 0, q, Q); lo = Math.max(lo, Render.photoLow(P.y, Q)); }
    P.lo += (lo - P.lo) * (view.snap ? 1 : 1 - Math.exp(-Math.max(dt, view.dt) * 12));
    const D = Render._photoDir(P.y, Math.max(P.p, P.lo), P.dir || (P.dir = [0, 0, 0])); let s, x, h, up;
    // the place that far out: over which point of the track, and how high (never under it, as it may bend upwards: half a metre above)
    const over = (d) => {
      s = S + (D[0] * B[0] + D[1] * B[1] + D[2] * B[2]) * d; x = X + (D[0] * B[3] + D[1] * B[4] + D[2] * B[5]) * d;
      for (let i = 0; i < 6; i++) { Track.world(s, x, 0, q, Q); const dx = bx + D[0] * d - q[0], dy = by + D[1] * d - q[1], dz = bz + D[2] * d - q[2]; h = dx * Q[6] + dy * Q[7] + dz * Q[8]; s += dx * Q[0] + dy * Q[1] + dz * Q[2]; x += dx * Q[3] + dy * Q[4] + dz * Q[5]; }
      up = Math.max(0, 0.5 - h);
    };
    // where it would be in a block or a pillar, it stays in front of it; in a platform or a ramp, it goes up over it
    over(P.dist); const top = h + up + Render._photoLift(s, x, h + up, t); let far = 1;
    if (!going && Render._photoIn(s, x, top, t)) for (let f = 0.96; f > 0.2; f -= 0.04) if (!Render._photoIn(S + (s - S) * f, X + (x - X) * f, H + (top - H) * f, t)) { far = f; break; }
    // (paused deep in a fall it comes out from under the track as smoothly as it turns; once out, it does not go under it again)
    P.d += (P.dist * far - P.d) * k; over(P.d); const lift = up + Render._photoLift(s, x, h + up, t); P.up += (lift - P.up) * k; up = P.out ? Math.max(P.up, 0.15 - h) : P.up; h += up; P.out = P.out || h > 0.15;
    for (let i = 0; i < 3; i++) C[i] = (i ? i > 1 ? bz : by : bx) + D[i] * P.d + Q[6 + i] * up;
    const l = view.snap ? 0 : Math.exp(-dt * 9), K = P.look; for (let i = 0; i < 3; i++) { K[i] *= l; L[i] = (i ? i > 1 ? bz : by : bx) + K[i]; }
    // a tunnel turns see-through while its roof or a wall is between the camera and the sphere
    const hid = Render._photoHid(S, X, H, s, x, h) ? Render.photoThin : 0; Render.fadeA += (hid - Render.fadeA) * (view.snap ? 1 : 1 - Math.exp(-dt * 8)); Render.fadeS0 = S - 21; Render.fadeS1 = S + 21;
    // what is left of the way there: at rest nothing is drawn (Main.update)
    P.left = (Math.abs(P.yaw - P.y) + Math.abs(P.pitch - P.p) + Math.abs(lo - P.lo)) * P.dist + Math.abs(P.dist * far - P.d) + Math.abs(lift - P.up) + Math.hypot(F - P.f, G - P.g) * P.dist + Math.hypot(...K) + Math.abs(hid - Render.fadeA);
  },
  // is that place (distance, sideways, height) in a block or a pillar, or within half a metre of one?
  _photoIn(s, x, h, t) {
    const q = { s, x, h: h - PHYS.R, t }, i = Math.floor(s / ROW);
    for (let j = i - Track.obsK; j <= i + Track.obsK; j++) { const w = Track.row(j); if (w) for (const o of w.obs) if (!o.broken && Physics._obsDist(o, w.s0 + o.so, q) < 0) return true; }
    return false;
  },
  // how much higher it has to be there to be out of a platform or a ramp (tunnels: see _photoHid)
  _photoLift(s, x, h, t) {
    const r = Track.rowAt(s); let up = 0; if (!r) return 0;
    for (const tl of r.tiles) {
      if (tl.roof) continue;
      const off = tl.mv ? Track.tileX(tl, t) : 0, top = tl.h0 + (tl.h1 - tl.h0) * (s - r.s0) / ROW - (tl.fall || 0);
      if (x > tl.x0 + off - 0.3 && x < tl.x1 + off + 0.3 && h < top + 0.3 && h > top - (tl.th || PHYS.THICK) - 0.3) up = Math.max(up, top + 0.5 - h);
    }
    return up;
  },
  // does the straight way from the sphere (S, X, H) to the camera (s, x, h) go through a tunnel's roof or wall, or end in it (or
  // within 15 cm of it)? Row by row: from f to g of the way it is over the row i
  _photoHid(S, X, H, s, x, h) {
    const cut = (a, b, v) => (a - v) * (b - v) < 0 ? (v - a) / (b - a) : -1, on = (v) => Math.abs(s - S) > 1e-6 ? clamp((v - S) / (s - S), 0, 1) : v > S ? 1 : 0;
    for (let i = Math.floor(Math.min(S, s) / ROW); i <= Math.floor(Math.max(S, s) / ROW); i++) {
      const r = Track.row(i); if (!r || !r.tubes) continue; const u = on(i * ROW), v = on((i + 1) * ROW), f = Math.min(u, v), g = Math.max(u, v), last = i === Math.floor(s / ROW);
      const x0 = X + (x - X) * f, x1 = X + (x - X) * g, h0 = H + (h - H) * f, h1 = H + (h - H) * g;
      for (const tb of r.tubes) for (const w of [tb[0] + 0.15, tb[0] - TUN.WT - 0.15, tb[1] - 0.15, tb[1] + TUN.WT + 0.15]) { const c = cut(x0, x1, w), y = h0 + (h1 - h0) * c; if (c >= 0 && y > tb[3] - PHYS.THICK && y < tb[2]) return true; }
      for (const tl of r.tiles) if (tl.roof) {
        const top = (tl.h0 + tl.h1) / 2 + 0.15, low = top - (tl.th || PHYS.THICK) - 0.3; if (last && x > tl.x0 - 0.15 && x < tl.x1 + 0.15 && h > low && h < top) return true;
        for (const e of [low, top]) { const c = cut(h0, h1, e), y = x0 + (x1 - x0) * c; if (c >= 0 && y > tl.x0 && y < tl.x1) return true; }
      }
    }
    return false;
  },
  // where the camera is and looks to, one frame further (frame draws it). view.chase: a replay with the player's camera has the
  // one of the run go along unseen, to be where it was in the run when it is wanted again (2.3.0)
  _pose(st, view, dt) {
    const ph = Render.camMode === 'photo', A = ph && view.chase || null, F = ph ? A : Render, snap = A ? A.snap : view.snap; // (F: whose view through a tunnel this is)
    const p = Track.world(st.s, st.x, st.h + PHYS.R, Render._p, Render._b), b = Render._b, at = [p[0], p[1], p[2], b[0], b[1], b[2], b[6], b[7], b[8]];
    // tunnels: lower the camera under roofs, see through roof / wall pieces between camera and sphere
    {
      const hb = st.h + 2 * PHYS.R - 0.1, cb = Track.ceiling(st.s, st.x, hb);
      const c0 = Math.min(cb, Track.ceiling(st.s - 3, st.x, hb), Track.ceiling(st.s - 6, st.x, hb));
      const upT = c0 < Infinity ? clamp(c0 - (st.h + PHYS.R) - 0.4, 0.6, 2.5) : 2.5;
      // only while the camera is still above that roof's underside (entering): once it has dropped below, nothing occludes
      // (photo mode's camera stands anywhere: _photoCam)
      const fT = cb < Infinity && st.alive && st.h + PHYS.R + Render.camUp > cb - 0.15 ? 0.92 : 0;
      if (snap) { Render.camUp = upT; if (F) F.fadeA = fT; }
      Render.camUp += (upT - Render.camUp) * (1 - Math.exp(-dt * 5));
      if (F) F.fadeA += (fT - F.fadeA) * (1 - Math.exp(-dt * 8)); if (!ph) { Render.fadeS0 = st.s - 11; Render.fadeS1 = st.s + 1.5; }
      if (st.grounded || snap) Render.lookH += (st.h - Render.lookH) * (snap ? 1 : 1 - Math.exp(-dt * 3));
    }
    // touch steering: partial sideways follow, eased; under a roof the camera stays inside the sphere's tube (pass BI)
    {
      const kT = Render.camMode === 'showcase' ? 1 : Render.camKT();
      Render.camK = snap ? kT : Render.camK + (kT - Render.camK) * (1 - Math.exp(-dt * 2.5));
      Render._tube = null;
      const r = Track.rowAt(st.s);
      if (kT < 1 && r && r.tubes && Track.ceiling(st.s, st.x, st.h + 2 * PHYS.R - 0.1) < Infinity) {
        const tb = r.tubes.find((t) => st.x >= t[0] && st.x <= t[1]);
        if (tb && tb[1] - tb[0] > 1) { const B = Render._tubeB || (Render._tubeB = [0, 0]); B[0] = tb[0] + 0.45; B[1] = tb[1] - 0.45; Render._tube = B; }
      }
    }
    Render._camera(st, view, ...at);
    if (A) {
      const C = Render.camPos, L = Render.camLook; Render.camPos = A.pos; Render.camLook = A.look; Render.camMode = 'follow';
      Render._camera(st, { dt, followDt: view.followDt, dead: view.dead, snap }, ...at); A.snap = false;
      Render.camPos = C; Render.camLook = L; Render.camMode = 'photo';
    }
  },
  // the camera of a run goes on for used seconds without a picture: on the way to another place of a replay
  chase(st, used, snap) { const m = Render.camMode; Render.camMode = 'follow'; Render._pose(st, { dt: 2 * SIM_DT, followDt: used, snap }, 2 * SIM_DT); Render.camMode = m; },
  _camera(st, view, bx, by, bz, fx, fy, fz, ux, uy, uz) {
    const C = Render.camPos, L = Render.camLook, dt = view.camDt != null ? view.camDt : view.fxDt != null ? view.fxDt : view.dt; // Customise over a paused run still moves the camera (pass AH); photo mode and a held replay move nothing else
    let tx, ty, tz, lx, ly, lz;
    if (Render.camMode === 'photo') { Render._photoCam(st, view, bx, by, bz); return; }
    if (Render.camMode === 'showcase') {
      Render.orbitA += dt * 0.35;
      const a = Render.orbitA, d = 4.2;
      const rx = Render._b[3], rz = Render._b[5];
      // orbit in the track's horizontal frame
      tx = bx + (-fx * Math.cos(a) * 0.4 + rx * Math.sin(a)) * d + ux * 1.4; ty = by + uy * 1.6 + 0.6; tz = bz + (-fz * Math.cos(a) * 0.4 + rz * Math.sin(a)) * d + uz * 1.4;
      tx += fx * 2.2; tz += fz * 2.2;
      lx = bx + fx * 1.2; ly = by; lz = bz + fz * 1.2;
    } else {
      const back = 6.4, up = Render.camUp;
      // look ahead along the track so curves are visible early (at the height the sphere rides at)
      // sideways the camera follows an anchor: the sphere itself, or part of the way while touch steers (Render.camK)
      const xa = Render.camK >= 0.999 && !Render._tube ? st.x : Render.camAnchor(st.x, Render.camK);
      // (snap 'ride': placed where it rides at this speed, as far behind as it trails then, not where it stands behind a sphere at rest)
      const v = view.snap === 'ride' && st.alive ? st.vs : 0, B = v ? Render._rb || (Render._rb = [0, 0, 0, 0, 0, 0, 0, 0, 0]) : null;
      const pa = xa === st.x && !v ? Render._p : Track.world(st.s - v * Render.followLag, xa, st.h + PHYS.R, Render._pa || (Render._pa = [0, 0, 0]), B); if (B) { fx = B[0]; fy = B[1]; fz = B[2]; ux = B[6]; uy = B[7]; uz = B[8]; }
      const ahead = Track.world(st.s + 14 - v * Render.aimLag, xa * 0.5, 0.4 + Render.lookH * 0.85, Render._ahead || (Render._ahead = [0, 0, 0]));
      if (st.alive || !view.dead) {
        tx = pa[0] - fx * back + ux * up; ty = pa[1] - fy * back + uy * up + 0.4; tz = pa[2] - fz * back + uz * up;
        lx = ahead[0]; ly = ahead[1]; lz = ahead[2];
      } else { // dead: hold position, watch the sphere
        tx = C[0]; ty = C[1]; tz = C[2]; lx = bx; ly = by; lz = bz;
      }
    }
    if (view.snap) { C[0] = tx; C[1] = ty; C[2] = tz; L[0] = lx; L[1] = ly; L[2] = lz; return; }
    // For a target moving at v, k = step / (lag + step) keeps the gap v * lag
    // even when one frame runs one physics tick and the next runs three.
    const step = Render.camMode === 'follow' && st.alive ? view.followDt : null;
    const k = step != null ? step / (Render.followLag + step) : 1 - Math.exp(-dt * (Render.camMode === 'showcase' ? 4 : 11));
    const kl = step != null ? step / (Render.aimLag + step) : 1 - Math.exp(-dt * 9);
    C[0] += (tx - C[0]) * k; C[1] += (ty - C[1]) * k; C[2] += (tz - C[2]) * k;
    L[0] += (lx - L[0]) * kl; L[1] += (ly - L[1]) * kl; L[2] += (lz - L[2]) * kl;
  },
  _updTrail(st, bx, by, bz, rx, ry, rz, dt, show) {
    const R = Render.R, O = Render.origin;
    const style = Render.trailStyle || 'ribbon';
    R.mesh.visible = show && style !== 'none';
    if (!R.mesh.visible) { R.n = 0; return; }
    // not while time is frozen (dt 0), or the trail collapses onto the sphere (pass Z)
    const N = R.N;
    // one point per 1/60 s of game time (the trail was 0.4 s long at 144 Hz and 1.9 s at 30 fps: pass CU a-P4-3); several
    // when a frame covers more than one, the newest at the sphere
    R.ptAcc = (R.ptAcc || 0) + Math.max(0, dt);
    let np = Math.floor(R.ptAcc * 60); R.ptAcc -= np / 60; np = Math.min(np, 4);
    if (R.n === 0) np = Math.max(np, 1);
    const hy = by - PHYS.R * 0.6;
    if (np === 0 && dt > 0) { R.pts[0] = bx; R.pts[1] = hy; R.pts[2] = bz; R.rights[0] = rx; R.rights[1] = ry; R.rights[2] = rz; } // between points the head follows the sphere
    // several points in one long frame are spread from the last head to the sphere, not stacked
    const hx0 = R.n ? R.pts[0] : bx, hy0 = R.n ? R.pts[1] : hy, hz0 = R.n ? R.pts[2] : bz;
    for (let m = 1; m <= np; m++) {
      const f = m / np;
      R.pts.copyWithin(3, 0, (N - 1) * 3); R.rights.copyWithin(3, 0, (N - 1) * 3);
      R.pts[0] = hx0 + (bx - hx0) * f; R.pts[1] = hy0 + (hy - hy0) * f; R.pts[2] = hz0 + (bz - hz0) * f; R.rights[0] = rx; R.rights[1] = ry; R.rights[2] = rz;
      R.n = Math.min(N, R.n + 1);
    }
    const pos = R.mesh.geometry.attributes.position.array;
    const TS = Render.trailShape || TRAIL_SHAPE_DEFAULT;
    const width = ({ smoke: 0.9, ribbon: 0.42, fire: 0.6, electric: 0.5, comet: 0.22, stardust: 0.25, rainbow: 0.45, pixel: 0.45, waves: 0.55, aurora: 0.75, standard: 0.4 }[style] || 0.4) * TS.width;
    const len = TS.length, taper = TS.taper;
    for (let i = 0; i < N; i++) {
      const j = Math.min(Math.round(i * len), R.n - 1); // a shorter trail samples a shorter stretch of history
      const t = 1 - i / (N - 1); // 1 at the sphere
      const w = width * (style === 'smoke' ? (1.6 - t) : (1 - taper + taper * t));
      const k = (N - 1 - i) * 2; // aT increases toward the sphere
      const px = R.pts[j * 3] - O[0], py = R.pts[j * 3 + 1] - O[1], pz = R.pts[j * 3 + 2] - O[2];
      const qx = R.rights[j * 3], qy = R.rights[j * 3 + 1], qz = R.rights[j * 3 + 2];
      pos[k * 3] = px - qx * w; pos[k * 3 + 1] = py - qy * w; pos[k * 3 + 2] = pz - qz * w;
      pos[k * 3 + 3] = px + qx * w; pos[k * 3 + 4] = py + qy * w; pos[k * 3 + 5] = pz + qz * w;
    }
    R.mesh.geometry.attributes.position.needsUpdate = true;
    Render.TU.fade.value = clamp(st.vs / 30, 0.3, 1) * TS.opacity;
    // particle trails
    R.acc += dt;
    const c = Render.colors;
    if (c && R.acc > 0.03) {
      R.acc = 0;
      if (style === 'comet') Render.emit(2, bx, by, bz, c.trail2, { spread: 1, up: 0.5, life: 0.5, size: 0.35, grav: 0 });
      else if (style === 'stardust') Render.emit(3, bx, by, bz, Math.random() < 0.5 ? c.trail : c.trail2, { spread: 2.5, up: 1.5, life: 0.9, size: 0.12, grav: 1, jit: 0.6 });
      else if (style === 'pixel') Render.emit(2, bx, by - 0.2, bz, c.trail, { spread: 1, up: 1, life: 0.6, size: 0.2, grav: 2 });
      else if (style === 'fire') Render.emit(2, bx, by, bz, c.trail2, { spread: 1.2, up: 2.5, life: 0.4, size: 0.25, grav: -3 });
      else if (style === 'electric' && Math.random() < 0.3) Render.emit(3, bx, by, bz, c.trail, { spread: 7, up: 4, life: 0.18, size: 0.1, grav: 0 });
      if (TS.sparkle > 0 && Math.random() < TS.sparkle) Render.emit(1, bx, by - 0.2, bz, Math.random() < 0.5 ? c.trail : c.trail2, { spread: 1.5, up: 1.2, life: 0.5, size: 0.14, grav: 1.5, jit: 0.4 });
    }
  },
  // world point for a track-space position (absolute coords)
  worldAt(s, x, h) { return Track.world(s, x, h, [0, 0, 0]); },
  // the picture on the screen. sharp (a picture for the player, 2.2.0): drawn once more at the screen's full resolution, up to
  // 3.2 million pixels. The quality settings stay well below that for speed: one saved on a phone was 624 px wide instead of 1170
  screenshot(sharp) {
    if (Render.lost) return null; // a lost graphics context would give a blank picture (pass CU a-P4-9)
    const r = Render.renderer, pr = r.getPixelRatio(), k = sharp ? Math.max(1, Math.min(3, Math.sqrt(3.2e6 / Math.max(1, Render.W * Render.H))) / pr) : 1;
    const cam = Render.camera, w = Render.barEl && cam.view && cam.view.enabled ? Object.assign({}, cam.view) : null; // (no controls in the picture: it is centred as ever)
    const size = (k) => { Render.px.value = k; r.setPixelRatio(pr * k); if (Render._post) Render._sizePost(); };
    try {
      if (k > 1) size(k); if (w) cam.clearViewOffset();
      Render._render(); return r.getContext().isContextLost() ? null : Render.canvas.toDataURL('image/png');
    } catch (e) { Log.err(e, 'screenshot'); return null; } finally { if (k > 1 || w) try { if (k > 1) size(1); if (w) cam.setViewOffset(w.fullWidth, w.fullHeight, w.offsetX, w.offsetY, w.width, w.height); Render._render(); } catch (e) { Log.err(e, 'screenshot'); } } // (the screen's own picture again at once: a new size empties the canvas)
  },
  // a run a moment before its end, w × h pixels, the sphere right of the middle with the way ahead of it, for a text on the left:
  // the results card (2.3.1). Main.trace knows where the sphere was, and that piece of the course is still there (BEHIND). It is
  // drawn beside the screen, whose picture stays as it is. A canvas, or null where that cannot be done
  // mid: the sphere in the middle and the way it is seen in the run, for the results' Screenshot
  moment(run, w, h, mid) {
    const T = run && run.tail, end = run && run.st; if (!T || !T.n || !Render.ok || Render.lost) return null;
    const r = Render.renderer, cam = Render.camera, R = Render.R, m = Math.min(T.n, T.N), at = (i) => ((T.n - m + i) % T.N) * 5, A = T.a;
    let k = m - 1, back = 0;
    if (!end.alive) { back = 0.45; if (end.cause === 'fall') { while (k > 0 && !A[at(k) + 4]) k--; back = 0.12; } } // (into the void: when it was last on the track)
    const t1 = A[at(k)] - back; while (k > 0 && A[at(k)] > t1) k--;
    const i = at(k), st = Object.assign({}, end, { t: A[i], s: A[i + 1], x: A[i + 2], h: A[i + 3], grounded: !!A[i + 4], alive: true, cause: null }), hit = end.hitObs, broken = hit && hit.broken;
    const keep = { pos: Render.camPos.slice(), look: Render.camLook.slice(), up: Render.camUp, lookH: Render.lookH, fadeA: Render.fadeA, camK: Render.camK, mode: Render.camMode, ghost: Render.ghost, photo: Object.assign({}, Render.photo), fov: cam.fov, asp: cam.aspect, view: cam.view && cam.view.enabled ? Object.assign({}, cam.view) : null, px: Render.px.value, flash: Render._flash, pts: R.pts.slice(), rights: R.rights.slice(), n: R.n, acc: R.ptAcc, bar: Render.barEl };
    const hide = [Render.P.points, Render.F.mesh, Render.streaks.mesh, ...Render.rings.map((q) => q.mesh)].map((q) => [q, q.visible]); // what flies about now is of the crash
    let rt = null, cv = null;
    try {
      if (hit) hit.broken = false;
      Render._flash = 0; Render.photoThin = 1; // (no lightning, and a roof in the way is not there at all: its rest would lie over the picture like a net)
      Render.camMode = 'photo'; Render.ghost = null; Render.barEl = null; Render._midFresh = true;
      Render.resetTrail(); const B = new Float64Array(9), p = [0, 0, 0];
      for (let j = Math.max(0, k - 120); j <= k; j++) { const a = at(j); if (j % 2 && j !== k) continue; Track.world(A[a + 1], A[a + 2], A[a + 3] + PHYS.R, p, B); Render._updTrail(st, p[0], p[1], p[2], B[3], B[4], B[5], 2 * SIM_DT, true); }
      Object.assign(Render.photoStart(st), { yaw: 0.45, pitch: 0.24, dist: 6.2 });
      Render.frame(st, { dt: 0, time: Main.time, trackT: st.t, snap: true }, () => {
        for (const [q] of hide) q.visible = false;
        rt = new THREE.WebGLRenderTarget(w, h, { samples: r.capabilities.isWebGL2 ? 4 : 0 });
        cam.aspect = w / h; if (mid) { cam.clearViewOffset(); cam.updateProjectionMatrix(); } else { cam.fov = 58; cam.setViewOffset(w, h, -w * 0.2, h * 0.03, w, h); }
        Render.px.value = h / Math.max(1, Render.H * r.getPixelRatio()); Render.moteU.scale.value = h * 0.6 / Render.px.value;
        if (Render._post) Render._sizePost({ w, h }); Render._render(rt);
        const px = new Uint8Array(w * h * 4); r.readRenderTargetPixels(rt, 0, 0, w, h, px); if (r.getContext().isContextLost()) return;
        cv = el('canvas', { width: w, height: h }); const g = cv.getContext('2d'), im = g.createImageData(w, h);
        for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); // (from the bottom up)
        for (let j = 3; j < im.data.length; j += 4) im.data[j] = 255;
        g.putImageData(im, 0, 0);
      });
    } catch (e) { Log.err(e, 'moment'); cv = null; }
    if (hit) hit.broken = broken; for (const [q, v] of hide) q.visible = v;
    try { r.setRenderTarget(null); if (rt) rt.dispose(); if (Render._post) Render._sizePost(); } catch (e) { Log.err(e, 'moment'); }
    Render.camPos.set(keep.pos); Render.camLook.set(keep.look); Render.camUp = keep.up; Render.lookH = keep.lookH; Render.fadeA = keep.fadeA; Render.camK = keep.camK; Render.camMode = keep.mode; Render.ghost = keep.ghost; Render.barEl = keep.bar; Object.assign(Render.photo, keep.photo); Render._flash = keep.flash; Render.photoThin = 0.92;
    R.pts.set(keep.pts); R.rights.set(keep.rights); R.n = keep.n; R.ptAcc = keep.acc; Render.px.value = keep.px; Render._midFresh = true; Render.dirty = true;
    cam.fov = keep.fov; cam.aspect = keep.asp; const v = keep.view; if (v) cam.setViewOffset(v.fullWidth, v.fullHeight, v.offsetX, v.offsetY, v.width, v.height); else cam.clearViewOffset(); cam.updateProjectionMatrix();
    return cv;
  },
};
