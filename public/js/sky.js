// One sky for the town square, the islands, the water that reflects them and the light that comes from all around.
import * as THREE from '../lib/three.module.min.js';

export const skyU = () => ({ top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, fog: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, sc: { value: new THREE.Color() }, t: { value: 0 }, puff: { value: 1 } });
export const SKY = `uniform vec3 top,low,fog,sun,sc;uniform float t,puff;
float sh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float sn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sh(i),sh(i+vec2(1,0)),f.x),mix(sh(i+vec2(0,1)),sh(i+vec2(1,1)),f.x),f.y);}
float sf(vec2 p){mat2 m=mat2(.8,.6,-.6,.8);float s=sn(p)*.5;p=m*p*2.1;s+=sn(p)*.25;p=m*p*2.1;s+=sn(p)*.13;p=m*p*2.2;s+=sn(p)*.07;return s/.95;}
vec3 skyBase(vec3 v){float y=max(v.y,0.),s=max(dot(v,sun),0.);vec3 c=mix(fog,low,smoothstep(0.,.05,y)*.55);c=mix(c,top,pow(smoothstep(0.,.55,y),.52));return c+sc*(pow(s,70.)*.42+pow(s,7.)*.15);}
vec3 sky(vec3 v){vec3 c=skyBase(v);float s=max(dot(v,sun),0.);float hide=0.;
  if(v.y>.015){vec2 p=v.xz/(v.y+.1)*1.05+vec2(t*.0045,t*.002),l=normalize(sun.xz+1e-4)*.13;float d=sf(p),q=smoothstep(.5,.74,d)*smoothstep(.015,.17,v.y)*puff;hide=q;
    float a=clamp(.5+(d-sf(p+l))*2.6,0.,1.);vec3 w=mix(mix(top,fog,.66)*1.02,sc*.72+.55,a);w+=sc*pow(s,10.)*(1.-q)*.9;                 // lit side, shaded side, bright rim near the sun
    c=mix(c,w,q*.86);c+=sc*smoothstep(.45,.9,sf(vec2(p.x*.42+p.y*.2,p.y*2.6)+9.))*.05*smoothstep(.1,.4,v.y)*puff;}
  return c+sc*smoothstep(.99965,.99992,s)*22.*(1.-hide*.93);}`;

export function skyDome(u, r = 10, far = true) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: u, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;${SKY}void main(){gl_FragColor=vec4(sky(normalize(d)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), m); o.frustumCulled = false; o.renderOrder = -10; return o;
}
// The light of this sky, as every surface sees it, with warm ground below the horizon
export function skyLight(renderer, u, ground) {
  const s = new THREE.Scene(), d = skyDome(u), g = new THREE.Mesh(new THREE.CircleGeometry(400, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: ground })); g.position.y = -6; s.add(d, g); const pm = new THREE.PMREMGenerator(renderer), keep = u.sc.value.clone(), map = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; u.sc.value.multiplyScalar(.35); const rt = pm.fromScene(s, .02, .1, 900); u.sc.value.copy(keep); renderer.toneMapping = map; pm.dispose(); d.geometry.dispose(); d.material.dispose(); g.geometry.dispose(); g.material.dispose(); return rt.texture;
}
