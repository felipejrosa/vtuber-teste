// Floresta como cenario pre-renderizado de jogo antigo: imagem pequena projetada sobre chao e fundo 3D.
import * as THREE from 'three';
import { PONTILHA } from './materiais.js';

const CAM = new THREE.Vector3(0, 1.02, 4.7), FOV = 35, HORIZ = .05, ASPECTO = 2752 / 1536;
export async function criarFloresta() {
  const tex = await new THREE.TextureLoader().loadAsync(import.meta.env.BASE_URL + 'floresta.png');
  tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping; tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  const perto = new THREE.Group(), contato = new THREE.Group(), luzes = new THREE.Group(), th = Math.tan(FOV * Math.PI / 360);
  // Chao plano que sobe em curva e vira fundo
  const perfil = [[0, 3.6], [0, -4.4], [.35, -5.25], [1.2, -5.6], [9.6, -5.6]], pos = [], idx = [];
  perfil.forEach(([y, z], l) => { pos.push(-11, y, z, 11, y, z); if (l) { const b = l * 2; idx.push(b - 2, b - 1, b + 1, b - 2, b + 1, b); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const set = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { t: { value: tex }, cam: { value: CAM }, k: { value: new THREE.Vector3(1 / (th * ASPECTO), 1 / th, HORIZ) } }, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 p; uniform sampler2D t; uniform vec3 cam, k; void main(){ vec3 d=p-cam; vec2 s=d.xy/max(.05,-d.z)*k.xy; gl_FragColor=vec4(texture2D(t,s*.5+.5-vec2(0.,k.z)).rgb,1.); }'
  })); set.frustumCulled = false; perto.add(set);
  // Sombra redonda pontilhada sob os pes, no lugar da sombra calculada
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(.95, .62), new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; ${PONTILHA} void main(){ if((1.-dot(u,u))*1.5<bayer()+.05) discard; gl_FragColor=vec4(.07,.04,.03,1.); }`
  })); sombra.rotation.x = -Math.PI / 2; sombra.position.set(.03, .008, .03); contato.add(sombra);
  // Luz simples so para a Faisca e modelos .vrm; o Toco calcula a propria
  const l = new THREE.DirectionalLight('#ffe2b0', 2.4); l.position.set(-2, 3, 3); luzes.add(l, new THREE.HemisphereLight('#e8e6c0', '#5a4028', 1.7));
  return { perto, contato, luzes };
}
