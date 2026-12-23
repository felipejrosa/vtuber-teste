// Toco: boneco humanoide entalhado em madeira, com juntas de bola como um boneco de stop motion.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Rig } from './rig.js';
import { madeira, feltro } from './materiais.js';
import { limitar } from './estado.js';
import { degraus } from './suavizar.js';

const V = (...a) => new THREE.Vector3(...a);
let semente = 7; const ale = () => (semente = semente * 16807 % 2147483647) / 2147483647;

export function criarToco(cor = '#cf8f4c') {
  const raiz = new THREE.Group(), ossos = {};
  const tomEscuro = c => new THREE.Color(c).multiplyScalar(.42).lerp(new THREE.Color('#5a2a10'), .35);
  const uClaro = { value: new THREE.Color(cor) }, uEscuro = { value: tomEscuro(cor) };
  const mad = madeira(cor, '#000', {}); { const f = mad.onBeforeCompile; mad.onBeforeCompile = s => { f(s); s.uniforms.uClaro = uClaro; s.uniforms.uEscuro = uEscuro; }; }
  const junta = madeira('#6e3d22', '#341a0d'), orelha = madeira('#a9643a', '#6b3319'), sobr = madeira('#54301a', '#26120a'), nariz = madeira('#a8402c', '#6e2016'), dente = madeira('#ecd3a4', '#c39a63');
  const chapeu = feltro('#6b7440'), fita = feltro('#8a4428');
  const conta = new THREE.MeshPhysicalMaterial({ color: '#050404', roughness: .12, clearcoat: 1, clearcoatRoughness: .04 });
  const escuro = new THREE.MeshStandardMaterial({ color: '#1a0c07', roughness: 1, side: THREE.DoubleSide });

  const osso = (nome, pai, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); pai.add(g); if (nome) ossos[nome] = g; return g; };
  // Cada peca sai de um ponto diferente da "tora": veio ao longo do comprimento, entalhe levemente irregular
  const peca = (pai, geo, mat, { pos = [0, 0, 0], rot = [0, 0, 0], veio = 'y', faca = .0022 } = {}) => {
    const p = geo.attributes.position, n = geo.attributes.normal, a = new Float32Array(p.count * 3), o = [ale() * .16 - .08, ale() * 3, .05 + ale() * .12], k = ale() * 9;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = veio === 'x' ? [y, x, z] : veio === 'z' ? [x, z, y] : [x, y, z];
      a.set([q[0] + o[0], q[1] + o[1], q[2] + o[2]], i * 3);
      const d = faca * Math.sin(x * 47 + k) * Math.sin(y * 41 + k * 2) * Math.cos(z * 53 + k);
      p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
    }
    geo.setAttribute('aVeio', new THREE.BufferAttribute(a, 3)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot); m.castShadow = m.receiveShadow = true; pai.add(m); return m;
  };
  const bola = (r, s = 32) => new THREE.SphereGeometry(r, s, s * .75 | 0);
  const caixa = (x, y, z, r) => new RoundedBoxGeometry(x, y, z, 5, r);
  // Superelipsoide: entre ovo e bloco, com cara de entalhado
  const bloco = (a, b, c, n = 2.7, afina = 0) => {
    const g = new THREE.SphereGeometry(1, 72, 54), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = V().fromBufferAttribute(p, i), k = (Math.abs(v.x) ** n + Math.abs(v.y) ** n + Math.abs(v.z) ** n) ** (-1 / n);
      v.multiplyScalar(k); p.setXYZ(i, v.x * a * (1 + afina * v.y), v.y * b, v.z * c);
    }
    g.computeVertexNormals(); return g;
  };
  // Membro torneado: comeca na origem e desce por -Y
  const torneado = (l, r1, r2, barriga = .05) => {
    const pts = []; for (let i = 0; i <= 26; i++) {
      const t = i / 26, borda = Math.min(1, Math.sqrt(Math.max(0, 1 - (Math.max(0, Math.abs(t - .5) * 2 - .86) / .14) ** 2)) + .001);
      pts.push(new THREE.Vector2((r1 + (r2 - r1) * t) * (1 + barriga * Math.sin(Math.PI * Math.min(1, t * 1.25))) * (.55 + .45 * borda) * (i % 26 ? 1 : .01), -l * t));
    }
    return new THREE.LatheGeometry(pts.reverse(), 36);
  };
  const pino = (pai, x, y, z, r, rot) => peca(pai, new THREE.CylinderGeometry(r, r, .012, 20), junta, { pos: [x, y, z], rot, faca: 0 });

  // Tronco
  const hips = osso('hips', raiz, 0, .86, 0), spine = osso('spine', hips, 0, .1, 0), chest = osso('chest', spine, 0, .16, 0);
  const pescoco = osso('neck', chest, 0, .235, 0), cabeca = osso('head', pescoco, 0, .022, 0);
  peca(hips, bloco(.125, .07, .088, 3), junta, { pos: [0, -.04, 0] });
  peca(chest, bloco(.158, .255, .112, 3.3, .1), mad, { pos: [0, -.04, 0] });
  peca(pescoco, new THREE.CylinderGeometry(.045, .052, .12, 28), junta, { pos: [0, .01, 0] });

  // Cabeca
  const A = .192, B = .182, C = .165, N = 3.3, AF = .05, cy = .185;
  const face = osso(null, cabeca, 0, cy, 0);
  const zFace = (x, y) => C * Math.max(0, 1 - Math.abs(x / (A * (1 + AF * y / B))) ** N - Math.abs(y / B) ** N) ** (1 / N);
  peca(face, bloco(A, B, C, N, AF), mad, { faca: .0014 });
  peca(face, bola(.037, 36), nariz, { pos: [0, -.02, C + .014], veio: 'z' });
  for (const s of [-1, 1]) {
    peca(face, caixa(.075, .1, .04, .01), orelha, { pos: [s * (A + .024), -.005, 0] });
  }
  const olhos = {}, sobrs = {};
  for (const [lado, s] of [['L', 1], ['R', -1]]) {
    const x = s * .086, y = .014, g = osso(null, face, x, y, zFace(x, y) + .003);
    const olho = new THREE.Mesh(bola(.0215, 28), conta); olho.castShadow = true; g.add(olho);
    const palp = osso(null, g, 0, 0, -.001); peca(palp, new THREE.SphereGeometry(.0258, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), mad, { faca: 0 });
    olhos[lado] = { g, palp, x, y };
    const b = osso(null, face, s * .088, .078, zFace(.088, .078) + .004); peca(b, caixa(.062, .021, .017, .008), sobr, { veio: 'x' });
    sobrs[lado] = { b, s };
  }
  // Boca "de troca": malha rente ao rosto refeita a cada passo, em poucas aberturas possiveis
  const COL = 28, LIN = 7;
  const faixa = mat => { const g = new THREE.PlaneGeometry(1, 1, COL, LIN); if (mat !== escuro) g.setAttribute('aVeio', g.attributes.position.clone()); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; face.add(m); return m; };
  const mBoca = faixa(escuro), mDente = faixa(dente);
  const moldar = (m, W, topo, base, fora) => {
    const p = m.geometry.attributes.position; let i = 0;
    for (let l = 0; l <= LIN; l++) for (let c = 0; c <= COL; c++, i++) {
      const u = c / COL * 2 - 1, x = u * W, y = THREE.MathUtils.lerp(topo(u), base(u), l / LIN); p.setXYZ(i, x, y, zFace(x, y) + fora);
    }
    p.needsUpdate = true; m.geometry.computeVertexNormals();
  };

  // Chapeu de feltro, um pouco torto
  const ch = osso(null, face, 0, .135, -.004); ch.scale.setScalar(1.2); ch.rotation.set(-.1, 0, -.07);
  const copa = [[.001, .148], [.05, .15], [.092, .141], [.116, .118], [.13, .07], [.14, .0], [.145, -.008]], aba = [[.143, -.008], [.17, -.014], [.2, -.016], [.212, -.012], [.21, -.002], [.18, .0], [.15, .004], [.13, .004]];
  const perfil = pts => new THREE.LatheGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], 0))).getPoints(40).map(p => new THREE.Vector2(Math.max(.0005, p.x), p.y)).reverse(), 64);
  const amassar = (g, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setY(i, y + f(x, y, z)); } return g; };
  chapeu.side = THREE.DoubleSide;
  peca(ch, amassar(perfil(copa), (x, y, z) => y > .08 ? -.034 * Math.exp(-((x / .035) ** 2)) * limitar((y - .08) / .05) * (1 - Math.abs(z) * 3) : 0), chapeu, { faca: .004 });
  peca(ch, amassar(perfil(aba), (x, y, z) => { const r = Math.hypot(x, z); return Math.max(0, r - .14) * (Math.abs(x / r) ** 2 * .3 - (z / r > 0 ? z / r : 0) * .25); }), chapeu, { faca: .003 });
  peca(ch, new THREE.CylinderGeometry(.1395, .1465, .034, 64, 1, true), fita, { pos: [0, .02, 0], faca: .001 });
  // Folha presa na fita
  const fo = new THREE.Shape(); [[0, 0], [.006, .022], [.036, .014], [.028, .034], [.05, .052], [.026, .054], [.022, .074], [.012, .064], [0, .1], [-.012, .064], [-.022, .074], [-.026, .054], [-.05, .052], [-.028, .034], [-.036, .014], [-.006, .022]].forEach(([x, y], i) => i ? fo.lineTo(x, y) : fo.moveTo(x, y));
  const folha = new THREE.Mesh(new THREE.ShapeGeometry(fo, 14), new THREE.MeshStandardMaterial({ color: '#c8641e', roughness: .8, side: THREE.DoubleSide }));
  folha.position.set(.112, .012, .1); folha.rotation.set(-.05, .75, -.3); folha.scale.setScalar(.8); folha.castShadow = true; ch.add(folha);

  // Bracos em T (padrao VRM)
  for (const [lado, s] of [['left', 1], ['right', -1]]) {
    const R = [0, 0, s * Math.PI / 2], deitado = (pai, l, r1, r2, x) => peca(pai, torneado(l, r1, r2), mad, { pos: [s * x, 0, 0], rot: R });
    const sup = osso(lado + 'UpperArm', chest, s * .2, .15, 0); peca(sup, bola(.05), junta); deitado(sup, .205, .053, .046, .022);
    const inf = osso(lado + 'LowerArm', sup, s * .252, 0, 0); peca(inf, bola(.043), junta); deitado(inf, .185, .048, .039, .024);
    const mao = osso(lado + 'Hand', inf, s * .23, 0, 0); peca(mao, bola(.033), junta); mao.scale.setScalar(1.22);
    peca(mao, caixa(.082, .034, .084, .013), mad, { pos: [s * .058, 0, 0], veio: 'x' });
    const dedo = (nome1, nome2, pai, x, z, l1, l2, r) => {
      const a = osso(nome1, pai, s * x, 0, z), b = osso(nome2, a, s * l1, 0, 0); b.userData.ponta = l2 * .9 * 1.22;
      peca(a, bola(r * 1.02, 14), junta, { faca: 0 }); peca(b, bola(r * .98, 14), junta, { faca: 0 });
      peca(a, new THREE.CapsuleGeometry(r, l1 * .6, 6, 16), mad, { pos: [s * l1 * .52, 0, 0], rot: R, faca: 0 });
      peca(b, new THREE.CapsuleGeometry(r * .92, l2 * .7, 6, 16), mad, { pos: [s * l2 * .55, 0, 0], rot: R, faca: 0 });
    };
    [['Index', .031, 1], ['Middle', .0105, 1.1], ['Ring', -.0105, 1.02], ['Little', -.031, .82]].forEach(([n, z, k]) => dedo(lado + n + 'Proximal', lado + n + 'Intermediate', mao, .1, z, .036 * k, .032 * k, .0098));
    const d = osso(null, mao, s * .036, -.003, .042); d.rotation.y = -s * .85; dedo(lado + 'ThumbProximal', lado + 'ThumbDistal', d, 0, 0, .036, .028, .0115);
  }

  // Pernas com os pes plantados no chao
  const L1 = .365, L2 = .375, pernas = [];
  for (const s of [-1, 1]) {
    const coxa = osso(null, hips, s * .078, -.065, 0), canela = osso(null, coxa, 0, -L1, 0), pe = osso(null, canela, 0, -L2, 0);
    peca(coxa, bola(.068), junta); peca(coxa, torneado(L1 - .05, .07, .058), mad, { pos: [0, -.025, 0] });
    peca(canela, bola(.053), junta); pino(canela, s * .052, 0, 0, .017, [0, 0, Math.PI / 2]); peca(canela, torneado(L2 - .05, .057, .045), mad, { pos: [0, -.025, 0] });
    peca(pe, bola(.034), junta); peca(pe, bloco(.052, .038, .1, 3), sobr, { pos: [0, -.036, .04], veio: 'z' });
    pernas.push({ s, coxa, canela, pe, alvo: V(s * .1, .073, .01) });
  }
  const BAIXO = V(0, -1, 0), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qh = new THREE.Quaternion();
  const plantar = () => {
    raiz.updateMatrixWorld(true); hips.getWorldQuaternion(qh);
    for (const p of pernas) {
      const j = p.coxa.getWorldPosition(V()), d = p.alvo.clone().sub(j), l = Math.min(d.length(), L1 + L2 - .001), n = d.normalize();
      const a = Math.acos(limitar((L1 * L1 + l * l - L2 * L2) / (2 * L1 * l), -1, 1)), f = V(p.s * .25, 0, 1).addScaledVector(n, -V(p.s * .25, 0, 1).dot(n)).normalize();
      const co = n.clone().multiplyScalar(Math.cos(a)).addScaledVector(f, Math.sin(a)), ca = n.clone().multiplyScalar(l).addScaledVector(co, -L1).normalize();
      q1.setFromUnitVectors(BAIXO, co); q2.setFromUnitVectors(BAIXO, ca);
      p.coxa.quaternion.copy(qh).invert().multiply(q1); p.canela.quaternion.copy(q1).invert().multiply(q2);
      p.pe.quaternion.copy(q2).invert().multiply(q1.setFromAxisAngle(V(0, 1, 0), p.s * .3));
    }
  };

  const f = {}, passo = degraus(); let ultima = '';
  return {
    nome: 'toco', raiz, rig: new Rig(n => ossos[n] ?? null, { frente: .16, peito: .108 }), alvo: V(0, 1.24, 0), dist: 3.15, corpo: { alvo: V(0, .86, 0), dist: 4.9 },
    cor(c) { uClaro.value.set(c); uEscuro.value.copy(tomEscuro(c)); },
    rosto(alvo, dt) {
      for (const k in alvo) { const a = f[k] ?? 0; f[k] = a + (alvo[k] - a) * (1 - Math.exp(-dt * (/pisca|boca|bico/.test(k) ? 40 : 18))); }
      for (const l of ['L', 'R']) {
        const o = olhos[l], sb = sobrs[l], sobe = f['sobe' + l];
        const x = o.x + f.olharX * .009, y = o.y + f.olharY * .007; o.g.position.set(x, y, zFace(x, y) + .003);
        // Palpebra de madeira desce sobre a conta preta
        o.palp.rotation.x = -.75 + passo('p' + l, f['pisca' + l], 3) * 2.3 + f.bravo * .3;
        const by = .078 + sobe * .02 - f.bravo * .013; sb.b.position.set(sb.s * (.088 - f.bravo * .008), by, zFace(.088, by) + .004);
        sb.b.rotation.z = sb.s * (f.bravo * .42 - f.triste * .4 - .1 - f.sorriso * .06);
      }
      const ab = passo('ab', f.boca, 5), so = passo('so', .3 + f.sorriso * .8 - f.triste * 1.3, 4), bi = passo('bi', f.bico, 3), la = passo('la', f.largo, 2);
      const chave = [ab, so, bi, la].join(); if (chave === ultima) return; ultima = chave;
      const W = .048 + Math.max(0, so) * .018 + la * .01 - bi * .023, y0 = -.088, arco = u => so * .024 * u * u, h = .0075 + ab * .05 + bi * .012;
      const ponta = u => Math.sqrt(Math.max(0, 1 - u * u)), topo = u => y0 + arco(u) + ponta(u) * .003, base = u => y0 + arco(u) - ponta(u) ** .8 * h;
      moldar(mBoca, W, topo, base, .0012);
      mDente.visible = ab > .15 && bi < .6; if (mDente.visible) moldar(mDente, W * .8, u => topo(u * .8) - .002, u => Math.max(topo(u * .8) - .013, base(u * .8) + .002), .0028);
    },
    fisica() { plantar(); },
    descartar() { raiz.traverse(o => { o.geometry?.dispose(); }); }
  };
}
