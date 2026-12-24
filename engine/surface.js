// surface.js: what things are made of. Everything is computed here, no image files: procedural noise -> a height map -> a normal map + a roughness map, put on any shape from three sides (so no UVs are needed).
// Also: light that soaks through the character (subsurface), a Fresnel rim in the lamp colours, ambient occlusion and the mirror in the floor. Nothing here is random between frames.
import * as THREE from 'three';
const N = 512, h2 = (x, y, s) => { const q = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return q - Math.floor(q); };
const noise = (u, v, f, s) => { const x = u * f, y = v * f, a = Math.floor(x), b = Math.floor(y), p = x - a, q = y - b, e = k => k * k * k * (k * (6 * k - 15) + 10), i = e(p), j = e(q), g = (m, n) => { const w = 6.2832 * h2((a + m) % f, (b + n) % f, s); return Math.cos(w) * (p - m) + Math.sin(w) * (q - n); }; return .5 + .72 * ((g(0, 0) * (1 - i) + g(1, 0) * i) * (1 - j) + (g(0, 1) * (1 - i) + g(1, 1) * i) * j); };   // gradient noise: no grid to see, repeats without a seam
const fbm = (u, v, f, s, n = 4) => { let a = 0, k = .5, t = 0; for (let i = 0; i < n; i++, f *= 2, k /= 2) { a += k * noise(u, v, f, s + i); t += k; } return a / t; };
const crack = (u, v, f, s) => 1 - Math.min(1, Math.abs(fbm(u, v, f, s, 4) - .5) * 38);   // thin lines where the noise crosses its middle
const KINDS = {   // height 0..1
  concrete: (u, v) => fbm(u, v, 5, 1, 5) - .55 * Math.max(0, noise(u, v, 34, 4) - .76) - .13 * crack(u, v, 3, 21) * Math.max(0, noise(u, v, 4, 30) * 3 - 1.1),   // soft plaster, small pits, a hairline crack here and there
  stone: (u, v) => fbm(u, v, 5, 2, 4),
  metal: (u, v) => .6 * noise(u, v, 4, 5) * .3 + .7 * (h2(Math.floor(v * N), 3, 5) * .6 + noise(u, v * 60 % 1, 6, 6) * .4),
  clay: (u, v) => .6 * fbm(u, v, 9, 3, 3) + .4 * noise(u, v, 48, 7),
  grain: (u, v) => .75 * noise(u, v, 72, 11) + .25 * noise(u, v, 144, 12),
};
const made = {}, tex = kind => made[kind] ??= (() => {   // r, g = slope (the normal map), b = height, a = roughness pattern (big soft patches)
  const H = new Float32Array(N * N), D = new Uint8Array(N * N * 4), f = KINDS[kind], b = x => Math.max(0, Math.min(255, Math.round(x * 255))); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) H[y * N + x] = f(x / N, y / N);
  let lo = 1e9, hi = -1e9; for (const q of H) { lo = Math.min(lo, q); hi = Math.max(hi, q); } const g = (x, y) => (H[((y + N) % N) * N + (x + N) % N] - lo) / (hi - lo);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = 4 * (y * N + x); D[i] = b(.5 + 2.5 * (g(x + 1, y) - g(x - 1, y))); D[i + 1] = b(.5 + 2.5 * (g(x, y + 1) - g(x, y - 1))); D[i + 2] = b(g(x, y)); D[i + 3] = b((fbm(x / N, y / N, 3, 60, 5) - .5) * 1.9 + .5); }
  const t = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; })();
// size = how many units one repeat of the pattern covers, bump = depth of the normal map, tint = how much the noise changes the colour, rough = how much it changes the shine
const SET = { concrete: { size: 760, bump: .8, tint: .6, rough: .22 }, stone: { size: 1100, bump: .3, tint: .5, rough: .25 }, metal: { size: 160, bump: .3, tint: .12, rough: .22 }, clay: { size: 170, bump: .24, tint: .1, rough: .16 }, grain: { size: 150, bump: .2, tint: .07, rough: .14 } };
export const lampUniforms = { lampA: { value: new THREE.Color() }, lampB: { value: new THREE.Color() } };
const mirrorU = { mirror: { value: null }, seed: { value: 0 } };
/** gives a material a surface: surface(material, 'clay', { size, bump, tint, rough, soak: light through it, mirror: true for the floor }) */
export function surface(m, kind, o = {}) {
  const q = { ...SET[kind], soak: 0, mirror: false, ...o }; m.userData.surface = kind; m.customProgramCacheKey = () => `surface${q.soak > 0}${q.mirror}`;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, lampUniforms, mirrorU, { sTex: { value: tex(kind) }, sSet: { value: new THREE.Vector4(1 / q.size, q.bump, q.tint, q.rough) }, soak: { value: q.soak } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 sP,sN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nsP=position;sN=normal;\n#ifdef USE_INSTANCING\nsP+=instanceMatrix[3].xyz*1.37;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 sP,sN;uniform sampler2D sTex,mirror;uniform vec4 sSet;uniform vec3 lampA,lampB;uniform mat3 normalMatrix;uniform float soak,seed;
float sHash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 sO=normalize(sN),sW=pow(abs(sO),vec3(4.));sW/=sW.x+sW.y+sW.z;vec3 sQ=sP*sSet.x;vec4 sX=texture2D(sTex,sQ.zy),sY=texture2D(sTex,sQ.xz),sZ=texture2D(sTex,sQ.xy),sM=sX*sW.x+sY*sW.y+sZ*sW.z;
float sPatch=texture2D(sTex,sQ.xy*.37+sQ.z*.21).a;diffuseColor.rgb*=1.+sSet.z*((sM.b-.5)*1.4+(sPatch-.5)*1.2);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+sSet.w*((sM.a-.5)*1.6+(.5-sM.b)),.06,1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{vec3 g=sW.x*vec3(0.,sX.g-.5,sX.r-.5)+sW.y*vec3(sY.r-.5,0.,sY.g-.5)+sW.z*vec3(sZ.r-.5,sZ.g-.5,0.);g*=2.*sSet.y;normal=normalize(normalMatrix*normalize(sO-(g-sO*dot(g,sO))));}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (q.soak > 0 ? `{vec3 n=normalize(vNormal),e=normalize(vViewPosition);float r=pow(1.-clamp(dot(n,e),0.,1.),2.6),l=dot(n,vec3(-.12,.74,.66)),b=exp(-pow((l-.02)/.3,2.));
totalEmissiveRadiance+=soak*(diffuseColor.rgb*vec3(1.,.42,.2)*(.34*b+.10*r)+(lampA*smoothstep(.1,-1.,n.x)+lampB*smoothstep(-.1,1.,n.x))*r*(.35+.65*diffuseColor.rgb)*.9);}` : '')   // the shadow edge glows warm (light inside the body), the outline takes the colour of the lamps
        + (q.mirror ? `{vec2 u=gl_FragCoord.xy/vec2(1080.,1920.);float w=smoothstep(.3,.6,sPatch),a=6.2832*sHash(gl_FragCoord.xy+seed*5.588),d=sqrt(sHash(gl_FragCoord.yx*1.7+seed*3.1)),k=mix(.012,.004,w);u+=(sM.rg-.5)*mix(.03,.012,w)+vec2(cos(a)*.35,sin(a))*d*k;u.x=1.-u.x;
float f=pow(1.-clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.),3.);totalEmissiveRadiance+=min(texture2D(mirror,clamp(u,.001,.999),mix(2.6,1.1,w)).rgb,vec3(2.))*mix(.35,.85,w)*(.55+.45*f)*smoothstep(-.01,.13,gl_FragCoord.y/1920.);}` : ''));   // dry patches blur the mirror more, and it fades towards the viewer
  };
  return m;
}
// ---------- the mirror: the scene seen from under the floor, drawn once per sample ----------
export function mirrorPass(R, scene, cam, floor) {
  const y = floor.position.y, rt = new THREE.WebGLRenderTarget(540, 960, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), c = new THREE.PerspectiveCamera(); c.matrixAutoUpdate = false; mirrorU.mirror.value = rt.texture;
  const flip = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * y, 0, 0, 1, 0, 0, 0, 0, 1), px = new THREE.Matrix4().makeScale(-1, 1, 1);
  return i => {   // the shadows drawn here are used again by the main picture of the same sample
    if (!floor.visible) return void (R.shadowMap.autoUpdate = true); mirrorU.seed.value = i; cam.updateMatrixWorld(); c.matrixWorld.multiplyMatrices(flip, cam.matrixWorld); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.matrixWorldAutoUpdate = false; c.projectionMatrix.multiplyMatrices(px, cam.projectionMatrix); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); floor.visible = false; R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = true; R.setRenderTarget(rt); R.render(scene, c); floor.visible = true; };
}
// ---------- ambient occlusion, read from the depth picture: gaps and contact points get darker. Different directions in every sample, so the average is smooth ----------
export const AO = `uniform sampler2D z;uniform float seed;
float Z(vec2 u){float d=texture2D(z,u).x;return 7000.*1000./(7000.-d*6000.);}
float ao(vec2 u){vec2 p=1./vec2(1080.,1920.);float c=Z(u);if(c>6500.)return 1.;float l=c-Z(u-vec2(p.x,0.)),r=Z(u+vec2(p.x,0.))-c,b=c-Z(u-vec2(0.,p.y)),t=Z(u+vec2(0.,p.y))-c;vec2 s=vec2(abs(l)<abs(r)?l:r,abs(b)<abs(t)?b:t);s=clamp(s,-3.,3.);
float a0=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy+seed*5.588,vec2(.06711056,.00583715)))),o=0.;for(int i=0;i<10;i++){float f=(float(i)+.5)/10.,a=a0+float(i)*2.39996,q=mix(4.,64.,f*f);vec2 d=vec2(cos(a),sin(a))*q;float e=c+dot(s,d)-Z(u+d*p);o+=smoothstep(.12*q+1.5,.9*q+4.,e)*(1.-smoothstep(90.,230.,e));}return 1.-o/10.;}`;
