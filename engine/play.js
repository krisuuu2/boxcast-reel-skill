// play.js: the choreography layer. Every move is timed by the moment it HITS, and that moment comes from the voiceover (at('word')), so a new voice re-times the whole reel.
// A thing never fades or pops: it comes through the box, from outside the frame or out of another thing, and it leaves the same way. qa() checks this without rendering.
import * as K from './core.js';
export * from './core.js';
const { THREE, scene, mesh, paint, face, slabGeo, RoundedBoxGeometry, BOX, X, Y, E, cl, mix, pr, ring, rnd } = K, PI = Math.PI;

// ---------- the clock: words of the voiceover ----------
let WORDS = [], BEATS = [], CAPS = []; const WIDE = [], CAPTION_LEAD = .10, norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
export const END = () => WORDS.at(-1).t1 + .75;
export function at(word, nth = 1, off = 0) { let n = 0; for (const w of WORDS) if (norm(w.w) === norm(word) && ++n === nth) return w.t0 + off; throw new Error(`at("${word}", ${nth}): the voiceover does not say that`); }
/** the clock of one beat (1 = the first): const b = beat(6); b('want'), b('say', 2), b('be', 1, .1). Easier than counting how often a word came before */
export const beat = k => (word, nth = 1, off = 0) => { const b = BEATS[k - 1]; let n = 0; for (let i = b.i0; i <= b.i1; i++) if (norm(WORDS[i].w) === norm(word) && ++n === nth) return WORDS[i].t0 + off; throw new Error(`beat ${k} does not say "${word}" (${nth})`); };
export async function load(dir) {
  const L = await fetch(`${dir}/look.json`); if (L.ok) { const { preset, ...own } = await L.json(); if (preset) await import(`./look-${preset}.js`); Object.assign(K.LOOK, own); } if (!K.BODIES[K.LOOK.body]) throw new Error(`look.json: unknown body "${K.LOOK.body}"`);
  const get = async f => (await fetch(`${dir}/${f}`)).json(); WORDS = await get('words.json'); BEATS = await get('beats.json'); CAPS = []; let i = 0;
  for (const b of BEATS) { b.i0 = i; for (const line of b.caption) { const w = line.split(' ').map(s => { const key = /^\*.*\*[.,!?]?$/.test(s), txt = s.replace(/\*/g, ''), W = WORDS[i++]; if (!W || norm(W.w) !== norm(txt)) throw new Error(`caption "${line}": expected "${W?.w}" from the voiceover, got "${txt}"`); return [W.t0 - CAPTION_LEAD, txt, key ? 1 : 0, W.t1]; }); CAPS.push({ w, end: 0 }); } b.i1 = i - 1; }
  if (i !== WORDS.length) throw new Error(`captions cover ${i} of ${WORDS.length} words`);
  CAPS.forEach((g, n) => { g.end = Math.min(g.w.at(-1)[3] + .6, CAPS[n + 1]?.w[0][0] ?? 1e9); });
  await Promise.all(['400 71px Figtree', '700 71px Figtree', '400 30px Inter', '500 30px Inter', '600 30px Inter', '700 30px Inter'].map(async f => { if (!(await document.fonts.load(f, 'Aa' + WORDS.map(w => w.w).join(''))).length) throw new Error('font not loaded: ' + f); }));
  K.ctx.font = '700 71px Figtree'; for (const b of BEATS) for (const l of b.caption) { const w = K.ctx.measureText(l.replace(/\*/g, '')).width; if (w > 940) WIDE.push(`caption line "${l}" is ${Math.round(w)} px wide (limit 940): break it`); }
}

// ---------- the ledger: what hit, when, by whom ----------
export const HITS = [], THINGS = [];
const hit = (t, kind, who, x = 0, mass = 1) => { HITS.push({ t, kind, who, x, mass }); };

// ---------- the box: the stage, the door and the scale ----------
export const WORLD = Object.assign(() => [0, 0], { id: 'world' });
export function stage(ui) {
  const b = K.chatBox(ui), moves = [[0, ui?.y ?? 1270]], texts = []; let sway = 1;
  const top = t => { const py = K.keys(t, moves) + HITS.reduce((a, h) => a + (h.on === 'box' ? 22 * h.mass * ring(t, h.t, 1, 5, 10) : 0), 0); return Y(py); };
  const S = {
    on: Object.assign(t => [0, top(t)], { id: 'box' }), top,
    move(t0, t1, py) { moves.push([t0, moves.at(-1)[1]], [t1, py, E.io]); return S; },
    type(t, text, cps = 45) { texts.push({ t, text, cps }); return S; }, clear(t) { texts.push({ t, text: '' }); return S; }, listen(t0, t1) { texts.push({ t: t0, wave: 1 }, { t: t1, text: '' }); return S; },
    draw(t) {
      b.g.position.set(0, top(t) - BOX.h / 2, 0); let rx = .025 * Math.sin(t * 1.7), ry = .045 * Math.sin(t * 1.3 + 1), rz = .005 * Math.sin(t * 2.1);
      for (const h of HITS) if (h.on === 'box') { const r = ring(t, h.t, h.mass, 4.5, 10); rx += .04 * r; ry += .05 * r * cl(h.x / 400, -1, 1); rz -= .014 * r * cl(h.x / 400, -1, 1); } b.g.rotation.set(rx, ry, rz);
      let s = null; for (const q of texts) if (t >= q.t) s = q; const said = s?.text ? s.text.slice(0, Math.floor((t - s.t) * s.cps) + 1) : '';
      b.set(s?.wave ? { wave: Array.from({ length: 44 }, (_, i) => Math.round(8 + 74 * Math.abs(Math.sin(t * 9 + i * .9) * Math.sin(i * .37 + t * 5)) * (.35 + .65 * loud(t)))), hot: 1 } : { text: said, hot: +!!said, caret: +((s?.text ? said.length < s.text.length : 1) && t % 1 < .55) });
    } };
  return S;
}
const loud = t => WORDS.some(w => t > w.t0 - .03 && t < w.t1 + .03) ? 1 : .25;

// ---------- anything that moves ----------
export class Mover {
  constructor(name, group, size, rest) {
    this.name = name; this.g = group; this.size = size; this.segs = []; this.rings = []; this.born = -1; this.gone = 1e9; this.last = { x: 0, y: 0, z: 0, s: 1, rx: 0, ry: 0, rz: 0, on: WORLD, ...rest }; this.rest = this.last; THINGS.push(this);
  }
  push(t0, t1, to, path) { const L = this.segs.at(-1); if (L && t0 < L.t1 - 1e-6) throw new Error(`${this.name}: the move at ${t0.toFixed(2)}-${t1.toFixed(2)} s starts before the one before it ends (${L.t1.toFixed(2)} s)`); const from = this.last; this.last = { ...from, ...to }; this.segs.push({ t0, t1, from, to: this.last, path }); return this; }
  /** land at `t` on a parabola. o: dur, h (height of the arc), spin (whole turns), mass, kind */
  hop(t, to, o = {}) {
    const { dur = .3, h = 150, spin = 0, mass = .5, kind = 'land' } = o; this.push(t - dur, t, to, { h, spin }); this.rings.push([t, -.34 * Math.min(1.2, .6 + mass)]); this.jump?.(t - dur, t); hit(t, kind, this.name, this.last.x, mass); HITS.at(-1).on = this.last.on.id; return this;
  }
  /** glide from t0 to t1 (camera-like, no weight): only for things that are carried or pushed */
  slide(t0, t1, to, ease = E.io) { return this.push(t0, t1, to, { ease }); }
  /** hit by something: rocks and rings, stays where it is */
  shake(t, amp = 1, kind = 'knock') { this.rings.push([t, -.1 * amp, amp]); hit(t, kind, this.name, this.last.x, .3 * amp); return this; }
  /** thrown away at `t`, ballistic, gone once outside the frame. z > 0 throws it at the viewer */
  toss(t, vx, vy, o = {}) { const { spin = .6, vz = 0, kind = 'throw', g = 5200 } = o; this.push(t, t + 3, {}, { toss: [vx, vy, vz, g, spin * 2 * PI] }); this.gone = t + 3; hit(t, kind, this.name, this.last.x, .3); return this; }
  /** dropped behind the box and out of the bottom of the frame */
  fall(t, o = {}) { return this.toss(t, 0, o.up ?? 500, { spin: o.spin ?? .06, vz: -500, kind: o.kind || 'fall', g: 7600 }); }
  /** pulled down through the top edge of the box, gone at `t` */
  sink(t, dur = .2) { if (this.last.on.id !== 'box') throw new Error(`${this.name}.sink: it must stand on the box first (hop(..., { on: box.on }))`); this.push(t - dur, t, { y: -this.size[1] * this.last.s * 1.3 - 40, z: -95 }, { ease: E.in }); this.gone = t; hit(t, 'swallow', this.name, this.last.x, .4); HITS.at(-1).on = 'box'; return this; }
  /** becomes visible at `t` out of another thing (say which: it is checked) */
  from(t, what) { this.born = t; this.out = what; return this; }
  pose(t) {
    let q = null; for (const s of this.segs) if (t >= s.t0) q = s; const w = (p, tt) => { const [ox, oy] = p.on(tt); return { ...p, x: p.x + ox, y: p.y + oy }; }; let P;
    if (!q) P = w(this.rest, t);
    else {
      const a = w(q.from, t), b = w(q.to, t), u = pr(t, q.t0, q.t1), o = q.path; P = {};
      if (o.toss) { const d = t - q.t0, [vx, vy, vz, g, sp] = o.toss; Object.assign(P, a, { x: a.x + vx * d, y: a.y + vy * d - g * d * d / 2, z: a.z + vz * d, rz: a.rz - Math.sign(vx || 1) * sp * d / .6, rx: a.rx + .5 * sp * d / .6 }); }
      else { const k = o.ease ? o.ease(u) : u, soft = o.ease ? k : E.s(u); for (const c of ['x', 'y', 'z']) P[c] = mix(a[c], b[c], k); for (const c of ['s', 'rx', 'ry', 'rz']) P[c] = mix(a[c], b[c], soft); if (o.h) P.y += 4 * o.h * u * (1 - u); if (o.spin) P.rz += 2 * PI * o.spin * (1 - E.s(u)) /* always lands the right way up */; if (o.flip) P.ry += o.flip * PI * (E.io(u) - (u >= .5 ? 1 : 0)); P.air = o.h ? Math.sin(PI * u) : 0; }
    }
    P.sq = (P.air || 0) * .12; P.rock = 0; for (const [h, a, r] of this.rings) { P.sq += ring(t, h, a, 5, 12); if (r) P.rock += ring(t, h, .07 * r, 4, 9); } P.on = t >= this.born && t < this.gone; return P;
  }
  /** the top edge, for standing on it */
  get top() { return this._top ??= Object.assign(t => { const p = this.pose(t); return [p.x, p.y + this.size[1] / 2 * p.s * (1 + p.sq)]; }, { id: this.name }); }
}

// ---------- props ----------
export class Prop extends Mover {
  constructor(name, group, size, rest, o = {}) { super(name, group, size, rest); this.float = o.float ?? 1; this.seed = THINGS.length; this.faces = []; this.state = o.state; this.tex = o.tex; }
  /** turns round its upright axis; the other side shows `state` from then on. The hit is the moment it slaps shut */
  flip(t, dur = .3, dir = 1) { this.push(t - dur, t, {}, { ease: E.lin, flip: dir }); this.rings.push([t, -.05, .5]); hit(t, 'flip', this.name, this.last.x, .3); return this; }
  draw(t) {
    const p = this.pose(t); this.g.visible = p.on && p.s > .004; if (!this.g.visible) return; if (this.tex) this.tex.redraw(this.state(t)); const f = this.float, d = this.seed;
    this.g.position.set(p.x, p.y + 5 * f * Math.sin(t * 1.6 + d), p.z); this.g.rotation.set(p.rx + p.rock + .02 * f * Math.sin(t * 1.4 + d), p.ry + .05 * f * Math.sin(t * 1.1 + 2 * d), p.rz + .4 * p.rock + .006 * f * Math.sin(t * 1.9 + d)); const y = 1 + p.sq * .5; this.g.scale.set(p.s / Math.sqrt(y), p.s * y, p.s);
  }
}
const mat = o => K.surface(new THREE.MeshPhysicalMaterial({ roughness: .45, clearcoat: .4, clearcoatRoughness: .3, envMapIntensity: .45, ...o }), o.metalness > .5 ? 'metal' : 'grain');
/** a slab with a drawn face. draw(ctx, state); state: t => plain object (redrawn only when it changes) */
export function card(name, { w, h, d = 34, r = 26, color = '#262624', glow = .25, draw: draw0 = () => { }, state = () => 0, float = 1, ...rest }) { const small = { px: 1e9 }, draw = (x, s) => { const F = x.fillText; x.fillText = (...a) => { small.px = Math.min(small.px, parseFloat(/([\d.]+)px/.exec(x.font)[1])); F.apply(x, a); }; try { draw0(x, s); } finally { delete x.fillText; } }, g = new THREE.Group(); scene.add(g); mesh(slabGeo(w, h, d, r, Math.min(8, r / 3)), mat({ color, emissive: color, emissiveIntensity: glow }), g); const tex = paint(w, h, draw); face(w, h, tex, g); return Object.assign(new Prop(name, g, [w, h], rest, { tex, state, float }), { small, color }); }
const mc = document.createElement('canvas').getContext('2d');
/** a word or number as an object */
export function chip(name, text, { size = 44, bg = '#e9e6dd', fg = '#1c1b19', pad = 26, weight = 600, ...rest } = {}) { mc.font = `${weight} ${size}px Inter`; const w = Math.ceil(mc.measureText(text).width) + 2 * pad, h = Math.round(size * 1.75); return card(name, { w, h, d: 30, r: Math.min(20, h / 3), color: bg, glow: .1, float: .8, draw: x => { x.font = `${weight} ${size}px Inter`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = fg; x.fillText(text, w / 2, h / 2 + size * .05); }, ...rest }); }
/** a keyboard key; down(t) in 0..1 lights it up */
export function keycap(name, label, { w = 66, h = 60, size = 30, down = () => 0, lit = '45,120,232', ...rest } = {}) { const p = card(name, { w, h, d: 60, r: 14, color: '#d9d6ce', glow: .05, float: 0, state: t => Math.round(down(t) * 4), draw: (x, s) => { if (s) { x.fillStyle = `rgba(${lit},${s / 4})`; x.beginPath(); x.roundRect(7, 7, w - 14, h - 14, 14); x.fill(); } x.font = `600 ${size}px Inter`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = s > 2 ? '#fff' : '#22211f'; x.fillText(label, w / 2, h / 2 + 2); }, ...rest }); return p; }
/** an empty dashed place: a promise that something will land here */
export const dashed = (x, a, b, w, h, r = 16, k = 1) => { x.save(); x.globalAlpha = k; x.setLineDash([14, 11]); x.lineWidth = 3.5; x.strokeStyle = '#8f8d86'; x.beginPath(); x.roundRect(a, b, w, h, r); x.stroke(); x.restore(); };
/** the human's hand: does only what the viewer does */
export function cursor(name, who = 'You', rest = {}) { const w = 190, h = 130; const g = new THREE.Group(); scene.add(g); const s = new THREE.Shape([[0, 0], [0, -62], [15, -48], [25, -70], [36, -65], [27, -44], [46, -43]].map(a => new THREE.Vector2(...a))); mesh(new THREE.ExtrudeGeometry(s, { depth: 8, bevelSize: 3, bevelThickness: 3, bevelSegments: 3 }), mat({ color: '#f4f2ec' }), g).rotation.z = .1; const t = paint(w, h, x => { x.fillStyle = '#f4f2ec'; x.beginPath(); x.roundRect(56, 66, 118, 54, 27); x.fill(); x.font = '600 30px Inter'; x.textAlign = 'center'; x.fillStyle = '#1c1b19'; x.fillText(who, 115, 104); }); t.redraw(1); const f = face(w, h, t, g, 6); f.position.set(w / 2, -h / 2, 8); return new Prop(name, g, [60, 70], { z: 90, ...rest }, { float: .3 }); }

// ---------- moving pictures: frames of a video as files, loaded just before the picture is drawn (render.mjs calls prepare) ----------
const FILMS = [], pics = new Map(), pic = u => { if (!pics.has(u)) { pics.set(u, fetch(u).then(r => { if (!r.ok) throw new Error('no picture ' + u); return r.blob(); }).then(b => createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none' }))); if (pics.size > 60) { const k = pics.keys().next().value; pics.get(k).then(b => b.close()); pics.delete(k); } } return pics.get(u); };
const film = pick => { const tex = new THREE.Texture(); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 8; const f = { tex, url: '', async load(t) { const u = pick(t); if (!u || u === f.url) return; tex.image = await pic(u); f.url = u; tex.needsUpdate = true; } }; FILMS.push(f); return f; };
window.prepare = t => Promise.all(FILMS.map(f => f.load(t)));
/** a card that plays a video. src: t => address of the frame to show at t, ratio = width / height of the frames */
export function movie(name, { w, h, src, ratio = 9 / 16, d = 30, r = 26, color = '#17181d', edge = 10, float = .6, focus = .5, ...rest }) { const p = card(name, { w, h, d, r, color, float, ...rest }), f = film(src), a = w - 2 * edge, b = h - 2 * edge, g = new THREE.ShapeGeometry(K.roundRect(a, b, Math.max(4, r - edge)), 12), P = g.attributes.position, U = g.attributes.uv, k = a / b / ratio, su = Math.min(1, k), sv = Math.min(1, 1 / k); for (let i = 0; i < P.count; i++) U.setXY(i, .5 + P.getX(i) / a * su, mix(sv / 2, 1 - sv / 2, focus) + P.getY(i) / b * sv); const m = mesh(g, new THREE.MeshBasicMaterial({ map: f.tex, toneMapped: false }), p.g, false); m.position.z = d / 2 + 1.2; return p; }
/** a real person, cut out, sitting behind the box as behind a desk. src: t => address of a square picture with a transparent background; head = where the hair starts (part of the height from the top).
    x, y, s as for every thing: y is the middle between hair and lower edge. What is under the top of the box is not drawn, so he comes up from behind the desk and goes down behind it */
export function presenter(name, box, { src, size = 1000, head = .2, ...rest }) {
  const g = new THREE.Group(), f = film(src), u = { map: { value: f.tex }, clip: { value: 0 }, a: { value: K.lampColors[0] }, b: { value: K.lampColors[1] } }, vs = 'varying vec2 v;varying float y;void main(){v=uv;vec4 w=modelMatrix*vec4(position,1.);y=w.y;gl_Position=projectionMatrix*viewMatrix*w;}', geo = new THREE.PlaneGeometry(size, size), up = size * head / 2; scene.add(g);
  const M = (fs, o) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: 'varying vec2 v;varying float y;uniform sampler2D map;uniform float clip;uniform vec3 a,b;float edge(){return smoothstep(1.,.93,v.x)*smoothstep(0.,.03,v.x)*smoothstep(clip-26.,clip+34.,y);}' + fs, transparent: true, depthWrite: false, ...o });
  const sh = mesh(geo, M('void main(){gl_FragColor=vec4(0.,0.,.01,.62*texture2D(map,v,5.).a*edge());}'), g, false); sh.position.set(34, up - 26, -150); sh.renderOrder = 1;
  const pl = mesh(geo, M('float A(vec2 d){return texture2D(map,v+d,2.5).a;}void main(){vec4 q=texture2D(map,v);float l=q.a*(1.-(A(vec2(-.005,.003))+A(vec2(-.012,.007))+A(vec2(-.022,.012))+A(vec2(-.036,.018)))*.25),r=q.a*(1.-(A(vec2(.005,.003))+A(vec2(.012,.007))+A(vec2(.022,.012))+A(vec2(.036,.018)))*.25);float m=max(q.r,max(q.g,q.b));l*=l*(.45+1.1*m);r*=r*(.45+1.1*m);vec3 c=q.rgb*mix(.86,1.1,smoothstep(.1,.75,v.y));c+=(a*l*1.7+b*r*1.35)*(.35+.65*q.rgb/(max(q.r,max(q.g,q.b))+.05));gl_FragColor=vec4(c,q.a*edge());}'), g, false); pl.position.y = up; pl.renderOrder = 2; const dp = mesh(geo, M('void main(){if(texture2D(map,v).a*edge()<.6)discard;gl_FragColor=vec4(0.);}', { colorWrite: false, depthWrite: true }), g, false); dp.position.y = up; dp.renderOrder = 3;
  const p = new Prop(name, g, [size * .86, size * (1 - head)], { z: -225, ...rest }, { float: .35 }), draw = p.draw.bind(p); p.person = true; p.draw = t => { u.clip.value = box.top(t) - 30; draw(t); }; return p;
}

// ---------- the actor ----------
// gesture: [default length, attack, release, f(k 0..1, t, side)] -> arm [l, r], len, eyes, look, rx, ry, rz, sq, fwd, dy
const G = {
  cheer: [.7, .1, .14, (k, t) => ({ arm: [1.15 + .2 * Math.sin(t * 30), 1.15 - .2 * Math.sin(t * 30)], len: 1.5, eyes: 'h', mouth: .9, dy: 16 * Math.abs(Math.sin(t * 11)) })],
  happy: [.6, .1, .1, () => ({ eyes: 'h' })], blink: [.09, .01, .01, () => ({ eyes: 'b' })],
  type: [1, .06, .06, (k, t) => ({ fwd: 1, arm: [-.7 + .75 * Math.sin(t * 38), -.7 - .75 * Math.sin(t * 38)], len: 1.35, rx: .16, sq: .03 * Math.sin(t * 38), look: 4 * Math.sin(t * 7) })],
  strain: [.6, .08, .08, (k, t) => ({ arm: [1.4, 1.4], len: 1.1, eyes: 'x', mouth: .3, sq: .1 + .02 * Math.sin(t * 60), rz: .025 * Math.sin(t * 40) })],
  press: [.8, .05, .1, (k, t) => ({ arm: [-1.1, -1.1], len: 1.15, sq: -.2 + .012 * Math.sin(t * 50), eyes: k < .25 ? 'x' : 'n' })],
  talk: [1, .07, .1, (k, t) => ({ sq: .1 * Math.sin(t * 24) * loud(t), arm: [.35 + .55 * Math.sin(t * 9), .35 + .55 * Math.sin(t * 9 + 2)], len: 1.3, rz: .07 * Math.sin(t * 7), look: 7 * Math.sin(t * 5), eyes: Math.sin(t * 5) > .35 ? 'h' : 'n', mouth: loud(t) * (.45 + .5 * Math.abs(Math.sin(t * 21))) })],
  look: [.7, .08, .08, (k, t, d) => ({ look: 13 * d, ry: .35 * d })], up: [.6, .09, .09, () => ({ rx: -.42, sq: .06, arm: [.25, .25] })],
  freeze: [.3, .02, .05, () => ({ arm: [.6, .6], len: 1.25, sq: .1, still: 1, mouth: .4 })],
  point: [.7, .09, .1, (k, t, d) => ({ arm: d < 0 ? [.55, -.3] : [-.3, .55], len: 1.6, look: 9 * d, rz: -.06 * d })],
  shrug: [.6, .1, .12, () => ({ arm: [.75, .75], len: 1.25, sq: -.05, rz: .07 })], no: [.6, .06, .08, (k, t) => ({ ry: .45 * Math.sin(k * PI * 5), eyes: 'b' })],
  duck: [.4, .06, .1, () => ({ sq: -.42, arm: [1.3, 1.3], eyes: 'x' })], push: [.35, .06, .12, (k, t, d) => ({ arm: d < 0 ? [.1, .3] : [.3, .1], len: 1.55, rz: -.16 * d, look: 9 * d })],
};
const COLORS = new Set(), rgb = c => { const q = new THREE.Color(c).getHex(THREE.SRGBColorSpace); return [q >> 16, q >> 8 & 255, q & 255]; };
export class Actor extends Mover {
  constructor(name, { color = K.LOOK.color, crowd = 0, ...rest } = {}) { const c = K.character(color); COLORS.add(color); super(name, c.g, [180, 150], { z: -60, s: 1.4, ...rest }); this.c = c; this.acts = []; this.id = THINGS.length; this.crowd = crowd; }
  jump(t0, t1) { this.acts.push({ t0: t0 - .09, t1: t0 + .02, a: .07, r: .02, f: () => ({ sq: -.36, arm: [-.5, -.5] }) }, { t0, t1, a: .03, r: .05, f: (k, t) => ({ arm: [.6 + .6 * Math.sin(t * 25 + this.id), .6 + .6 * Math.sin(t * 25 + this.id + 2)], len: 1.35 }) }); }
  /** act('cheer', t0, { dur, side }) */
  act(name, t0, { dur, side = 1 } = {}) { const g = G[name]; if (!g) throw new Error(`unknown gesture "${name}": ${Object.keys(G).join(', ')}`); this.acts.push({ t0, t1: t0 + (dur || g[0]), a: g[1], r: g[2], f: (k, t) => g[3](k, t, side), name }); return this; }
  /** wind up, then strike at `t`; side = where the blow goes */
  strike(t, side = 1, what = 'strike') { this.acts.push({ t0: t - .17, t1: t + .28, a: .06, r: .12, f: (k, u) => { const w = E.io(pr(u, t - .13, t)); return { rz: side * mix(.38, -.42, w), arm: side > 0 ? [-.2, mix(-1.1, .75, w)] : [mix(-1.1, .75, w), -.2], len: mix(.9, 1.75, w), eyes: w < .5 ? 'n' : 'x', sq: mix(-.12, .1, w) }; } }); hit(t, what, this.name, this.last.x, .4); return this; }
  /** both fists down at `t` */
  slam(t) { this.acts.push({ t0: t - .22, t1: t + .25, a: .07, r: .1, f: (k, u) => { const w = E.in(pr(u, t - .1, t)); return { arm: [mix(1.45, -1.2, w), mix(1.45, -1.2, w)], len: 1.5, fwd: w, rx: mix(-.22, .42, w), sq: mix(.24, -.16, w), eyes: 'x', dy: mix(26, 0, w) }; } }); hit(t, 'slam', this.name, this.last.x, 1); HITS.at(-1).on = this.last.on.id; return this; }
  draw(t) {
    const p = this.pose(t), i = this.id, st = { arm: [-.1, -.1], len: 1, rx: 0, ry: 0, rz: 0, sq: 0, fwd: 0, dy: 0, look: 0, mouth: 0 }; let eyes = 'n', still = 0; if (!p.on) return this.c.pose(null);
    for (const a of this.acts) { if (t < a.t0 || t >= a.t1) continue; const v = a.f(pr(t, a.t0, a.t1), t), e = E.s(cl((t - a.t0) / a.a)) * E.s(cl((a.t1 - t) / a.r)); for (const c in v) { if (c === 'arm') st.arm = st.arm.map((q, n) => mix(q, v.arm[n], e)); else if (c === 'eyes') eyes = v.eyes; else if (c === 'still') still = 1; else st[c] = mix(st[c], v[c], e); } }
    const bl = (t + i * .73) % (2.1 + .4 * (i % 3)); if (eyes === 'n' && bl < .09 && !still) eyes = 'b'; const id = still ? 0 : 1;
    this.c.pose({ x: p.x, y: p.y + st.dy * p.s, z: p.z, s: p.s, rx: p.rx + st.rx, ry: p.ry + st.ry + id * .07 * Math.sin(t * 1.3 + i), rz: p.rz + st.rz + id * .012 * Math.sin(t * 2.3 + i), sq: Math.max(-.65, p.sq + st.sq + id * .014 * Math.sin(t * 6 + i)), arm: st.arm, len: [st.len, st.len], fwd: st.fwd, look: st.look + id * 2.5 * Math.sin(t * .9 + i), eyes, mouth: st.mouth });
  }
  get top() { return this._top ??= Object.assign(t => { const p = this.pose(t); return [p.x, p.y + 150 * p.s * (1 + p.sq)]; }, { id: this.name }); }
}
/** a row of small ones on the edge of the box: the audience. come(t) pops them out of the box, wave(t) makes them jump one after another */
export function crowd(n, on, { s = .42, step = 88, color } = {}) {
  const list = Array.from({ length: n }, (_, i) => new Actor('small' + i, { on, s, z: -60, x: (i - (n - 1) / 2) * step, color, y: -170 }));
  return { list, come(t) { list.forEach((a, i) => { const h = t + .035 * Math.abs(i - (n - 1) / 2); a.from(h - .26, 'box'); a.hop(h, { y: 0 }, { dur: .26, h: 120, mass: .1, kind: i === (n >> 1) ? 'crowd' : 'step' }); }); return this; }, wave(t) { list.forEach((a, i) => a.hop(t + .16 + .028 * i, {}, { dur: .16, h: 34 + 20 * rnd(i), mass: .06, kind: i === 0 ? 'wave' : 'step' })); return this; } };
}

// ---------- grains: crumbs of a blow, and one thing turning into another ----------
const NG = 2600, gm = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, .3), mat({ roughness: .6 }), NG), O = new THREE.Object3D(), jobs = []; let used = 0; scene.add(gm); gm.frustumCulled = false; gm.castShadow = true;
const take = (n, cols) => { const i0 = used; used += n; if (used > NG) throw new Error('too many grains'); for (let i = i0; i < used; i++) gm.setColorAt(i, new THREE.Color(cols[i % cols.length])); return i0; };
/** crumbs flying up from [x, y] (function or fixed) at `t` */
export function crumbs(t, x, y, { n = 40, spread = 300, up = 520, colors = ['#f2f1ec', '#8f8d86', K.LOOK.color] } = {}) { const i0 = take(n, colors); jobs.push(u => { for (let i = i0; i < i0 + n; i++) { const a = rnd(i), b = rnd(i + 911), c = rnd(i + 577), d = u - t, life = .35 + .35 * b, s = d > 0 && d < life ? (6 + 9 * c * c) * (1 - (d / life) ** 3) : 0; O.position.set(x + (a - .5) * spread * (.5 + 3 * d), y + (120 + up * b) * d - 1700 * d * d, 20 + 260 * c * d); put(i, s, a * 9 + d * 9, b * 9 + d * 7); } }); }
/** points of a shape for morph(): rect, ball, or the pixels of a text */
export const points = { rect: (x, y, w, h) => (i, n) => { const c = Math.ceil(Math.sqrt(n * w / h)), r = Math.ceil(n / c); return [x + ((i % c + .5) / c - .5) * w, y - ((Math.floor(i / c) + .5) / r - .5) * h, 0]; }, ball: (x, y, R) => (i, n) => { const k = 1 - 2 * (i + .5) / n, a = i * 2.39996, r = Math.sqrt(1 - k * k); return [x + R * r * Math.cos(a), y + R * k, R * r * Math.sin(a)]; } };
/** the thing at shape A breaks into grains at t0, they swirl and are shape B at t1 */
export function morph(t0, t1, A, B, { n = 1500, size = 13, colors = ['#dcdad4', '#9d9b94', K.LOOK.color] } = {}) { const i0 = take(n, colors); hit(t0, 'burst', 'grains', 0, .4); hit(t1, 'form', 'grains', 0, .6); jobs.push(u => { const on = u >= t0 && u < t1; for (let i = i0; i < i0 + n; i++) { const j = i - i0; if (!on) { put(i, 0, 0, 0); continue; } const a = A(j, n), b = B(j, n), dl = .25 * rnd(i), k = cl((pr(u, t0, t1) - dl) / (1 - .25)), e = E.io(k), w = Math.sin(PI * k), an = 6.28 * rnd(i + 31); O.position.set(mix(a[0], b[0], e) + w * 240 * Math.cos(an + 2 * k), mix(a[1], b[1], e) + w * 240 * Math.sin(an + 2 * k), mix(a[2], b[2], e) + 60 + w * 200 * (rnd(i + 7) - .3)); put(i, size * (.75 + .5 * rnd(i + 3)), an + 5 * k, 4 * k); } }); }
const put = (i, s, rx, ry) => { O.scale.setScalar(Math.max(s, .001)); O.rotation.set(rx, ry, 0); O.updateMatrix(); gm.setMatrixAt(i, O.matrix); };

// ---------- run and check ----------
export function run(box, total) {
  for (let i = used; i < NG; i++) { O.position.set(0, 0, -9000); put(i, 0, 0, 0); }
  const update = t => { K.lights(t); box.draw(t); for (const m of THINGS) m.draw(t); jobs.forEach(j => j(t)); gm.instanceMatrix.needsUpdate = true; };
  window.frame = (t, n) => { K.shoot(t, n, update); K.caption(t, CAPS); }; window.total = total; window.qa = () => check(box, total); window.hits = HITS.map(({ t, kind, who, mass, x }) => ({ t, kind, who, mass, x: Math.round(x || 0) })).sort((a, b) => a.t - b.t); window.ready = 'ready ' + total.toFixed(2);
}
// `long` = rules for a whole reel (10 s and more). sameSet, big and the pace come from measuring the reference: do not loosen them to get a scene through
const LIMIT = { hitError: .07, quiet: 1.25, captionCross: .2, sameKind: .4, sameSet: 4, big: .24, bigEvery: 8, kinds: 6, gestures: 5, pace: [2.6, 4.4], perSecond: 2, beat: 3.2, text: 24, long: 10, hidden: .6, cut: .5, captionBeat: .4 };
function check(box, total) {
  const bad = [], note = [], dt = 1 / 60, main = HITS.filter(h => h.kind !== 'step').sort((a, b) => a.t - b.t), f = t => t.toFixed(2);
  // 1. every phrase has a physical action that lands on its word
  for (const b of BEATS) {
    const say = b.caption.join(' ').replace(/\*/g, ''); if (!b.does || !b.hit || Array.isArray(b.hit) || typeof b.hit !== 'object') { bad.push(`beat "${say}": needs "does" (who does what to which thing) and "hit": { "word": "name of the thing that hits on it" }`); continue; }
    for (const [w, who] of Object.entries(b.hit)) {
      const [word, nth = 1] = w.split('#'), q = WORDS.filter((q, i) => i >= b.i0 && i <= b.i1 && norm(q.w) === norm(word))[nth - 1]; if (!q) { bad.push(`beat "${say}": the hit word "${w}" is not in it`); continue; } if (!THINGS.some(m => m.name === who) && who !== 'grains') { bad.push(`beat "${say}": there is no "${who}" in the scene`); continue; }
      const d = HITS.filter(h => h.who === who).map(h => h.t - q.t0).sort((p, r) => Math.abs(p) - Math.abs(r))[0]; if (d === undefined || Math.abs(d) > LIMIT.hitError) bad.push(`"${w}" (${f(q.t0)} s): ${who} does not hit within ${LIMIT.hitError} s (nearest ${d === undefined ? 'never' : f(d) + ' s'})`);
    }
    if (!b.caption.some(l => l.includes('*'))) bad.push(`beat "${say}": mark one key word with *stars*`); if (!b.verb && !b.number) bad.push(`beat "${say}": name the "verb" or "number" that is acted`);
    const len = WORDS[b.i1].t1 - WORDS[b.i0].t0; if (len > LIMIT.beat) bad.push(`beat "${say}" lasts ${f(len)} s: split it (limit ${LIMIT.beat} s)`); if (b.does && norm(b.does).includes(norm(say))) bad.push(`beat "${say}": "does" repeats the words. Say what the body does`);
  }
  bad.push(...WIDE); const pace = WORDS.length / (WORDS.at(-1).t1 - WORDS[0].t0); if (pace < LIMIT.pace[0] || pace > LIMIT.pace[1]) bad.push(`the voice says ${pace.toFixed(1)} words a second: record it at ${LIMIT.pace.join(' to ')}`);
  // 2. no empty stretch
  let p = 0; for (const h of [...main, { t: total }]) { if (h.t - p > LIMIT.quiet) bad.push(`nothing hits between ${f(p)} and ${f(h.t)} s`); p = Math.max(p, h.t); }
  // 3. one kind of action must not carry the reel
  const kinds = {}; main.forEach(h => kinds[h.kind] = (kinds[h.kind] || 0) + 1); for (const k in kinds) if (kinds[k] / main.length > LIMIT.sameKind) bad.push(`"${k}" is ${Math.round(100 * kinds[k] / main.length)} % of all hits: use other moves`);
  if (total >= LIMIT.long) {
    const nk = Object.keys(kinds).length, acts = new Set(THINGS.flatMap(m => (m.acts || []).map(a => a.name)).filter(Boolean)); if (nk < LIMIT.kinds) bad.push(`only ${nk} kinds of move, ${LIMIT.kinds} are needed`); if (acts.size < LIMIT.gestures) bad.push(`only ${acts.size} different gestures, ${LIMIT.gestures} are needed`); if (main.length / total < LIMIT.perSecond) bad.push(`${(main.length / total).toFixed(1)} hits a second, ${LIMIT.perSecond} are needed`);
    const pl = BEATS.findIndex(b => b.plants), pa = BEATS.findIndex(b => b.pays); if (pl < 0 || pa < 0 || BEATS[pl].plants !== BEATS[pa].pays) bad.push('no promise: one early beat needs "plants": "the empty place", a later one "pays": with the same words'); else if (WORDS[BEATS[pa].i0].t0 - WORDS[BEATS[pl].i0].t0 < .25 * total) bad.push('the promise is paid too soon: leave at least a quarter of the reel between "plants" and "pays"');
    // the set must keep changing: the same big thing in the same place and size, and how long nothing on screen is big
    let last = 0; const FR = 1080 * 1920, hold = new Map(), worst = {}; for (let t = 0; t < total; t += .05) { const grp = {}; for (const m of THINGS) { const q = m.pose(t), sh = q.on && Math.abs(q.x) < 560 && Math.abs(q.y) < 980 ? m.size[0] * m.size[1] * q.s * q.s / FR : 0, h0 = hold.get(m); if (sh) { const k = m.name.replace(/\d+$/, ''); grp[k] = (grp[k] || 0) + sh; } if (sh < .12) { hold.delete(m); continue; } const flips = m.segs.filter(s => s.path?.flip && s.t1 <= t).length; if (!h0 || Math.hypot(q.x - h0.x, q.y - h0.y) > 60 || Math.max(q.s / h0.s, h0.s / q.s) > 1.15 || flips !== h0.flips) hold.set(m, { x: q.x, y: q.y, s: q.s, flips, t }); else worst[m.name] = Math.max(worst[m.name] || 0, t - h0.t); }
      if (Math.max(0, ...Object.values(grp)) >= LIMIT.big) last = t; else if (t - last > LIMIT.bigEvery) { bad.push(`nothing big on screen from ${f(last)} s for ${LIMIT.bigEvery} s: let one thing or one group fill ${100 * LIMIT.big} % of the frame`); last = t; } }
    for (const n in worst) if (worst[n] > LIMIT.sameSet) bad.push(`${n} stays in the same place and size for ${f(worst[n])} s (limit ${LIMIT.sameSet} s): move it, change its size, flip it or replace it`);
  }
  for (const m of THINGS) if (m.tex) for (let t = 0; t < total; t += .1) m.tex.redraw(m.state(t));
  for (const m of THINGS) { if (m.small && m.small.px * Math.max(...[m.rest, ...m.segs.map(s => s.to)].map(p => p.s)) < LIMIT.text) bad.push(`${m.name} has text of ${Math.round(m.small.px * Math.max(...[m.rest, ...m.segs.map(s => s.to)].map(p => p.s)))} px: at least ${LIMIT.text} px, or it cannot be read on a phone`); if (m.color) for (const c of COLORS) { const a = rgb(m.color), b = rgb(c); if (Math.hypot(...a.map((v, i) => v - b[i])) < 70) bad.push(`${m.name} has nearly the colour of the character: only the character may have it`); } }
  // 4. nothing pops: no one-frame jumps, no appearing or vanishing in the open; 5. nothing sits on the caption
  const cross = {}; for (const m of THINGS) {
    let a = null, v1 = 0, v0 = 0, seen = false; for (let t = 0; t < total; t += dt) {
      const q = m.pose(t); q.on = q.on && q.s > .004; const half = m.size[1] / 2 * q.s, wide = m.size[0] / 2 * q.s, cy = m instanceof Actor ? q.y + 75 * q.s : q.y, out = Math.abs(q.x) - wide > 540 || cy - half > 960 || cy + half < -960 || q.z > 3000, inside = cy + half * .6 < box.top(t) + 12 && q.z <= 0 && Math.abs(q.x) < BOX.w / 2 + 20;
      if (q.on && !seen && t > dt && !out && !inside && !m.out && q.s > .1) bad.push(`${m.name} appears in the open at ${f(t)} s: bring it through the box, from outside, or name its source with from()`);
      if (!q.on && a?.on && !a.out && !a.inside && !m.into && a.s > .1) bad.push(`${m.name} vanishes in the open at ${f(t)} s`);
      if (q.on && a?.on) { const v = Math.hypot(q.x - a.x, q.y - a.y); if (v0 > 70 && v0 > 3.5 * v && v0 > 3.5 * v1) bad.push(`${m.name} jumps ${Math.round(v0)} px in one frame at ${f(t - dt)} s`); v1 = v0; v0 = v; } else v0 = v1 = 0;
      if (q.on && !out && !m.behind) { const g = CAPS.find(c => t >= c.w[0][0] && t < c.end); if (g && cy + half > Y(400) && cy - half < Y(320) && Math.abs(q.x) - wide < 300) cross[m.name] = (cross[m.name] || 0) + dt; }
      seen = seen || q.on; a = { ...q, out, inside };
    }
  }
  for (const g of CAPS) { let s = 0; for (let t = g.w[0][0]; t < Math.min(g.end, total); t += dt) if (THINGS.some(m => { if (m.behind) return false; const q = m.pose(t), h = m.size[1] / 2 * q.s, cy = m instanceof Actor ? q.y + 75 * q.s : q.y; return q.on && q.s > .004 && cy + h > Y(400) && cy - h < Y(320) && Math.abs(q.x) - m.size[0] / 2 * q.s < 300; })) s += dt; if (s > LIMIT.captionBeat) bad.push(`things keep crossing the caption "${g.w.map(w => w[1]).join(' ')}" for ${f(s)} s together (limit ${LIMIT.captionBeat} s): let fewer fall through it, or let them come from the sides`); }
  // the main character can be seen: not behind a thing, not cut off by the frame
  const lead = THINGS.find(m => m instanceof Actor && m.name === 'hero') || THINGS.find(m => m instanceof Actor); if (lead) { let hid = 0, cut = 0; const by = {}, tell = (n, t, what) => bad.push(`${lead.name} ${what} for ${f(n)} s until ${f(t)} s`); for (let t = 0; t <= total + dt; t += dt) { const p = t < total ? lead.pose(t) : { on: false }, S = p.s; let h = false, c = false; if (p.on && S > .3) {
      c = Math.abs(p.x) + 105 * S > 545 && Math.abs(p.x) - 90 * S < 540; const front = THINGS.filter(m => m !== lead).map(m => [m, m.pose(t)]).filter(([, q]) => q.on && q.s > .004 && q.z > p.z); let n = 0; for (let i = 0; i < 25; i++) { const x = p.x + ((i % 5) - 2) * 38 * S, y = p.y + (15 + 30 * Math.floor(i / 5)) * S, m = front.find(([m, q]) => { const cy = m instanceof Actor ? q.y + 75 * q.s : q.y, a = -q.rz, dx = x - q.x, dy = y - cy; return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) < m.size[0] / 2 * q.s && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) < m.size[1] / 2 * q.s; }); if (m) { n++; by[m[0].name] = 1; } } h = n > 14; }
      if (h) hid += dt; else { if (hid > LIMIT.hidden) tell(hid, t, 'is mostly hidden behind other things'); hid = 0; } if (c) cut += dt; else { if (cut > LIMIT.cut) tell(cut, t, 'is cut off by the edge of the frame'); cut = 0; } } }
  for (const n in cross) if (cross[n] > LIMIT.captionCross) bad.push(`${n} covers the caption for ${f(cross[n])} s`);
  return { bad: [...new Set(bad)], note, stats: { seconds: +total.toFixed(2), hits: main.length, 'hits per s': +(main.length / total).toFixed(2), kinds } };
}
