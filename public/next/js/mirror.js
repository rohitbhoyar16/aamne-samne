// A flat mirror: the world drawn again from below the surface, clipped at the surface, and laid back onto it.
import * as THREE from '../lib/three.module.min.js';

const P = new THREE.Vector3(), T = new THREE.Vector3(), U = new THREE.Vector3(), R = new THREE.Matrix4(), PL = new THREE.Plane(), C4 = new THREE.Vector4(), Q = new THREE.Vector4(), UP = new THREE.Vector3(0, 1, 0);
export const FAINT = 1; // layer for small things that reflections leave out

export class Mirror {
  constructor(y) { this.y = y; this.cam = new THREE.PerspectiveCamera(); this.cam.matrixAutoUpdate = true; this.tex = { value: null }; this.mat = { value: new THREE.Matrix4() }; this.on = { value: 0 }; this.rt = null; this.n = 0; this.blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); this.blank.needsUpdate = true; this.tex.value = this.blank; }
  size(w, h, aa) { w = Math.max(16, w | 0); h = Math.max(16, h | 0); if (this.rt && this.rt.width === w && this.rt.height === h && this.rt.samples === aa) return; this.free(); this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: aa, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); this.tex.value = this.rt.texture; }
  free() { this.rt?.dispose(); this.rt = null; this.tex.value = this.blank; this.on.value = 0; }
  // hide: things that must not show in their own reflection. Returns false when the eye is under the surface.
  draw(r, scene, cam, hide, lift = 0) {
    if (!this.rt) return false; const y = this.y, c = this.cam; P.setFromMatrixPosition(cam.matrixWorld); if (P.y < y + .02) { this.on.value = 0; return false; }
    R.extractRotation(cam.matrixWorld); T.set(0, 0, -1).applyMatrix4(R).add(P); T.y = 2 * y - T.y; U.set(0, 1, 0).applyMatrix4(R); U.y = -U.y; c.position.set(P.x, 2 * y - P.y, P.z); c.up.copy(U); c.lookAt(T); c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrix.elements[8] *= -1; c.layers.mask = 1;
    this.mat.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // tilt the near plane so nothing under the water shows
    PL.setFromNormalAndCoplanarPoint(UP, T.set(0, y + lift, 0)).applyMatrix4(c.matrixWorldInverse); C4.set(PL.normal.x, PL.normal.y, PL.normal.z, PL.constant); const m = c.projectionMatrix, e = m.elements; Q.set((Math.sign(C4.x) + e[8]) / e[0], (Math.sign(C4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); C4.multiplyScalar(2 / C4.dot(Q)); e[2] = C4.x; e[6] = C4.y; e[10] = C4.z + 1; e[14] = C4.w; c.projectionMatrixInverse.copy(m).invert();
    const was = hide.map(h => h.visible), auto = r.shadowMap.autoUpdate, map = r.toneMapping, rt = r.getRenderTarget(); hide.forEach(h => { h.visible = false; }); r.shadowMap.autoUpdate = false; const need = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; r.toneMapping = THREE.NoToneMapping;
    this.tex.value = this.blank; this.on.value = 0; r.setRenderTarget(this.rt); r.clear(); r.render(scene, c); r.setRenderTarget(rt); this.tex.value = this.rt.texture; r.toneMapping = map; r.shadowMap.autoUpdate = auto; r.shadowMap.needsUpdate = need; hide.forEach((h, i) => { h.visible = was[i]; }); this.on.value = 1; return true;
  }
}
