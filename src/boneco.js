// Faisca: raposinha original, toda feita por codigo. Mexa nas proporcoes e cores a vontade.
import * as THREE from 'three';
import { Rig } from './rig.js';
import { Rosto } from './rosto.js';

const rampa = new THREE.DataTexture(new Uint8Array([150, 205, 255, 255]), 4, 1, THREE.RedFormat);
rampa.minFilter = rampa.magFilter = THREE.NearestFilter; rampa.needsUpdate = true;
const toon = cor => new THREE.MeshToonMaterial({ color: cor, gradientMap: rampa });
const contorno = esp => {
  const m = new THREE.MeshBasicMaterial({ color: '#3a2030', side: THREE.BackSide });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${esp.toFixed(4)};`); };
  m.customProgramCacheKey = () => 'contorno' + esp;
  return m;
};
const TRACO = contorno(.0065), TRACO_FINO = contorno(.0035);

export function criarBoneco(corInicial) {
  const raiz = new THREE.Group(), ossos = {};
  const pelo = toon(corInicial), escuro = toon('#4a2b35'), creme = toon('#fff0dc'), moletom = toon('#2f7f95'), moletomE = toon('#24667a'), amarelo = toon('#ffcf5a'), rosa = toon('#f6a6a0');
  const osso = (nome, pai, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); pai.add(g); if (nome) ossos[nome] = g; return g; };
  const peca = (pai, geo, mat, { pos = [0, 0, 0], rot = [0, 0, 0], esc, traco = TRACO } = {}) => {
    if (esc) { geo.scale(...esc); geo.computeVertexNormals(); }
    const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot);
    m.castShadow = m.receiveShadow = true;
    if (traco) m.add(new THREE.Mesh(geo, traco));
    pai.add(m); return m;
  };
  const bola = (r, s = 32) => new THREE.SphereGeometry(r, s, s * .75 | 0);
  const lathe = pts => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(40), 48);

  // Tronco
  const hips = osso('hips', raiz, 0, .42, 0), spine = osso('spine', hips, 0, .06, 0), chest = osso('chest', spine, 0, .16, 0);
  const pescoco = osso('neck', chest, 0, .2, 0), cabeca = osso('head', pescoco, 0, .04, 0);
  peca(spine, lathe([[.001, -.1], [.15, -.095], [.205, -.05], [.205, .04], [.18, .16], [.15, .27], [.1, .34], [.001, .36]]), moletom, { esc: [1, 1, .86] });
  peca(spine, new THREE.TorusGeometry(.183, .026, 14, 48), moletomE, { pos: [0, -.075, 0], rot: [Math.PI / 2, 0, 0], esc: [1, .86, 1] });
  peca(chest, new THREE.TorusGeometry(.125, .05, 16, 48), moletomE, { pos: [0, .165, -.012], rot: [Math.PI / 2 + .18, 0, 0], esc: [1.12, 1, 1] });
  // Bolso canguru e cordoes
  const bolso = new THREE.Shape([[-.075, -.045], [.075, -.045], [.1, .0], [.062, .055], [-.062, .055], [-.1, 0]].map(p => new THREE.Vector2(...p)));
  peca(spine, new THREE.ExtrudeGeometry(bolso, { depth: .02, bevelSize: .012, bevelThickness: .012, bevelSegments: 4 }), moletomE, { pos: [0, .0, .158], rot: [-.05, 0, 0], traco: TRACO_FINO });
  for (const s of [-1, 1]) {
    peca(chest, new THREE.CapsuleGeometry(.007, .075, 6, 10), creme, { pos: [s * .05, .075, .142], rot: [-.22, 0, s * .08], traco: TRACO_FINO });
    peca(chest, bola(.012, 12), amarelo, { pos: [s * .054, .03, .152], traco: TRACO_FINO });
    // Pernas
    peca(hips, new THREE.CapsuleGeometry(.07, .16, 10, 24), escuro, { pos: [s * .088, -.17, 0] });
    peca(hips, bola(.085), amarelo, { pos: [s * .09, -.355, .035], esc: [1, .7, 1.35] });
  }

  // Cabeca
  const R = .3, cy = .235, esc = [1.1, .94, 1];
  peca(cabeca, bola(R, 56), pelo, { pos: [0, cy, 0], esc });
  const rosto = new Rosto();
  const placa = new THREE.SphereGeometry(R + .0025, 64, 48, Math.PI / 2 - 1.15, 2.3, Math.PI / 2 - .85, 2);
  placa.scale(...esc);
  const mRosto = new THREE.Mesh(placa, new THREE.MeshToonMaterial({ map: rosto.textura, gradientMap: rampa, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }));
  mRosto.position.y = cy; mRosto.receiveShadow = false; cabeca.add(mRosto);
  peca(cabeca, bola(.021, 20), escuro, { pos: [0, cy - .055, R + .004], esc: [1.3, .85, .8], traco: null });

  // Tufos: cone curvado, usado em cabelo, bochecha e cauda
  const tufo = (r, h, curva) => {
    const g = new THREE.ConeGeometry(r, h, 20, 12); g.translate(0, h / 2, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = p.getY(i) / h; p.setX(i, p.getX(i) + curva * k * k); }
    g.computeVertexNormals(); return g;
  };
  [[-.05, .5, .2, .55, .06], [.035, .515, .19, -.35, -.07], [0, .52, .12, .1, .05]].forEach(([x, y, z, rz, c]) =>
    peca(cabeca, tufo(.05, .15, c), pelo, { pos: [x, y - .03, z], rot: [.75, 0, rz] }));
  for (const s of [-1, 1]) [[0, .1], [-.055, .075]].forEach(([dy, h], i) =>
    peca(cabeca, tufo(.062, h + .03, 0), i ? creme : pelo, { pos: [s * .27, cy - .06 + dy, .05], rot: [0, 0, -s * (1.85 + i * .25)] }));

  // Molas: orelhas e cauda balancam atras do movimento
  const molas = [];
  const mola = (g, rigidez, atrito, ganho) => { molas.push({ g, base: g.quaternion.clone(), ant: null, v: new THREE.Vector3(), a: new THREE.Vector3(), rigidez, atrito, ganho }); return g; };
  const orelhas = [];
  for (const s of [-1, 1]) {
    const o = osso(null, cabeca, s * .185, cy + .19, -.01); o.rotation.set(-.05, -s * .2, -s * .33); mola(o, 170, 11, .55);
    const forma = (l, h) => { const f = new THREE.Shape(); f.moveTo(-l, 0); f.quadraticCurveTo(-l * .95, h * .6, 0, h); f.quadraticCurveTo(l * .95, h * .6, l, 0); f.quadraticCurveTo(0, -h * .12, -l, 0); return f; };
    const ex = (l, h, d, b) => new THREE.ExtrudeGeometry(forma(l, h), { depth: d, bevelSize: b, bevelThickness: b, bevelSegments: 6, curveSegments: 20 });
    peca(o, ex(.085, .23, .02, .022), pelo, { pos: [0, 0, -.02] });
    peca(o, ex(.05, .145, .004, .008), rosa, { pos: [0, .02, .017], traco: null });
    peca(o, bola(.05, 24), escuro, { pos: [0, .222, -.01], esc: [.62, 1, .66] });
    orelhas.push({ o, s });
  }
  let pai = osso(null, hips, 0, .02, -.15); pai.rotation.set(-1.0, 0, -.55);
  [[.05, .1], [.085, .12], [.11, .12], [.1, .11], [.066, .1]].forEach(([r, h], i) => {
    const g = i ? osso(null, pai, 0, [0, .1, .11, .11, .1][i], 0) : pai;
    if (i) g.rotation.set(.3, 0, i < 3 ? -.1 : .22);
    peca(g, bola(r, 28), i > 2 ? creme : pelo, { pos: [0, h / 2, 0], esc: [1, 1.15, 1] });
    if (i === 4) peca(g, tufo(.05, .12, .03), creme, { pos: [0, .09, 0] });
    mola(g, 70 - i * 6, 7, .5); pai = g;
  });

  // Bracos em T, no mesmo padrao de ossos do VRM
  for (const [lado, s] of [['left', 1], ['right', -1]]) {
    const cap = (p, r, c, mat, dx, t) => peca(p, new THREE.CapsuleGeometry(r, c, 10, 24), mat, { pos: [s * dx, 0, 0], rot: [0, 0, Math.PI / 2], traco: t });
    const sup = osso(lado + 'UpperArm', chest, s * .148, .085, 0); cap(sup, .056, .13, moletom, .07);
    const inf = osso(lado + 'LowerArm', sup, s * .165, 0, 0); cap(inf, .06, .1, moletom, .06);
    peca(inf, new THREE.TorusGeometry(.046, .02, 12, 32), moletomE, { pos: [s * .135, 0, 0], rot: [0, Math.PI / 2, 0] });
    const mao = osso(lado + 'Hand', inf, s * .155, 0, 0);
    peca(mao, bola(.05, 28), escuro, { pos: [s * .04, 0, 0], esc: [1.05, .62, 1] });
    peca(mao, bola(.024, 18), rosa, { pos: [s * .045, -.024, 0], esc: [1.1, .5, 1], traco: null });
    // Tres dedos fofos: usam indicador, medio e minimo do rastreio
    [['Index', .031], ['Middle', 0], ['Little', -.031]].forEach(([n, z]) => {
      const a = osso(lado + n + 'Proximal', mao, s * .072, 0, z), b = osso(lado + n + 'Intermediate', a, s * .03, 0, 0);
      cap(a, .0175, .026, escuro, .013, TRACO_FINO); cap(b, .0165, .02, escuro, .011, TRACO_FINO);
    });
    const d = osso(null, mao, s * .025, 0, .04); d.rotation.y = -s * .95;
    const p1 = osso(lado + 'ThumbProximal', d, 0, 0, 0), p2 = osso(lado + 'ThumbDistal', p1, s * .03, 0, 0);
    cap(p1, .0175, .026, escuro, .013, TRACO_FINO); cap(p2, .016, .016, escuro, .01, TRACO_FINO);
  }

  const rig = new Rig(n => ossos[n] ?? null, { frente: .3, peito: .185 });
  const q = new THREE.Quaternion(), dq = new THREE.Quaternion(), e = new THREE.Vector3();
  let humor = 0;
  return {
    raiz, rig, alvo: new THREE.Vector3(0, 1.0, 0), dist: 2.95,
    cor(c) { pelo.color.set(c); },
    rosto(f, dt) { rosto.atualizar(f, dt); humor += ((f.sobeL + f.sobeR) * .1 - f.triste * .6 - f.bravo * .35 - humor) * Math.min(1, dt * 10); },
    fisica(dt) {
      raiz.updateMatrixWorld(true);
      const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n;
      for (const m of molas) {
        m.g.parent.getWorldQuaternion(q);
        if (m.ant) {
          dq.copy(m.ant).invert().multiply(q); if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w);
          e.set(dq.x, dq.y, dq.z).multiplyScalar(2 * m.ganho); m.a.sub(e);
        } else m.ant = new THREE.Quaternion();
        m.ant.copy(q);
        for (let i = 0; i < n; i++) { m.v.addScaledVector(m.a, -m.rigidez * h).multiplyScalar(Math.exp(-m.atrito * h)); m.a.addScaledVector(m.v, h); }
        m.a.clampLength(0, .7);
        m.g.quaternion.copy(m.base).multiply(dq.set(m.a.x / 2, m.a.y / 2, m.a.z / 2, 1).normalize());
      }
      // Orelhas baixam quando triste/bravo e levantam com a sobrancelha
      for (const { o, s } of orelhas) o.rotateZ(s * humor * 1.1);
    },
    descartar() { raiz.traverse(o => o.geometry?.dispose()); rosto.textura.dispose(); }
  };
}
