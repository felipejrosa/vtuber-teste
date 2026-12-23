// Webcam/video -> estado do personagem. Tudo roda localmente no navegador.
import { Matrix4, Quaternion, Vector3, Euler } from 'three';
import { limitar, orientarMao } from './estado.js';

const DEDOS = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
const faixa = (v, a, b) => limitar((v - a) / (b - a));

export class Rastreador {
  espelho = true; pronto = false; temRosto = false; fps = 0; violao = 0;
  #neutroQ = null; #neutroP = null; #vistos = 0; #pose = null; #maos = {}; #sessao = 0; #canais = []; #rosto = null; #tFps = 0; #cFps = 0; #cMaos = 0; fpsMaos = 0;

  async carregar() {
    if (this.pronto) return;
    this.#canais.forEach(c => c.w.terminate());
    this.#canais = ['rosto', 'corpo', 'mao15', 'mao16'].map(papel => ({ papel, pulso: +papel.slice(3) || 0, corte: null, falhas: 0, w: new Worker(new URL('./detector.worker.js', import.meta.url), { type: 'module' }), ocupado: false, novo: null, t: -1 }));
    await Promise.all(this.#canais.map(c => new Promise((ok, falha) => {
      let aberto = false;
      c.w.onerror = e => falha(new Error(e.message || 'o rastreador não abriu'));
      c.w.onmessage = ({ data }) => {
        if (data.pronto) { aberto = true; return ok(); }
        if (!aberto) return falha(new Error(data.erro));
        c.ocupado = false;
        if (data.erro) console.error('rastreador:', data.erro); else if (data.sessao === this.#sessao) c.novo = data;
      };
      c.w.postMessage({ carregar: c.papel });
    })));
    this.pronto = true;
  }
  calibrar() { this.#neutroQ = this.#neutroP = null; this.#vistos = 12; }
  reiniciar() { this.#sessao++; this.#canais.forEach(c => { c.novo = c.corte = null; c.t = -1; }); this.#rosto = null; this.temRosto = false; this.violao = 0; this.#neutroQ = this.#neutroP = this.#pose = null; this.#maos = {}; this.#vistos = 0; this.fps = this.#cFps = 0; this.#tFps = 0; }

  // Imagem: x direita, y baixo, z para longe -> canonico (com espelho opcional)
  #v(p) { return new Vector3(this.espelho ? -p.x : p.x, -p.y, -p.z); }
  #dir(a, b) { return this.#v(b).sub(this.#v(a)); }

  atualizar(video, est, ctx) {
    if (!this.pronto) return;
    this.aspecto = video.videoWidth / video.videoHeight || 1.78;
    for (const c of this.#canais) {
      if (c.ocupado || video.readyState < 2 || video.currentTime === c.t) continue;
      // Cada detector so trabalha no ritmo que o boneco aproveita; mao sumida e procurada mais devagar
      const agora = performance.now(), espera = c.papel === 'rosto' ? 62 : c.papel === 'corpo' ? 125 : est.violaoVisto ? 85 : c.falhas > 12 ? 500 : 110;
      if (agora - (c.quando ?? 0) < espera) continue;
      if (c.pulso && !this.#recortar(c, video)) continue;
      c.quando = agora; c.t = video.currentTime; c.ocupado = true; const sessao = this.#sessao;
      const corte = c.corte, menor = video.videoWidth > 480 ? { resizeWidth: 480, resizeHeight: Math.round(480 / this.aspecto) } : undefined;
      (corte ? createImageBitmap(video, corte.x, corte.y, corte.l, corte.l, { resizeWidth: 320, resizeHeight: 320, resizeQuality: 'medium' }) : createImageBitmap(video, menor)).then(quadro => c.w.postMessage({ quadro, sessao, corte }, [quadro]), () => { c.ocupado = false; });
    }
    const [r, k, ...ms] = this.#canais.map(c => { const n = c.novo; c.novo = null; return n; });
    if (!r && !k && !ms.some(Boolean)) return;
    ms.forEach((m, i) => {
      if (!m?.maos) return;
      const p = m.maos.landmarks[0], { x, y, l } = m.corte, W = video.videoWidth, H = video.videoHeight; this.#cMaos += .5;
      const c = this.#canais[2 + i]; if (p) c.falhas = 0; else if (++c.falhas % 3 === 0) c.corte = null; // perdeu: tenta outro enquadramento
      if (!p && c.falhas < 4) return; // uma falha isolada nao solta a mao
      this.#maos[15 + i] = p ? { pontos: p.map(a => ({ x: (x + a.x * l) / W, y: (y + a.y * l) / H, z: a.z * l / W })), mundo: m.maos.worldLandmarks[0] } : null;
    });
    if (k) { this.#pose = k.pose ?? this.#pose; if (k.violao !== undefined) this.#verViolao(k.violao, est); }
    if (r) {
      this.#rosto = r.rosto; this.#lerRosto(r.rosto, est);
      const t = performance.now(); if (!this.#tFps) this.#tFps = t;
      this.#cFps++;
      if (t - this.#tFps > 1000) { this.fps = Math.round(this.#cFps * 1000 / (t - this.#tFps)); this.fpsMaos = Math.round(this.#cMaos * 1000 / (t - this.#tFps)); this.#tFps = t; this.#cFps = this.#cMaos = 0; }
    }
    this.#lerCorpo(est); this.#desenhar(ctx, video, this.#rosto);
  }

  // Quadrado em volta da mao, um pouco alem do pulso na direcao do antebraco. So anda quando a mao se afasta do centro.
  #recortar(c, video) {
    const im = this.#pose?.landmarks?.[0]; if (!im) return false;
    // Pulso fora do quadro: nao procura, senao o detector inventa uma mao
    const fora = im[c.pulso].y > 1.03 || im[c.pulso].x < -.04 || im[c.pulso].x > 1.04 || (this.#pose.worldLandmarks[0][c.pulso].visibility ?? 1) < .08;
    if (fora) { this.#maos[c.pulso] = null; c.corte = null; c.falhas = 0; return false; }
    const W = video.videoWidth, H = video.videoHeight, P = i => [im[i].x * W, im[i].y * H], u = P(c.pulso), v = P(c.pulso - 2), a = P(11), b = P(12), q = P(23), r = P(24);
    const corpo = Math.max(Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(a[0] + b[0] - q[0] - r[0], a[1] + b[1] - q[1] - r[1]) * .32);
    const l = limitar(corpo * [1.25, .95, 1.6, .75][Math.floor(c.falhas / 3) % 4], 96, Math.min(W, H)), x = u[0] + (u[0] - v[0]) * .25, y = u[1] + (u[1] - v[1]) * .25, k = c.corte;
    if (!k || Math.hypot(x - k.x - k.l / 2, y - k.y - k.l / 2) > k.l * .14 || c.falhas === 0 && Math.abs(corpo / k.corpo - 1) > .25) c.corte = { x: Math.round(limitar(x - l / 2, 0, W - l)), y: Math.round(limitar(y - l / 2, 0, H - l)), l: Math.round(l), corpo };
    return true;
  }

  // Aparece com certeza razoavel e so some depois de varios segundos sem ver (a mao tampa o violao)
  #verViolao(nota, est) {
    this.violao += (nota - this.violao) * (nota > this.violao ? .5 : .12);
    if (this.violao > .16) est.violaoVisto = true; else if (this.violao < .035) est.violaoVisto = false;
  }

  #lerRosto(r, est) {
    this.temRosto = !!r.faceBlendshapes?.length;
    if (!this.temRosto) return;
    const p = new Vector3(), q = new Quaternion();
    new Matrix4().fromArray(r.facialTransformationMatrixes[0].data).decompose(p, q, new Vector3());
    if (!this.#neutroQ && ++this.#vistos > 12) { this.#neutroQ = q.clone().invert(); this.#neutroP = p.clone(); }
    if (this.#neutroQ) { q.multiply(this.#neutroQ); p.sub(this.#neutroP); } else p.set(0, 0, 0);
    const e = this.espelho;
    if (e) { q.y *= -1; q.z *= -1; p.x *= -1; }
    est.cabeca.copy(q);
    est.pos.set(limitar(p.x * .006, -.16, .16), limitar(p.y * .005, -.1, .1), limitar(p.z * .006, -.15, .2));

    const b = {}; for (const c of r.faceBlendshapes[0].categories) b[c.categoryName] = c.score;
    const L = e ? 'Right' : 'Left', R = e ? 'Left' : 'Right', f = est.rosto;
    f.piscaL = faixa(b['eyeBlink' + L], .2, .6); f.piscaR = faixa(b['eyeBlink' + R], .2, .6);
    f.sorriso = faixa((b.mouthSmileLeft + b.mouthSmileRight) / 2, .12, .75);
    f.triste = faixa((b.mouthFrownLeft + b.mouthFrownRight) / 2, .1, .5);
    f.boca = faixa(b.jawOpen, .03, .55);
    f.bico = Math.max(faixa(b.mouthPucker, .35, .95), faixa(b.mouthFunnel, .08, .5));
    f.largo = faixa((b.mouthStretchLeft + b.mouthStretchRight) / 2, .15, .6);
    f.sobeL = Math.max(faixa(b['browOuterUp' + L], .15, .7), faixa(b.browInnerUp, .15, .8));
    f.sobeR = Math.max(faixa(b['browOuterUp' + R], .15, .7), faixa(b.browInnerUp, .15, .8));
    f.bravo = faixa((b.browDownLeft + b.browDownRight) / 2, .2, .65) * (1 - f.sorriso); // sorrir tambem abaixa a sobrancelha
    // positivo = para a esquerda do personagem (direita da tela)
    const x = (b.eyeLookOutLeft + b.eyeLookInRight - b.eyeLookInLeft - b.eyeLookOutRight) / 2;
    f.olharX = limitar((e ? -x : x) * 1.6, -1, 1);
    f.olharY = limitar((b.eyeLookUpLeft + b.eyeLookUpRight - b.eyeLookDownLeft - b.eyeLookDownRight) * .8, -1, 1);
  }

  #lerCorpo(est) {
    const w = this.#pose?.worldLandmarks?.[0], im = this.#pose?.landmarks?.[0];
    if (!w) { est.bracos.left.ativo = est.bracos.right.ativo = false; return; }
    const e = this.espelho, ombros = e ? this.#dir(w[11], w[12]) : this.#dir(w[12], w[11]);
    const giro = limitar(Math.atan2(-ombros.z, ombros.x) * .6, -.6, .6), rola = limitar(Math.atan2(ombros.y, ombros.x), -.5, .5);
    est.tronco.setFromEuler(new Euler(limitar(est.pos.z * 1.2, -.15, .25), giro, rola));

    // Se os dois recortes acharam a mesma mao, ela fica so com o pulso mais proximo
    const dono = { 15: this.#maos[15] ?? null, 16: this.#maos[16] ?? null }, d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    for (const k of [15, 16]) if (dono[k] && d(dono[k].pontos[0], im[k]) > .25) dono[k] = null;
    if (dono[15] && dono[16] && d(dono[15].pontos[9], dono[16].pontos[9]) < .04) dono[d(dono[15].pontos[0], im[15]) < d(dono[16].pontos[0], im[16]) ? 16 : 15] = null;
    // Pulsos em metros a partir do meio dos ombros: x,y da imagem (mais precisos), z do modelo de corpo
    const asp = this.aspecto, mx = (im[11].x + im[12].x) / 2, my = (im[11].y + im[12].y) / 2, mz = (w[11].z + w[12].z) / 2;
    const larg = Math.hypot((im[11].x - im[12].x) * asp, im[11].y - im[12].y), metro = Math.hypot(w[11].x - w[12].x, w[11].y - w[12].y) / Math.max(.02, larg);
    for (const lado of ['left', 'right']) {
      const o = (lado === 'left') !== e ? 0 : 1, a = est.bracos[lado], pulso = 15 + o, h = dono[pulso];
      const visivel = w[pulso].visibility ?? 0;
      a.ativo = h !== null || (visivel > (est.violaoVisto ? .15 : a.ativo ? .45 : .65) && im[pulso].y < 1.02); // o violao tampa parte das maos;
      a.sup.copy(this.#dir(w[11 + o], w[13 + o])).normalize();
      a.inf.copy(this.#dir(w[13 + o], w[pulso])).normalize();
      const pi = h !== null ? h.pontos[0] : im[pulso];
      a.pulso.set((pi.x - mx) * asp * metro * (e ? -1 : 1), (my - pi.y) * metro, mz - w[pulso].z);
      a.temMao = h !== null;
      if (!a.temMao) continue;
      const p = h.mundo;
      orientarMao(lado, this.#dir(p[0], p[9]), this.#dir(p[17], p[5]), a.mao);
      // Juntas no referencial da palma: abertura lateral, base, meio e ponta de cada dedo
      const inv = a.mao.clone().invert(), k = lado === 'left' ? 1 : -1, no = this.#v(p[5]).add(this.#v(p[17])).multiplyScalar(.5);
      a.pontas = [8, 12, 16, 20].map(i => this.#v(p[i]).sub(no));
      a.juntas = DEDOS.map(d => {
        const s = [0, 1, 2].map(j => this.#dir(p[d[j]], p[d[j + 1]])), l = s[0].clone().applyQuaternion(inv).normalize();
        return [limitar(Math.atan2(l.z, Math.max(.35, k * l.x)), -.4, .4), limitar(Math.atan2(-l.y, k * l.x), -.35, 1.6), limitar(s[0].angleTo(s[1]) - .08, 0, 1.9), limitar(s[1].angleTo(s[2]) - .08, 0, 1.4)];
      });
      DEDOS.forEach((d, i) => {
        const s1 = this.#dir(p[d[0]], p[d[1]]), s2 = this.#dir(p[d[1]], p[d[2]]), s3 = this.#dir(p[d[2]], p[d[3]]);
        const base = i ? this.#dir(p[0], p[d[0]]).angleTo(s1) : 0;
        a.dedos[i] = i ? faixa(base * .6 + s1.angleTo(s2) + s2.angleTo(s3) * .5, .35, 2.4) : faixa(s1.angleTo(s2) + s2.angleTo(s3), .35, 1.5);
      });
    }
  }

  #desenhar(ctx, video, rosto) {
    const c = ctx.canvas;
    if (c.width !== video.videoWidth) { c.width = video.videoWidth; c.height = video.videoHeight; }
    ctx.clearRect(0, 0, c.width, c.height);
    const r = c.width / 220;
    const pt = (l, cor, k) => { ctx.fillStyle = cor; for (const p of l) ctx.fillRect(p.x * c.width - k / 2, p.y * c.height - k / 2, k, k); };
    if (rosto?.faceLandmarks[0]) pt(rosto.faceLandmarks[0].filter((_, i) => i % 4 === 0), '#7fe3ff', r);
    if (this.#pose?.landmarks[0]) pt(this.#pose.landmarks[0].slice(11, 17), '#ffd166', r * 5);
    for (const m of [15, 16].map(k => this.#maos[k]?.pontos).filter(Boolean)) {
      ctx.strokeStyle = '#ff8c69'; ctx.lineWidth = r * 1.4; ctx.beginPath();
      for (const d of DEDOS) { ctx.moveTo(m[0].x * c.width, m[0].y * c.height); for (const i of d) ctx.lineTo(m[i].x * c.width, m[i].y * c.height); }
      ctx.stroke(); pt(m, '#fff3d6', r * 2.4);
    }
  }
}
