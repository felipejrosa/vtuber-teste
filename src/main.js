import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { novoEstado } from './estado.js';
import { Rastreador } from './rastreador.js';
import { criarBoneco } from './boneco.js';
import { criarToco } from './toco.js';
import { criarFloresta } from './floresta.js';
import { carregarVrm } from './vrm.js';
import { demo } from './demo.js';
import { Suavizador } from './suavizar.js';
import { criarViolao } from './violao.js';

const $ = id => document.getElementById(id), video = $('video'), aviso = m => { $('aviso').textContent = m; };
const renderer = new THREE.WebGLRenderer({ canvas: $('palco'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false;
const cena = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, .05, 50);
const estudio = new THREE.Group(); cena.add(estudio);
estudio.add(new THREE.HemisphereLight('#fff6ec', '#b9a3c4', 1.6));
const sol = new THREE.DirectionalLight('#fff', 2.1); sol.position.set(-1.2, 2.6, 2.6); sol.castShadow = true;
sol.shadow.mapSize.set(1024, 1024); sol.shadow.bias = -.0006; sol.shadow.normalBias = .012; sol.shadow.radius = 3;
Object.assign(sol.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: .5, far: 6 });
sol.target.position.set(0, .9, 0); estudio.add(sol, sol.target);
const mata = await criarFloresta(renderer); cena.add(mata.perto, mata.contato, mata.luzes);
const violao = criarViolao(); cena.add(violao); cena.environment = mata.ambiente; cena.environmentIntensity = .8;
const orbita = new OrbitControls(camera, renderer.domElement); orbita.enableDamping = true; orbita.minDistance = .4; orbita.maxDistance = 8; orbita.maxPolarAngle = 1.6;

const est = novoEstado(), rast = new Rastreador(), filtro = new Suavizador(), ctx = $('pontos').getContext('2d');
let boneco, modo = 'demo', perdeu = 0, corpo = false, ritmo = 8, pontos = 1e6, angulo = 0, refazer = true, querViolao = 'auto';

function enquadrar() {
  const estreito = Math.max(1, .8 / camera.aspect);
  const p = corpo && boneco.corpo || boneco, k = corpo && !boneco.corpo ? 1.7 : 1;
  orbita.target.copy(p.alvo); if (k > 1) orbita.target.y *= .62;
  camera.position.copy(orbita.target).add(new THREE.Vector3(0, .04, p.dist * estreito * k * (meet ? 1.1 : 1)).applyAxisAngle(orbita.object.up, angulo)); orbita.update();
}
function trocar(novo) {
  if (boneco) { cena.remove(boneco.raiz); boneco.descartar(); }
  boneco = novo; refazer = true; cena.add(boneco.raiz); $('corBox').hidden = !boneco.cor; enquadrar();
}
const meet = location.hash === '#meet'; // atalho "Toco no Meet": so o personagem, em 16:9, sem nunca mostrar a webcam real
if (meet) { document.title = 'Toco no Meet'; document.body.classList.add('meet', 'limpo'); }
function medir() {
  // No Meet, desenha a faixa central 16:9 (com sobra) que o OBS recorta, seja qual for o tamanho da janela
  const L = innerWidth, A = meet ? Math.min(innerHeight, Math.round(L * 9 / 16) + 60) : innerHeight;
  if (meet) Object.assign(renderer.domElement.style, { height: A + 'px', top: (innerHeight - A) / 2 + 'px', bottom: 'auto' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5, Math.sqrt(pontos / (L * A)))); // limita os pixels desenhados, seja qual for o monitor
  renderer.setSize(L, A, false); camera.aspect = L / A; camera.updateProjectionMatrix(); if (boneco) enquadrar(); refazer = true; }

function parar() {
  video.srcObject?.getTracks().forEach(t => t.stop()); video.srcObject = null;
  if (video.src) { URL.revokeObjectURL(video.src); video.removeAttribute('src'); }
  Object.assign(est, novoEstado()); modo = 'demo'; $('previa').hidden = true; $('btCam').textContent = 'Ligar webcam'; aviso('Modo demonstração');
}
async function rastrear(ligar, rotulo) {
  parar();
  try {
    await ligar(); await video.play(); $('previa').hidden = false;
    aviso('Carregando o rastreador (só demora na primeira vez)…');
    await rast.carregar(); rast.reiniciar(); Object.assign(est, novoEstado());
    modo = 'rastreio'; aviso(rotulo); $('btCam').textContent = 'Desligar';
  } catch (e) {
    parar(); console.error(e);
    aviso(e.name === 'NotAllowedError' ? 'O navegador bloqueou a câmera. Clique no ícone à esquerda do endereço e permita.'
      : e.name === 'NotFoundError' ? 'Nenhuma webcam encontrada.'
      : e.name === 'NotReadableError' ? 'A câmera está em uso por outro programa. Feche-o e tente de novo.'
      : 'Não consegui iniciar: ' + e.message);
  }
}
$('btCam').onclick = () => modo === 'rastreio' ? parar() : rastrear(async () => {
  aviso('Pedindo acesso à câmera…');
  const pedir = extra => navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 }, ...extra } });
  let s = await pedir();
  // A camera virtual do OBS mostra o proprio boneco: troca pela webcam de verdade
  if (/obs.*virtual/i.test(s.getVideoTracks()[0].label)) {
    const real = (await navigator.mediaDevices.enumerateDevices()).find(d => d.kind === 'videoinput' && !/obs.*virtual/i.test(d.label));
    if (real) { s.getTracks().forEach(t => t.stop()); s = await pedir({ deviceId: { exact: real.deviceId } }); }
  }
  video.srcObject = s;
}, 'Olhe para a câmera um instante: estou calibrando.');
$('arqVideo').onchange = e => { const a = e.target.files[0]; e.target.value = ''; if (a) rastrear(async () => { video.src = URL.createObjectURL(a); video.loop = true; }, 'Seguindo o vídeo ' + a.name); };
async function abrirVrm(a) {
  aviso('Carregando ' + a.name + '…'); const url = URL.createObjectURL(a);
  try { trocar(await carregarVrm(url)); aviso(a.name + ' pronto'); } catch (e) { console.error(e); aviso('Não consegui abrir esse modelo: ' + e.message); } finally { URL.revokeObjectURL(url); }
}
$('arqVrm').onchange = e => { const a = e.target.files[0]; e.target.value = ''; if (a) abrirVrm(a); };
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); const a = e.dataTransfer.files[0]; if (a?.name.toLowerCase().endsWith('.vrm')) abrirVrm(a); else if (a) aviso('Solte aqui um arquivo .vrm'); });

const calibrar = () => { rast.calibrar(); enquadrar(); if (modo === 'rastreio') aviso('Calibrado'); };
$('btCalibrar').onclick = calibrar;
const espelhar = v => { rast.espelho = v; $('btEspelho').setAttribute('aria-pressed', v); $('previa').classList.toggle('espelho', v); };
$('btEspelho').onclick = () => { espelhar(!rast.espelho); rast.reiniciar(); }; espelhar(true);
function fundo(v) {
  const f = v === 'floresta';
  // A pintura so vale perto do angulo original
  orbita.minAzimuthAngle = f ? angulo - .3 : -Infinity; orbita.maxAzimuthAngle = f ? angulo + .3 : Infinity; orbita.minPolarAngle = f ? 1.35 : 0; orbita.maxDistance = f ? 5.4 : 8; mata.perto.visible = mata.contato.visible = mata.luzes.visible = f; estudio.visible = !f;
  cena.background = f ? null : new THREE.Color(v); renderer.toneMapping = f ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
}
$('fundo').onchange = e => { fundo(e.target.value); refazer = true; };
// Camera de lado: o cenario e a luz giram junto com a camera; quem fica em tres quartos e o boneco
function virar(a) {
  angulo = a; for (const g of [mata.perto, mata.luzes, estudio]) g.rotation.y = a; cena.environmentRotation.y = a;
  fundo($('fundo').value); refazer = true; if (boneco) enquadrar();
}
const guardado = (id, chave) => { if (localStorage[chave]) $(id).value = localStorage[chave]; if (!$(id).value) $(id).selectedIndex = 0; };
guardado('lado', 'lado'); guardado('violao', 'violao'); guardado('mao', 'mao');
$('mao').onchange = e => { localStorage.mao = e.target.value; };
$('lado').onchange = e => { localStorage.lado = e.target.value; virar(+e.target.value); };
$('violao').onchange = e => { querViolao = localStorage.violao = e.target.value; };
querViolao = $('violao').value; virar(+$('lado').value);
const CORES = { toco: '#cf8f4c', faisca: '#e8743b' }, CRIAR = { toco: criarToco, faisca: criarBoneco };
const escalar = q => { $('cor').value = CORES[q]; trocar(CRIAR[q](CORES[q])); };
$('quem').onchange = e => escalar(e.target.value);
$('ritmo').onchange = e => { ritmo = +e.target.value; };
$('nitidez').onchange = e => { pontos = +e.target.value; localStorage.nitidez = e.target.value; medir(); };
guardado('nitidez', 'nitidez'); pontos = +$('nitidez').value;
$('suave').oninput = e => { filtro.suavidade = +e.target.value; localStorage.suavidade = e.target.value; };
if (localStorage.suavidade) $('suave').value = localStorage.suavidade; filtro.suavidade = +$('suave').value;
$('btCorpo').onclick = () => { corpo = !corpo; $('btCorpo').setAttribute('aria-pressed', corpo); enquadrar(); };
$('cor').oninput = e => boneco.cor?.(e.target.value);
const limpo = () => { document.body.classList.toggle('limpo'); if (document.body.classList.contains('limpo')) document.activeElement?.blur(); };
$('btLimpo').onclick = () => { aviso('Aperte H para mostrar o painel de novo'); setTimeout(limpo, 1400); };
addEventListener('keydown', e => { if (e.target.matches('input,select') || e.ctrlKey || e.metaKey) return; if (e.key === 'h') limpo(); if (e.key === 'c') calibrar(); });

let grav = null;
$('btGravar').onclick = async () => {
  if (grav) { grav.stop(); return; }
  const fluxo = renderer.domElement.captureStream(30); let voz = null;
  try { voz = await navigator.mediaDevices.getUserMedia({ audio: true }); voz.getAudioTracks().forEach(t => fluxo.addTrack(t)); } catch { aviso('Gravando sem microfone'); }
  const partes = []; grav = new MediaRecorder(fluxo, { videoBitsPerSecond: 12e6 });
  grav.ondataavailable = e => partes.push(e.data);
  grav.onstop = () => {
    voz?.getTracks().forEach(t => t.stop()); grav = null; $('btGravar').textContent = 'Gravar'; $('btGravar').classList.remove('gravando');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(partes, { type: 'video/webm' })); a.download = `vtuber-${Date.now()}.webm`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); aviso('Vídeo salvo em Downloads');
  };
  grav.start(1000); $('btGravar').textContent = 'Parar'; $('btGravar').classList.add('gravando');
};

let resto = 0, tique = 0, desde = 0;
function quadro(dt, t) {
  if (modo === 'demo') demo(t, est, querViolao === 'sim', filtro.v.lado);
  else {
    rast.atualizar(video, est, ctx);
    perdeu = rast.temRosto ? 0 : perdeu + dt;
    if (perdeu > 1.5) aviso('Não estou vendo seu rosto'); else if (rast.fps) aviso(`Rastreando a ${rast.fps} quadros/s${est.violaoVisto ? ` · violão${filtro.v.lendo ? ', acorde parecido com ' + filtro.v.acorde : ''}` : ''}`);
  }
  const tocar = querViolao === 'sim' || querViolao === 'auto' && est.violaoVisto;
  filtro.v.lado = (rast.espelho ? -1 : 1) * ($('mao').value === 'canhoto' ? -1 : 1);
  const s = filtro.atualizar(est, dt, tocar);
  // Stop motion: a cena inteira so muda a cada "foto"; o rastreio continua a toda
  const mexeu = orbita.update(); resto += dt; desde += dt;
  // Relogio de cinema (24): o corpo troca de pose a cada 2, 3 ou 4 tiques; a boca, a cada 2, para a fala continuar legivel
  let foto = !ritmo, rosto = !ritmo;
  if (ritmo && resto >= 1 / 24 - .004) {
    resto = Math.min(resto - 1 / 24, 1 / 24); tique++;
    foto = tique % (24 / (s.violao ? Math.max(12, ritmo) : ritmo)) === 0; rosto = tique % 2 === 0;
  }
  let mudou = !ritmo;
  if (rosto && boneco.rosto(s.rosto, ritmo ? 1 / 12 : dt) !== false) mudou = true;
  if (foto) {
    const d = Math.min(.2, desde); desde = 0; boneco.rig.passo = !!ritmo;
    boneco.rig.mudou = !!s.violao || violao.visible || !boneco.corpo; boneco.rig.atualizar(s, d, t); foto = !ritmo || boneco.rig.mudou; mudou ||= foto; boneco.fisica(d);
    violao.visible = !!s.violao; if (s.violao) { violao.matrix.copy(boneco.rig.mViolao); violao.matrixWorldNeedsUpdate = true; }
    mata.poeira.position.set(Math.sin(t * .3) * .08, Math.sin(t * .23) * .05, 0);
    mata.tremular(ritmo ? 1 + (Math.random() - .5) * .01 : 1);
  }
  if (!mudou && !mexeu && !refazer) return; // ninguem saiu do lugar: a imagem anterior continua valendo
  if (foto || refazer) renderer.shadowMap.needsUpdate = true; // sombra so muda quando o corpo muda
  refazer = false;
  renderer.render(cena, camera);
}
escalar('toco'); addEventListener('resize', medir); medir(); aviso('Modo demonstração');
if (meet) $('btCam').onclick().then(() => { if (modo !== 'rastreio') limpo(); }); // se falhar, mostra o painel com o motivo
let ant = performance.now(); const inicio = ant;
renderer.setAnimationLoop(() => { const n = performance.now(); quadro(Math.min(.25, (n - ant) / 1000), (n - inicio) / 1000); ant = n; });
if (import.meta.env.DEV) window.__vt = { est, violao, filtro, rast, video, quadro, rastrear, abrirVrm, camera, orbita, get boneco() { return boneco; }, get modo() { return modo; }, renderer };
