// Grass, flowers and pebbles around the player. Nothing is stored per blade: every tile is the same handful of
// shapes drawn a thousand times, and the graphics card works out where each one stands from its number.
import * as THREE from '../../lib/three.module.min.js';
import { ground, isleAt, tint, roadAt, ROAD, noise, smooth } from './land.js';
import { FAINT } from '../mirror.js';

const N = 64, C = 6, M = 128, G = 3, BLOCK = 12, B = N * C / BLOCK; // ground heights every 6 m, colour every 3 m, both wrapping round every 384 m
export const FIELD = { // kind: [tile size, reach, spacing]
  high: { near: [12, 27, .3], far: [24, 88, .75], bloom: [24, 62, 1.35], stone: [24, 44, 1.2] },
  medium: { near: [12, 15, .4], far: [24, 54, 1], bloom: [24, 42, 2], stone: [24, 28, 1.6] },
  low: { far: [24, 28, 1.1], bloom: [24, 26, 2.6] }
};
// how much grass each land has, how tall it stands, how many flowers
const LUSH = { ghat: [.62, .8, .5], desert: [.14, .55, .05], snow: [.6, .7, .8], tea: [.8, .75, .4], farm: [.72, .8, .7], city: [.4, .6, .3], south: [.55, .75, .4], backwater: [1, 1.05, .8], jungle: [.95, 1.15, .5], coast: [.6, .9, .6], boulder: [.5, .7, .3], salt: [0, .5, 0] };
const PETAL = { ghat: [0xffa51f, 0xffffff, 0xff5a3a], desert: [0xe85d9a, 0xffd23a, 0xffffff], snow: [0x7f6fe8, 0xffffff, 0xffd84a], tea: [0xffffff, 0xffe27a, 0xb07fe0], farm: [0xffd21a, 0xffd21a, 0xe0453a], city: [0xff8ab0, 0xffffff, 0xffc23a], south: [0xff7a1c, 0xffd21a, 0xff4f8a], backwater: [0xff5f9a, 0xffffff, 0xffb02a], jungle: [0xff5a2a, 0xffc22a, 0xc86fe0], coast: [0xff4f9a, 0xffffff, 0xffa02a], boulder: [0xffa02a, 0xffffff, 0xe85d9a], salt: [0xffffff, 0xffffff, 0xffffff], sea: [0xffffff, 0xffffff, 0xffffff] };

const shape = (p, i) => { const g = new THREE.InstancedBufferGeometry(), n = new Float32Array(p.length); for (let k = 1; k < n.length; k += 3) n[k] = 1; g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.length).fill(1), 3)); g.setIndex(i); return g; };
const SHAPES = {
  near() { const p = [], i = []; for (let b = 0; b < 7; b++) { const o = p.length / 3; p.push(-1, 0, b, 1, 0, b, -.8, .5, b, .8, .5, b, 0, 1, b); i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); } return shape(p, i); },
  far() { const p = [], i = []; for (let b = 0; b < 5; b++) { const o = p.length / 3; p.push(-1, 0, b, 1, 0, b, 0, 1, b); i.push(o, o + 1, o + 2); } return shape(p, i); },
  bloom() { const p = [], i = []; p.push(-.05, 0, 0, .05, 0, 0, 0, 1, 0); i.push(0, 1, 2); for (let b = 0; b < 5; b++) { const a = b / 5 * 6.283, q = .5, o = p.length / 3; p.push(0, 1, 1, Math.cos(a - q), 1, 1 + Math.sin(a - q), Math.cos(a + q), 1, 1 + Math.sin(a + q)); i.push(o, o + 2, o + 1); } return shape(p, i); },
  stone() { const g = new THREE.IcosahedronGeometry(1, 0), p = [...g.attributes.position.array], i = []; for (let k = 0; k < p.length / 3; k++) i.push(k); const s = shape(p, i); s.setAttribute('normal', g.attributes.normal.clone()); return s; }
};
const HEAD = `#include <common>
uniform sampler2D hT;uniform sampler2D kT;uniform float gT,stp,num,reach,inner,tall,rich;uniform vec3 me,p0,p1,p2;varying float vH;
float hh(ivec2 c){return texelFetch(hT,c&63,0).r;}
float gy(vec2 p){vec2 g=p/6.,f=fract(g);ivec2 i=ivec2(floor(g));float a=hh(i),b=hh(i+ivec2(1,0)),c=hh(i+ivec2(0,1)),d=hh(i+1);return f.x+f.y<1.?a+(b-a)*f.x+(c-a)*f.y:d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);}
vec4 r4(ivec2 c){uvec3 v=uvec3(uint(c.x&65535),uint(c.y&65535),7u);v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return vec4(vec3(v&65535u)/65535.,float((v.x>>16u)&65535u)/65535.);}
vec3 rich_(vec3 k){float l=dot(k,vec3(.3,.59,.11)),g=clamp((k.g-k.r*.86)*9.,0.,1.);k=max(mix(vec3(l),k,mix(1.02,.84,g)),vec3(0.));return k*mix(vec3(.9),vec3(.8,.76,.72),g)*mix(vec3(1.),vec3(.7,.68,.8),clamp((k.r-k.b*2.6)*2.6,0.,1.));}
float r1(float n){return fract(sin(n*12.9898)*43758.5453);}`;
// works out: root (where it stands), P (corner of the shape), Nn (which way it faces), K (its colour)
const PLACE = `ivec2 org=ivec2(floor(modelMatrix[3].xz/stp+.5));int n_=int(num);ivec2 ce=org+ivec2(gl_InstanceID%n_,gl_InstanceID/n_);vec4 R=r4(ce);vec2 loc=(vec2(gl_InstanceID%n_,gl_InstanceID/n_)+R.xy)*stp,wp=modelMatrix[3].xz+loc;
vec4 gc=textureLod(kT,(wp/3.+.5)/128.,0.);gc.rgb=rich_(gc.rgb*gc.rgb);float d_=distance(wp,cameraPosition.xz),y0=gy(wp);vec2 sl=vec2(gy(wp-vec2(.6,0.))-gy(wp+vec2(.6,0.)),gy(wp-vec2(0.,.6))-gy(wp+vec2(0.,.6)))/1.2;vec3 up=normalize(vec3(sl.x,1.,sl.y));float gone=smoothstep(reach,reach*.72,d_),yaw=R.z*6.283;vec3 P=vec3(0.),Nn=up,K=vec3(1.);vH=position.y;`;
const GRASS = `{float b=position.z,h1_=r1(R.w*91.+b*3.7),h2_=r1(R.z*53.+b*7.1);float a=yaw+b*2.399+h1_*1.3;vec2 dv=vec2(cos(a),sin(a)),sd=vec2(-dv.y,dv.x);
#ifdef FAR_
gone*=smoothstep(inner*.55,inner*.95,d_);float wide=.05,hi=.26*(.65+.7*h2_)*tall,sp=.34;
#else
float wide=.0125,hi=.27*(.5+.8*h2_)*tall,sp=.15;
#endif
float keep=step(R.w,gc.a*1.04)*gone;hi*=(.55+.45*gc.a);float t=position.y,g1=sin(wp.x*.11+wp.y*.07+gT*1.1)*.5+.5,wind=(.12+.3*g1*g1)*sin(gT*2.3+wp.x*.7+wp.y*.5+h1_*2.)+.16*g1;vec2 pu=wp-me.xz;float pd=length(pu),push=(1.-smoothstep(.2,.85,pd))*step(abs(me.y-y0),1.2);
vec2 lean=dv*(.14+.42*h1_)+vec2(.8,.55)*wind+pu/max(pd,.01)*push*1.5;P=vec3(dv.x*sp*h2_,0.,dv.y*sp*h2_)+vec3(sd.x,0.,sd.y)*position.x*wide+vec3(lean.x*t*t*hi,t*hi*(1.-push*.55*t),lean.y*t*t*hi);P*=keep;
Nn=normalize(up*1.1+vec3(dv.x,0.,dv.y)*.42+vec3(sd.x,0.,sd.y)*position.x*.35);float dry=smoothstep(.35,.95,r1(floor(wp.x*.22)+floor(wp.y*.22)*57.)*.5+h1_*.5);float lg=dot(gc.rgb,vec3(.3,.6,.1));vec3 gr=mix(mix(gc.rgb,lg*vec3(.86,1.12,.42),.4),gc.rgb*vec3(1.45,1.22,.7)+.012,dry*.6);K=mix(gc.rgb*.74,gr*1.5,t*t*.55+t*.45);}`;
const BLOOM = `{float cl=smoothstep(.52,.72,r1(floor(wp.x*.14)*3.1+floor(wp.y*.14)*17.7)*.55+R.w*.45);float keep=step(r1(R.x*77.+R.y*31.),cl*rich*step(.18,gc.a))*gone,hi=(.2+.16*R.w)*tall+.05,sw=sin(gT*2.+wp.x*.7+wp.y*.5)*.045;float s=.034+.022*R.z,c=cos(yaw),q=sin(yaw);if(position.y<.5||position.z<.5&&abs(position.x)<.06){P=vec3(position.x*.12,position.y*hi,0.);K=gc.rgb*.9;}else{vec2 v=vec2(position.x,position.z-1.)*s;float rr=length(v);P=vec3(v.x*c-v.y*q,hi+rr*.35,v.x*q+v.y*c);float k=R.z*3.;K=k<1.?p0:k<2.?p1:p2;K=mix(vec3(.9,.6,.05),K,smoothstep(.0,s*.8,rr));}
P.x+=sw*position.y;P*=keep;Nn=normalize(up+vec3(0.,.6,0.));}`;
const STONE = `{float keep=step(R.w,.34*(1.15-gc.a))*step(1.2,y0)*step(.001,gc.r+gc.g)*gone;float s=.035+.14*R.z*R.z*R.z+.02*R.x;vec3 q=position*vec3(1.,.55+.2*R.y,.75+.4*R.x)*s;float c=cos(yaw),e=sin(yaw);P=vec3(q.x*c-q.z*e,q.y+s*.12,q.x*e+q.z*c)*keep;Nn=vec3(normal.x*c-normal.z*e,normal.y,normal.x*e+normal.z*c);K=mix(gc.rgb,vec3(dot(gc.rgb,vec3(.33))),.55)*(.85+.6*R.y);}`;

export class Scatter {
  constructor(root) {
    this.root = root; this.g = new THREE.Group(); root.add(this.g); const tex = (n, f, t, a, l) => { const d = new THREE.DataTexture(a, n, n, f, t); d.wrapS = d.wrapT = THREE.RepeatWrapping; d.minFilter = d.magFilter = l ? THREE.LinearFilter : THREE.NearestFilter; d.needsUpdate = true; return d; };
    this.H = new Float32Array(N * N); this.K = new Uint8Array(M * M * 4); this.hT = tex(N, THREE.RedFormat, THREE.FloatType, this.H, false); this.kT = tex(M, THREE.RGBAFormat, THREE.UnsignedByteType, this.K, true); this.stamp = new Map();
    const v = x => ({ value: x }), c = () => new THREE.Color(1, 1, 1); this.u = { hT: v(this.hT), kT: v(this.kT), gT: v(0), me: v(new THREE.Vector3(0, -99, 0)), tall: v(1), rich: v(.5), p0: v(c()), p1: v(c()), p2: v(c()) }; this.sets = []; this.geo = {};
  }
  look(kind, lite, step, num, reach, inner) {
    const m = lite ? new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: kind === 'stone' ? .9 : .78 }), own = { stp: { value: step }, num: { value: num }, reach: { value: reach }, inner: { value: inner } }, body = kind === 'bloom' ? BLOOM : kind === 'stone' ? STONE : GRASS;
    m.onBeforeCompile = s => { Object.assign(s.uniforms, this.u, own); s.vertexShader = s.vertexShader.replace('#include <common>', (kind === 'far' ? '#define FAR_\n' : '') + HEAD).replace('#include <color_vertex>', '').replace('#include <beginnormal_vertex>', PLACE + body + '\nvec3 objectNormal=Nn;').replace('#include <begin_vertex>', 'vColor=K;vec3 transformed=vec3(loc.x,y0-.015,loc.y)+P;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH;').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); };
    m.customProgramCacheKey = () => 'scatter' + kind + lite; return m;
  }
  quality(tier) { for (const s of this.sets) { for (const m of s.m) this.g.remove(m); s.mat.dispose(); s.geo.dispose(); } this.sets = []; const F = FIELD[tier], lite = tier === 'low'; for (const [kind, [tile, reach, step]] of Object.entries(F)) { const num = Math.round(tile / step), st = tile / num, geo = SHAPES[kind](); geo.instanceCount = num * num; const mat = this.look(kind, lite, st, num, reach, kind === 'far' ? (F.near?.[1] ?? 0) : 0), n = Math.ceil(reach * 2 / tile) + 1, m = []; for (let i = 0; i < n * n; i++) { const o = new THREE.Mesh(geo, mat); o.receiveShadow = true; o.visible = false; o.layers.set(FAINT); o.boundingSphere = new THREE.Sphere(new THREE.Vector3(), tile); o.userData.k = null; o.matrixAutoUpdate = false; this.g.add(o); m.push(o); } this.sets.push({ kind, tile, reach, n, m, mat, geo }); } }
  // Read the land once for each 12 m square and keep it in the two small textures
  fill(bi, bj) {
    const k = bi + ':' + bj, slot = ((bi % B) + B) % B * B + ((bj % B) + B) % B, o = this.stamp.get(slot); if (o?.k === k) return o; const w = 2, x0 = bi * w, z0 = bj * w; let lo = 1e9, hi = -1e9, gr = 0; const c = [0, 0, 0];
    for (let j = 0; j <= w; j++) for (let i = 0; i <= w; i++) { const X = x0 + i, Z = z0 + j, h = ground(X * C + 1e-3, Z * C + 1e-3); this.H[(Z & 63) * N + (X & 63)] = h; if (h < lo) lo = h; if (h > hi) hi = h; }
    const is = hi > 0 ? isleAt(bi * BLOCK + 6, bj * BLOCK + 6, 1.4) : null, L = is && LUSH[is.theme]; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const X = bi * 4 + i, Z = bj * 4 + j, x = X * G, z = Z * G, h = ground(x, z), q = ((Z & 127) * M + (X & 127)) * 4; let d = 0; if (is && h > -1) {
        const sx = (ground(x + 1.5, z) - ground(x - 1.5, z)) / 3, sz = (ground(x, z + 1.5) - ground(x, z - 1.5)) / 3, s = Math.hypot(sx, sz); tint(c, x, z, h, s, is); d = L[0] * smooth(.2, .62, noise(x / 23, z / 23, is.seed + 5) * .6 + noise(x / 7, z / 7, is.seed + 9) * .5) * 1.25; d = Math.max(d, L[0] * .35); d *= smooth(2, 3.6, h) * (1 - smooth(.5, .85, s)); if (Math.min(c[1], c[2]) > .42) d = 0; const r = roadAt(x, z); if (!r.over) d *= smooth(ROAD + .6, ROAD + 2.6, r.d); for (const p of is.places) { const e = Math.hypot(x - p.x, z - p.z) / p.r; if (e < 1.1) d *= p.kind === 'village' || p.kind === 'camp' ? smooth(.62, .85, e) : smooth(.92, 1.06, e); }
      } else c[0] = c[1] = c[2] = 0; this.K[q] = Math.sqrt(Math.min(1, c[0])) * 255; this.K[q + 1] = Math.sqrt(Math.min(1, c[1])) * 255; this.K[q + 2] = Math.sqrt(Math.min(1, c[2])) * 255; this.K[q + 3] = Math.min(1, d) * 255; gr = Math.max(gr, d); }
    const r = { k, lo, hi, gr, land: !!is && hi > 1 }; this.stamp.set(slot, r); this.new = true; return r;
  }
  update(e, foot, theme, t, budget) {
    const u = this.u, L = LUSH[theme] || [0, 1, 0]; u.gT.value = t % 3000; if (foot) u.me.value.set(foot.x, foot.y, foot.z); if (theme !== this.th) { this.th = theme; const p = PETAL[theme] || PETAL.sea; u.p0.value.set(p[0]); u.p1.value.set(p[1]); u.p2.value.set(p[2]); } u.tall.value += (L[1] - u.tall.value) * .05; u.rich.value = L[2]; let left = budget; const high = e.y - Math.max(0, ground(e.x, e.z)) > 90; this.new = false;
    for (const s of this.sets) { const ci = Math.floor(e.x / s.tile), cj = Math.floor(e.z / s.tile), R = (s.n - 1) / 2 | 0, w = s.tile / BLOCK; for (let a = -R; a < s.n - R; a++) for (let b = -R; b < s.n - R; b++) {
      const i = ci + a, j = cj + b, m = s.m[(((i % s.n) + s.n) % s.n) * s.n + ((j % s.n) + s.n) % s.n], k = i + ':' + j; if (high) { m.visible = false; m.userData.k = null; continue; } const near = Math.hypot(Math.max(0, Math.abs((i + .5) * s.tile - e.x) - s.tile / 2), Math.max(0, Math.abs((j + .5) * s.tile - e.z) - s.tile / 2)) < s.reach; if (m.userData.k === k) { m.visible = near && m.userData.on; continue; } m.visible = false; if (!near || left <= 0) continue;
      let lo = 1e9, hi = -1e9, gr = 0, land = false; const was = this.new; this.new = false; for (let x = 0; x < w; x++) for (let z = 0; z < w; z++) { const r = this.fill(i * w + x, j * w + z); lo = Math.min(lo, r.lo); hi = Math.max(hi, r.hi); gr = Math.max(gr, r.gr); land ||= r.land; } if (this.new) left--; this.new ||= was;
      m.userData.k = k; m.userData.on = s.kind === 'stone' ? land : gr > .03; m.position.set(i * s.tile, 0, j * s.tile); m.updateMatrix(); m.matrixWorldNeedsUpdate = true; m.boundingSphere.center.set(s.tile / 2, (lo + hi) / 2, s.tile / 2); m.boundingSphere.radius = Math.hypot(s.tile * .71, (hi - lo) / 2 + .6); m.visible = m.userData.on;
    } }
    if (this.new) { this.hT.needsUpdate = true; this.kT.needsUpdate = true; }
  }
}
