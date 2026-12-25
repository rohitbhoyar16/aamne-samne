// Draws the islands: ground, sea, sky, roads, plants and towns, with less detail further away.
import * as THREE from '../../lib/three.module.min.js';
import { clamp, lerp, rng } from '../config.js';
import { SIZE, TILE, isles, places, isleAt, height, ground, tint, roads, roadAt, ROAD, noise, hash, smooth } from './land.js';
import { Site, plan, raise, outline, small } from './build.js';
import { plants, PLANT_SOLID } from './plants.js';
import { signSheet } from '../textures.js';

export const TIER = { // what each quality setting draws
  high: { cells: 32, split: 2.3, near: 120, mid: 520, big: 1500, bush: 150, shadow: 2048, reach: 95, far: 34000 },
  medium: { cells: 24, split: 1.9, near: 70, mid: 330, big: 850, bush: 90, shadow: 1536, reach: 60, far: 30000 },
  low: { cells: 16, split: 1.7, near: 38, mid: 190, big: 480, bush: 50, shadow: 0, reach: 0, far: 26000 }
};
const MOOD = { day: { sun: [.55, .62, .4], light: 0xffe6bd, power: 3.3, sky: 0x4f94d8, low: 0xf2dcc0, fog: 0xd3dde2, amb: 1.55, dens: .000062 }, dusk: { sun: [-.86, .2, .3], light: 0xffa564, power: 2.7, sky: 0x3a4f8c, low: 0xff9d62, fog: 0xd39a86, amb: 1.05, dens: .000085 } };

export class Land {
  constructor(scene, tex, tier = 'high') {
    this.scene = scene; this.q = TIER[tier]; this.root = new THREE.Group(); scene.add(this.root); this.jobs = []; this.chunks = new Map(); this.time = 0;
    const lam = (o) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o }); const fit = t => ({ map: t.map }); this.mats = { plaster: lam(fit(tex.plaster)), stone: lam(fit(tex.stone)), pave: lam(fit(tex.pave)), wood: lam(fit(tex.wood)), metal: lam(fit(tex.metal)), tile: lam(fit(tex.metal)), flat: lam({}), sign: lam({ map: signSheet() }) };
    const g = this.groundMat = lam({}); const dirt = tex.plaster.map; g.onBeforeCompile = s => { s.uniforms.dirt = { value: dirt }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 wq=modelMatrix*vec4(position,1.);vW=mod(wq.xz,1536.);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;uniform sampler2D dirt;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat dA=texture2D(dirt,vW/4.).g,dB=texture2D(dirt,vW/48.).g;diffuseColor.rgb*=(.45+.8*dA)*(.55+.68*dB);'); };
    this.roadMat = lam({ map: tex.plaster.map, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.amb = new THREE.HemisphereLight(0xcfe4ff, 0xd9b088, 1.5); scene.add(this.sun, this.sun.target, this.amb); this.sunDir = new THREE.Vector3(); this.quality(tier); this.sky(); this.water(); this.roadsMesh(); this.mood('day');
    this.pl = plants(this.root); this.cellCache = new Map(); this.pAt = { x: 1e9, z: 0 }; this.towns = places.map(p => ({ p, state: 0, cells: null, far: null }));
  }
  quality(tier) { const q = this.q = TIER[tier], s = this.sun; s.castShadow = !!q.shadow; if (q.shadow) { s.shadow.mapSize.set(q.shadow, q.shadow); s.shadow.map?.dispose(); s.shadow.map = null; Object.assign(s.shadow.camera, { left: -q.reach, right: q.reach, top: q.reach, bottom: -q.reach, near: 1, far: 420 }); s.shadow.camera.updateProjectionMatrix(); s.shadow.bias = -.0006; s.shadow.normalBias = .07; } for (const c of this.chunks.values()) this.dropChunk(c); this.chunks.clear(); this.pAt && (this.pAt.x = 1e9); }
  mood(name) { const m = this.m = MOOD[name]; this.sunDir.set(...m.sun).normalize(); this.sun.color.set(m.light); this.sun.intensity = m.power; this.amb.intensity = m.amb; this.scene.fog = new THREE.FogExp2(m.fog, m.dens); const u = this.skyMat.uniforms; u.top.value.set(m.sky); u.low.value.set(m.low); u.fog.value.set(m.fog); u.sun.value.copy(this.sunDir); u.sc.value.set(m.light); const w = this.seaMat.uniforms; w.sky.value.set(m.fog); w.sun.value.copy(this.sunDir); w.sc.value.set(m.light); w.dens.value = m.dens; w.fog.value.set(m.fog); w.deep.value.set(name === 'dusk' ? 0x1c4a6a : 0x12688c); }
  sky() {
    this.skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, fog: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() }, sc: { value: new THREE.Color() }, t: { value: 0 } },
      vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 d;uniform vec3 top,low,fog,sun,sc;uniform float t;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){return n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.15+n(p*8.7)*.08;}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(fog,low,smoothstep(0.,.05,y)*.55);c=mix(c,top,pow(smoothstep(.0,.62,y),.62));float s=max(dot(v,sun),0.);c+=sc*(pow(s,900.)*6.+pow(s,60.)*.35+pow(s,6.)*.13);if(v.y>.02){vec2 p=v.xz/(v.y+.09)*1.1+t*.004;float q=smoothstep(.52,.78,fb(p));c=mix(c,mix(vec3(1.),sc,.35)*(.86+.2*fb(p*2.+3.)),q*.72*smoothstep(.02,.2,v.y));}gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
    const m = this.dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), this.skyMat); m.frustumCulled = false; m.renderOrder = -10; this.root.add(m);
  }
  water() {
    this.seaMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, sky: { value: new THREE.Color() }, deep: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() }, sc: { value: new THREE.Color() }, fog: { value: new THREE.Color() }, dens: { value: 0 }, eye: { value: new THREE.Vector3() }, off: { value: new THREE.Vector2() } },
      vertexShader: 'varying vec3 w;varying float z;uniform vec2 off;void main(){vec4 p=modelMatrix*vec4(position,1.);w=vec3(p.x,p.y,p.z);vec4 v=viewMatrix*p;z=-v.z;v.xyz*=1.+.004*smoothstep(400.,5000.,length(v.xyz));gl_Position=projectionMatrix*v;}',
      fragmentShader: `varying vec3 w;varying float z;uniform vec3 sky,deep,sun,sc,fog,eye;uniform float t,dens;uniform vec2 off;
      vec2 g(vec2 p,vec2 d,float f,float s,float a){float q=dot(p,d)*f+t*s;return d*cos(q)*a;}
      void main(){vec2 p=mod(w.xz,8192.);vec2 n=g(p,vec2(.8,.6),.19,1.1,.05)+g(p,vec2(-.5,.86),.31,1.5,.045)+g(p,vec2(.2,-.98),.67,2.1,.04)+g(p,vec2(-.93,-.36),1.27,2.9,.035)+g(p,vec2(.6,-.8),2.7,3.7,.03);float r=length(w.xz-eye.xz);n*=1./(1.+r*.004);vec3 N=normalize(vec3(-n.x,1.,-n.y));vec3 V=normalize(eye-w);float f=pow(1.-max(dot(N,V),0.),4.);vec3 c=mix(deep,sky*.96,.12+.8*f);float s=max(dot(reflect(-sun,N),V),0.);c+=sc*(pow(s,220.)*2.2+pow(s,24.)*.16);float k=1.-exp(-dens*dens*z*z);c=mix(c,fog,k);gl_FragColor=vec4(c,mix(mix(.74,.96,f),1.,smoothstep(150.,900.,r)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
    const g = new THREE.RingGeometry(.01, 44000, 64, 24); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y), k = (r / 44000) ** 2.2; p.setXY(i, x * k, y * k); } g.rotateX(-Math.PI / 2); const m = this.sea = new THREE.Mesh(g, this.seaMat); m.frustumCulled = false; m.renderOrder = 2; this.root.add(m);
  }
  roadsMesh() { // ribbons laid on the ground, and causeways standing in the sea
    for (const r of roads) { for (let a = 0; a < r.pts.length - 1; a += 40) { const P = [], C = [], U = [], I = [], pts = r.pts.slice(a, a + 41), sub = []; const at = pts[0]; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 4; k++) { const p = pts[i], q = pts[i + 1], t = k / 4; sub.push({ x: lerp(p.x, q.x, t), z: lerp(p.z, q.z, t), h: lerp(p.h, q.h, t), over: p.over || q.over, dx: q.x - p.x, dz: q.z - p.z, first: k === 0 }); } sub.push({ ...pts[pts.length - 1], dx: pts[pts.length - 1].x - pts[pts.length - 2].x, dz: pts[pts.length - 1].z - pts[pts.length - 2].z });
      let len = 0; const tar = r.long || ['city', 'farm', 'coast'].includes(r.a.theme); sub.forEach((s, i) => { const l = Math.hypot(s.dx, s.dz) || 1, nx = -s.dz / l, nz = s.dx / l; if (i) len += Math.hypot(s.x - sub[i - 1].x, s.z - sub[i - 1].z); const n = P.length / 3; for (const [o, c] of [[-ROAD, 0], [-ROAD * .86, 1], [-.12, 1], [-.12, 2], [.12, 2], [.12, 1], [ROAD * .86, 1], [ROAD, 0]]) { const x = s.x + nx * o, z = s.z + nz * o; P.push(x - at.x, (s.over ? s.h : Math.max(ground(x, z), s.h - 1) + .07) - at.h, z - at.z); const k = c === 2 && tar && i % 2 ? [.7, .64, .42] : tar ? (c ? [.055, .055, .06] : [.24, .18, .11]) : (c ? [.33, .22, .13] : [.27, .19, .1]); C.push(...k); U.push(o / 3, len / 3); } if (i) for (let j = 0; j < 7; j++) { const a0 = n - 8 + j, b0 = n + j; I.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) if (nn.getY(i) < 0) { nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i)); } const m = new THREE.Mesh(g, this.roadMat); m.material.side = THREE.DoubleSide; m.position.set(at.x, at.h, at.z); m.receiveShadow = true; this.root.add(m);
      if (sub.some(s => s.over)) { const b = new Site(1); const bar = (s, q, w0, w1, y0, y1, col) => { const l = Math.hypot(s.dx, s.dz) || 1, nx = -s.dz / l, nz = s.dx / l, v = (e, o, y) => [e.x + nx * o - at.x, e.h + y - at.h, e.z + nz * o - at.z]; b.quad(v(s, w1, y0), v(q, w1, y0), v(q, w1, y1), v(s, w1, y1), 'plaster', col); b.quad(v(q, w0, y0), v(s, w0, y0), v(s, w0, y1), v(q, w0, y1), 'plaster', col); b.quad(v(s, w1, y1), v(q, w1, y1), v(q, w0, y1), v(s, w0, y1), 'plaster', col); b.quad(v(q, w1, y0), v(s, w1, y0), v(s, w0, y0), v(q, w0, y0), 'plaster', col, .6); };
        for (let i = 0; i < sub.length - 1; i += 4) { const s = sub[i], q = sub[Math.min(sub.length - 1, i + 4)]; if (!s.over) continue; bar(s, q, -ROAD - .3, ROAD + .3, -1.1, -.03, 0xb9ad98); bar(s, q, ROAD, ROAD + .3, -.1, .75, 0xf0e6d0); bar(s, q, -ROAD - .3, -ROAD, -.1, .75, 0xf0e6d0); if ((i / 4) % 2 === 0) { const f = ground(s.x, s.z); for (const o of [-2.6, 2.6]) { const l = Math.hypot(s.dx, s.dz) || 1; b.lathe(s.x - s.dz / l * o - at.x, Math.max(f, -30) - 1 - at.h, s.z + s.dx / l * o - at.z, [[.9, 0], [.9, s.h - Math.max(f, -30)]], 'plaster', 0xa89c88, 7); } } } this.meshes(b, at.x, at.h, at.z).forEach(m => this.root.add(m)); } } }
  }
  meshes(site, x = 0, y = 0, z = 0, cast = false) { const out = []; for (const [k, m] of Object.entries(site.parts)) { if (!m.P.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m.P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(m.N), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(m.C), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(m.U), 2)); const o = new THREE.Mesh(g, this.mats[k]); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; out.push(o); } return out; }

  // ---- ground: big squares split into smaller ones near the eye ----
  want(cx, cz, s, ex, ey, ez, out) {
    const h = s / 2; let near = false; for (const i of isles) { const dx = Math.max(0, Math.abs(cx - i.x) - h), dz = Math.max(0, Math.abs(cz - i.z) - h); if (dx * dx + dz * dz < (i.r * 1.34) ** 2) { near = true; break; } } if (!near) return;
    const dx = Math.max(0, Math.abs(ex - cx) - h), dz = Math.max(0, Math.abs(ez - cz) - h), d = Math.hypot(dx, dz, Math.max(0, ey - 400) * .5); if (s > TILE && d < s * this.q.split * .5) { const q = s / 4; for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.want(cx + i * q, cz + j * q, s / 2, ex, ey, ez, out); } else out.push([cx, cz, s]);
  }
  chunk(cx, cz, s) {
    const n = s === TILE ? 32 : this.q.cells, st = s / n, m = n + 3, H = new Float32Array(m * m), P = new Float32Array((n + 1) * (n + 1) * 3 + (n + 1) * 12), Nn = new Float32Array(P.length), C = new Float32Array(P.length), x0 = cx - s / 2, z0 = cz - s / 2, is = isleAt(cx, cz, 3), o = [0, 0, 0]; let lo = 1e9, hi = -1e9;
    for (let j = 0, q = 0; j < m; j++) for (let i = 0; i < m; i++) H[q++] = s === TILE ? ground(x0 + (i - 1) * st + 1e-3, z0 + (j - 1) * st + 1e-3) : height(x0 + (i - 1) * st, z0 + (j - 1) * st);
    let v = 0; const put = (i, j, drop) => { const q = (j + 1) * m + i + 1, h = H[q], nx = (H[q - 1] - H[q + 1]) / (2 * st), nz = (H[q - m] - H[q + m]) / (2 * st), l = Math.hypot(nx, 1, nz), x = i * st, z = j * st; P[v] = x - s / 2; P[v + 1] = h - drop; P[v + 2] = z - s / 2; Nn[v] = nx / l; Nn[v + 1] = 1 / l; Nn[v + 2] = nz / l; tint(o, x0 + x, z0 + z, h, 1 - 1 / l > 0 ? Math.hypot(nx, nz) : 0, is); C[v] = o[0]; C[v + 1] = o[1]; C[v + 2] = o[2]; v += 3; if (h > hi) hi = h; if (h < lo) lo = h; };
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) put(i, j, 0); const drop = s * .035 + 2; for (let i = 0; i <= n; i++) put(i, 0, drop); for (let i = 0; i <= n; i++) put(i, n, drop); for (let i = 0; i <= n; i++) put(0, i, drop); for (let i = 0; i <= n; i++) put(n, i, drop);
    if (hi < -9) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(this.index(n)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, (lo + hi) / 2, 0), Math.hypot(s * .71, (hi - lo) / 2 + drop)); const e = new THREE.Mesh(g, this.groundMat); e.position.set(cx, 0, cz); e.receiveShadow = s <= TILE * 2; return e;
  }
  index(n) { const c = this.idx ||= {}; if (c[n]) return c[n]; const I = [], w = n + 1, k = w * w; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * w + i; I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } const skirt = (base, f, flip) => { for (let i = 0; i < n; i++) { const a = f(i), b = f(i + 1), p = base + i, q = base + i + 1; flip ? I.push(a, p, b, b, p, q) : I.push(a, b, p, b, q, p); } }; skirt(k, i => i, false); skirt(k + w, i => n * w + i, true); skirt(k + 2 * w, i => i * w, true); skirt(k + 3 * w, i => i * w + n, false); return c[n] = new THREE.BufferAttribute(new Uint16Array(I), 1); }
  dropChunk(c) { if (c.m) { this.root.remove(c.m); c.m.geometry.dispose(); } }
  terrain(e, budget) {
    const out = []; this.want(0, 0, SIZE, e.x, e.y, e.z, out); const need = new Set(); let t0 = performance.now(), wait = 0; out.sort((a, b) => Math.hypot(a[0] - e.x, a[1] - e.z) - a[2] / 2 - Math.hypot(b[0] - e.x, b[1] - e.z) + b[2] / 2);
    for (const [x, z, s] of out) { const k = s + ':' + x + ':' + z; need.add(k); let c = this.chunks.get(k); if (!c) { if (performance.now() - t0 > budget) { wait++; continue; } c = { m: this.chunk(x, z, s), x, z, s }; if (c.m) this.root.add(c.m); this.chunks.set(k, c); } if (c.m) c.m.visible = true; }
    for (const [k, c] of this.chunks) if (!need.has(k)) { if (wait) { // keep old ground until its replacement is ready
      let cover = false; for (const [x, z, s] of out) if (!this.chunks.has(s + ':' + x + ':' + z) && Math.abs(x - c.x) < (s + c.s) / 2 - 1 && Math.abs(z - c.z) < (s + c.s) / 2 - 1) { cover = true; break; } if (cover) continue; } this.dropChunk(c); this.chunks.delete(k); } this.waiting = wait;
  }

  // ---- towns ----
  town(t, e) {
    const p = t.p, d = Math.hypot(e.x - p.x, e.z - p.z) - p.r, near = d < this.q.mid + 160; if (!t.lots && d < 9000) { t.lots = plan(p); const s = new Site(1); for (const l of t.lots) if (small(l)) outline(s, l); else raise(s, l); t.far = new THREE.Group(); this.shift(s, p); this.meshes(s, p.x, 0, p.z).forEach(m => t.far.add(m)); this.root.add(t.far); return true; } if (!t.lots) return false;
    if (near && !t.cells) { t.cells = new Map(); for (const l of t.lots) { const k = Math.floor(l.x / 56) + ':' + Math.floor(l.z / 56); if (!t.cells.has(k)) t.cells.set(k, { lots: [], x: 0, z: 0, lv: {}, now: -1 }); const c = t.cells.get(k); c.lots.push(l); c.x += l.x; c.z += l.z; } for (const c of t.cells.values()) { c.x /= c.lots.length; c.z /= c.lots.length; } }
    if (!near) { t.far.visible = d < 9500; if (t.cells) { for (const c of t.cells.values()) for (const g of Object.values(c.lv)) { this.root.remove(g); g.children.forEach(m => m.geometry.dispose()); } t.cells = null; } return false; }
    let all = true, made = false; for (const c of t.cells.values()) { const q = Math.hypot(c.x - e.x, c.z - e.z), lv = q < this.q.near + (c.now === 2 ? 14 : 0) ? 2 : q < this.q.mid * .6 ? 1 : 0; if (!c.lv[lv]) { if (made && !(lv === 0)) { all &&= c.now >= 0; continue; } const s = new Site(lv || 1); for (const l of c.lots) lv === 0 && small(l) ? outline(s, l) : raise(s, l); this.shift(s, c); const g = c.lv[lv] = new THREE.Group(); this.meshes(s, c.x, 0, c.z, true).forEach(m => { m.castShadow = lv > 0; g.add(m); }); this.root.add(g); made = true; } if (c.now !== lv) { for (const k in c.lv) c.lv[k].visible = +k === lv; if (c.now === 2 && lv === 0 && c.lv[2]) { this.root.remove(c.lv[2]); c.lv[2].children.forEach(m => m.geometry.dispose()); delete c.lv[2]; } c.now = lv; } }
    t.far.visible = !all; return made;
  }
  shift(s, c) { for (const m of Object.values(s.parts)) for (let i = 0; i < m.P.length; i += 3) { m.P[i] -= c.x; m.P[i + 2] -= c.z; } }

  update(e, dt, slow = 1) {
    this.time += dt; this.skyMat.uniforms.t.value = this.time; const w = this.seaMat.uniforms; w.t.value = this.time % 6283; w.eye.value.copy(e); this.sea.position.set(e.x, 0, e.z); this.dome.position.copy(e);
    this.terrain(e, 5 * slow); let n = 0; const o = this.towns.slice().sort((a, b) => Math.hypot(a.p.x - e.x, a.p.z - e.z) - a.p.r - Math.hypot(b.p.x - e.x, b.p.z - e.z) + b.p.r); for (const t of o) if (this.town(t, e) && ++n >= 1 * slow) break;
    this.pl.update(e, this.q, slow); const s = this.sun, q = this.q.reach || 60, g = 2 * q / (this.q.shadow || 1024), x = Math.round(e.x / g) * g, z = Math.round(e.z / g) * g; s.target.position.set(x, e.y, z); s.position.set(x, e.y, z).addScaledVector(this.sunDir, 200); s.target.updateMatrixWorld();
  }
  // Finish everything around a spot before showing it
  settle(e) { for (let i = 0; i < 400; i++) { this.update(e, 0, 1e6); if (!this.waiting) break; } for (let i = 0; i < 60; i++) { let any = false; for (const t of this.towns) any = this.town(t, e) || any; if (!any) break; } }
  dispose() { this.scene.remove(this.root, this.sun, this.sun.target, this.amb); this.root.traverse(o => o.geometry?.dispose()); this.sun.shadow.map?.dispose(); }
}
