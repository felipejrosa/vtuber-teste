// Filtro entre a camera e o boneco: parado, segura firme; em gesto grande, solta e acompanha.
import { Vector3, Quaternion } from 'three';
import { novoEstado, limitar } from './estado.js';
import { ACORDES, reconhecer, pontos } from './acordes.js';
import { CASA_1, CASA_12, casaEm } from './violao.js';

const SEGURA = .4; // s que um braco ou mao continua valendo depois de sumir da camera
export class Suavizador {
  suavidade = .5; // 0 = resposta imediata, 1 = bem macio
  constructor() { this.reiniciar(); }
  reiniciar() { this.s = novoEstado(); this.mem = {}; this.novo = true; this.v = { lado: this.v?.lado ?? -1, teta: .32, casa: .7, base: null, batida: 0, traste: 0, acorde: 'C', notas: {}, pontas: null, espera: 0, lendo: false }; }
  // `erro` ja medio no tempo: ruido vai e volta e se anula, gesto de verdade acumula
  #ganho(nome, erro, dt, folga, forca) {
    const m = this.mem[nome] = (this.mem[nome] ?? 0) + (erro - (this.mem[nome] ?? 0)) * (1 - Math.exp(-dt * 32));
    const calmo = 6.5 - 4.6 * this.suavidade, rapido = 38 - 24 * this.suavidade;
    return 1 - Math.exp(-dt * Math.min(rapido, calmo + Math.max(0, m - folga) * forca));
  }
  #giro(nome, a, b, dt, folga) { a.slerp(b, this.#ganho(nome, a.angleTo(b), dt, folga, 110)); }
  #dir(nome, a, b, dt, folga) { if (a.lengthSq() < .01) a.copy(b); else a.lerp(b, this.#ganho(nome, a.angleTo(b), dt, folga, 110)).normalize(); }

  // Le o violao pelas duas maos: uma da o angulo do braco e a casa, a outra a batida
  // Compara os dedos com formas de acorde; so troca quando outra forma ganha com folga por um instante
  #acorde(s, e, dt) {
    const v = this.v, l = v.lado > 0 ? 'left' : 'right', b = e.bracos[l], f = t => 1 - Math.exp(-dt / t);
    const x = CASA_12 + (CASA_1 - CASA_12) * v.casa, alvo = casaEm(x) - 1.6;
    if (Math.abs(alvo - v.traste) > .75) v.traste = limitar(Math.round(alvo), 0, 7);
    v.lendo = !!(b.ativo && b.temMao && b.pontas);
    if (e.acorde) v.acorde = e.acorde;
    else if (v.lendo) {
      const inv = new Quaternion().copy(s.tronco).invert(), eixo = new Vector3(v.lado * Math.cos(v.teta), Math.sin(v.teta), 0), cima = new Vector3(-v.lado * Math.sin(v.teta), Math.cos(v.teta), 0);
      const notas = reconhecer(b.pontas.map(p => { const q = p.clone().applyQuaternion(inv); return { x: q.dot(eixo), c: q.dot(cima) }; }), b.dedos, v.traste);
      for (const n in notas) v.notas[n] = (v.notas[n] ?? notas[n]) + (notas[n] - (v.notas[n] ?? notas[n])) * f(.13);
      const melhor = Object.keys(ACORDES).reduce((a, n) => v.notas[n] < v.notas[a] ? n : a);
      v.espera = melhor !== v.acorde && v.notas[melhor] < v.notas[v.acorde] * .88 ? v.espera + dt : 0;
      if (v.espera > .1) { v.acorde = melhor; v.espera = 0; }
    }
    // Pontas dos dedos viajam entre um acorde e outro, levantando das cordas no caminho
    const alvos = pontos(v.acorde, v.traste); v.pontas ??= alvos.map(a => ({ ...a }));
    v.pontas.forEach((p, i) => { const a = alvos[i], g = f(.075), longe = Math.hypot(a.x - p.x, a.c - p.c); p.x += (a.x - p.x) * g; p.c += (a.c - p.c) * g; p.z += (a.z + Math.min(.03, longe * .8) - p.z) * f(.04); });
  }
  #violao(s, dt) {
    const v = this.v, inv = new Quaternion().copy(s.tronco).invert(), L = s.bracos.left.pulso.clone().applyQuaternion(inv), R = s.bracos.right.pulso.clone().applyQuaternion(inv);
    if (s.bracos.left.ativo && s.bracos.right.ativo) {
      const f = t => 1 - Math.exp(-dt / t);
      const F = v.lado > 0 ? L : R, B = v.lado > 0 ? R : L, dx = Math.abs(F.x - B.x), dy = F.y - (v.base ?? B.y) + .13; // um pulso fica abaixo do braco do violao, o outro acima das cordas
      v.teta += (limitar(Math.atan2(dy, Math.max(.18, dx)), -.05, .8) - v.teta) * f(.22);
      v.casa += (limitar((Math.hypot(dx, dy) - .28) / .34) - v.casa) * f(.14); // 0 = perto da caixa, 1 = primeira casa
      v.base = v.base === null ? B.y : v.base + (B.y - v.base) * f(1.2);
      v.batida = limitar((B.y - v.base) * .9, -.06, .06);
    } else v.batida *= Math.exp(-dt * 4);
    return v;
  }

  atualizar(e, dt, tocar = false) {
    const s = this.s;
    if (this.novo) { this.novo = false; s.cabeca.copy(e.cabeca); s.tronco.copy(e.tronco); s.pos.copy(e.pos); }
    this.#giro('cab', s.cabeca, e.cabeca, dt, .05);
    this.#giro('tro', s.tronco, e.tronco, dt, .09);
    s.pos.lerp(e.pos, this.#ganho('pos', s.pos.distanceTo(e.pos), dt, .02, 120));
    for (const l of ['left', 'right']) {
      const a = s.bracos[l], b = e.bracos[l];
      a.tB = b.ativo ? SEGURA : (a.tB ?? 0) - dt; a.tM = b.ativo && b.temMao ? SEGURA : (a.tM ?? 0) - dt;
      const voltou = !a.ativo && a.tB > 0; a.ativo = a.tB > 0; const maoNova = !a.temMao; a.temMao = a.ativo && a.tM > 0;
      if (b.ativo) {
        if (voltou) { a.sup.copy(b.sup); a.inf.copy(b.inf); }
        if (a.pulso.lengthSq() === 0 || voltou) a.pulso.copy(b.pulso);
        a.pulso.lerp(b.pulso, this.#ganho(l + 'p', a.pulso.distanceTo(b.pulso), dt, .012, 420));
        this.#dir(l + 's', a.sup, b.sup, dt, .1); this.#dir(l + 'i', a.inf, b.inf, dt, .12);
      }
      if (b.ativo && b.temMao) {
        if (maoNova) { a.mao.copy(b.mao); a.dedos = [...b.dedos]; }
        this.#giro(l + 'm', a.mao, b.mao, dt, .16);
        if (b.juntas) { if (maoNova || !a.juntas) a.juntas = b.juntas.map(j => [...j]); b.juntas.forEach((j, i) => j.forEach((x, n) => { a.juntas[i][n] += (x - a.juntas[i][n]) * this.#ganho(l + i + n, Math.abs(x - a.juntas[i][n]), dt, .1, 60); })); } else a.juntas = null;
        b.dedos.forEach((d, i) => { a.dedos[i] += (d - a.dedos[i]) * this.#ganho(l + i, Math.abs(d - a.dedos[i]), dt, .1, 40); });
      }
    }
    s.violao = tocar ? this.#violao(s, dt) : null; if (tocar) this.#acorde(s, e, dt);
    // Piscada e fala continuam ageis; o resto do rosto e mais calmo
    for (const k in e.rosto) {
      const r = e.rosto, v = s.rosto;
      if (/pisca|boca/.test(k)) v[k] += (r[k] - v[k]) * (1 - Math.exp(-dt * 26));
      else v[k] += (r[k] - v[k]) * this.#ganho(k, Math.abs(r[k] - v[k]), dt, .12, 40);
    }
    return s;
  }
}
// Escolhe um degrau fixo e so troca quando o valor sai dele com folga (evita boca piscando entre dois formatos)
export function degraus() {
  const atual = {};
  const passo = (nome, v, n) => { const x = v * n; if (atual[nome] === undefined || Math.abs(x - atual[nome]) > .72) atual[nome] = Math.round(x); return atual[nome] / n; };
  passo.chave = () => Object.values(atual).join();
  return passo;
}
