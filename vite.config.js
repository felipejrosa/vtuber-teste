import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
// Entrega os arquivos wasm do MediaPipe intactos, direto da biblioteca.
const wasm = { name: 'wasm-mediapipe', configureServer(s) {
  s.middlewares.use('/wasm', (req, res, prox) => {
    const nome = basename(req.url.split('?')[0]), arq = join(import.meta.dirname, 'node_modules/@mediapipe/tasks-vision/wasm', nome);
    if (!nome || !existsSync(arq)) return prox();
    res.setHeader('Content-Type', nome.endsWith('.wasm') ? 'application/wasm' : 'text/javascript'); createReadStream(arq).pipe(res);
  });
}, generateBundle() {
  for (const n of ['vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm'])
    this.emitFile({ type: 'asset', fileName: 'wasm/' + n, source: readFileSync(join(import.meta.dirname, 'node_modules/@mediapipe/tasks-vision/wasm', n)) });
} };
// No GitHub Pages o site mora em /vtuber-teste/
export default ({ command }) => ({ base: command === 'build' ? '/vtuber-teste/' : '/', build: { target: 'esnext' }, plugins: [wasm], worker: { format: 'es' }, optimizeDeps: { include: ['@mediapipe/tasks-vision'] } });
