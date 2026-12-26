// Painted surfaces for physically based light. The graphics card paints each one at load: colour, the direction
// every grain faces, how rough it is, how much sky reaches it and where bare metal shows. No image files ship.
import * as THREE from '../lib/three.module.min.js';

const LIB = `precision highp float;in vec2 uv;layout(location=0) out vec4 o;uniform float px;
struct S{vec3 c;float a,h,r,m,o;}; // colour, how much of the paint covers it, height, roughness, metal, open sky
float h1(vec2 p){p=fract(p*vec2(.1031,.1030)+vec2(.071,.113));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.31);}
vec2 h2(vec2 p){return vec2(h1(p),h1(p+37.7));}
float vn(vec2 p,vec2 n){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);vec2 a=mod(i,n),b=mod(i+1.,n);return mix(mix(h1(a),h1(vec2(b.x,a.y)),f.x),mix(h1(vec2(a.x,b.y)),h1(b),f.x),f.y);}
float fb(vec2 u,vec2 n){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(u*n+float(i)*19.,n);n*=2.;a*=.5;}return s/.96875;}
// cracked cells: x distance to the edge, y the cell's own number, z distance to its middle
vec3 vo(vec2 u,float n,float j){vec2 p=u*n,i=floor(p),f=fract(p),mg=vec2(0.),mr=vec2(0.);float d=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),q=h2(mod(i+g,n))*j+.5*(1.-j),r=g+q-f;float k=dot(r,r);if(k<d){d=k;mr=r;mg=g;id=h1(mod(i+g,n)+5.);}}float e=9.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 g=mg+vec2(x,y),q=h2(mod(i+g,n))*j+.5*(1.-j),r=g+q-f;if(dot(mr-r,mr-r)>1e-5)e=min(e,dot(.5*(mr+r),normalize(r-mr)));}return vec3(e,id,sqrt(d));}
// cut stones in rows: x height of the stone's face, y its own number
vec2 blocks(vec2 u,float rows,float cols,float joint,float seed){float j=floor(u.y*rows),n=cols+floor(h1(vec2(j,seed))*2.),x=(fract(u.x+h1(vec2(j,seed+3.))))*n,c=floor(x);
  float a=c+(h1(vec2(j*7.+c,seed+1.))-.5)*.4*step(.5,c),d=mod(c+1.,n),b=c+1.+(h1(vec2(j*7.+d,seed+1.))-.5)*.4*step(.5,d);if(x<a){c=mod(c-1.+n,n);b=a;a=a-.7;}else if(x>b){c=mod(c+1.,n);a=b;b=b+.7;}
  float e=min(min(x-a,b-x)/n,min(fract(u.y*rows),1.-fract(u.y*rows))/rows);return vec2(smoothstep(joint*.35,joint*1.25,e),h1(vec2(j*7.+c,seed+2.)));}
`;
const KIND = {
  plaster: [.010, `S surf(vec2 u){S s;float n=fb(u,vec2(4.)),m=fb(u+.37,vec2(3.)),f=fb(u,vec2(37.)),k=smoothstep(.7,.725,m+(f-.5)*.12),e=smoothstep(.665,.71,m+(f-.5)*.12);
    vec3 v=vo(u+fb(u,vec2(7.))*.03,5.,.9);float cr=(1.-smoothstep(.0,.012,v.x))*step(.62,fb(u+.7,vec2(4.)));vec2 b=u*vec2(16.,40.);b.x+=.5*mod(floor(b.y),2.);vec2 g=fract(b),w=min(g,1.-g);float mr=smoothstep(.03,.09,w.x)*smoothstep(.08,.2,w.y),id=h1(mod(floor(b),vec2(16.,40.)));
    float st=smoothstep(.5,.85,fb(vec2(u.x,u.y*.12+.2),vec2(23.,3.)))*.16;float p=.93+(n-.5)*.24+(f-.5)*.1-st-e*(1.-k)*.12;vec3 br=mix(vec3(.62,.58,.52),mix(vec3(.62,.33,.22),vec3(.78,.46,.32),id)*(.8+f*.45),mr);
    s.c=mix(vec3(p,p*.995,p*.98),br,k)*(1.-cr*.35);s.a=1.-k*.8;s.h=mix(.72+(n-.5)*.3+(f-.5)*.07-e*.04,.3+mr*.16+f*.08,k)-cr*.12;s.r=mix(.86+(f-.5)*.16-n*.06,.94,k);s.m=0.;s.o=mix(1.-e*.25,.62+.3*mr,k)*(1.-cr*.4);return s;}`],
  stone: [.018, `S surf(vec2 u){S s;vec2 b=blocks(u,6.,3.,.0065,9.);float n=fb(u+b.y*3.,vec2(8.)),f=fb(u,vec2(41.)),q=fb(u,vec2(5.)),ch=vn(vec2(u.x*64.+u.y*64.,u.y*128.-u.x*64.),vec2(64.));
    float pit=smoothstep(.66,.8,vn(u*70.,vec2(70.)))*.5,ms=smoothstep(.5,.72,q+(1.-b.x)*.26)*.75;float v=(.74+b.y*.24+(n-.5)*.5)*(.8+.2*b.x)*(1.-pit*.16);s.c=mix(vec3(v,v*.99,v*.97),vec3(.6,.62,.42)*(.7+f*.6),ms*(1.-b.x*.72)*.8);s.a=1.-ms*.45*(1.-b.x*.7);
    s.h=b.x*.6+(n-.5)*.3+(f-.5)*.12+ch*.07-pit*.14;s.r=.8+(f-.5)*.24+(1.-b.x)*.12;s.m=0.;s.o=.62+.38*b.x-pit*.12;return s;}`],
  pave: [.012, `S surf(vec2 u){S s;vec2 b=blocks(u,5.,3.,.0052,21.);float n=fb(u+b.y*5.,vec2(6.)),f=fb(u,vec2(47.)),q=fb(u+.2,vec2(3.));vec3 v=vo(u+n*.02,7.,1.);float cr=(1.-smoothstep(.0,.014,v.x))*step(.74,b.y)*b.x;
    float w=smoothstep(.3,.7,q),d=(1.-b.x);float t=(.76+b.y*.22+(n-.5)*.4)*(.8+.2*b.x)*(1.-cr*.28);s.c=mix(vec3(t),vec3(.86,.74,.56)*(.72+f*.4),d*.5);s.a=1.-d*.25;s.h=b.x*.58+(n-.5)*.2*(1.-w*.5)+(f-.5)*.09*(1.-w*.6)+(b.y-.5)*.16*b.x-cr*.3;s.r=clamp(mix(.86,.5,w*b.x)+(f-.5)*.22+d*.2,.3,1.);s.m=0.;s.o=.64+.36*b.x-cr*.2;return s;}`],
  wood: [.012, `S surf(vec2 u){S s;float p=u.x*5.,i=floor(p),e=min(fract(p),1.-fract(p)),id=h1(vec2(i,3.));vec2 k=vec2(fract(p)-.3-id*.4,(fract(u.y+id)-.5)*2.6);float kn=exp(-dot(k,k)*34.);float g=fb(vec2(u.x+kn*.025,u.y+id),vec2(60.,4.)),f=fb(u,vec2(90.,24.)),r=.5+.5*sin((g*26.+kn*16.));
    float gap=smoothstep(.02,.07,e),nl=1.-smoothstep(.006,.0085,length(vec2((fract(p)-.5)/5.,fract(u.y*2.+.1)/2.-.05)));float v=(.72+id*.26)*(.74+g*.42+r*.09)*(1.-kn*.5);v*=mix(.32,1.,gap);s.c=mix(vec3(v,v*.97,v*.93),vec3(.24,.2,.18),nl);s.a=1.;s.h=gap*.55+g*.22+r*.06+f*.1-nl*.2;s.r=mix(.74+(f-.5)*.26-r*.07,.45,nl);s.m=nl*.6;s.o=.4+.6*gap;return s;}`],
  metal: [.02, `S surf(vec2 u){S s;float w=.5+.5*sin(u.x*75.3982),n=fb(u,vec2(5.)),f=fb(u,vec2(53.)),q=fb(u+.61,vec2(4.)),dr=fb(vec2(u.x,u.y*.1),vec2(31.,2.));float ru=smoothstep(.56,.68,q+(f-.5)*.2+(dr-.5)*.22),sc=smoothstep(.93,.97,vn(vec2(u.x*9.+u.y*3.,u.y*160.),vec2(3.,160.)))*.6;
    float v=.86+w*.08+(n-.5)*.24;s.c=mix(vec3(v),mix(vec3(.36,.17,.08),vec3(.66,.36,.17),f)*1.1,ru*.86);s.c=mix(s.c,vec3(.92),sc*(1.-ru)*.4);s.a=1.-ru*.62-sc*.3;s.h=.3+w*.5+(f-.5)*.08*(1.+ru*3.)+(n-.5)*.22;s.r=mix(.36+(f-.5)*.2+n*.1,.93,ru);s.m=mix(.42,.05,ru)+sc*.4;s.o=.72+.28*w-ru*.08;return s;}`],
  tile: [.05, `S surf(vec2 u){S s;vec2 p=u*vec2(8.,5.);float j=floor(p.y);vec2 g=fract(p),c=mod(floor(p),vec2(8.,5.));float id=h1(c+2.),x=(g.x-.5)*2.,b=sqrt(max(0.,1.-x*x*.96)),lip=smoothstep(.0,.05,g.y),f=fb(u,vec2(47.)),n=fb(u,vec2(6.));float sk=(id-.5)*.12;
    float v=(.74+id*.34)*(.8+f*.36)*(.6+.4*b);float ms=smoothstep(.55,.75,n+(1.-b)*.2)*.6;s.c=mix(vec3(v,v*.96,v*.92)*mix(.5,1.,lip),vec3(.3,.31,.22),ms*(1.-b*.5));s.a=1.-ms*.35;s.h=b*.6+(1.-g.y)*.26+sk*b+(f-.5)*.06-(1.-lip)*.2;s.r=.78+(f-.5)*.24+ms*.12;s.m=0.;s.o=(.42+.58*b)*mix(.5,1.,lip);return s;}`],
  tar: [.0045, `S surf(vec2 u){S s;vec3 v=vo(u,170.,.9),c=vo(u+fb(u,vec2(9.))*.05,4.,1.);float f=fb(u,vec2(30.)),n=fb(u,vec2(4.)),cr=(1.-smoothstep(.0,.012,c.x))*step(.5,fb(u+.4,vec2(3.))),gr=smoothstep(.62,.2,v.z);float w=smoothstep(.35,.7,n);float t=.8+(v.y-.5)*.36*gr+(f-.5)*.3+(n-.5)*.3;s.c=vec3(t)*(1.-cr*.5);s.a=1.;s.h=.4+gr*.3*(1.-w*.4)+(n-.5)*.2-cr*.4;s.r=.9-w*.2+(f-.5)*.14;s.m=0.;s.o=.75+.25*gr-cr*.4;return s;}`]
};
// Four grounds stacked in one texture: soil, turf, sand, rock. Red and green hold the slope, blue the shade, alpha the roughness.
const GROUND = [
  [.030, `vec3 gnd(vec2 u){float f=fb(u,vec2(40.)),n=fb(u,vec2(6.));vec3 v=vo(u,26.,1.);float p=step(.8,v.y)*smoothstep(.46,.2,v.z),q=smoothstep(.0,.09,vo(u+f*.02,9.,1.).x);return vec3(.4+(n-.5)*.4+p*.34+(f-.5)*.2+q*.06,.5+(n-.5)*.22+(f-.5)*.24+p*.12-(1.-q)*.05,.94-p*.24);}`],
  [.030, `vec3 gnd(vec2 u){float h=0.,c=0.;for(int i=0;i<5;i++){vec2 m=i==0?vec2(21.,8.):i==1?vec2(17.,-19.):i==2?vec2(30.,11.):i==3?vec2(9.,-35.):vec2(26.,29.);vec2 q=vec2(u.x*m.x-u.y*m.y,u.x*m.y+u.y*m.x)+vec2(.37,.61)*float(i),k=floor(q)+.5-vec2(.37,.61)*float(i);vec2 w0=fract(vec2(k.x*m.x+k.y*m.y,k.y*m.x-k.x*m.y)/dot(m,m)+.00017);
    float id=h1(floor(w0*911.)+float(i)*11.),r=id*6.283;vec2 d=vec2(cos(r),sin(r)),f=fract(q)-.5+(vec2(h1(floor(w0*911.)+3.),h1(floor(w0*911.)+7.))-.5)*.3;float w=smoothstep(.11,.0,abs(dot(f,vec2(-d.y,d.x))))*smoothstep(.4,.12,abs(dot(f,d)));float y=w*(.55+id*.45);if(y>h){h=y;c=id;}}float n=fb(u,vec2(5.));return vec3(h*.7+n*.3,.34+h*.26+(c-.5)*.12+(n-.5)*.26,.9-h*.1);}`],
  [.018, `vec3 gnd(vec2 u){float n=fb(u,vec2(5.)),f=fb(u,vec2(60.));float r=.5+.5*sin((u.y*11.+fb(u,vec2(4.))*2.4+.6*sin(u.x*6.283))*6.283);return vec3(r*.5+n*.4+f*.12,.49+(r-.5)*.07+(n-.5)*.12+(f-.5)*.12,.9-f*.12);}`],
  [.070, `vec3 gnd(vec2 u){float w=fb(u,vec2(3.)),n=fb(u,vec2(7.)),f=fb(u,vec2(34.)),st=.5+.5*sin((u.y*5.+w*1.6)*6.283);vec3 v=vo(u+f*.03+w*.05,5.,1.);float c=smoothstep(.0,.07,v.x);return vec3(c*.4+(n-.5)*.7+st*.16+(f-.5)*.2+v.y*.2,.46+(n-.5)*.4+(c-1.)*.14+(st-.5)*.1+(v.y-.5)*.12,.84+(f-.5)*.2);}`]
];
const PASS = ['S s=surf(uv);o=vec4(max(s.c,0.),s.a);', 'float k=amp/(2.*px);vec3 n=normalize(vec3((surf(uv-vec2(px,0.)).h-surf(uv+vec2(px,0.)).h)*k,(surf(uv-vec2(0.,px)).h-surf(uv+vec2(0.,px)).h)*k,1.));o=vec4(n*.5+.5,1.);', 'S s=surf(uv);o=vec4(s.o,s.r,s.m,1.);'];
const VS = 'precision highp float;out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}';

export const SURF = {}; // kind -> { map, normalMap, orm }
let rig = null;
export function bakeSurfaces(r, tier) {
  const size = tier === 'low' ? 512 : 1024, aniso = Math.min(tier === 'high' ? 12 : 6, r.capabilities.getMaxAnisotropy()); if (rig?.size >= size && !rig.lost) return SURF;
  if (!rig) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); const tri = new THREE.Mesh(g), scene = new THREE.Scene(); tri.frustumCulled = false; scene.add(tri); rig = { tri, scene, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), rt: {} }; r.domElement.addEventListener('webglcontextrestored', () => { rig.lost = true; setTimeout(() => bakeSurfaces(r, 'low'), 0); }); }
  rig.size = size; rig.lost = false; const keep = r.getRenderTarget(), auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
  const run = (fs, rt, layer = 0, amp = .01) => { const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: fs, uniforms: { px: { value: 1 / size }, amp: { value: amp } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false }); rig.tri.material = m; r.setRenderTarget(rt, layer); r.render(rig.scene, rig.cam); m.dispose(); };
  const opt = srgb => ({ generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: aniso, depthBuffer: false, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace });
  for (const [k, [amp, code]] of Object.entries(KIND)) { const s = SURF[k] ||= {}; ['map', 'normalMap', 'orm'].forEach((slot, i) => { const id = k + slot; let t = rig.rt[id]; if (!t) { t = rig.rt[id] = new THREE.WebGLRenderTarget(size, size, opt(i === 0)); s[slot] = t.texture; } else t.setSize(size, size); run(LIB + 'uniform float amp;' + code + 'void main(){' + PASS[i] + '}', t, 0, amp); }); }
  let a = rig.rt.ground; if (!a) { a = rig.rt.ground = new THREE.WebGLArrayRenderTarget(size, size, 4, opt(false)); SURF.ground = a.texture; } else a.setSize(size, size, 4);
  GROUND.forEach(([amp, code], i) => run(LIB + 'uniform float amp;' + code + 'void main(){vec3 c=gnd(uv);float k=amp/(2.*px);vec2 d=vec2(gnd(uv-vec2(px,0.)).x-gnd(uv+vec2(px,0.)).x,gnd(uv-vec2(0.,px)).x-gnd(uv+vec2(0.,px)).x)*k;o=vec4(clamp(d/sqrt(1.+dot(d,d))*.5+.5,0.,1.),c.y,c.z);}', a, i, amp));
  r.setRenderTarget(keep); r.shadowMap.autoUpdate = auto; return SURF;
}

// Where the plaster has fallen off, the brick underneath keeps its own colour instead of taking the wall's paint.
const PEEL = '#ifdef USE_COLOR\nfloat cover=1.;\n#ifdef USE_MAP\ncover=sampledDiffuseColor.a;diffuseColor.a=opacity;\n#endif\ndiffuseColor.rgb*=mix(vec3(max(.16,dot(vColor,vec3(.34))*1.25)),vColor,cover);\n#endif';
export const peel = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', PEEL); };
export function pbr(kind, o = {}, lite = false) {
  const s = SURF[kind], m = lite ? new THREE.MeshLambertMaterial({ map: s.map, vertexColors: true, ...o }) : new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, roughnessMap: s.orm, metalnessMap: kind === 'metal' || kind === 'wood' ? s.orm : null, aoMap: s.orm, roughness: 1, metalness: kind === 'metal' || kind === 'wood' ? 1 : 0, vertexColors: true, ...o });
  m.onBeforeCompile = peel; m.customProgramCacheKey = () => 'peel'; return m;
}

// Anything painted brighter than white gives off light: lamps, bulbs, flames, lit windows
export const HEAT = { value: 1 };
export const hot = s => { s.uniforms.heat = HEAT; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float heat;').replace('#include <color_fragment>', 'vec3 ember=max(vColor.rgb-1.,vec3(0.));diffuseColor.rgb*=min(vColor.rgb,vec3(1.));').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=ember*heat;'); };
export const glowing = m => { m.onBeforeCompile = hot; m.customProgramCacheKey = () => 'hot'; return m; };
// paints that glow, and how strongly
export const HOT = { 0xfff0c0: 7, 0xe03020: 5, 0xff3a2a: 5, 0xfff4c8: 5, 0xf0c060: 3.2, 0xffe9a0: 14, 0xffc46b: 13, 0xffa040: 16, 0x4fc3ff: 5 };
