// Materiais procedurais: madeira macica e feltro. Sem imagens externas.
import * as THREE from 'three';
// Ruido pronto numa textura 3D: uma leitura no lugar de 8 contas por amostra
const N = 64, dados = new Uint8Array(N ** 3); { let k = 12345; for (let i = 0; i < dados.length; i++) dados[i] = (k = k * 16807 % 2147483647) & 255; }
const tex = new THREE.Data3DTexture(dados, N, N, N); tex.format = THREE.RedFormat; tex.magFilter = tex.minFilter = THREE.LinearFilter;
tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping; tex.unpackAlignment = 1; tex.needsUpdate = true;
const RUIDO = `
uniform highp sampler3D uRuido;
float rd(vec3 p){ vec3 i=floor(p), f=p-i; f=f*f*(3.-2.*f); return textureLod(uRuido,(i+f+.5)/64.,0.).r; }
vec3 relevo(vec3 n, float h){ vec3 a=dFdx(-vViewPosition), b=dFdy(-vViewPosition); vec3 r1=cross(b,n), r2=cross(n,a); float d=dot(a,r1);
 return normalize(abs(d)*n - sign(d)*(dFdx(h)*r1+dFdy(h)*r2)); }`;

// tons: cada vertice traz as proprias cores (aClaro negativo = cor escolhida no painel), para varias madeiras caberem num material so
// `corpo` em GLSL recebe p e devolve cor, altura (metros) e rugosidade
function solido(chave, corpo, { uniforms = {}, corte = '', tons = false, ...par } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, ...par });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms, { uRuido: { value: tex } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vP, vO; attribute vec3 aVeio; ${tons ? 'attribute vec3 aClaro, aEscuro; varying vec3 vClaro, vEscuro;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vP = aVeio; vO = position; ${tons ? 'vClaro = aClaro; vEscuro = aEscuro;' : ''}`);
    const decl = Object.keys(uniforms).map(k => `uniform vec3 ${k};`).join('');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP, vO; ${tons ? 'varying vec3 vClaro, vEscuro;' : ''} ${decl}`)
      .replace('void main() {', `${RUIDO}\nvoid main() { ${corte ? `if (${corte}) discard;` : ''} vec3 p=vP; ${tons ? 'vec3 tomA=vClaro.r<0.?uClaro:vClaro, tomB=vClaro.r<0.?uEscuro:vEscuro;' : chave === 'madeira' ? 'vec3 tomA=uClaro, tomB=uEscuro;' : ''} vec3 cor=vec3(1.); float alt=0., rug=.8; ${corpo}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= cor;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rug;')
      .replace('#include <normal_fragment_maps>', 'normal = relevo(normal, alt);');
  };
  m.customProgramCacheKey = () => chave + corte + tons;
  return m;
}

export const madeira = (claro, escuro, opc) => solido('madeira', `
  float n=rd(p*vec3(9.,1.6,9.))*.65+rd(p*vec3(21.,3.8,21.)+7.)*.35;
  vec2 c=p.xz+(vec2(rd(p*vec3(5.,1.1,5.)),n)-.5)*.09;
  float f=fract(length(c)*40.+n*1.5), anel=smoothstep(.15,.82,f)*(1.-smoothstep(.86,1.,f));
  float fibra=rd(p*vec3(230.,9.,230.)), poro=smoothstep(.74,.9,rd(p*vec3(310.,16.,310.)+4.));
  cor=mix(tomA,tomB,clamp(anel*.5+(fibra-.5)*.34+(n-.5)*.7,0.,1.));
  cor*=1.-poro*.26;
  alt=-anel*.00035-fibra*.00022-poro*.0003+n*.004; rug=.46+anel*.12+poro*.15;`,
  { uniforms: { uClaro: { value: new THREE.Color(claro) }, uEscuro: { value: new THREE.Color(escuro) } }, ...opc });

export const feltro = cor => solido('feltro', `
  float a=rd(p*vec3(260.))*.6+rd(p*130.)*.4, b=rd(p*40.); cor=uCor*(.72+a*.34+b*.24); alt=a*.0005+b*.0022; rug=.97;`,
  { uniforms: { uCor: { value: new THREE.Color(cor) } } });
