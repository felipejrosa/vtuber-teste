// Une as pecas paradas de um mesmo osso e material numa malha so: menos desenhos por quadro, mesma aparencia.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
export function juntar(raiz) {
  const grupos = []; raiz.traverse(o => grupos.push(o));
  for (const g of grupos) {
    const porMat = new Map();
    for (const m of g.children) if (m.isMesh && !m.userData.solo && !m.children.length && !Array.isArray(m.material)) porMat.set(m.material, [...(porMat.get(m.material) ?? []), m]);
    for (const [mat, ms] of porMat) {
      if (ms.length < 2) continue;
      const geos = ms.map(m => { m.updateMatrix(); const s = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); s.deleteAttribute('uv'); return s.applyMatrix4(m.matrix); });
      const n = new THREE.Mesh(mergeVertices(mergeGeometries(geos), 1e-5), mat); n.castShadow = n.receiveShadow = true;
      ms.forEach(m => { g.remove(m); m.geometry.dispose(); }); geos.forEach(x => x.dispose()); g.add(n);
    }
  }
}
