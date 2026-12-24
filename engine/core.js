// core.js: the set, the chat box, the character rig, the caption and the blur. Units: 1 = 1 px of the 1080x1920 frame, origin in the middle. Scenes do not call this file directly: they use play.js.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { surface, lampUniforms, mirrorPass, AO } from './surface.js';
export { THREE, RoundedBoxGeometry, surface };
export const W = 1080, H = 1920, X = px => px - 540, Y = py => 960 - py;
export const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, pr = (t, a, b) => cl((t - a) / (b - a));
export const E = { io: k => k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, out: k => 1 - (1 - k) ** 3, out5: k => 1 - (1 - k) ** 5, in: k => k * k * k, lin: k => k, s: k => k * k * (3 - 2 * k), back: k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2 };
export const keys = (t, ks) => { if (t <= ks[0][0]) return ks[0][1]; for (let i = 1; i < ks.length; i++) if (t < ks[i][0]) return mix(ks[i - 1][1], ks[i][1], (ks[i][2] || E.io)(pr(t, ks[i - 1][0], ks[i][0]))); return ks.at(-1)[1]; };   // [[t, v, ease into it]]
export const ring = (t, t0, amp, f = 5, d = 9) => t < t0 ? 0 : amp * cl((t - t0) / .022) * Math.exp(-d * (t - t0)) * Math.cos(2 * Math.PI * f * (t - t0));   // a hit that rings out; full amp about one frame after the hit, so it never pops
export const rnd = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
export const hop = (t, t0, t1, a, b, h) => { const k = pr(t, t0, t1); return [mix(a[0], b[0], k), mix(a[1], b[1], k) + 4 * h * k * (1 - k)]; };        // ballistic: constant sideways speed, parabola up

export const canvas = document.getElementById('c'), ctx = canvas.getContext('2d'), gl = document.getElementById('g');
export const R = new THREE.WebGLRenderer({ canvas: gl, antialias: false, preserveDrawingBuffer: true }); R.setPixelRatio(1); R.setSize(W, H, false); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
export const scene = new THREE.Scene(); scene.background = new THREE.Color('#0b0c10'); { const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; R.localClippingEnabled = true; }
export const cam = new THREE.PerspectiveCamera(2 * Math.atan(960 / 4200) * 180 / Math.PI, W / H, 1000, 7000); cam.position.set(0, 330, 4187); cam.lookAt(0, 0, 0);
const key = new THREE.DirectionalLight('#fff4ea', 2.1); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -700, right: 700, top: 1100, bottom: -1100, near: 100, far: 4200 }); key.shadow.bias = -.0006; key.shadow.normalBias = 2;
scene.add(key, key.target, new THREE.HemisphereLight('#c9d2ff', '#1c1a26', .42));
// the studio: a wall of dark panels, a floor and two coloured lamps that graze it. mood(t) picks the colours, so the light can follow the words
const MOODS = [[-1, '#3f63ff', '#ff6a3d']]; export const mood = (t, a, b = a) => { MOODS.push([t, a, b]); MOODS.sort((p, q) => p[0] - q[0]); };
const lamp = (x, y, z, tx, ty) => { const l = new THREE.SpotLight('#fff', 1, 0, .85, .9, 0); l.position.set(x, y, z); l.target.position.set(tx, ty, -760); scene.add(l, l.target); return l; }, lampA = lamp(-900, -500, -120, 60, 420), lampB = lamp(950, 760, -160, -120, -380), rimA = new THREE.DirectionalLight('#fff', 1.5), rimB = new THREE.DirectionalLight('#fff', 1.2); rimA.position.set(-900, 260, -520); rimB.position.set(900, 420, -560); scene.add(rimA, rimB);
const fl = new THREE.Mesh(new THREE.PlaneGeometry(3200, 2600), surface(new THREE.MeshPhysicalMaterial({ color: '#0c0d11', roughness: .42, metalness: .2, envMapIntensity: .12 }), 'stone', { mirror: true }));
{ const n = 11, m = 17, w = 214, pw = new THREE.InstancedMesh(new RoundedBoxGeometry(w - 10, w - 10, 90, 3, 16), surface(new THREE.MeshPhysicalMaterial({ color: '#15171f', roughness: .66, metalness: .05, envMapIntensity: .12 }), 'concrete'), n * m), o = new THREE.Object3D(); for (let i = 0; i < n * m; i++) { const q = Math.sin(i * 91.7) * 4375.5, h = q - Math.floor(q); o.position.set((i % n - (n - 1) / 2) * w, (Math.floor(i / n) - (m - 1) / 2) * w, -860 + 62 * h); o.updateMatrix(); pw.setMatrixAt(i, o.matrix); } pw.receiveShadow = true; scene.add(pw);
  fl.rotation.x = -Math.PI / 2; fl.position.set(0, -700, 300); fl.receiveShadow = true; scene.add(fl); }
const cA = new THREE.Color(), cB = new THREE.Color(); export const lampColors = [cA, cB]; const cN = new THREE.Color(); export const LED = new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false });
export const lights = t => { let i = 0; while (i + 1 < MOODS.length && t >= MOODS[i + 1][0]) i++; const p = MOODS[Math.max(0, i - 1)], q = MOODS[i], k = cl((t - q[0]) / .22); cA.set(p[1]).lerp(cN.set(q[1]), k); cB.set(p[2]).lerp(cN.set(q[2]), k); const f = 1 + .06 * Math.sin(t * 2.3); lampA.color.copy(cA); lampB.color.copy(cB); lampA.intensity = 21 * f; lampB.intensity = 15 / f; lampA.target.position.x = 60 + 120 * Math.sin(t * .5); rimA.color.copy(cA).lerp(cN.set('#fff'), .25); rimB.color.copy(cB).lerp(cN.set('#fff'), .25); lampUniforms.lampA.value.copy(cA); lampUniforms.lampB.value.copy(cB); LED.color.copy(cA).multiplyScalar(2.2); };
const keyAt = (u, v) => key.position.set(-260 + 170 * u, 1500 + 120 * v, 1500 + 170 * v);

const solid = ({ surf, soak = 0, ...o }) => surface(new THREE.MeshPhysicalMaterial({ roughness: .5, clearcoat: .35, clearcoatRoughness: .2, envMapIntensity: .3, ...o }), surf || (o.metalness > .5 ? 'metal' : 'grain'), { soak });
export const mesh = (g, m, parent = scene, sh = true) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = sh; parent.add(o); return o; };
export const paint = (w, h, draw, k = 2) => { const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const x = c.getContext('2d'); x.scale(k, k); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; let last; t.redraw = s => { const id = JSON.stringify(s); if (id === last) return; last = id; x.clearRect(0, 0, w, h); draw(x, s); t.needsUpdate = true; }; return t; };
export const roundRect = (w, h, r) => { const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, 1.5 * Math.PI); return s; };
// a slab with a big corner radius and a small bevel; front face at z = 0, body behind it
export const slabGeo = (w, h, d, r, bev = 8) => new THREE.ExtrudeGeometry(roundRect(w - 2 * bev, h - 2 * bev, r - bev), { depth: d - 2 * bev, bevelSize: bev, bevelThickness: bev, bevelSegments: 5, curveSegments: 14 }).translate(0, 0, -(d - bev));
export const face = (w, h, tex, parent, z = .8) => { const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }), parent, false); m.position.z = z; return m; };

// ---------- the look: colours, body and box texts. A scene may bring its own look.json ----------
export const LOOK = { body: 'buddy', color: '#f5b942', placeholder: 'Ask anything', tabs: ['Write', 'Plan', 'Make'], active: 2, model: 'Your app' };
export const BODIES = { buddy };
export const dark = solid({ color: '#15110f', roughness: .22 });
// ---------- chat box ----------
export const BOX = { w: 930, h: 290, d: 190 };
const arrow = (x, cx, cy, r) => { x.beginPath(); x.moveTo(cx, cy + r); x.lineTo(cx, cy - r); x.moveTo(cx - r * .8, cy - r * .2); x.lineTo(cx, cy - r); x.lineTo(cx + r * .8, cy - r * .2); x.stroke(); };
export function chatBox(ui = {}) {
  const U = { ...LOOK, ...ui };
  const g = new THREE.Group(); scene.add(g); mesh(slabGeo(BOX.w, BOX.h, BOX.d, 46, 9), solid({ color: '#1d1e24', roughness: .42, envMapIntensity: .22 }), g);
  { const metal = solid({ color: '#9a9ca6', metalness: .9, roughness: .28 }), a = BOX.w / 2, b = BOX.h / 2; mesh(new RoundedBoxGeometry(BOX.w - 150, 7, 6, 2, 3), LED, g, false).position.set(0, -b + 15, 1); for (const x of [-1, 1]) for (const y of [-1, 1]) { const q = mesh(new THREE.CylinderGeometry(9, 9, 5, 24).rotateX(Math.PI / 2), metal, g); q.position.set(x * (a - 22), y * (b - 22), 1); mesh(new THREE.BoxGeometry(12, 2.4, 2), dark, g, false).position.set(x * (a - 22), y * (b - 22), 4); }
    for (const x of [-1, 1]) mesh(new RoundedBoxGeometry(150, 26, 120, 4, 10), solid({ color: '#17181c', roughness: .7 }), g).position.set(x * 300, -b - 10, -95); for (let i = 0; i < 9; i++) for (const x of [-1, 1]) mesh(new RoundedBoxGeometry(6, 64, 8, 2, 3), dark, g, false).position.set(x * (a + 1), 40 - 0, -30 - i * 14); }
  const tex = paint(BOX.w, BOX.h, (x, s) => {
    x.textBaseline = 'alphabetic'; x.lineCap = x.lineJoin = 'round';
    { const q = x.createLinearGradient(0, 0, 0, BOX.h); q.addColorStop(0, 'rgba(255,255,255,.05)'); q.addColorStop(.35, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(0,0,0,.18)'); x.fillStyle = q; x.beginPath(); x.roundRect(10, 10, BOX.w - 20, BOX.h - 20, 38); x.fill(); x.strokeStyle = 'rgba(255,255,255,.10)'; x.lineWidth = 2; x.stroke(); }
    if (s.wave) { x.fillStyle = U.color; s.wave.forEach((h, i) => { x.beginPath(); x.roundRect(48 + i * 17, 96 - h / 2, 9, h, 4.5); x.fill(); }); }
    else if (s.link) { x.font = '400 34px Inter'; x.fillStyle = '#c9c7c0'; x.fillText(s.link, 46, 78); x.font = '600 60px Inter'; x.fillStyle = '#f4f3ee'; x.fillText(s.text, 44, 154); }
    else { x.font = '500 58px Inter'; x.fillStyle = s.text ? '#f4f3ee' : '#8d8b84'; x.fillText(s.text || U.placeholder, 47, 114); }
    if (s.caret) { x.fillStyle = '#f4f3ee'; x.font = '500 58px Inter'; x.fillRect(s.text ? 52 + x.measureText(s.text).width : 46, 58, 4, 72); }
    x.strokeStyle = '#d5d3cc'; x.lineWidth = 4; x.beginPath(); x.moveTo(42, 224); x.lineTo(80, 224); x.moveTo(61, 205); x.lineTo(61, 243); x.stroke();
    
    x.font = '500 27px Inter'; let tx = 123; U.tabs.forEach((n, i) => { const w = x.measureText(n).width; if (i === U.active) { x.fillStyle = '#4a4a45'; x.beginPath(); x.roundRect(tx - 6, 194, w + 40, 60, 14); x.fill(); tx += 14; } x.fillStyle = i === U.active ? '#f4f3ee' : '#9b9992'; x.fillText(n, tx, 234); tx += w + 26; }); x.fillStyle = '#f4f3ee'; x.textAlign = 'right'; x.fillText(U.model, 758, 235); x.textAlign = 'left';
    x.strokeStyle = '#b9b7b0'; x.lineWidth = 3; x.beginPath(); x.moveTo(775, 220); x.lineTo(783, 229); x.lineTo(791, 220); x.stroke();
    x.fillStyle = s.hot ? U.color : '#63625e'; x.beginPath(); x.roundRect(812, 191, 66, 66, 16); x.fill(); x.strokeStyle = s.hot ? '#1c1b19' : '#fff'; x.lineWidth = 5; arrow(x, 845, 224, 15);
  }); face(BOX.w, BOX.h, tex, g);
  return { g, set(s) { tex.redraw(s); } };
}

// ---------- the character ----------
// unit rig: body 180x124x100 on 26 px legs, feet at y = 0. pose = {x, y, z, s, rx, ry, rz, sq (<0 flat, >0 tall), arm: [left, right] in radians (0 level, 1.2 up, -1.2 down), len, eyes: n|h|b|x, look}
// a body = { parts(rig, skin): draws torso and legs, arm: geometry, eye: open eye, ex: half the distance between the eyes, ey: eye height, ez: front of the face }
function buddy() {
  const white = solid({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: .5 });
  return { arm: new THREE.CapsuleGeometry(15, 30, 6, 14).rotateZ(Math.PI / 2).translate(12, 0, 0), eye: new THREE.SphereGeometry(13, 24, 16).scale(1, 1.25, .55), ex: 34, ey: 100, ez: 57, parts(rig, skin) {
    mesh(new RoundedBoxGeometry(172, 134, 112, 10, 54), skin, rig).position.y = 86; for (const x of [-38, 38]) mesh(new THREE.CapsuleGeometry(15, 20, 6, 14), skin, rig).position.set(x, 22, 4);
    const s = mesh(new THREE.CapsuleGeometry(4, 16, 4, 10), skin, rig); s.position.set(8, 160, 0); s.rotation.z = -.35; mesh(new THREE.SphereGeometry(11, 24, 18), solid({ color: '#fff6e0', emissive: '#ffdf9a', emissiveIntensity: 1.7 }), rig).position.set(13, 176, 0); mesh(new THREE.TorusGeometry(9, 3, 8, 20).rotateX(Math.PI / 2), solid({ color: '#8d9099', metalness: .9, roughness: .3 }), rig).position.set(5, 152, 0);
    const shoe = solid({ color: '#3b2b22', roughness: .35 }), pink = new THREE.MeshBasicMaterial({ color: '#ff7f6e', transparent: true, opacity: .5, depthWrite: false }); for (const x of [-38, 38]) { mesh(new THREE.SphereGeometry(21, 24, 16).scale(1, .62, 1.35), shoe, rig).position.set(x, 11, 12); mesh(new THREE.CircleGeometry(13, 24).scale(1.25, .8, 1), pink, rig, false).position.set(x * 1.5, 78, 55.5); }
  } };
}
const tube = p => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(a => new THREE.Vector3(a[0], a[1], 0)), false, 'catmullrom', .25), 20, 4.6, 8), gHappy = tube([[-14, -9], [-7, 5], [0, 10], [7, 5], [14, -9]]), gBlink = new RoundedBoxGeometry(24, 8, 10, 3, 3.8), gSqueeze = tube([[-9, 11], [8, 0], [-9, -11]]);
export function character(color = LOOK.color) {
  const B = BODIES[LOOK.body](), skin = solid({ color, roughness: .6, clearcoat: .22, clearcoatRoughness: .38, surf: 'clay', soak: 1 });
  const g = new THREE.Group(), pivot = new THREE.Group(), rig = new THREE.Group(); scene.add(g); g.add(pivot); pivot.add(rig); rig.position.y = -88; pivot.position.y = 88;
  B.parts(rig, skin);
  const arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * 86, 74, 6); rig.add(a); mesh(B.arm, skin, a); return a; });
  const eyes = Object.fromEntries([['n', B.eye], ['h', gHappy], ['b', gBlink], ['x', gSqueeze]].map(([k, q]) => [k, [-1, 1].map(s => { const m = mesh(q, dark, rig, false); m.position.set(s * B.ex, B.ey, B.ez); if (k === 'x' && s > 0) m.rotation.z = Math.PI; return m; })]));
  const glint = [-1, 1].map(q => { const m = mesh(new THREE.SphereGeometry(4, 12, 10), new THREE.MeshBasicMaterial({ color: '#fff' }), rig, false); return m; }), lip = mesh(new THREE.SphereGeometry(11, 24, 16).scale(1, 1, .35), dark, rig, false), tongue = mesh(new THREE.SphereGeometry(7, 20, 12).scale(1, .55, .3), new THREE.MeshBasicMaterial({ color: '#e8604f' }), rig, false), smile = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-13, 4], [-6, -3], [0, -5], [6, -3], [13, 4]].map(a => new THREE.Vector3(a[0], a[1], 0))), 16, 2.6, 8), dark, rig, false);
  return { g, pose(p) {
    g.visible = !!p; if (!p) return; const s = p.s ?? 1, sq = p.sq || 0, sy = 1 + sq, sx = 1 / Math.sqrt(Math.max(.25, sy)), v = p.sink || 0;
    g.position.set(p.x, p.y, p.z || 0); g.scale.set(s * sx, s * sy, s * Math.min(sx, 1.25)); pivot.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0); rig.position.y = -88 - v;
    const [l, r] = p.arm || [-.1, -.1], len = p.len || [1, 1]; arms[0].rotation.set(0, 0, Math.PI - l); arms[1].rotation.set(0, 0, r); arms.forEach((a, i) => { const q = i ? r : l, up = Math.max(0, Math.sin(q)), fw = p.fwd || 0, L = len[i] * (1 + .3 * up); a.scale.set(L, 1 / Math.sqrt(L), 1); a.position.set((i ? 1 : -1) * (86 - 26 * fw), 74 + 40 * up - 14 * fw, 6 + 52 * fw); });
    for (const k in eyes) eyes[k].forEach((m, i) => { m.visible = k === (p.eyes || 'n'); m.position.x = (i ? B.ex : -B.ex) + (p.look || 0); });
    const lk = p.look || 0, open = p.mouth || 0; glint.forEach((m, i) => { m.visible = (p.eyes || 'n') === 'n' && B.ex === 34; m.position.set((i ? B.ex : -B.ex) + lk + 4, B.ey + 6, B.ez + 8); }); const has = B.ex === 34; smile.visible = has && open < .12; lip.visible = tongue.visible = has && open >= .12; smile.position.set(lk * .8, 71, B.ez - .5); lip.position.set(lk * .8, 70, B.ez - .5); lip.scale.set(1.15 - .25 * open, .25 + .85 * open, 1); tongue.position.set(lk * .8, 70 - 5 * open, B.ez + 3); tongue.scale.set(1, open, 1);
  } };
}

// ---------- caption: words come in blurred, the word being said is bold, older words turn thin and grey, a key word gets a selection box ----------
const F = (w) => `${w} 71px Figtree`;
export function caption(t, groups) {
  let g = null; for (const q of groups) if (t >= q.w[0][0] && t < q.end) g = q; if (!g) return;
  const on = g.w.filter(w => t >= w[0]), cur = on.length - 1, sp = 17; ctx.save(); ctx.textBaseline = 'alphabetic';
  const it = on.map((w, i) => { const bold = w[2] || i === cur && (t < w[0] + .3 || i === g.w.length - 1); ctx.font = F(bold ? 700 : 400); return { s: w[1], bold, key: w[2], t0: w[0], w: ctx.measureText(w[1]).width }; });
  const pad = 14, tot = it.reduce((a, q) => a + q.w + (q.key ? pad * 2 - 8 : 0), 0) + sp * (it.length - 1); let x = 540 - tot / 2; const y = 384; { const q = ctx.createLinearGradient(0, 230, 0, 480); q.addColorStop(0, 'rgba(6,7,11,0)'); q.addColorStop(.35, 'rgba(6,7,11,.5)'); q.addColorStop(.65, 'rgba(6,7,11,.5)'); q.addColorStop(1, 'rgba(6,7,11,0)'); ctx.fillStyle = q; ctx.fillRect(0, 230, 1080, 250); }
  for (const q of it) {
    const k = E.out(pr(t, q.t0, q.t0 + .09)); if (q.key) x += pad - 4;
    if (q.key) { const b = E.out(pr(t, q.t0 + .1, q.t0 + .26)), x0 = x - pad, x1 = x + q.w + pad, y0 = 318, y1 = 402; ctx.fillStyle = `rgba(28,72,150,${.36 * b})`; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); ctx.strokeStyle = '#2d78e8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(mix(x0, x1, b), y0); ctx.moveTo(x1, y1); ctx.lineTo(mix(x1, x0, b), y1); if (b > .9) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); ctx.moveTo(x1, y0); ctx.lineTo(x1, y1); } ctx.stroke();
      if (t > q.t0 + .06) for (const [a, c] of [[x0, y0], [x1, y1]]) { ctx.beginPath(); ctx.arc(a, c, 9.5, 0, 7); ctx.fillStyle = '#2d78e8'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); } }
    ctx.filter = k < 1 ? `blur(${(1 - k) * 9}px)` : 'none'; ctx.globalAlpha = mix(.25, 1, k); ctx.font = F(q.bold ? 700 : 400); ctx.shadowColor = 'rgba(0,0,0,.75)'; ctx.shadowBlur = 16; ctx.fillStyle = q.bold ? '#fff' : '#a9abb5'; ctx.fillText(q.s, x, y + (1 - k) * 10); ctx.filter = 'none'; ctx.shadowBlur = 0; ctx.globalAlpha = 1; x += q.w + sp + (q.key ? pad - 4 : 0);
  } ctx.restore();
}

// ---------- one frame = N moments inside the shutter, averaged in linear light (motion blur, soft shadow and smooth edges in one go) ----------
const rt = o => new THREE.WebGLRenderTarget(W, H, o), rtS = rt({ type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) }), rtA = rt({ type: THREE.FloatType, depthBuffer: false }), qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); qs.add(quad); quad.frustumCulled = false;
const V = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', add = new THREE.ShaderMaterial({ uniforms: { m: { value: rtS.texture }, z: { value: rtS.depthTexture }, seed: { value: 0 }, k: { value: 1 } }, vertexShader: V, fragmentShader: 'varying vec2 v;uniform sampler2D m;uniform float k;' + AO + 'void main(){vec3 c=texture2D(m,v).rgb;gl_FragColor=vec4(c*k*mix(1.,pow(ao(v),1.7),.9),1.);}', blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, transparent: true });
const rtB = [0, 1].map(() => new THREE.WebGLRenderTarget(270, 480, { type: THREE.HalfFloatType, depthBuffer: false })), blurM = new THREE.ShaderMaterial({ uniforms: { m: { value: null }, d: { value: new THREE.Vector2() }, lo: { value: 0 } }, vertexShader: V, fragmentShader: 'varying vec2 v;uniform sampler2D m;uniform vec2 d;uniform float lo;void main(){vec3 c=vec3(0.);float s=0.;for(int i=-7;i<=7;i++){float w=exp(-float(i*i)/18.);vec3 q=min(texture2D(m,v+d*float(i)).rgb,vec3(4.));if(lo>0.)q*=smoothstep(lo,lo+.6,max(q.r,max(q.g,q.b)));c+=q*w;s+=w;}gl_FragColor=vec4(c/s,1.);}', depthTest: false });
const glow = () => { quad.material = blurM; const U = blurM.uniforms; let src = rtA.texture; for (const [k, r] of [[1, .95], [1.6, 0]]) for (const [i, x, y] of [[0, 1, 0], [1, 0, 1]]) { U.m.value = src; U.lo.value = i ? 0 : r; U.d.value.set(x * k / 270, y * k / 480); R.setRenderTarget(rtB[i]); R.render(qs, qc); src = rtB[i].texture; } };
const outM = new THREE.ShaderMaterial({ uniforms: { b: { value: rtB[1].texture }, m: { value: rtA.texture } }, vertexShader: V, fragmentShader: 'varying vec2 v;uniform sampler2D m,b;void main(){vec3 c=texture2D(m,v).rgb+.2*texture2D(b,v).rgb;vec2 p=v-.5;c*=1.-.55*smoothstep(.28,.78,length(p*vec2(.85,1.)));c=min(c,vec3(.75))+.25*(1.-exp(-max(c-.75,0.)/.25));c=clamp(c,0.,1.);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c=pow(c,vec3(1.05));c=mix(c,c*c*(3.-2.*c),.35);gl_FragColor=vec4(c*.96,1.);}', depthTest: false });
R.getContext().getExtension('EXT_float_blend');
const mirror = mirrorPass(R, scene, cam, fl);
export function shoot(t, n, update, shutter = .5 / 60) {
  R.autoClear = true; R.setRenderTarget(rtA); R.setClearColor(0, 1); R.clear();
  for (let i = 0; i < n; i++) {
    update(t + (i / n - .5) * shutter); const a = i * 2.39996, r = Math.sqrt((i + .5) / n); keyAt(Math.cos(a) * r, Math.sin(a) * r); cam.setViewOffset(W, H, rnd(i) - .5, rnd(i + 50) - .5, W, H);
    mirror(i); R.setRenderTarget(rtS); R.render(scene, cam); R.autoClear = false; quad.material = add; add.uniforms.k.value = 1 / n; add.uniforms.seed.value = i; R.setRenderTarget(rtA); R.render(qs, qc); R.autoClear = true;
  }
  glow(); quad.material = outM; R.setRenderTarget(null); R.render(qs, qc); ctx.drawImage(gl, 0, 0);
}
