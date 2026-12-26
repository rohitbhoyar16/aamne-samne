// Draws the islands: ground, sea, sky, roads, plants and towns, with less detail further away.
import * as THREE from '../../lib/three.module.min.js';
import { clamp, lerp, rng } from '../config.js';
import { SIZE, TILE, isles, places, isleAt, height, ground, tint, roads, roadAt, ROAD, noise, hash, smooth } from './land.js';
import { Site, plan, raise, outline, small } from './build.js';
import { plants, PLANT_SOLID } from './plants.js';
import { signSheet } from '../textures.js';
import { SURF, pbr, glowing, HEAT } from '../surface.js';
import { Scatter } from './scatter.js';
import { SKY, skyU, skyDome, skyLight } from '../sky.js';
import { Mirror, FAINT } from '../mirror.js';

export const TIER = { // what each quality setting draws
  high: { cells: 32, split: 2.3, near: 120, mid: 520, big: 1500, bush: 150, shadow: 2048, reach: 95, far: 34000 },
  medium: { cells: 24, split: 1.9, near: 70, mid: 330, big: 850, bush: 90, shadow: 1536, reach: 60, far: 30000 },
  low: { cells: 16, split: 1.7, near: 38, mid: 190, big: 480, bush: 50, shadow: 0, reach: 0, far: 26000 }
};
const MOOD = {
  day: { sun: [.55, .56, .42], light: 0xffe0b0, power: 3.7, top: 0x2f78c4, low: 0xe9d3b6, fog: 0xb9cbd6, deep: 0x07414f, amb: .74, env: .62, lite: 1.6, dens: .000066 },
  dusk: { sun: [-.86, .17, .3], light: 0xff9a58, power: 3.3, top: 0x27406e, low: 0xf59560, fog: 0xbd8068, deep: 0x0b2a40, amb: .85, env: .7, lite: 1.2, dens: .0001 }
};
// The air over each kind of land: tint of the haze and how thick it hangs
const AIR = { ghat: [1.05, .99, .92, 1.2], desert: [1.16, 1, .78, 1.7], snow: [.95, 1, 1.1, 1.15], tea: [.96, 1.04, .98, 1.6], farm: [1.08, 1.02, .88, 1.2], city: [1.05, .98, .93, 1.6], south: [1.05, 1, .92, 1.1], backwater: [.95, 1.04, 1, 1.5], jungle: [.9, 1.05, .9, 1.5], coast: [1, 1, 1, 1], boulder: [1.1, .99, .86, 1.2], salt: [1.05, 1.02, 1, 1.8] }, CLEAR = [1, 1, 1, 1];
// Ground: four kinds of earth, chosen by slope, height and the colour of the land underneath
const EARTH = {
  vh: '#include <common>\nvarying vec3 wP;varying vec3 wN;', vb: '#include <begin_vertex>\nvec2 wo=mod(modelMatrix[3].xz,1536.);wP=vec3(position.x+wo.x,position.y+modelMatrix[3].y,position.z+wo.y);wN=normal;',
  fh: `#include <common>
  varying vec3 wP;varying vec3 wN;uniform mediump sampler2DArray gnd;vec3 gSlope;float gRough;
  float sat1(float x){return clamp(x,0.,1.);}
  vec3 rich_(vec3 k){float l=dot(k,vec3(.3,.59,.11)),g=clamp((k.g-k.r*.86)*9.,0.,1.);k=max(mix(vec3(l),k,mix(1.02,.84,g)),vec3(0.));return k*mix(vec3(.9),vec3(.8,.76,.72),g)*mix(vec3(1.),vec3(.7,.68,.8),clamp((k.r-k.b*2.6)*2.6,0.,1.));}`,
  full: `#include <color_fragment>
  {vec3 k=diffuseColor.rgb;diffuseColor.rgb=rich_(k);float lum=dot(k,vec3(.3,.6,.1)),far=smoothstep(60.,420.,vViewPosition.z);vec3 n=normalize(wN);
   float rock=smoothstep(.2,.42,1.-n.y),snow=smoothstep(.55,.8,min(k.b,k.g)),sand=max(1.-smoothstep(1.6,4.2,wP.y),smoothstep(.2,.36,lum)*sat1((k.r-k.g)*6.))*(1.-snow),turf=sat1((k.g-max(k.r,k.b))*16.+.12)*(1.-sand);
   vec4 w=vec4(0.);w.w=rock;w.z=max(sand,snow)*(1.-rock);w.y=turf*(1.-rock)*(1.-snow);w.x=max(0.,1.-w.w-w.z-w.y);
   vec2 a=wP.xz/3.,b=wP.xz/16.,a2=vec2(a.x*.8-a.y*.6,a.x*.6+a.y*.8)*.77;vec2 ax=dFdx(a),ay=dFdy(a),bx=dFdx(a2),by=dFdy(a2);float m2=smoothstep(.44,.56,texture(gnd,vec3(wP.xz/48.+.37,0.)).b);vec4 c=vec4(0.);
   #define LAY(i,W) if(W>.02){c+=mix(textureGrad(gnd,vec3(a,i),ax,ay),textureGrad(gnd,vec3(a2,i),bx,by),m2)*W;}
   LAY(0.,w.x) LAY(1.,w.y) LAY(2.,w.z)
   if(w.w>.02){vec2 r1=wP.zy/6.,r2=wP.xy/6.;float m=smoothstep(-.2,.2,abs(n.x)-abs(n.z));vec4 q=mix(texture(gnd,vec3(r2,3.)),texture(gnd,vec3(r1,3.)),m);c+=q*w.w;}
   c/=max(.02,dot(w,vec4(1.)));vec4 g=texture(gnd,vec3(b,rock>.5?3.:0.)),h=texture(gnd,vec3(wP.xz/96.,0.));
   float v=mix(c.b*2.,1.,far*.75)*mix(1.,g.b*2.,.55)*mix(1.,h.b*2.,.5);v=mix(v,mix(1.,v,.35),snow);diffuseColor.rgb*=clamp(v,.3,1.9);
   vec2 sl=(c.rg*2.-1.)*(1.-far)*mix(1.,.4,snow)+(g.rg*2.-1.)*(.5+.3*rock);gSlope=rock>.5?vec3(sl.x*n.z,sl.y,sl.x*n.x)*.8:vec3(sl.x,0.,sl.y);
   float damp=1.-smoothstep(.15,1.5,wP.y);gRough=mix(mix(c.a,.9,far),.34,damp*step(-.4,wP.y));gRough=mix(gRough,.55,snow);diffuseColor.rgb*=1.-damp*.25;}`,
  lite: `#include <color_fragment>
  diffuseColor.rgb=rich_(diffuseColor.rgb);diffuseColor.rgb*=(.5+texture(gnd,vec3(wP.xz/4.,0.)).b)*(.5+texture(gnd,vec3(wP.xz/48.,0.)).b);`
};

export class Land {
  constructor(scene, tier, renderer) {
    this.scene = scene; this.r = renderer; this.q = TIER[tier]; this.tier = tier; this.root = new THREE.Group(); scene.add(this.root); this.jobs = []; this.chunks = new Map(); this.time = 0; this.skins = {}; this.wear(tier);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.amb = new THREE.HemisphereLight(0xcfe4ff, 0xd9b088, 1); scene.add(this.sun, this.sun.target, this.amb); this.sunDir = new THREE.Vector3(); this.air = CLEAR.slice(); this.theme = 'sea'; this.quality(tier); this.u = skyU(); this.dome = skyDome(this.u); this.root.add(this.dome); this.water(); this.roadsMesh(); this.mood('day');
    this.pl = plants(this.root, tier === 'low'); this.sc = new Scatter(this.root); this.sc.quality(tier); this.cellCache = new Map(); this.pAt = { x: 1e9, z: 0 }; this.towns = places.map(p => ({ p, state: 0, cells: null, far: null }));
  }
  // Two wardrobes: physically based surfaces, and light ones for phones
  wear(tier) {
    const lite = tier === 'low', make = o => lite ? new THREE.MeshLambertMaterial({ vertexColors: true, ...o }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, ...o }), old = this.mats && { ...this.mats, ground: this.groundMat, road: this.roadMat };
    const n = this.skins[lite] ||= (() => { const m = {}; for (const k of ['plaster', 'stone', 'pave', 'wood', 'metal', 'tile']) m[k] = pbr(k, {}, lite); m.flat = glowing(make({})); m.sign = make({ map: this.board ||= signSheet(), ...(lite ? {} : { roughness: .45 }) }); m.road = pbr('tar', { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide }, lite);
      const g = m.ground = make(lite ? {} : { roughness: 1 }); g.onBeforeCompile = s => { s.uniforms.gnd = { value: SURF.ground }; s.vertexShader = s.vertexShader.replace('#include <common>', EARTH.vh).replace('#include <begin_vertex>', EARTH.vb); s.fragmentShader = s.fragmentShader.replace('#include <common>', EARTH.fh).replace('#include <color_fragment>', lite ? EARTH.lite : EARTH.full); if (!lite) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;').replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(gSlope,0.)).xyz);'); }; g.customProgramCacheKey = () => 'earth' + lite; return m; })();
    this.mats = n; this.groundMat = n.ground; this.roadMat = n.road; if (old && old.plaster !== n.plaster) { const to = new Map(Object.keys(n).map(k => [old[k], n[k]])); this.root.traverse(o => { const m = to.get(o.material); if (m) o.material = m; }); this.pl?.wear(lite); }
  }
  quality(tier) { const q = this.q = TIER[tier], s = this.sun; this.tier = tier; this.wear(tier); s.castShadow = !!q.shadow; if (q.shadow) { s.shadow.mapSize.set(q.shadow, q.shadow); s.shadow.map?.dispose(); s.shadow.map = null; Object.assign(s.shadow.camera, { left: -q.reach, right: q.reach, top: q.reach, bottom: -q.reach, near: 1, far: 420 }); s.shadow.camera.updateProjectionMatrix(); s.shadow.bias = -.0006; s.shadow.normalBias = .07; } for (const c of this.chunks.values()) this.dropChunk(c); this.chunks.clear(); this.pAt && (this.pAt.x = 1e9); if (this.m) this.shine(); this.sc?.quality(tier); if (tier === 'low') this.mir?.free(); }
  mood(name) { const m = this.m = MOOD[name], u = this.u; this.dusk = name === 'dusk'; this.sunDir.set(...m.sun).normalize(); this.sun.color.set(m.light); this.sun.intensity = m.power; this.scene.fog = new THREE.FogExp2(m.fog, m.dens); this.haze = new THREE.Color(m.fog); u.top.value.set(m.top); u.low.value.set(m.low); u.fog.value.set(m.fog); u.sun.value.copy(this.sunDir); u.sc.value.set(m.light); this.seaMat.uniforms.deep.value.set(m.deep); if (this.lit !== name) { this.lit = name; const old = this.scene.environment; this.scene.environment = skyLight(this.r, u, this.dusk ? 0x4a3a34 : 0x8f8060); old?.dispose(); } this.shine(); this.breathe(1e3); }
  shine() { const m = this.m, lite = this.tier === 'low'; this.amb.intensity = lite ? m.lite : m.amb; this.scene.environmentIntensity = lite ? .25 : m.env; HEAT.value = this.dusk ? 1.15 : .5; }
  breathe(dt) { const a = AIR[this.theme] || CLEAR, k = 1 - Math.exp(-dt * .7); for (let i = 0; i < 4; i++) this.air[i] += (a[i] - this.air[i]) * k; const c = this.scene.fog.color.copy(this.haze); c.r *= this.air[0]; c.g *= this.air[1]; c.b *= this.air[2]; this.scene.fog.density = this.m.dens * this.air[3]; this.u.fog.value.copy(c); this.seaMat.uniforms.dens.value = this.scene.fog.density; }
  water() {
    this.mir = new Mirror(0); this.seaMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...this.u, wt: { value: 0 }, deep: { value: new THREE.Color() }, dens: { value: 0 }, eye: { value: new THREE.Vector3() }, mir: this.mir.tex, mm: this.mir.mat, mon: this.mir.on },
      vertexShader: 'varying vec3 w;varying float z;void main(){vec4 p=modelMatrix*vec4(position,1.);w=vec3(p.x,p.y,p.z);vec4 v=viewMatrix*p;z=-v.z;v.xyz*=1.+.004*smoothstep(400.,5000.,length(v.xyz));gl_Position=projectionMatrix*v;}',
      fragmentShader: `varying vec3 w;varying float z;uniform vec3 deep,eye;uniform float wt,dens,mon;uniform sampler2D mir;uniform mat4 mm;${SKY}
      vec2 g(vec2 p,vec2 d,float f,float s,float a){float q=dot(p,d)*f+wt*s;return d*cos(q)*a;}
      void main(){vec2 p=mod(w.xz,8192.);float r=length(w.xz-eye.xz);vec2 n=g(p,vec2(.8,.6),.19,1.1,.05)+g(p,vec2(-.5,.86),.31,1.5,.045)+g(p,vec2(.2,-.98),.67,2.1,.04)+g(p,vec2(-.93,-.36),1.27,2.9,.035)+g(p,vec2(.6,-.8),2.7,3.7,.03);
      float nr=1.-smoothstep(20.,140.,r);if(nr>0.){vec2 q=p+vec2(sn(p*.7+wt*.3),sn(p*.7+9.-wt*.25))*1.6;n+=(g(q,vec2(.34,.94),4.6,5.,.03)+g(q,vec2(-.88,.47),6.9,6.2,.026)+g(q,vec2(.97,-.24),9.7,7.7,.02))*nr;}
      n*=(.55+.9*sn(p*.021+wt*.02))/(1.+r*.004);vec3 N=normalize(vec3(-n.x,1.,-n.y)),V=normalize(eye-w);float nv=max(dot(N,V),0.),f=.025+.975*pow(1.-nv,4.6);vec3 R=reflect(-V,N);R.y=abs(R.y);vec3 c2=skyBase(R);
      if(mon>0.){vec4 q=mm*vec4(w,1.);vec2 st=q.xy/q.w+N.xz*(.035+1.1/(r+4.));vec2 e=smoothstep(vec2(0.),vec2(.04),st)*smoothstep(vec2(0.),vec2(.04),1.-st);c2=mix(c2,textureLod(mir,clamp(st,.001,.999),smoothstep(0.,300.,r)*1.2).rgb,e.x*e.y*(1.-smoothstep(1400.,4200.,r)));}
      float cr=clamp(dot(n,normalize(sun.xz+1e-4))*3.+.35,0.,1.);vec3 body=deep*(.75+.5*sun.y)+vec3(.0,.055,.05)*cr*sc*(1.-f);vec3 c=mix(body,c2,clamp(f*1.05+.04,0.,1.));
      float s=max(dot(reflect(-sun,N),V),0.);c+=sc*(pow(s,420.)*9.+pow(s,40.)*.16);float k=1.-exp(-dens*dens*z*z);c=mix(c,fog,k);gl_FragColor=vec4(c,mix(mix(.7,.97,f),1.,smoothstep(150.,900.,r)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
    const g = new THREE.RingGeometry(.01, 44000, 64, 24); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y), k = (r / 44000) ** 2.2; p.setXY(i, x * k, y * k); } g.rotateX(-Math.PI / 2); const m = this.sea = new THREE.Mesh(g, this.seaMat); m.frustumCulled = false; m.renderOrder = 2; this.root.add(m);
    // Ask the graphics card whether any near water is in view; if not, the reflection is not drawn at all
    const gl = this.r.getContext(), d = this.probe = new THREE.Mesh(new THREE.CircleGeometry(1500, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, transparent: true, fog: false })); d.frustumCulled = false; d.renderOrder = 1; d.layers.set(FAINT); this.root.add(d); const o = this.see = { q: gl.createQuery(), on: false, wait: false, any: true, age: 0 };
    d.onBeforeRender = () => { if (!o.wait && !o.on) { gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, o.q); o.on = true; } }; d.onAfterRender = () => { if (o.on) { gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE); o.on = false; o.wait = true; o.age = 0; } };
  }
  // The sea shows the world upside down
  reflect(cam, w, h) {
    const o = this.see, gl = this.r.getContext(), q = this.tier; if (o.wait && (gl.getQueryParameter(o.q, gl.QUERY_RESULT_AVAILABLE) || ++o.age > 30)) { o.any = o.age > 30 || !!gl.getQueryParameter(o.q, gl.QUERY_RESULT); o.wait = false; } if (q === 'low') return; this.n = (this.n || 0) + 1; if (!o.any) { this.mir.on.value = 0; return; }
    const k = q === 'high' ? .5 : .3; this.mir.size(w * k, h * k, 0); if (q === 'high' || this.n % 2 || !this.mir.on.value) this.mir.draw(this.r, this.scene, cam, [this.sea, this.probe], .02);
  }
  roadsMesh() { // ribbons laid on the ground, and causeways standing in the sea
    for (const r of roads) { for (let a = 0; a < r.pts.length - 1; a += 40) { const P = [], C = [], U = [], I = [], pts = r.pts.slice(a, a + 41), sub = []; const at = pts[0]; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 4; k++) { const p = pts[i], q = pts[i + 1], t = k / 4; sub.push({ x: lerp(p.x, q.x, t), z: lerp(p.z, q.z, t), h: lerp(p.h, q.h, t), over: p.over || q.over, dx: q.x - p.x, dz: q.z - p.z, first: k === 0 }); } sub.push({ ...pts[pts.length - 1], dx: pts[pts.length - 1].x - pts[pts.length - 2].x, dz: pts[pts.length - 1].z - pts[pts.length - 2].z });
      let len = 0; const tar = r.long || ['city', 'farm', 'coast'].includes(r.a.theme); sub.forEach((s, i) => { const l = Math.hypot(s.dx, s.dz) || 1, nx = -s.dz / l, nz = s.dx / l; if (i) len += Math.hypot(s.x - sub[i - 1].x, s.z - sub[i - 1].z); const n = P.length / 3; for (const [o, c] of [[-ROAD, 0], [-ROAD * .86, 1], [-.12, 1], [-.12, 2], [.12, 2], [.12, 1], [ROAD * .86, 1], [ROAD, 0]]) { const x = s.x + nx * o, z = s.z + nz * o; P.push(x - at.x, (s.over ? s.h : Math.max(ground(x, z), s.h - 1) + .07) - at.h, z - at.z); const k = c === 2 && tar && i % 2 ? [.7, .64, .42] : tar ? (c ? [.055, .055, .06] : [.24, .18, .11]) : (c ? [.33, .22, .13] : [.27, .19, .1]); C.push(...k); U.push(o / 3, len / 3); } if (i) for (let j = 0; j < 7; j++) { const a0 = n - 8 + j, b0 = n + j; I.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) if (nn.getY(i) < 0) { nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i)); } const m = new THREE.Mesh(g, this.roadMat); m.position.set(at.x, at.h, at.z); m.receiveShadow = true; this.root.add(m);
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

  update(e, dt, slow = 1, foot = null) {
    this.time += dt; this.u.t.value = this.time; const w = this.seaMat.uniforms; w.wt.value = this.time % 6283; w.eye.value.copy(e); this.sea.position.set(e.x, 0, e.z); this.probe.position.set(e.x, 0, e.z); this.dome.position.copy(e); this.theme = e.y > 900 ? 'sea' : isleAt(e.x, e.z, 1.5)?.theme || 'sea'; this.breathe(dt);
    this.terrain(e, 5 * slow); let n = 0; const o = this.towns.slice().sort((a, b) => Math.hypot(a.p.x - e.x, a.p.z - e.z) - a.p.r - Math.hypot(b.p.x - e.x, b.p.z - e.z) + b.p.r); for (const t of o) if (this.town(t, e) && ++n >= 1 * slow) break;
    this.sc.update(e, foot, this.theme, this.time, slow > 1 ? 1e6 : 3); this.pl.update(e, this.q, slow); const s = this.sun, q = this.q.reach || 60, g = 2 * q / (this.q.shadow || 1024), x = Math.round(e.x / g) * g, z = Math.round(e.z / g) * g; s.target.position.set(x, e.y, z); s.position.set(x, e.y, z).addScaledVector(this.sunDir, 200); s.target.updateMatrixWorld();
  }
  // Finish everything around a spot before showing it
  settle(e) { for (let i = 0; i < 400; i++) { this.update(e, 0, 1e6); if (!this.waiting) break; } for (let i = 0; i < 60; i++) { let any = false; for (const t of this.towns) any = this.town(t, e) || any; if (!any) break; } }
  dispose() { this.scene.remove(this.root, this.sun, this.sun.target, this.amb); this.root.traverse(o => o.geometry?.dispose()); this.sun.shadow.map?.dispose(); this.mir.free(); }
}
