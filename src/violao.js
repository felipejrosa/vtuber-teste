// Violao em miniatura. Eixo +X = braco (do cavalete para a mao do violao), +Z = frente (cordas). Origem no meio da caixa.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { madeira } from './materiais.js';
import { juntar } from './malha.js';

export const FRENTE = .062, CASA_1 = .455, CASA_12 = .235, BOCA = .045, VAO = .0078, TAMANHO = 1.32; // VAO: distancia entre cordas
const traste = n => -.1 + .59 * 2 ** (-n / 12);
export const casaX = (n, k = .35) => traste(n) + (traste(n - 1) - traste(n)) * k; // posicao dentro da casa n (0 = traste, 1 = anterior)
export const casaEm = x => 12 * Math.log2(.59 / (x + .1));
export function criarViolao() {
  const g = new THREE.Group();
  const tampo = madeira('#dfa659', '#a4672c'), lateral = madeira('#7b4325', '#381a0c'), escura = madeira('#3d2115', '#1b0d07'), braco = madeira('#8f5a32', '#4c2812');
  const metal = new THREE.MeshStandardMaterial({ color: '#d9c9a0', roughness: .3, metalness: .85 }), preto = new THREE.MeshStandardMaterial({ color: '#120805', roughness: 1 });
  let k = 0;
  const peca = (geo, mat, x = 0, y = 0, z = 0, r = [0, 0, 0], veioX = true) => {
    const p = geo.attributes.position, a = new Float32Array(p.count * 3); k += .37;
    for (let i = 0; i < p.count; i++) a.set(veioX ? [p.getY(i) + .05, p.getX(i) + k, p.getZ(i) + .06] : [p.getX(i) + .05, p.getY(i) + k, p.getZ(i) + .06], i * 3);
    geo.setAttribute('aVeio', new THREE.BufferAttribute(a, 3));
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(...r); m.castShadow = m.receiveShadow = true; g.add(m); return m;
  };
  // Contorno em oito
  const meio = [[-.235, 0], [-.225, .06], [-.185, .112], [-.13, .126], [-.075, .108], [-.025, .083], [.015, .083], [.06, .096], [.1, .086], [.127, .05], [.133, 0]];
  const curva = new THREE.CatmullRomCurve3([...meio, ...meio.slice(1, -1).reverse().map(([x, y]) => [x, -y])].map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal').getPoints(90);
  const forma = esc => new THREE.Shape(curva.map(p => new THREE.Vector2(p.x * esc - .05 * (1 - esc), p.y * esc)));
  const caixa = new THREE.ExtrudeGeometry(forma(1), { depth: .062, bevelSize: .005, bevelThickness: .005, bevelSegments: 3, curveSegments: 4 }); caixa.translate(0, 0, -.031);
  peca(caixa, lateral);
  peca(new THREE.ShapeGeometry(forma(.965), 4), tampo, 0, 0, .0368);
  peca(new THREE.RingGeometry(.034, .046, 48), escura, BOCA, 0, .0374); peca(new THREE.RingGeometry(.0385, .0415, 48), tampo, BOCA, 0, .0378);
  peca(new THREE.CircleGeometry(.034, 40), preto, BOCA, 0, .0381);
  peca(new RoundedBoxGeometry(.022, .082, .01, 3, .003), escura, -.105, 0, .041, [0, 0, 0], false); peca(new THREE.BoxGeometry(.003, .058, .006), metal, -.1, 0, .048);
  // Braco, escala, trastes e mao
  peca(new RoundedBoxGeometry(.39, .045, .024, 4, .01), braco, .305, 0, .036);
  peca(new RoundedBoxGeometry(.41, .046, .008, 2, .002), escura, .285, 0, .051);
  for (let i = 1; i <= 14; i++) { const x = traste(i); peca(new THREE.BoxGeometry(.0022, .044, .002), metal, x, 0, .0558); if ([3, 5, 7, 9, 12].includes(i)) peca(new THREE.CircleGeometry(.0032, 14), tampo, x + .012, 0, .0554); }
  peca(new THREE.BoxGeometry(.005, .046, .008), tampo, .489, 0, .056);
  peca(new RoundedBoxGeometry(.105, .064, .016, 4, .006), lateral, .54, 0, .037, [0, .14, 0]);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { peca(new THREE.CylinderGeometry(.0035, .0035, .018, 10), metal, .515 + i * .026, s * .022, .046 - i * .003, [Math.PI / 2, 0, 0]); peca(new THREE.SphereGeometry(.0075, 12, 8), metal, .515 + i * .026, s * .04, .034 - i * .003); }
  for (let i = 0; i < 6; i++) peca(new THREE.CylinderGeometry(.0011, .0011, .59, 5), metal, .194, (i - 2.5) * VAO, .0605, [0, 0, Math.PI / 2]);
  juntar(g); g.visible = false; g.matrixAutoUpdate = false; return g;
}
