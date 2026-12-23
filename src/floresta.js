// Set de floresta: imagem de cenario projetada (camera mapping) sobre chao e fundo 3D.
// A imagem foi feita para esta camera; por isso da paralaxe ao girar e o chao recebe a sombra do boneco.
import * as THREE from 'three';

const CAM = new THREE.Vector3(0, 1.02, 4.7), FOV = 35, HORIZ = .05, ASPECTO = 2752 / 1536;
export async function criarFloresta(renderer) {
  const tex = await new THREE.TextureLoader().loadAsync(import.meta.env.BASE_URL + 'floresta.webp');
  tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping; tex.anisotropy = 2;
  const perto = new THREE.Group(), contato = new THREE.Group(), luzes = new THREE.Group(), th = Math.tan(FOV * Math.PI / 360);

  // Curva continua: chao plano que sobe suavemente e vira fundo
  const perfil = []; for (let i = 0; i <= 40; i++) perfil.push([0, 3.6 - i * .2]);
  for (let i = 1; i <= 14; i++) { const a = i / 14 * Math.PI / 2; perfil.push([1.2 * (1 - Math.cos(a)), -4.4 - 1.2 * Math.sin(a)]); }
  for (let i = 1; i <= 30; i++) perfil.push([1.2 + i * .28, -5.6]);
  const COL = 24, LARG = 22, pos = [], idx = [];
  perfil.forEach(([y, z], l) => { for (let c = 0; c <= COL; c++) { pos.push((c / COL - .5) * LARG, y, z); if (l && c) { const b = l * (COL + 1) + c, a = b - COL - 1; idx.push(a - 1, a, b, a - 1, b, b - 1); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // Projecao por pixel (por vertice distorceria o chao)
  const mat = new THREE.ShaderMaterial({
    uniforms: { t: { value: tex }, cam: { value: CAM }, k: { value: new THREE.Vector3(1 / (th * ASPECTO), 1 / th, HORIZ) }, luz: { value: 1 } }, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 p; uniform sampler2D t; uniform vec3 cam, k; uniform float luz;
      void main(){ vec3 d=p-cam; vec2 s=d.xy/max(.05,-d.z)*k.xy; gl_FragColor=vec4(texture2D(t,s*.5+.5-vec2(0.,k.z)).rgb*luz,1.);
      #include <colorspace_fragment>
      }`
  });
  const set = new THREE.Mesh(g, mat); set.frustumCulled = false; perto.add(set);
  const somb = new THREE.Mesh(new THREE.PlaneGeometry(9, 3), new THREE.ShadowMaterial({ color: '#0d0602', opacity: .62 })); somb.rotation.x = -Math.PI / 2; somb.position.set(0, .004, 1.36); // so a frente: o sol vem de tras
  somb.receiveShadow = true; perto.add(somb);

  const mancha = (tam, paradas) => { const c = document.createElement('canvas'); c.width = c.height = tam; const x = c.getContext('2d'), gr = x.createRadialGradient(tam / 2, tam / 2, 0, tam / 2, tam / 2, tam / 2); paradas.forEach(([o, cor]) => gr.addColorStop(o, cor)); x.fillStyle = gr; x.fillRect(0, 0, tam, tam); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  // Escurecimento de contato sob cada pe
  const tc = mancha(128, [[0, 'rgba(8,4,1,.85)'], [.45, 'rgba(8,4,1,.5)'], [1, 'rgba(8,4,1,0)']]);
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.24, .36), new THREE.MeshBasicMaterial({ map: tc, transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.set(s * .11, .006, .05); m.renderOrder = 1; contato.add(m); }

  // Ar do set: poeira dourada e um veu de luz na frente do boneco
  let sem = 42; const r = (a, b) => a + (b - a) * ((sem = sem * 16807 % 2147483647) / 2147483647);
  const po = []; for (let i = 0; i < 80; i++) po.push(r(-1.9, 1.9), r(.2, 2.3), r(-1.8, .7));
  const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.Float32BufferAttribute(po, 3));
  const poeira = new THREE.Points(gp, new THREE.PointsMaterial({ map: mancha(32, [[0, '#fff'], [.5, 'rgba(255,255,255,.4)'], [1, 'rgba(255,255,255,0)']]), color: '#ffcf80', size: .022, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); perto.add(poeira);
  const veu = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshBasicMaterial({ map: mancha(256, [[0, 'rgba(255,190,100,1)'], [.5, 'rgba(255,170,80,.35)'], [1, 'rgba(255,160,70,0)']]), transparent: true, opacity: .2, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); veu.position.set(-1.6, 2.2, .75); perto.add(veu);

  // Luz igual a da imagem: sol baixo por tras a esquerda, preenchimento quente pela frente filtrado por folhas
  const gobo = document.createElement('canvas'); gobo.width = gobo.height = 512; { const x = gobo.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 512); x.filter = 'blur(9px)'; for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(46,34,14,${r(.25, .6)})`; x.beginPath(); x.ellipse(r(0, 512), r(0, 512), r(10, 36), r(6, 18), r(0, 3), 0, 7); x.fill(); } }
  const tg = new THREE.CanvasTexture(gobo); tg.colorSpace = THREE.SRGBColorSpace;
  const spot = (cor, i, p, ang) => { const l = new THREE.SpotLight(cor, i, 0, ang, .6, 2); l.position.set(...p); l.target.position.set(0, .95, 0); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.0004; l.shadow.normalBias = .012; l.shadow.camera.near = 1.5; l.shadow.camera.far = 11; l.shadow.radius = 3; luzes.add(l, l.target); return l; };
  const chave = spot('#ffd9a0', 62, [-2.5, 3.3, 4], .4); chave.map = tg;
  const contra = spot('#ffb95e', 270, [-2.4, 3.5, -3.1], .5);
  const verde = new THREE.DirectionalLight('#8fa860', .5); verde.position.set(3, 1, 1); luzes.add(verde);

  // Reflexos e luz ambiente saem da propria imagem
  const esfera = new THREE.Scene(), te = tex.clone(); te.repeat.set(2, 1); te.needsUpdate = true;
  esfera.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), new THREE.MeshBasicMaterial({ map: te, side: THREE.BackSide, toneMapped: false })));
  const pm = new THREE.PMREMGenerator(renderer), ambiente = pm.fromScene(esfera, .03).texture; pm.dispose(); te.dispose();
  const base = [chave.intensity, contra.intensity];
  return { perto, contato, luzes, poeira, ambiente, tremular(v) { chave.intensity = base[0] * v; contra.intensity = base[1] * (2 - v); mat.uniforms.luz.value = 1 + (v - 1) * .5; } };
}
