// Violao de poucos poligonos. Eixo +X = braco (do cavalete para a mao do violao), +Z = frente (cordas). Origem no meio da caixa.
import * as THREE from 'three';
import { retro } from './materiais.js';
import { juntar } from './malha.js';

export const FRENTE = .062, CASA_1 = .455, CASA_12 = .235, BOCA = .045, VAO = .0078, TAMANHO = 1.32; // VAO: distancia entre cordas
const traste = n => -.1 + .59 * 2 ** (-n / 12);
export const casaX = (n, k = .35) => traste(n) + (traste(n - 1) - traste(n)) * k; // posicao dentro da casa n (0 = traste, 1 = anterior)
export const casaEm = x => 12 * Math.log2(.59 / (x + .1));
export function criarViolao() {
  const g = new THREE.Group(), mat = retro('#fff', '#fff', { tons: true });
  const peca = (geo, claro, escuro, x = 0, y = 0, z = 0) => {
    if (geo.index) geo = geo.toNonIndexed(); geo.computeVertexNormals();
    const p = geo.attributes.position, n = p.count, enche = f => { const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(f(i), i * 3); return new THREE.BufferAttribute(a, 3); }, a = new THREE.Color(claro).toArray(), b = new THREE.Color(escuro).toArray();
    geo.setAttribute('aVeio', enche(i => [p.getY(i), p.getX(i), p.getZ(i)])); geo.setAttribute('aClaro', enche(() => a)); geo.setAttribute('aEscuro', enche(() => b));
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m);
  };
  const caixa = (...a) => new THREE.BoxGeometry(...a);
  const meio = [[-.235, .035], [-.19, .112], [-.12, .126], [-.02, .082], [.06, .096], [.12, .06]];
  const forma = k => new THREE.Shape([...meio, ...[...meio].reverse().map(([x, y]) => [x, -y])].map(([x, y]) => new THREE.Vector2(x * k - .05 * (1 - k), y * k)));
  const corpo = new THREE.ExtrudeGeometry(forma(1), { depth: .068, bevelEnabled: false }); corpo.translate(0, 0, -.034);
  peca(corpo, '#7b4325', '#381a0c'); peca(new THREE.ShapeGeometry(forma(.94)), '#e0a95c', '#a4672c', 0, 0, .0365);
  peca(new THREE.CircleGeometry(.044, 10), '#5a2c14', '#3d2115', BOCA, 0, .039); peca(new THREE.CircleGeometry(.034, 10), '#120805', '#120805', BOCA, 0, .0415);
  peca(caixa(.024, .084, .014), '#3d2115', '#1b0d07', -.105, 0, .043);
  peca(caixa(.39, .042, .02), '#8f5a32', '#4c2812', .305, 0, .037); peca(caixa(.41, .046, .008), '#3d2115', '#1b0d07', .285, 0, .051);
  for (let i = 1; i <= 9; i++) peca(caixa(.0035, .044, .002), '#c9b98c', '#c9b98c', traste(i), 0, .0562);
  peca(caixa(.007, .046, .009), '#ecd3a4', '#c39a63', .489, 0, .056); peca(caixa(.105, .066, .016), '#7b4325', '#381a0c', .54, 0, .038);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) peca(caixa(.013, .015, .013), '#d9c9a0', '#a08c5a', .512 + i * .028, s * .041, .036);
  for (const y of [-2.5, -.5, .5, 2.5]) peca(caixa(.59, .002, .001), '#e8dcb8', '#e8dcb8', .194, y * VAO, .0605);
  juntar(g); g.visible = false; g.matrixAutoUpdate = false; return g;
}
