// Everything that happens to the picture after the world is drawn: sunbeams, glow, then the film grade.
// The world is drawn into a high-range picture first, so a lamp can be ten times brighter than a white wall.
import * as THREE from '../lib/three.module.min.js';

export const GFX = {
  high: { aa: 4, steps: 26, beam: .5, taps: 26, glow: 6, max: 5.2e6 },
  medium: { aa: 2, steps: 12, beam: .34, taps: 16, glow: 5, max: 2.4e6 },
  low: { aa: 0, steps: 0, beam: .25, taps: 12, glow: 4, max: 1.3e6 }
};

// How each place is coloured. wb: white balance, lo/hi: tint of shadows and lights, con: contrast, sat: colour,
// glow: bloom, beam: sunbeams, vig: darker corners, grain: film grain
const base = { exp: 1.1, wb: [1, 1, 1], lo: [0, 0, 0], hi: [0, 0, 0], con: .3, sat: 1.06, vib: .16, black: 0, vig: .24, grain: .022, glow: .1, beam: 1 };
const look = o => ({ ...base, ...o });
export const LOOKS = {
  arena: look({ exp: 1.08, wb: [1.05, 1, .93], lo: [-.022, .004, .034], hi: [.03, .01, -.03], con: .34, glow: .11 }),
  ghat: look({ wb: [1.06, 1, .91], lo: [-.014, .002, .034], hi: [.034, .012, -.03], con: .32 }),
  desert: look({ exp: 1.04, wb: [1.08, 1, .87], lo: [-.004, .004, .03], hi: [.036, .014, -.034], con: .34, sat: 1.08 }),
  snow: look({ exp: 1.0, wb: [.96, 1, 1.07], lo: [-.016, .004, .036], hi: [.012, .006, -.004], con: .3, sat: 1.0, glow: .12 }),
  tea: look({ wb: [1.01, 1.01, .95], lo: [-.02, .01, .018], hi: [.024, .016, -.022], con: .3, sat: 1.1 }),
  farm: look({ exp: 1.12, wb: [1.05, 1.01, .9], lo: [-.012, .006, .024], hi: [.032, .018, -.03], con: .3, sat: 1.12 }),
  city: look({ wb: [1.02, 1, .97], lo: [-.02, .004, .034], hi: [.026, .008, -.016], con: .38, sat: .98 }),
  south: look({ wb: [1.05, 1, .92], lo: [-.012, .004, .028], hi: [.03, .012, -.024], con: .34, sat: 1.1 }),
  backwater: look({ wb: [1.0, 1.01, .97], lo: [-.024, .01, .026], hi: [.026, .014, -.018], con: .3, sat: 1.12 }),
  jungle: look({ exp: 1.14, wb: [1.01, 1.02, .93], lo: [-.024, .012, .014], hi: [.028, .018, -.026], con: .36, sat: 1.04, beam: 1.5 }),
  coast: look({ wb: [1.03, 1, .95], lo: [-.024, .006, .036], hi: [.03, .01, -.02], con: .32, sat: 1.14 }),
  boulder: look({ wb: [1.06, 1, .9], lo: [-.008, .002, .03], hi: [.032, .012, -.026], con: .34 }),
  salt: look({ exp: .98, wb: [1.02, 1, .97], lo: [-.014, .002, .034], hi: [.014, .004, -.006], con: .3, sat: 1.02, glow: .12 }),
  sea: look({ wb: [1.0, 1, .99], lo: [-.024, .006, .034], hi: [.026, .01, -.016], con: .3, sat: 1.1 }),
  dusk: look({ exp: 1.2, wb: [1.04, 1, 1.0], lo: [-.012, -.002, .044], hi: [.036, .01, -.034], con: .34, sat: 1.02, vib: .1, glow: .17, beam: 1.4, vig: .32, grain: .032 })
};
const KEYS = Object.keys(base);

const VS = 'out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}';
const HEAD = 'precision highp float;precision highp sampler2D;in vec2 uv;layout(location=0) out vec4 o;\n';
const IGN = 'float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}\n';

// Sunbeams. Walks from the eye to the surface and asks the shadow map at each step whether the sun gets there,
// then adds the long rays that spread around the sun itself when something stands in front of it.
const BEAM = HEAD + IGN + `
uniform sampler2D dep,shad;uniform mat4 inv,cw,sm;uniform vec3 eye,sun,sc;uniform vec2 sp;uniform float reach,dens,base,fall,t,front,ray,aspect;
float un(vec4 v){return dot(v,vec4(1.,1./256.,1./65536.,1./16777216.)*(255./256.));}
float lit(vec3 p){vec3 q=(sm*vec4(p,1.)).xyz;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.||q.z>1.)return 1.;return step(q.z-.0012,un(texture(shad,q.xy)));}
void main(){
  float d=texture(dep,uv).x;vec4 v=inv*vec4(uv*2.-1.,d*2.-1.,1.);vec3 q=v.xyz/v.w;float L=length(q);vec3 dir=(cw*vec4(q/L,0.)).xyz;float mu=dot(dir,sun),n=ign(gl_FragCoord.xy),sum=0.;
  if(d<.02){o=vec4(0.,0.,0.,.3);return;}
#if STEPS>0
  float T=min(L,reach),last=0.;
  for(int i=0;i<STEPS;i++){float k=(float(i)+n)/float(STEPS);k=k*sqrt(k);float s=T*k,w=s-last;last=s;vec3 p=eye+dir*s;float m=.62+.38*sin(p.x*.31+t*.23+sin(p.z*.27-t*.17)*1.7)*sin(p.y*.42+p.z*.2-t*.11);sum+=lit(p)*exp(-max(p.y-base,0.)*fall)*m*w*exp(-s*dens*.55);}
#endif
  float ph=.055+.95*(1.-.5625)/pow(1.5625-1.5*mu*.9+1e-3,1.5)*.16;vec3 c=sc*sum*dens*ph;
  if(front>0.){vec2 st=(sp-uv)/float(TAPS)*.92,x=uv+st*n;float a=0.,w=1.;for(int i=0;i<TAPS;i++){vec2 y=clamp(x,vec2(.002),vec2(.998));a+=step(.9999995,texture(dep,y).x)*w;w*=.955;x+=st;}
    float r=length((sp-uv)*vec2(aspect,1.));c+=sc*a/float(TAPS)*front*ray*(.34*exp(-r*2.3)+.05*exp(-r*.7));}
  o=vec4(c/(1.+max(c.r,max(c.g,c.b))*.9),min(L,6e4));
}`;
const SOFT = HEAD + `uniform sampler2D src;uniform vec2 px;void main(){vec4 c=texture(src,uv);float W=.2,z=c.a;vec3 s=c.rgb*W;for(int i=-4;i<=4;i++){if(i==0)continue;vec4 q=texture(src,uv+px*float(i));float w=(.18-abs(float(i))*.03)*exp(-abs(q.a-z)/(z*.12+.4));s+=q.rgb*w;W+=w;}o=vec4(s/W,z);}`;

const PICK = HEAD + `uniform sampler2D src;uniform vec2 px;uniform float cut;vec3 g(vec2 d){vec3 c=min(texture(src,uv+px*d).rgb,vec3(48.));return max(c,vec3(0.));}
vec3 k(vec3 c){float b=max(c.r,max(c.g,c.b)),s=clamp(b-cut+.6,0.,1.2);s=s*s/2.4;return c*max(s,b-cut)/max(b,1e-4);}
void main(){vec3 a=g(vec2(-1.,-1.)),b=g(vec2(1.,-1.)),c=g(vec2(-1.,1.)),d=g(vec2(1.,1.)),e=g(vec2(0.));vec4 w=1./(1.+vec4(max(a.r,max(a.g,a.b)),max(b.r,max(b.g,b.b)),max(c.r,max(c.g,c.b)),max(d.r,max(d.g,d.b)))*.35);float x=1./(1.+max(e.r,max(e.g,e.b))*.35);o=vec4(k((a*w.x+b*w.y+c*w.z+d*w.w+e*x)/(w.x+w.y+w.z+w.w+x)),1.);}`;
const DOWN = HEAD + `uniform sampler2D src;uniform vec2 px;vec3 g(float x,float y){return texture(src,uv+px*vec2(x,y)).rgb;}
void main(){vec3 c=g(0.,0.)*.125;c+=(g(-1.,-1.)+g(1.,-1.)+g(-1.,1.)+g(1.,1.))*.125;c+=(g(-2.,0.)+g(2.,0.)+g(0.,-2.)+g(0.,2.))*.0625;c+=(g(-2.,-2.)+g(2.,-2.)+g(-2.,2.)+g(2.,2.))*.03125;o=vec4(c,1.);}`;
const UP = HEAD + `uniform sampler2D src;uniform vec2 px;uniform float k;vec3 g(float x,float y){return texture(src,uv+px*vec2(x,y)).rgb;}
void main(){vec3 c=g(0.,0.)*4.+(g(-1.,0.)+g(1.,0.)+g(0.,-1.)+g(0.,1.))*2.+g(-1.,-1.)+g(1.,-1.)+g(-1.,1.)+g(1.,1.);o=vec4(c/16.*k,1.);}`;

// The last pass: add the light, bring it into screen range the way film does, then grade.
const GRADE = HEAD + IGN + `
uniform sampler2D src,dep,beam,glow;uniform vec2 px,bp;uniform mat4 inv;uniform float exp_,glowK,beamK,con,sat,vib,black,vig,grain,t,aspect;uniform vec3 wb,lo,hi;
vec3 fit(vec3 v){vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;return a/b;}
vec3 aces(vec3 c){const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);return clamp(B*fit(A*(c/.6)),0.,1.);}
vec3 enc(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(vec3(.0031308),c));}
float lu(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 get(vec2 p){return max(texture(src,p).rgb,vec3(0.));}
#ifdef SMOOTH
float q(vec3 c){float l=lu(c);return sqrt(l/(1.+l));}
vec3 pic(){vec3 m=get(uv);float a=q(get(uv+px*vec2(-1.,-1.))),b=q(get(uv+px*vec2(1.,-1.))),c=q(get(uv+px*vec2(-1.,1.))),d=q(get(uv+px*vec2(1.,1.))),e=q(m),l=min(e,min(min(a,b),min(c,d))),h=max(e,max(max(a,b),max(c,d)));if(h-l<max(.035,h*.11))return m;
  vec2 r=vec2((c+d)-(a+b),(a+c)-(b+d));float s=1./(min(abs(r.x),abs(r.y))+max((a+b+c+d)*.03,.008));r=clamp(r*s,-6.,6.)*px;vec3 A=.5*(get(uv+r*(-.16667))+get(uv+r*.16667)),B=A*.5+.25*(get(uv-r*.5)+get(uv+r*.5));float z=q(B);return z<l||z>h?A:B;}
#else
vec3 pic(){return get(uv);}
#endif
vec3 beams(){
#ifdef CLEAN
  float d=texture(dep,uv).x;if(d<.02)return vec3(0.);vec4 v=inv*vec4(uv*2.-1.,d*2.-1.,1.);float z=min(length(v.xyz/v.w),6e4),W=1e-4;vec3 s=vec3(0.);for(int i=0;i<4;i++){vec4 c=texture(beam,uv+bp*(vec2(i&1,i>>1)-.5));float w=1./(1e-3+abs(c.a-z)/(z+1.));s+=c.rgb*w;W+=w;}return s/W;
#else
  return texture(beam,uv).rgb;
#endif
}
void main(){
  vec3 c=pic()+beams()*beamK;c=c+texture(glow,uv).rgb*glowK;
  c=enc(aces(c*exp_*wb));float l=lu(c);
  c+=lo*(1.-l)*(1.-l)*(l*3.+.12)+hi*l*(1.6-l);                                   // cool shadows, warm lights
  c=mix(c,c*c*(3.-2.*c),con);c=c*(1.-black)+black;                                // film curve
  l=lu(c);float ch=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));c=mix(vec3(l),c,sat+vib*(1.-ch)*step(.02,ch));
  vec2 p=(uv-.5)*vec2(mix(1.,aspect,.45),1.);c*=1.-vig*smoothstep(.3,1.05,length(p)*1.35);
  float n=ign(gl_FragCoord.xy+fract(t*7.13)*61.)+ign(gl_FragCoord.yx*1.37+fract(t*3.77)*43.)-1.;c+=n*(grain*(1.-l*.7)+.004);
  o=vec4(clamp(c,0.,1.),1.);
}`;

export class Post {
  constructor(renderer) {
    this.r = renderer; const gl = this.gl = renderer.getContext(); this.ok = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); g.setDrawRange(0, 3); this.tri = new THREE.Mesh(g); this.tri.frustumCulled = false; this.scene.add(this.tri);
    this.now = structuredClone(LOOKS.arena); this.mips = []; this.sunV = new THREE.Vector3(); this.f = new THREE.Vector3(); this.none = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.none.needsUpdate = true; this.q = GFX.high; this.w = this.h = 0;
  }
  pass(fs, u, defs, blend) { return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'precision highp float;' + VS, fragmentShader: fs, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), defines: defs || {}, depthTest: false, depthWrite: false, toneMapped: false, ...(blend ? { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true } : { blending: THREE.NoBlending }) }); }
  quality(tier) {
    if (this.tier === tier && this.mEnd) return; this.tier = tier; const q = this.q = GFX[tier], V2 = () => new THREE.Vector2(), V3 = () => new THREE.Vector3(), M4 = () => new THREE.Matrix4(); this.w = 0; if (!this.ok) return; for (const k of ['mBeam', 'mSoft', 'mPick', 'mDown', 'mUp', 'mEnd']) this[k]?.dispose();
    this.mBeam = this.pass(BEAM, { dep: null, shad: this.none, inv: M4(), cw: M4(), sm: M4(), eye: V3(), sun: V3(), sc: V3(), sp: V2(), reach: 60, dens: .01, base: 0, fall: .1, t: 0, front: 0, ray: 1, aspect: 1 }, { STEPS: q.steps, TAPS: q.taps });
    this.mSoft = this.pass(SOFT, { src: null, px: V2() }); this.mPick = this.pass(PICK, { src: null, px: V2(), cut: 1.55 }); this.mDown = this.pass(DOWN, { src: null, px: V2() }); this.mUp = this.pass(UP, { src: null, px: V2(), k: 1 }, null, true);
    this.mEnd = this.pass(GRADE, { src: null, dep: null, beam: null, glow: null, px: V2(), bp: V2(), inv: M4(), exp_: 1, glowK: .1, beamK: 1, con: 0, sat: 1, vib: 0, black: 0, vig: 0, grain: 0, t: 0, aspect: 1, wb: V3(), lo: V3(), hi: V3() }, { ...(tier === 'low' ? { SMOOTH: 1 } : { CLEAN: 1 }) });
  }
  // the most pixels this setting may use for a window of this size
  ratio(w, h, want) { return Math.min(want, Math.sqrt(this.q.max / (w * h))); }
  target(w, h, o = {}) { return new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, ...o }); }
  size() {
    const { width: w, height: h } = this.r.domElement; if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.free(); const q = this.q, d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter;
    this.a = this.target(w, h, { depthBuffer: true, depthTexture: d, samples: q.aa }); this.b0 = this.target(w * q.beam, h * q.beam); this.b1 = this.target(w * q.beam, h * q.beam); let x = w, y = h; const first = this.tier === 'low' ? 4 : 2; for (let i = 0; i < q.glow; i++) { x = Math.max(2, x / (i ? 2 : first)); y = Math.max(2, y / (i ? 2 : first)); this.mips.push(this.target(x, y)); }
  }
  free() { for (const t of [this.a, this.b0, this.b1, ...this.mips]) if (t) { t.depthTexture?.dispose(); t.dispose(); } this.mips = []; this.a = null; }
  go(m, to) { this.tri.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  // Slide towards the colours of a place, so crossing to the next island never jumps
  toward(name, dt, dark) { const a = LOOKS[name] || LOOKS.sea, n = this.now, k = dt >= 1 ? 1 : 1 - Math.exp(-dt * 1.4), d = LOOKS.dusk; for (const q of KEYS) { const f = (x, y) => dark ? y * .8 + x * .2 : x; if (Array.isArray(a[q])) for (let i = 0; i < 3; i++) n[q][i] += (f(a[q][i], d[q][i]) - n[q][i]) * k; else n[q] += (f(a[q], d[q]) - n[q]) * k; } }

  // o: sun (light), dir (towards the sun), reach, dens, base, fall, ray, t
  draw(scene, cam, hands, o) {
    const r = this.r, gl = this.gl; if (!this.ok) { r.setRenderTarget(null); r.clear(); r.render(scene, cam); if (hands) { r.clearDepth(); r.render(hands.scene, hands.cam); } return; }
    this.size(); const q = this.q, L = this.now, map = r.toneMapping, auto = r.shadowMap.autoUpdate; r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(this.a); r.clear(); r.render(scene, cam);
    r.shadowMap.autoUpdate = false; if (hands) { gl.depthRange(0, .02); r.render(hands.scene, hands.cam); gl.depthRange(0, 1); } // the gun takes the front slice of depth, so beams can tell it apart
    const b = this.mBeam.uniforms, s = o.sun, on = q.steps && s.castShadow && s.shadow.map; b.dep.value = this.a.depthTexture; b.shad.value = on ? s.shadow.map.texture : this.none; b.inv.value.copy(cam.projectionMatrixInverse); b.cw.value.copy(cam.matrixWorld); if (on) b.sm.value.copy(s.shadow.matrix); b.eye.value.setFromMatrixPosition(cam.matrixWorld); b.sun.value.copy(o.dir); b.sc.value.set(s.color.r, s.color.g, s.color.b).multiplyScalar(s.intensity); b.reach.value = o.reach; b.dens.value = on ? o.dens : 0; b.base.value = o.base; b.fall.value = o.fall; b.t.value = o.t % 1000; b.aspect.value = cam.aspect;
    cam.getWorldDirection(this.f); const c = this.f.dot(o.dir), v = this.sunV.copy(o.dir).multiplyScalar(1e3).add(b.eye.value).project(cam), off = Math.max(0, Math.max(Math.abs(v.x), Math.abs(v.y)) - 1); b.front.value = c > .05 && v.z > 0 ? Math.min(1, (c - .05) * 4) * Math.max(0, 1 - off / .8) : 0; b.sp.value.set(v.x * .5 + .5, v.y * .5 + .5); b.ray.value = o.ray ?? 1;
    this.go(this.mBeam, this.b0); const x = this.mSoft.uniforms; x.src.value = this.b0.texture; x.px.value.set(1 / this.b0.width, 0); this.go(this.mSoft, this.b1); x.src.value = this.b1.texture; x.px.value.set(0, 1 / this.b0.height); this.go(this.mSoft, this.b0);
    const M = this.mips, p = this.mPick.uniforms; p.src.value = this.a.texture; p.px.value.set(1 / this.w, 1 / this.h); this.go(this.mPick, M[0]); const d = this.mDown.uniforms; for (let i = 1; i < M.length; i++) { d.src.value = M[i - 1].texture; d.px.value.set(1 / M[i - 1].width, 1 / M[i - 1].height); this.go(this.mDown, M[i]); }
    const u = this.mUp.uniforms; for (let i = M.length - 1; i > 0; i--) { u.src.value = M[i].texture; u.px.value.set(1 / M[i].width, 1 / M[i].height); u.k.value = 1.05; this.go(this.mUp, M[i - 1]); }
    const e = this.mEnd.uniforms; e.src.value = this.a.texture; e.dep.value = this.a.depthTexture; e.beam.value = this.b0.texture; e.glow.value = M[0].texture; e.px.value.set(1 / this.w, 1 / this.h); e.bp.value.set(1 / this.b0.width, 1 / this.b0.height); e.inv.value.copy(cam.projectionMatrixInverse); e.exp_.value = L.exp; e.glowK.value = L.glow; e.beamK.value = L.beam; for (const k of ['con', 'sat', 'vib', 'black', 'vig', 'grain']) e[k].value = L[k]; e.wb.value.fromArray(L.wb); e.lo.value.fromArray(L.lo); e.hi.value.fromArray(L.hi); e.t.value = o.t % 97; e.aspect.value = cam.aspect; this.go(this.mEnd, null);
    r.toneMapping = map; r.shadowMap.autoUpdate = auto;
  }
}
