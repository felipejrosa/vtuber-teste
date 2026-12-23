// Quatro destes rodam em paralelo: "rosto", "corpo" (tronco, bracos, violao) e um por mao, com a imagem ampliada em volta do pulso.
// Tudo na CPU: na GPU o rosto disputava com o desenho; assim jogo e OBS ficam com a placa.
import { FilesetResolver, FaceLandmarker, PoseLandmarker, HandLandmarker, ImageClassifier } from '@mediapipe/tasks-vision';
const M = 'https://storage.googleapis.com/mediapipe-models/';
let papel, face, pose, mao, passo = 0, ts = 0, objetos = null;
const CORDAS = /guitar|banjo/;
async function carregar() {
  const base = await FilesetResolver.forVisionTasks(import.meta.env.BASE_URL + 'wasm', true);
  // A biblioteca consome o modulo a cada detector; endereco unico evita receber o modulo ja usado do cache
  const fs = n => ({ ...base, wasmLoaderPath: `${base.wasmLoaderPath}?${n}` });
  const op = (url, extra) => ({ baseOptions: { modelAssetPath: M + url, delegate: 'CPU' }, runningMode: 'VIDEO', ...extra });
  if (papel === 'rosto') face = await FaceLandmarker.createFromOptions(fs('rosto'), op('face_landmarker/face_landmarker/float16/1/face_landmarker.task', { numFaces: 1, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true }));
  else if (papel.startsWith('mao')) mao = await HandLandmarker.createFromOptions(fs('maos'), op('hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', { numHands: 1, minHandDetectionConfidence: .3, minHandPresenceConfidence: .3, minTrackingConfidence: .3 }));
  else {
    pose = await PoseLandmarker.createFromOptions(fs('corpo'), op('pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task', { numPoses: 1 }));
    // Reconhece "ha um violao na imagem"; se nao carregar, o resto segue funcionando
    try { objetos = await ImageClassifier.createFromOptions(fs('objetos'), op('image_classifier/efficientnet_lite0/float32/1/efficientnet_lite0.tflite', { maxResults: 12 })); } catch (e) { console.warn('sem reconhecimento de violao:', e); }
  }
}
self.onmessage = async ({ data }) => {
  if (data.carregar) { papel = data.carregar; try { await carregar(); postMessage({ pronto: true }); } catch (e) { postMessage({ erro: e.message ?? String(e) }); } return; }
  const { quadro, sessao } = data, r = { sessao, corte: data.corte };
  try {
    ts = Math.max(ts + 1, performance.now());
    if (face) {
      const f = face.detectForVideo(quadro, ts);
      r.rosto = { faceLandmarks: f.faceLandmarks, faceBlendshapes: f.faceBlendshapes, facialTransformationMatrixes: f.facialTransformationMatrixes.map(m => ({ data: Array.from(m.data) })) };
    } else if (++passo % 12 === 0 && objetos) {
      const c = objetos.classifyForVideo(quadro, ts).classifications[0].categories;
      r.violao = c.filter(x => CORDAS.test(x.categoryName)).reduce((a, x) => a + x.score, 0);
    } else if (mao) {
      const m = mao.detectForVideo(quadro, ts); r.maos = { landmarks: m.landmarks, worldLandmarks: m.worldLandmarks };
    } else {
      const p = pose.detectForVideo(quadro, ts); r.pose = { landmarks: p.landmarks, worldLandmarks: p.worldLandmarks };
    }
  } catch (e) { r.erro = e.message ?? String(e); }
  quadro.close(); postMessage(r);
};
