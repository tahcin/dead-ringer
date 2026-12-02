// Dead Ringer hero: a softly lit rotary telephone, turning slowly in the dark.
// Built from primitives with three.js, no model files. Rings now and then.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function mountHero(canvas, { still = false, angle = -0.55 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: still });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  camera.position.set(0, 2.4, 7.6);
  camera.lookAt(0, 0.75, 0);

  // Lights: a warm key, a cold moonlight rim from behind, a low fill.
  const key = new THREE.SpotLight(0xfff1e0, 60, 30, 0.42, 0.85, 1.4);
  key.position.set(3.5, 6.5, 4.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 6;
  key.shadow.bias = -0.0004;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9db7ff, 4.0);
  rim.position.set(-4, 3.2, -5);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffffff, 0.25);
  fill.position.set(-3, 1, 4);
  scene.add(fill);

  // Ground that only shows the shadow.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.55 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const bakelite = new THREE.MeshPhysicalMaterial({ color: 0x111214, roughness: 0.32, metalness: 0, clearcoat: 0.9, clearcoatRoughness: 0.18 });
  const dialMat = new THREE.MeshPhysicalMaterial({ color: 0xff6a13, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.22, metalness: 1 });
  const paper = new THREE.MeshStandardMaterial({ color: 0xf2f1ec, roughness: 0.7 });

  const phone = new THREE.Group();
  scene.add(phone);
  const cast = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

  // Body: a lathe-like tapered block, built as a rounded box squashed at the top.
  const bodyGeo = new RoundedBoxGeometry(2.6, 1.15, 2.2, 12, 0.28);
  const pos = bodyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = (y + 0.575) / 1.15; // 0 at bottom, 1 at top
    const s = 1 - 0.18 * t;
    const z = pos.getZ(i);
    pos.setX(i, pos.getX(i) * s);
    // Back leans in a little, the front slopes back hard to hold the dial.
    pos.setZ(i, z > 0 ? z - 0.55 * t * (z / 1.1) : z * (1 - 0.1 * t));
  }
  bodyGeo.computeVertexNormals();
  const body = cast(new THREE.Mesh(bodyGeo, bakelite));
  body.position.y = 0.6;
  phone.add(body);

  // Sloped front face that holds the dial.
  const dial = new THREE.Group();
  dial.position.set(0, 0.6, 0.86);
  dial.rotation.x = -0.447;
  phone.add(dial);
  const plate = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.52, 0.08, 96), dialMat));
  plate.rotation.x = Math.PI / 2;
  dial.add(plate);
  const centre = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 64), paper));
  centre.rotation.x = Math.PI / 2;
  centre.position.z = 0.02;
  dial.add(centre);
  const holeGeo = new THREE.TorusGeometry(0.07, 0.016, 16, 48);
  for (let i = 0; i < 10; i++) {
    const a = THREE.MathUtils.degToRad(-60 - i * 28);
    const ring = cast(new THREE.Mesh(holeGeo, chrome));
    ring.position.set(Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0.05);
    dial.add(ring);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.066, 32), bakelite);
    hole.position.set(Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0.042);
    dial.add(hole);
  }
  const stop = cast(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.14, 0.04), chrome));
  stop.position.set(0.36, -0.34, 0.06);
  stop.rotation.z = 0.7;
  dial.add(stop);

  // Cradle prongs.
  for (const x of [-0.78, 0.78]) {
    const prong = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.42, 24), bakelite));
    prong.position.set(x, 1.32, -0.25);
    phone.add(prong);
  }

  // Handset: a tube along a gentle curve with two cups.
  const handset = new THREE.Group();
  handset.position.set(0, 1.5, -0.25);
  phone.add(handset);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.45, -0.08, 0), new THREE.Vector3(-1.0, 0.1, 0),
    new THREE.Vector3(0, 0.16, 0), new THREE.Vector3(1.0, 0.1, 0), new THREE.Vector3(1.45, -0.08, 0),
  ]);
  handset.add(cast(new THREE.Mesh(new THREE.TubeGeometry(curve, 96, 0.13, 32, false), bakelite)));
  for (const x of [-1.45, 1.45]) {
    const cup = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.33, 0.34, 48), bakelite));
    cup.position.set(x, -0.2, 0);
    handset.add(cup);
    const grille = new THREE.Mesh(new THREE.CircleGeometry(0.26, 48), chrome);
    grille.rotation.x = Math.PI / 2;
    grille.position.set(x, -0.385, 0);
    handset.add(grille);
  }

  // Coiled cord from the body to the handset, sweeping round the back.
  const coil = [];
  const turns = 26;
  for (let i = 0; i <= turns * 24; i++) {
    const t = i / (turns * 24);
    const base = new THREE.Vector3(1.3 + 0.9 * Math.sin(t * Math.PI), 0.15 + 0.1 * Math.sin(t * Math.PI * 2), -0.6 - 1.2 * t);
    const a = t * turns * Math.PI * 2;
    coil.push(new THREE.Vector3(base.x + 0.07 * Math.cos(a), base.y + 0.07 * Math.sin(a), base.z));
  }
  phone.add(cast(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 1200, 0.018, 8, false), bakelite)));

  phone.rotation.y = angle;

  function resize() {
    const w = canvas.clientWidth || canvas.width;
    const h = canvas.clientHeight || canvas.height;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();

  if (still) {
    renderer.render(scene, camera);
    return { renderer };
  }

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clock = new THREE.Clock();
  let raf = 0;
  function frame() {
    const t = clock.getElapsedTime();
    if (!reduce) {
      phone.rotation.y = angle + Math.sin(t * 0.18) * 0.45;
      // Every eight seconds the phone rings: the handset trembles for a moment.
      const phase = t % 8;
      const ringing = phase < 1.6 ? Math.sin(phase * 60) * 0.012 * (1 - phase / 1.6) : 0;
      handset.position.y = 1.5 + Math.abs(ringing) * 2;
      handset.rotation.z = ringing;
    }
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  window.addEventListener('resize', resize);
  frame();
  return { renderer, stop: () => cancelAnimationFrame(raf) };
}
