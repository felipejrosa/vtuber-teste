// Formas de acorde e leitura aproximada pela mao. Dedos: indicador, medio, anelar, minimo.
// Cada dedo: [corda, casa] (corda 0 = mi grave ... 5 = mi agudo) ou null = solto. p = pestana do indicador.
import { VAO, casaX } from './violao.js';
export const ACORDES = {
  C: [[4, 1], [2, 2], [1, 3], null], G: [[1, 2], [0, 3], [5, 3], null], D: [[3, 2], [5, 2], [4, 3], null], Em: [null, [1, 2], [2, 2], null],
  Am: [[4, 1], [2, 2], [3, 2], null], E: [[3, 1], [1, 2], [2, 2], null], A: [[2, 2], [3, 2], [4, 2], null], Dm: [[5, 1], [3, 2], [4, 3], null],
  F: [[0, 1, 'p'], [3, 2], [1, 3], [2, 3]], Bm: [[1, 1, 'p'], [4, 2], [2, 3], [3, 3]], B7: [[2, 1], [1, 2], [3, 2], [5, 2]], C7: [[4, 1], [2, 2], [1, 3], [3, 3]]
};
// Medidas de um violao real, em metros, para comparar com a mao vista pela camera
const REAL = .648, CORDA = .0078, xReal = (n, b) => { const p = k => REAL * 2 ** (-k / 12); return p(n + b) + (p(n + b - 1) - p(n + b)) * .35; };
export function reconhecer(pontas, dedos, base) {
  const notas = {};
  for (const nome in ACORDES) {
    const usa = ACORDES[nome].map((a, i) => a && { i, x: xReal(a[1], base), c: (2.5 - a[0]) * CORDA }).filter(Boolean);
    const m = f => usa.reduce((s, u) => s + f(u), 0) / usa.length;
    const mx = m(u => pontas[u.i].x - u.x), mc = m(u => pontas[u.i].c - u.c);
    let n = m(u => ((pontas[u.i].x - u.x - mx) / .014) ** 2 + ((pontas[u.i].c - u.c - mc) / .011) ** 2);
    // Dedo solto costuma estar mais esticado que os que apertam
    const dobra = m(u => dedos[u.i + 1]);
    ACORDES[nome].forEach((a, i) => { if (!a) n += Math.max(0, dedos[i + 1] - dobra + .12) * 3; });
    notas[nome] = n + .15 * (4 - usa.length);
  }
  return notas;
}
// Onde cada ponta de dedo encosta, em medidas do violao miniatura: x no braco, c atraves das cordas, z altura
export function pontos(nome, base) {
  const a = ACORDES[nome], centro = a.filter(Boolean).reduce((s, d) => s + d[1], 0) / a.filter(Boolean).length;
  return a.map((d, i) => {
    if (!d) return { x: casaX(Math.max(1, Math.min(4, centro + (i - 1.5) * .7)) + base, .5), c: .006, z: .024 };
    const mesmos = a.map((o, j) => o && o[1] === d[1] ? j : -1).filter(j => j >= 0), ordem = mesmos.indexOf(i);
    return { x: casaX(d[1] + base, .34 + ((mesmos.length - 1) / 2 - ordem) * .27), c: (2.5 - d[0]) * VAO, z: 0 };
  });
}
