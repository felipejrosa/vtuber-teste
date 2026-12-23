// Toco: boneco humanoide entalhado em madeira, com juntas de bola como um boneco de stop motion.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Rig } from './rig.js';
import { madeira, feltro } from './materiais.js';
import { limitar } from './estado.js';
import { degraus } from './suavizar.js';
import { juntar } from './malha.js';

const V = (...a) => new THREE.Vector3(...a);
let semente = 7; const ale = () => (semente = semente * 16807 % 2147483647) / 2147483647;

export function criarToco(cor = '#cf8f4c') {
  const raiz = new THREE.Group(), ossos = {};
  const tomEscuro = c => new THREE.Color(c).multiplyScalar(.42).lerp(new THREE.Color('#5a2a10'), .35);
  const uClaro = { value: new THREE.Color(cor) }, uEscuro = { value: tomEscuro(cor) };
  const pintavel = opc => { const m = madeira(cor, '#000', opc), f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.uniforms.uClaro = uClaro; s.uniforms.uEscuro = uEscuro; }; return m; };
  // Queixo de ventriloquo: vao aberto na cabeca, com fendas dos dois lados
  const QL = .064, QT = -.086, tora = pintavel({ tons: true }), madCabeca = pintavel({ corte: `abs(vO.x)<${QL + .0045} && vO.y<${QT} && vO.z>.03` });
  // Todas as madeiras dividem o material `tora`; aqui so mudam as cores
  const tom = (a, b) => ({ tom: [new THREE.Color(a), new THREE.Color(b)] }), mad = { tom: [new THREE.Color(-1, -1, -1), new THREE.Color(0, 0, 0)] };
  const junta = tom('#6e3d22', '#341a0d'), orelha = tom('#a9643a', '#6b3319'), sobr = tom('#54301a', '#26120a'), nariz = tom('#a8402c', '#6e2016'), dente = tom('#ecd3a4', '#c39a63');
  const chapeu = feltro('#6b7440'), fita = feltro('#8a4428');
  const conta = new THREE.MeshStandardMaterial({ color: '#050404', roughness: .08 });
  const escuro = new THREE.MeshStandardMaterial({ color: '#1a0c07', roughness: 1, side: THREE.DoubleSide }), vao = new THREE.MeshBasicMaterial({ color: '#0d0503', side: THREE.BackSide }), nada = new THREE.MeshBasicMaterial({ visible: false });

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
    if (mat.tom) { ['aClaro', 'aEscuro'].forEach((nome, j) => { const c = mat.tom[j].toArray(), t = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) t.set(c, i * 3); geo.setAttribute(nome, new THREE.BufferAttribute(t, 3)); }); mat = tora; }
    const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot); m.castShadow = m.receiveShadow = true; pai.add(m); return m;
  };
  const bola = (r, s = 18) => new THREE.SphereGeometry(r, s, s * .75 | 0);
  const caixa = (x, y, z, r) => new RoundedBoxGeometry(x, y, z, 2, r);
  // Superelipsoide: entre ovo e bloco, com cara de entalhado
  const bloco = (a, b, c, n = 2.7, afina = 0) => {
    const g = new THREE.SphereGeometry(1, 40, 30), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = V().fromBufferAttribute(p, i), k = (Math.abs(v.x) ** n + Math.abs(v.y) ** n + Math.abs(v.z) ** n) ** (-1 / n);
      v.multiplyScalar(k); p.setXYZ(i, v.x * a * (1 + afina * v.y), v.y * b, v.z * c);
    }
    g.computeVertexNormals(); return g;
  };
  // Membro torneado: comeca na origem e desce por -Y
  const torneado = (l, r1, r2, barriga = .05) => {
    const pts = []; for (let i = 0; i <= 16; i++) {
      const t = i / 16, borda = Math.min(1, Math.sqrt(Math.max(0, 1 - (Math.max(0, Math.abs(t - .5) * 2 - .86) / .14) ** 2)) + .001);
      pts.push(new THREE.Vector2((r1 + (r2 - r1) * t) * (1 + barriga * Math.sin(Math.PI * Math.min(1, t * 1.25))) * (.55 + .45 * borda) * (i % 16 ? 1 : .01), -l * t));
    }
    return new THREE.LatheGeometry(pts.reverse(), 20);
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
  peca(face, bloco(A, B, C, N, AF), madCabeca, { faca: 0 });
  peca(face, bola(.037, 24), nariz, { pos: [0, -.02, C + .014], veio: 'z' });
  for (const s of [-1, 1]) {
    peca(face, caixa(.075, .1, .04, .01), orelha, { pos: [s * (A + .024), -.005, 0] });
  }
  const olhos = {}, sobrs = {};
  for (const [lado, s] of [['L', 1], ['R', -1]]) {
    const x = s * .086, y = .014, g = osso(null, face, x, y, zFace(x, y) + .003);
    const olho = new THREE.Mesh(bola(.0215, 20), conta); olho.castShadow = true; g.add(olho);
    const palp = osso(null, g, 0, 0, -.001); peca(palp, new THREE.SphereGeometry(.0258, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mad, { faca: 0 });
    olhos[lado] = { g, palp, x, y };
    const b = osso(null, face, s * .088, .078, zFace(.088, .078) + .004); peca(b, caixa(.062, .021, .017, .008), sobr, { veio: 'x' });
    sobrs[lado] = { b, s };
  }
  // Boca de ventriloquo: o queixo e um bloco solto que gira na altura das orelhas e bate seco no labio
  const blocoFace = (l, topo, base, fundo, recuo = 0) => {
    const g = new THREE.BoxGeometry(2, 1, 1, 14, 12, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) * l, y = THREE.MathUtils.lerp(base, topo, p.getY(i) + .5); p.setXYZ(i, x, y, p.getZ(i) > 0 ? Math.max(fundo + .002, zFace(x, y) - recuo) : fundo); }
    g.computeVertexNormals(); return g;
  };
  const dentro = new THREE.Mesh(blocoFace(QL + .0045, QT, -B * .995, .03), [vao, vao, vao, nada, nada, vao]); dentro.userData.solo = true; face.add(dentro);
  const EIXO_Q = [-.075, -.03], queixo = osso(null, face, 0, ...EIXO_Q);
  const solto = (geo, mat) => { const m = peca(queixo, geo, mat, { pos: [0, -EIXO_Q[0], -EIXO_Q[1]], faca: 0 }); return m; };
  solto(blocoFace(QL, QT - .003, -B * .992, .04), mad);
  solto(blocoFace(QL * .96, QT - .0025, QT - .015, .1, -.0022), nariz); // labio de baixo, pintado
  peca(face, blocoFace(QL * .84, QT - .0035, QT - .016, .08, .012), dente, { faca: 0 });
  // Labio de cima entalhado: a curva da o humor, em poucas posicoes
  const COL = 24, LIN = 2, labio = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, COL, LIN), escuro); labio.userData.solo = true; labio.frustumCulled = false; face.add(labio);
  const moldar = (W, y0, arco, alt) => {
    const p = labio.geometry.attributes.position; let i = 0;
    for (let l = 0; l <= LIN; l++) for (let c = 0; c <= COL; c++, i++) {
      const u = c / COL * 2 - 1, x = u * W, y = y0 + arco * Math.max(0, Math.abs(u) - .55) ** 1.4 * 3 + (.5 - l / LIN) * alt * Math.sqrt(1 - u * u * .92); p.setXYZ(i, x, y, zFace(x, y) + .0016);
    }
    p.needsUpdate = true; labio.geometry.computeVertexNormals();
  };

  // Chapeu de feltro, um pouco torto
  const ch = osso(null, face, 0, .135, -.004); ch.scale.setScalar(1.2); ch.rotation.set(-.1, 0, -.07);
  const copa = [[.001, .148], [.05, .15], [.092, .141], [.116, .118], [.13, .07], [.14, .0], [.145, -.008]], aba = [[.143, -.008], [.17, -.014], [.2, -.016], [.212, -.012], [.21, -.002], [.18, .0], [.15, .004], [.13, .004]];
  const perfil = pts => new THREE.LatheGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], 0))).getPoints(22).map(p => new THREE.Vector2(Math.max(.0005, p.x), p.y)).reverse(), 40);
  const amassar = (g, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setY(i, y + f(x, y, z)); } return g; };
  chapeu.side = THREE.DoubleSide;
  peca(ch, amassar(perfil(copa), (x, y, z) => y > .08 ? -.034 * Math.exp(-((x / .035) ** 2)) * limitar((y - .08) / .05) * (1 - Math.abs(z) * 3) : 0), chapeu, { faca: .004 });
  peca(ch, amassar(perfil(aba), (x, y, z) => { const r = Math.hypot(x, z); return Math.max(0, r - .14) * (Math.abs(x / r) ** 2 * .3 - (z / r > 0 ? z / r : 0) * .25); }), chapeu, { faca: .003 });
  peca(ch, new THREE.CylinderGeometry(.1395, .1465, .034, 40, 1, true), fita, { pos: [0, .02, 0], faca: .001 });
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
      peca(a, bola(r * 1.02, 10), junta, { faca: 0 }); peca(b, bola(r * .98, 10), junta, { faca: 0 });
      peca(a, new THREE.CapsuleGeometry(r, l1 * .6, 3, 10), mad, { pos: [s * l1 * .52, 0, 0], rot: R, faca: 0 });
      peca(b, new THREE.CapsuleGeometry(r * .92, l2 * .7, 3, 10), mad, { pos: [s * l2 * .55, 0, 0], rot: R, faca: 0 });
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

  juntar(raiz);
  const f = {}, passo = degraus(); let ultima = null, foi = '';
  return {
    nome: 'toco', raiz, rig: new Rig(n => ossos[n] ?? null, { frente: .16, peito: .108 }), alvo: V(0, 1.24, 0), dist: 3.15, corpo: { alvo: V(0, .86, 0), dist: 4.9 },
    cor(c) { uClaro.value.set(c); uEscuro.value.copy(tomEscuro(c)); },
    rosto(alvo, dt) {
      for (const k in alvo) { const a = f[k] ?? 0; f[k] = a + (alvo[k] - a) * (1 - Math.exp(-dt * (/pisca|boca|bico/.test(k) ? 40 : 18))); }
      for (const l of ['L', 'R']) {
        const o = olhos[l], sb = sobrs[l], sobe = passo('so' + l, f['sobe' + l], 3), bravo = passo('br', f.bravo, 3), triste = passo('tr', f.triste, 3);
        const x = o.x + passo('ox', f.olharX, 3) * .009, y = o.y + passo('oy', f.olharY, 2) * .007; o.g.position.set(x, y, zFace(x, y) + .003);
        // Palpebra de madeira desce sobre a conta preta
        o.palp.rotation.x = -.75 + passo('p' + l, f['pisca' + l], 3) * 2.3 + bravo * .3;
        const by = .078 + sobe * .02 - bravo * .013; sb.b.position.set(sb.s * (.088 - bravo * .008), by, zFace(.088, by) + .004);
        sb.b.rotation.z = sb.s * (bravo * .42 - triste * .4 - .1);
      }
      // Fala exagerada, em 4 aberturas; a cabeca da um tranquinho para tras junto
      const ab = passo('ab', Math.min(1, Math.max(f.boca, f.bico * .3) ** .7 * 1.1), 3), so = passo('so', .3 + f.sorriso * .8 - f.triste * 1.3, 4);
      queixo.rotation.x = ab * .27; face.rotation.x = -ab * .045;
      if (so !== ultima) { ultima = so; moldar(QL + .012 + Math.max(0, so) * .012, QT + .001, so * .022, .0048); }
      const chave = passo.chave(), mudou = chave !== foi; foi = chave; return mudou;
    },
    fisica() { plantar(); },
    descartar() { raiz.traverse(o => { o.geometry?.dispose(); }); }
  };
}
