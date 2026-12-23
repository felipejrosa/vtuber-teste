// Pose "neutra de personagem": rastreador e demo escrevem aqui, o rig le daqui.
// Espaco canonico: personagem olhando para +Z, esquerda DELE em +X, cima em +Y.
import { Quaternion, Vector3 } from 'three';
const braco = () => ({ ativo: false, sup: new Vector3(), inf: new Vector3(), temMao: false, mao: new Quaternion(), dedos: [0, 0, 0, 0, 0], juntas: null, pontas: null, pulso: new Vector3() });
export const novoEstado = () => ({
  cabeca: new Quaternion(), tronco: new Quaternion(), pos: new Vector3(),
  violaoVisto: false, violao: null, acorde: null, // violao: pose calculada no Suavizador
  bracos: { left: braco(), right: braco() },
  rosto: { piscaL: 0, piscaR: 0, sorriso: 0, triste: 0, boca: 0, bico: 0, largo: 0, sobeL: 0, sobeR: 0, bravo: 0, olharX: 0, olharY: 0 }
});
export const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// Orientacao da mao a partir de: direcao dos dedos (f) e do lado do indicador (s).
import { Matrix4 } from 'three';
export function baseMao(f, s, out = new Quaternion()) {
  const x = f.clone().normalize(), n = x.clone().cross(s).normalize(), b = x.clone().cross(n);
  return out.setFromRotationMatrix(new Matrix4().makeBasis(x, n, b));
}
const Z = new Vector3(0, 0, 1);
const invRepouso = {
  left: baseMao(new Vector3(1, 0, 0), Z).invert(),
  right: baseMao(new Vector3(-1, 0, 0), Z).invert()
};
export const orientarMao = (lado, f, s, out) => baseMao(f, s, out).multiply(invRepouso[lado]);
