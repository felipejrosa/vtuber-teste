// Rosto 2D desenhado a cada quadro e projetado na cabeca: traco de anime, leve e facil de estilizar.
import { CanvasTexture, SRGBColorSpace } from 'three';
// Desenho em coordenadas de 1024, textura de 768 em memoria comum: enviar canvas de GPU custava ~16 ms por quadro.
const T = 1024, PX = 768, TINTA = '#3a2030', OLHO = '#2f8f8a', OLHO_E = '#17464f';
export class Rosto {
  constructor() {
    this.c = document.createElement('canvas'); this.c.width = this.c.height = PX;
    this.g = this.c.getContext('2d', { willReadFrequently: true }); this.g.scale(PX / T, PX / T); this.espera = 0; this.textura = new CanvasTexture(this.c);
    this.textura.colorSpace = SRGBColorSpace; this.textura.anisotropy = 8; this.f = {};
  }
  atualizar(alvo, dt) {
    for (const k in alvo) {
      const v = /pisca/.test(k) ? 38 : /boca|bico|largo/.test(k) ? 26 : 14, a = this.f[k] ?? 0;
      this.f[k] = a + (alvo[k] - a) * (1 - Math.exp(-dt * v));
    }
    if ((this.espera -= dt) > 0) return;
    this.espera = .028; this.desenhar(); this.textura.needsUpdate = true;
  }
  desenhar() {
    const g = this.g, f = this.f; g.clearRect(0, 0, T, T); g.lineCap = g.lineJoin = 'round';
    // Mascara creme de raposa
    g.fillStyle = '#fff0dc'; g.beginPath(); g.moveTo(512, 500);
    g.bezierCurveTo(440, 560, 300, 520, 215, 600); g.bezierCurveTo(190, 780, 350, 930, 512, 935);
    g.bezierCurveTo(674, 930, 834, 780, 809, 600); g.bezierCurveTo(724, 520, 584, 560, 512, 500); g.fill();
    // Bochechas coradas
    g.fillStyle = `rgba(244,130,120,${.35 + f.sorriso * .35})`;
    for (const x of [262, 762]) { g.beginPath(); g.ellipse(x, 655 - f.sorriso * 12, 58, 32, 0, 0, 7); g.fill(); }
    this.olho(330, -1, f.piscaR, f.sobeR); this.olho(694, 1, f.piscaL, f.sobeL);
    this.boca();
  }
  olho(cx, s, pisca, sobe) {
    const g = this.g, f = this.f, cy = 475, ab = 1 - pisca, L = 74, A = 100;
    if (ab > .16) {
      g.save(); g.beginPath(); g.ellipse(cx, cy + (1 - ab) * 35, L, A * Math.max(.1, ab), 0, 0, 7); g.clip();
      g.fillStyle = '#fffdf8'; g.fillRect(cx - 100, cy - 130, 200, 260);
      const ix = cx + f.olharX * 24, iy = cy + 6 - f.olharY * 24;
      const gr = g.createLinearGradient(0, iy - 85, 0, iy + 85); gr.addColorStop(0, OLHO_E); gr.addColorStop(.55, OLHO); gr.addColorStop(1, '#8fe0c4');
      g.fillStyle = gr; g.beginPath(); g.ellipse(ix, iy, 59, 82, 0, 0, 7); g.fill();
      g.fillStyle = '#14252e'; g.beginPath(); g.ellipse(ix, iy, 26, 42, 0, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ix - 22, iy - 36, 19, 25, .3, 0, 7); g.fill();
      g.beginPath(); g.arc(ix + 24, iy + 36, 10, 0, 7); g.fill();
      g.fillStyle = 'rgba(58,32,48,.22)'; g.fillRect(cx - 100, cy + (1 - ab) * 35 - A * ab, 200, 26);
      g.restore();
      // Cilio superior
      g.strokeStyle = TINTA; g.lineWidth = 17; g.beginPath(); g.ellipse(cx, cy + (1 - ab) * 35, L, A * ab, 0, Math.PI * 1.06, Math.PI * 1.94); g.stroke();
      g.lineWidth = 12; const py = cy + (1 - ab) * 35 - A * ab * .35; g.beginPath(); g.moveTo(cx + s * L * .95, py); g.lineTo(cx + s * (L + 24), py - 20); g.stroke();
    } else {
      // Fechado: ^ quando sorri, curva calma quando neutro
      const c = f.sorriso > .4 ? -46 : 30; g.strokeStyle = TINTA; g.lineWidth = 17;
      g.beginPath(); g.moveTo(cx - L, cy + 35); g.quadraticCurveTo(cx, cy + 35 + c * 1.6, cx + L, cy + 35); g.stroke();
    }
    // Sobrancelha: s=1 e o lado direito da tela
    const by = cy - 142 - sobe * 42 + f.bravo * 30, inc = f.bravo * 30 - f.triste * 28;
    g.strokeStyle = TINTA; g.lineWidth = 19; g.beginPath(); g.moveTo(cx - s * 44, by + inc);
    g.quadraticCurveTo(cx, by - 24, cx + s * 48, by - inc * .5 + 6); g.stroke();
  }
  boca() {
    const g = this.g, f = this.f, y = 712, ab = Math.max(0, f.boca - .06), W = 58 + f.sorriso * 44 + f.largo * 26 - f.bico * 40 - f.triste * 6;
    const canto = -f.sorriso * 26 + f.triste * 24;
    g.strokeStyle = TINTA; g.lineWidth = 12;
    if (ab < .05 && f.bico < .45) {
      // Boca "w" de bicho
      g.beginPath(); g.moveTo(512 - W, y + canto); g.quadraticCurveTo(512 - W * .5, y + 34 - f.triste * 40, 512, y);
      g.quadraticCurveTo(512 + W * .5, y + 34 - f.triste * 40, 512 + W, y + canto); g.stroke(); return;
    }
    const h = 16 + ab * 135 + f.bico * 22;
    const p = new Path2D(); p.moveTo(512 - W, y + canto * .7);
    p.bezierCurveTo(512 - W * .5, y + 8 - f.bico * 22, 512 + W * .5, y + 8 - f.bico * 22, 512 + W, y + canto * .7);
    p.bezierCurveTo(512 + W * .95, y + h * 1.2, 512 - W * .95, y + h * 1.2, 512 - W, y + canto * .7); p.closePath();
    g.save(); g.fillStyle = '#7a2436'; g.fill(p); g.clip(p);
    g.fillStyle = '#f0787a'; g.beginPath(); g.ellipse(512, y + h * 1.02, W * .72, h * .42, 0, 0, 7); g.fill();
    if (f.bico < .5) { g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(512 + s * W * .72, y - 20); g.lineTo(512 + s * W * .52, y + 30); g.lineTo(512 + s * W * .3, y - 14); g.fill(); } }
    g.restore(); g.stroke(p);
  }
}
