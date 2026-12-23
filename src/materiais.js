// Visual retro (PlayStation 1): luz por vertice, vertices presos na grade de pixels, textura minuscula e cores pontilhadas.
import * as THREE from 'three';
export const TELA = { value: new THREE.Vector2(427, 240) }; // pixels realmente desenhados
const LUZ = { value: new THREE.Vector3() }, CONTRA = { value: new THREE.Vector3() };
export function girarLuz(a) { const g = v => v.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), a); LUZ.value = g(new THREE.Vector3(-.55, .75, .7)); CONTRA.value = g(new THREE.Vector3(-.7, .35, -.6)); }
girarLuz(0);
// Pontilhado de Bayer 4x4 e poucos tons por canal
export const PONTILHA = `
float b2(vec2 a){ a=floor(a); return fract(a.x*.5+a.y*a.y*.75); }
float bayer(){ return b2(gl_FragCoord.xy*.5)*.25+b2(gl_FragCoord.xy); }
vec3 poucas(vec3 c){ return floor(clamp(c,0.,1.)*19.+bayer())/19.; }`;
// Veio 32x32: riscos ao longo da peca
const N = 32, px = new Uint8Array(N * N); { let k = 99; const r = () => (k = k * 16807 % 2147483647) / 2147483647, col = [...Array(N)].map(() => r() ** 2); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) px[y * N + x] = 255 * Math.min(1, col[(x + (Math.sin(y / N * 6.283) * 1.6 | 0) + N) % N] * .8 + r() * .22); }
const GRAO = new THREE.DataTexture(px, N, N, THREE.RedFormat); GRAO.wrapS = GRAO.wrapT = THREE.RepeatWrapping; GRAO.needsUpdate = true;

// tons: cada vertice traz as proprias cores (aClaro negativo = cor escolhida no painel). corte: condicao GLSL que abre buraco na peca
export function retro(claro, escuro, { tons = false, corte = '', side = THREE.FrontSide } = {}) {
  return new THREE.ShaderMaterial({
    side, defines: tons ? { TONS: 1 } : {},
    uniforms: { uClaro: { value: new THREE.Color(claro) }, uEscuro: { value: new THREE.Color(escuro) }, uLuz: LUZ, uContra: CONTRA, uTela: TELA, uGrao: { value: GRAO } },
    vertexShader: `attribute vec3 aVeio, aClaro, aEscuro; uniform vec3 uClaro, uEscuro, uLuz, uContra; uniform vec2 uTela; varying vec3 vA, vB, vO; varying vec2 vG;
      void main(){ vec3 n=normalize(mat3(modelMatrix)*normal), a=uClaro, b=uEscuro;
        #ifdef TONS
        if(aClaro.r>=0.){ a=aClaro; b=aEscuro; }
        #endif
        vec3 luz=mix(vec3(.3,.27,.26),vec3(.5,.52,.44),n.y*.5+.5)+vec3(.72,.6,.42)*max(dot(n,uLuz),0.)+vec3(.55,.36,.14)*max(dot(n,uContra),0.);
        vA=pow(a,vec3(.4545))*luz; vB=pow(b,vec3(.4545))*luz; vO=position; vG=vec2(aVeio.x+aVeio.z,aVeio.y*.35)*4.;
        vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); vec2 m=uTela*.5; p.xy=floor(p.xy/p.w*m+.5)/m*p.w; gl_Position=p; }`,
    fragmentShader: `uniform sampler2D uGrao; varying vec3 vA, vB, vO; varying vec2 vG; ${PONTILHA}
      void main(){ ${corte ? `if(${corte}) discard;` : ''} gl_FragColor=vec4(poucas(mix(vA,vB,texture2D(uGrao,vG).r*.6)),1.); }`
  });
}
export const madeira = (claro, escuro, opc) => retro(claro, escuro, opc);
export const liso = (cor, opc) => retro(cor, cor, opc);
