// Aplica o estado em qualquer esqueleto com nomes de ossos VRM (boneco proprio ou .vrm).
import { Quaternion, Vector3, Euler, Matrix4 } from 'three';
import { orientarMao, limitar } from './estado.js';
import { FRENTE, BOCA, TAMANHO } from './violao.js';
// Stop motion: quanto cada parte precisa mudar (radianos) para o "animador" mexer nela
const folga = n => /Proximal|Intermediate|Distal/.test(n) ? .2 : /Hand/.test(n) ? .19 : /neck|head/.test(n) ? .032 : /Arm/.test(n) ? .065 : .03;
const EIXO = { left: new Vector3(1, 0, 0), right: new Vector3(-1, 0, 0) };
const DESCANSO = { left: [new Vector3(.3, -1, .02), new Vector3(.14, -1, .16)], right: [new Vector3(-.3, -1, .02), new Vector3(-.14, -1, .16)] };
const NOMES = ['Index', 'Middle', 'Ring', 'Little'];
const ID = new Quaternion();

export class Rig {
  // osso(nome) -> Object3D | null ; virado: VRM 0.x olha para -Z
  constructor(osso, { virado = false, frente = 0, peito = .1 } = {}) {
    this.osso = osso; this.virado = virado; this.frente = frente; this.peito = peito; this.mViolao = new Matrix4(); this.atual = new Map(); this.passo = false;
    this.hips = osso('hips'); this.hips0 = this.hips.position.clone(); this.desl = new Vector3();
  }
  #por(nome, alvo, dt, vel = 14) {
    const o = this.osso(nome); if (!o) return;
    let q = this.atual.get(nome); if (!q) this.atual.set(nome, q = new Quaternion());
    if (vel === Infinity) {
      q.copy(alvo); if (this.virado) o.quaternion.set(-q.x, q.y, -q.z, q.w); else o.quaternion.copy(q);
      return;
    }
    if (this.passo) {
      // Pose a pose: a peca fica imovel ate valer a pena mexer, e ai vai direto para a pose nova
      if (q.angleTo(alvo) > folga(nome)) { q.copy(alvo); this.mudou = true; }
      if (this.virado) o.quaternion.set(-q.x, q.y, -q.z, q.w); else o.quaternion.copy(q);
      return;
    }
    // Suaviza tremedeira quando quase parado e acompanha rapido quando o gesto e grande
    q.slerp(alvo, 1 - Math.exp(-dt * vel * (.45 + Math.min(1.6, q.angleTo(alvo) * 3))));
    if (this.virado) o.quaternion.set(-q.x, q.y, -q.z, q.w); else o.quaternion.copy(q);
  }
  // Posiciona o violao no colo e devolve, por lado, direcoes do braco e mao que encostam nele
  #tocar(v) {
    this.hips.parent.updateWorldMatrix(true, false); this.hips.updateMatrixWorld(true);
    const ponto = n => this.osso(n).getWorldPosition(new Vector3()), Q = (this.osso('chest') ?? this.osso('spine')).getWorldQuaternion(new Quaternion());
    if (this.virado) Q.multiply(new Quaternion(0, 1, 0, 0));
    const om = { left: ponto('leftUpperArm'), right: ponto('rightUpperArm') }, f = v.lado;
    const l1 = this.osso('leftLowerArm').position.length(), l2 = this.osso('leftHand').position.length(), k = (l1 + l2) / .482, K = k * TAMANHO;
    const palma = this.osso('leftHand').children.length ? ponto('leftHand').distanceTo(ponto('leftMiddleProximal')) : .12 * k;
    const V = (x, y, z) => new Vector3(x, y, z).applyQuaternion(Q);
    const x = V(f * Math.cos(v.teta) * .985, Math.sin(v.teta), .17).normalize(), z = V(0, .1, 1), y = z.addScaledVector(x, -z.dot(x)).normalize().clone().cross(x), cima = y.clone().multiplyScalar(f);
    const o = om.left.clone().add(om.right).multiplyScalar(.5).add(V(-f * .085 * k, -.3 * k, this.peito + .04 * K));
    this.mViolao.makeBasis(x.clone().multiplyScalar(K), y.clone().multiplyScalar(K), z.clone().multiplyScalar(K)).setPosition(o);
    const em = (a, b, c) => o.clone().addScaledVector(x, a * K).addScaledVector(cima, b * K).addScaledVector(z, c * K);
    const braco = f > 0 ? 'left' : 'right', bate = f > 0 ? 'right' : 'left', r = { Q };
    const resolver = (lado, alvo, polo) => {
      const S = om[lado], d = alvo.sub(S), D = Math.min(d.length(), (l1 + l2) * .995), n = d.normalize(), a = Math.acos(limitar((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1));
      const p = polo.addScaledVector(n, -polo.dot(n)).normalize(), sup = n.clone().multiplyScalar(Math.cos(a)).addScaledVector(p, Math.sin(a));
      return { sup, inf: n.clone().multiplyScalar(D).addScaledVector(sup, -l1).normalize() };
    };
    // Mao do braco: palma por baixo, dedos sobem pela frente e dobram sobre as cordas
    const casa = v.pontas.reduce((a, p) => a + p.x, 0) / 4, dF = cima.clone().addScaledVector(z, .2).addScaledVector(x, -.1).normalize();
    r[braco] = resolver(braco, em(casa, -.031, FRENTE + .02).addScaledVector(dF, -palma), V(f * .55, -1, -.15));
    r[braco].mao = orientarMao(braco, dF, x, new Quaternion()); 
    r[braco].pontas = [em(casa + .004, -.012, .012), ...v.pontas.map(p => em(p.x, p.c, FRENTE + p.z).addScaledVector(z, .0115 * k))]; r[braco].z = z; r[braco].cima = cima;
    // Mao que bate: vem de cima da caixa, dedos sobre a boca do violao
    const b = v.batida, dB = x.clone().multiplyScalar(.72).addScaledVector(cima, -.66 + b * 3).addScaledVector(z, -.16).normalize();
    r[bate] = resolver(bate, em(BOCA - .035, .012 + b, FRENTE + .034).addScaledVector(dB, -palma * 1.12), V(-f * 1, -.35, .1));
    r[bate].mao = orientarMao(bate, dB, cima.clone().multiplyScalar(.7).addScaledVector(x, .7), new Quaternion());
    return r;
  }
  // Dobra cada dedo para a ponta cair exatamente na corda e casa pedidas
  #dedilhar(lado, m) {
    this.osso(lado + 'Hand').updateWorldMatrix(true, true);
    const meia = new Quaternion(0, 1, 0, 0), giro = o => { const q = o.getWorldQuaternion(new Quaternion()); return this.virado ? q.multiply(meia) : q; };
    const aponta = (nome, dir) => {
      const o = this.osso(nome); this.#por(nome, new Quaternion().setFromUnitVectors(EIXO[lado], dir.clone().applyQuaternion(giro(o.parent).invert()).normalize()), 1, Infinity); o.updateWorldMatrix(false, true);
    };
    ['Thumb', ...NOMES].forEach((n, i) => {
      const b1 = lado + n + 'Proximal', b2 = [n + 'Intermediate', n + 'Distal'].map(x => lado + x).find(x => this.osso(x)), o1 = this.osso(b1), o2 = b2 && this.osso(b2); if (!o1 || !o2) return;
      const A = o1.getWorldPosition(new Vector3()), B = o2.getWorldPosition(new Vector3()), o3 = i && this.osso(lado + n + 'Distal');
      const l1 = A.distanceTo(B), l2 = o2.userData.ponta ?? (o3 ? o3.getWorldPosition(new Vector3()).distanceTo(B) * 1.8 : l1 * .85);
      const d = m.pontas[i].clone().sub(A), D = limitar(d.length(), Math.abs(l1 - l2) + .002, (l1 + l2) * .995); d.normalize();
      const a = Math.acos(limitar((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)), polo = i ? m.z.clone().addScaledVector(m.cima, .25) : m.cima.clone().negate();
      polo.addScaledVector(d, -polo.dot(d)).normalize();
      const s1 = d.clone().multiplyScalar(Math.cos(a)).addScaledVector(polo, Math.sin(a));
      aponta(b1, s1); aponta(b2, d.multiplyScalar(D).addScaledVector(s1, -l1).normalize());
      if (o3 && o3 !== o2) this.#por(lado + n + 'Distal', ID, 1, Infinity);
    });
  }
  atualizar(est, dt, t) {
    if (!this.passo) this.desl.lerp(est.pos, 1 - Math.exp(-dt * 8)); else if (this.desl.distanceTo(est.pos) > .009) { this.desl.copy(est.pos); this.mudou = true; }
    const s = this.virado ? -1 : 1, d = this.desl;
    this.hips.position.set(this.hips0.x + d.x * s, this.hips0.y + d.y * .5, this.hips0.z + d.z * .6 * s);

    const resp = new Quaternion().setFromEuler(new Euler(this.passo ? 0 : Math.sin(t * 1.7) * .012, 0, 0));
    const meio = ID.clone().slerp(est.tronco, .5);
    this.#por('spine', meio, dt, 9);
    this.#por('chest', meio.clone().multiply(resp), dt, 9);
    const temPeito = !!this.osso('chest'), tronco = temPeito ? est.tronco : meio;
    const cab = tronco.clone().invert().multiply(est.cabeca);
    this.#por('neck', ID.clone().slerp(cab, .35), dt); this.#por('head', ID.clone().slerp(cab, .65), dt);

    const toca = est.violao && this.#tocar(est.violao);
    for (const lado of ['left', 'right']) {
      const b = est.bracos[lado], m = toca?.[lado], v = m ? Infinity : b.ativo ? 14 : 5, base = toca?.Q ?? tronco;
      const dirS = (b.ativo ? b.sup : DESCANSO[lado][0]).clone().normalize();
      const dirI = (b.ativo ? b.inf : DESCANSO[lado][1]).clone();
      if (b.ativo && this.frente) {
        // Bracos curtos e corpo redondo: empurra a mao para a frente quando sobe ou cruza o tronco
        const dentro = Math.max(0, -dirI.x * EIXO[lado].x);
        dirI.z = Math.max(dirI.z, dentro * .5) + this.frente * (Math.max(0, dirI.y + .3) + dentro * 2);
        dirS.z += this.frente * dentro * 2; dirS.normalize();
      }
      if (!b.ativo) { dirS.applyQuaternion(tronco); dirI.applyQuaternion(tronco); }
      if (m) { dirS.copy(m.sup); dirI.copy(m.inf); }
      dirI.normalize();
      const qS = new Quaternion().setFromUnitVectors(EIXO[lado], dirS.applyQuaternion(base.clone().invert()));
      const mS = base.clone().multiply(qS);
      const qI = new Quaternion().setFromUnitVectors(EIXO[lado], dirI.applyQuaternion(mS.clone().invert()));
      const mI = mS.clone().multiply(qI);
      const qM = m ? mI.invert().multiply(m.mao) : b.ativo && b.temMao ? mI.invert().multiply(b.mao) : ID.clone();
      const ang = qM.angleTo(ID); if (!m && ang > 1.5) qM.copy(ID.clone().slerp(qM, 1.5 / ang));
      this.#por(lado + 'UpperArm', qS, dt, v); this.#por(lado + 'LowerArm', qI, dt, v); this.#por(lado + 'Hand', qM, dt, v);

      const k = lado === 'left' ? 1 : -1, lidos = b.ativo && b.temMao ? b.dedos : [.2, .25, .3, .3, .35];
      const c = !m ? lidos : lidos.map((d, i) => i ? .08 + d * .6 : .15 + d * .4);
      if (m?.pontas) { this.#dedilhar(lado, m); continue; }
      const j = b.ativo && b.temMao && b.juntas, tem3 = !!this.osso(lado + 'IndexDistal');
      NOMES.forEach((n, i) => {
        const [abre, a, d, e] = j ? j[i + 1] : [0, c[i + 1] * 1.3, c[i + 1] * 1.6, c[i + 1]], g = m ? .75 : 1;
        this.#por(lado + n + 'Proximal', new Quaternion().setFromEuler(new Euler(0, -k * abre, -k * a * g, 'YXZ')), dt, 20);
        this.#por(lado + n + 'Intermediate', new Quaternion().setFromEuler(new Euler(0, 0, -k * (tem3 ? d : d + e * .5) * g)), dt, 20);
        this.#por(lado + n + 'Distal', new Quaternion().setFromEuler(new Euler(0, 0, -k * e * g)), dt, 20);
      });
      ['Proximal', 'Distal'].forEach(p => this.#por(lado + 'Thumb' + p, new Quaternion().setFromEuler(new Euler(0, k * c[0] * .9, 0)), dt));
    }
  }
}
