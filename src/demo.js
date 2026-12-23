// Atuacao automatica para ver o boneco vivo sem webcam.
import { Euler, Vector3 } from 'three';
import { orientarMao, limitar } from './estado.js';
const DIR = v => new Vector3(...v);
export function demo(t, e, tocando, lado = -1) {
  const f = e.rosto, c = t % 12, aceno = limitar(Math.min(c - 2, 6 - c)), pisca = t % 3.4 < .13 ? 1 : 0;
  e.cabeca.setFromEuler(new Euler(Math.sin(t * .9) * .08, Math.sin(t * .6) * .3, Math.sin(t * .75) * .12 - aceno * .12));
  e.tronco.setFromEuler(new Euler(0, Math.sin(t * .6 - .4) * .12, Math.sin(t * .75 - .4) * .05));
  e.pos.set(Math.sin(t * .75) * .02, Math.abs(Math.sin(t * 1.5)) * .015, 0);
  const fala = c > 6.5 && c < 10.5 ? limitar(Math.abs(Math.sin(t * 9) * Math.sin(t * 3.7)) * 1.2) : 0;
  Object.assign(f, { piscaL: pisca, piscaR: c > 10.8 && c < 11.4 ? 1 : pisca, sorriso: Math.max(.35, aceno), triste: 0, boca: Math.max(fala, aceno * .6), bico: fala * (.5 + .5 * Math.sin(t * 5)), largo: 0, sobeL: aceno * .8, sobeR: aceno * .8, bravo: 0, olharX: Math.sin(t * .6 + .5) * .5, olharY: 0 });
  const L = e.bracos.left, o = Math.sin(t * 9) * .35;
  e.bracos.right.ativo = false; L.ativo = L.temMao = c > 2 && c < 6;
  L.sup.set(.9, -.35, .25).normalize(); L.inf.set(.35 + o, 1, .2).normalize();
  // palma para a camera: dedos para cima, indicador para dentro
  orientarMao('left', DIR([o * .8 + .1, 1, 0]), DIR([-1, 0, 0]), L.mao); L.dedos = [.05, .02, .02, .02, .05];
  e.acorde = null; if (!tocando) return;
  // Demonstracao com violao: troca de acorde a cada compasso e bate no ritmo
  const F = lado < 0 ? e.bracos.right : L, B = lado < 0 ? L : e.bracos.right, ac = .68; e.acorde = ['C', 'G', 'Am', 'F'][(t / 2 | 0) % 4];
  for (const b of [F, B]) { b.ativo = b.temMao = true; }
  F.pulso.set(lado * .42 * ac / .5, -.2 + .02 * Math.sin(t), .2); B.pulso.set(-lado * .12, -.3 + Math.sin(t * Math.PI * 3) * .06, .2);
  F.dedos = [0, .3, .5, .6, .4].map((d, i) => d + .3 * Math.sin((t / 2 | 0) * 2.3 + i)); B.dedos = [.1, .2, .2, .3, .3];
  e.cabeca.setFromEuler(new Euler(.12 + Math.sin(t * Math.PI * 1.5) * .05, -.22 + Math.sin(t * .5) * .15, Math.sin(t * .75) * .08)); f.boca = fala; f.sobeL = f.sobeR = 0;
}
