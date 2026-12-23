import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { Box3, Vector3 } from 'three';
import { Rig } from './rig.js';

export async function carregarVrm(url) {
  const loader = new GLTFLoader(); loader.register(p => new VRMLoaderPlugin(p));
  const vrm = (await loader.loadAsync(url)).userData.vrm;
  if (!vrm) throw new Error('Esse arquivo não contém um personagem VRM.');
  VRMUtils.rotateVRM0(vrm);
  vrm.scene.traverse(o => { o.frustumCulled = false; });
  const h = vrm.humanoid, rig = new Rig(n => h.getNormalizedBoneNode(n), { virado: vrm.meta.metaVersion === '0' });
  vrm.scene.updateMatrixWorld(true);
  const cab = h.getRawBoneNode('head').getWorldPosition(new Vector3());
  const topo = new Box3().setFromObject(vrm.scene).max.y;
  return {
    raiz: vrm.scene, rig, alvo: new Vector3(0, cab.y - .12, 0), dist: Math.max(1.7, (topo - cab.y) * 6.5),
    rosto(f) {
      const x = vrm.expressionManager, s = (n, v) => x?.setValue(n, v);
      s('blinkLeft', f.piscaL); s('blinkRight', f.piscaR); s('happy', f.sorriso * .5); s('sad', f.triste * .6); s('angry', f.bravo * .5);
      s('aa', f.boca * (1 - f.bico * .7)); s('ou', f.bico * (1 - f.boca * .6)); s('oh', f.bico * f.boca); s('ee', f.largo * .6);
      if (vrm.lookAt) { vrm.lookAt.yaw = f.olharX * 25; vrm.lookAt.pitch = -f.olharY * 18; }
    },
    fisica(dt) { vrm.update(dt); },
    descartar() { VRMUtils.deepDispose(vrm.scene); }
  };
}
