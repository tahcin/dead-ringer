// Dead Ringer hero: a softly lit rotary telephone, turning slowly in the dark.
// Built from primitives with three.js, no model files. It rings now and then.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const ORANGE = new THREE.Color('#ff6a13');
const BONE = new THREE.Color('#f2f1ec');

function numberPlateTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#efece4';
  g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = '#1a1b1e';
  g.font = '600 74px "Geist", "Helvetica Neue", Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i < 10; i++) {
    const a = THREE.MathUtils.degToRad(-60 - i * 28);
    const r = (0.34 / 0.5) * 512; // same radius as the finger holes, in plate pixels
    g.fillText(String((i + 1) % 10), 512 + Math.cos(a) * r, 512 - Math.sin(a) * r);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function mountHero(canvas, { still = false, angle = -0.5 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: still });
  renderer.setPixelRatio(still ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.NeutralToneMapping; // keeps the brand orange true
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.02).texture;
  scene.environmentIntensity = 0.4;

  // A lower three-quarter view, about a 50mm lens, so the phone feels heroic.
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0.5, 1.5, 6.5);
  camera.lookAt(0, 0.85, 0);

  // Key from above and slightly front, so the shadow sits under the base.
  const key = new THREE.DirectionalLight(0xfff4e8, 2.4);
  key.position.set(1.6, 9, 3.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -4; key.shadow.camera.right = 4;
  key.shadow.camera.top = 4; key.shadow.camera.bottom = -4;
  key.shadow.radius = 14;
  key.shadow.blurSamples = 24;
  key.shadow.bias = -0.0005;
  scene.add(key);
  // Cold moonlight rim from behind, to lift the black handset off the dark.
  const rim = new THREE.SpotLight(0xa9c2ff, 90, 25, 0.6, 0.8, 1.5);
  rim.position.set(-3.5, 4.5, -5.5);
  rim.target.position.set(0, 1, 0);
  scene.add(rim, rim.target);
  const rim2 = new THREE.SpotLight(0xffffff, 40, 25, 0.6, 0.9, 1.5);
  rim2.position.set(4.5, 3.5, -4.5);
  rim2.target.position.set(0, 1, 0);
  scene.add(rim2, rim2.target);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.6 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const bakelite = new THREE.MeshPhysicalMaterial({ color: 0x0d0e10, roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12 });
  const dialMat = new THREE.MeshPhysicalMaterial({ color: ORANGE, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xdedbd4, roughness: 0.18, metalness: 1 });
  const plateMat = new THREE.MeshStandardMaterial({ map: numberPlateTexture(), roughness: 0.6 });
  const boneMat = new THREE.MeshStandardMaterial({ color: BONE, roughness: 0.55 });

  const phone = new THREE.Group();
  scene.add(phone);
  const cast = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

  // Body: a rounded block with a hard-sloped front that holds the dial.
  const bodyGeo = new RoundedBoxGeometry(2.6, 1.15, 2.2, 16, 0.3);
  const pos = bodyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) + 0.575) / 1.15;
    const z = pos.getZ(i);
    pos.setX(i, pos.getX(i) * (1 - 0.16 * t));
    pos.setZ(i, z > 0 ? z - 0.55 * t * (z / 1.1) : z * (1 - 0.1 * t));
  }
  bodyGeo.computeVertexNormals();
  const body = cast(new THREE.Mesh(bodyGeo, bakelite));
  body.position.y = 0.6;
  phone.add(body);

  // Dial: an orange disc with ten real holes cut through it, over a bone number plate.
  const dial = new THREE.Group();
  dial.position.set(0, 0.6, 0.86);
  dial.rotation.x = -0.447;
  phone.add(dial);
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 0.5, 0, Math.PI * 2, false);
  for (let i = 0; i < 10; i++) {
    const a = THREE.MathUtils.degToRad(-60 - i * 28);
    const hole = new THREE.Path();
    hole.absarc(Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0.07, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  const centreHole = new THREE.Path();
  centreHole.absarc(0, 0, 0.16, 0, Math.PI * 2, true);
  shape.holes.push(centreHole);
  const dialGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 4, curveSegments: 64 });
  const disc = cast(new THREE.Mesh(dialGeo, dialMat));
  disc.position.z = 0.03;
  dial.add(disc);
  const plate = cast(new THREE.Mesh(new THREE.CircleGeometry(0.5, 96), plateMat));
  plate.position.z = 0.012;
  dial.add(plate);
  const hub = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 64), boneMat));
  hub.rotation.x = Math.PI / 2;
  hub.position.z = 0.05;
  dial.add(hub);
  const stop = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.12, 6, 12), chrome));
  stop.position.set(0.37, -0.33, 0.1);
  stop.rotation.z = 0.75;
  dial.add(stop);

  // Cradle prongs.
  for (const x of [-0.78, 0.78]) {
    const prong = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.42, 32), bakelite));
    prong.position.set(x, 1.32, -0.25);
    phone.add(prong);
  }

  // Handset resting on the prongs.
  const handset = new THREE.Group();
  const restY = 1.5;
  handset.position.set(0, restY, -0.25);
  phone.add(handset);
  const handle = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.45, -0.08, 0), new THREE.Vector3(-1.0, 0.1, 0),
    new THREE.Vector3(0, 0.16, 0), new THREE.Vector3(1.0, 0.1, 0), new THREE.Vector3(1.45, -0.08, 0),
  ]);
  handset.add(cast(new THREE.Mesh(new THREE.TubeGeometry(handle, 128, 0.13, 40, false), bakelite)));
  for (const x of [-1.45, 1.45]) {
    const cup = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.33, 0.34, 64), bakelite));
    cup.position.set(x, -0.2, 0);
    handset.add(cup);
    const grille = new THREE.Mesh(new THREE.CircleGeometry(0.27, 64), chrome);
    grille.rotation.x = Math.PI / 2;
    grille.position.set(x, -0.372, 0);
    handset.add(grille);
  }

  // Coiled cord: from the side of the body, down along the floor, back up into the handset.
  const spine = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.05, 0.35, -0.7),
    new THREE.Vector3(1.55, 0.06, -0.55),
    new THREE.Vector3(2.15, 0.06, 0.05),
    new THREE.Vector3(2.25, 0.35, 0.55),
    new THREE.Vector3(1.95, 0.9, 0.25),
    new THREE.Vector3(1.6, 1.15, -0.1),
    new THREE.Vector3(1.48, 1.22, -0.22),
  ]);
  const N = 1400;
  const frames = spine.computeFrenetFrames(N, false);
  const coil = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = spine.getPointAt(t);
    const a = t * 44 * Math.PI * 2;
    const r = 0.055;
    coil.push(p.clone()
      .addScaledVector(frames.normals[i], Math.cos(a) * r)
      .addScaledVector(frames.binormals[i], Math.sin(a) * r));
  }
  phone.add(cast(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 3000, 0.017, 8, false), bakelite)));

  phone.rotation.y = angle;
  phone.position.x = -0.25;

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
      // Slow, eased turn, like a product on a turntable.
      phone.rotation.y = angle + Math.sin(t * 0.16) * 0.42;
      // Every nine seconds it rings: the handset trembles, then settles.
      const phase = t % 9;
      const ring = phase < 1.8 ? Math.sin(phase * 55) * 0.014 * (1 - phase / 1.8) : 0;
      handset.position.y = restY + Math.abs(ring) * 2.2;
      handset.rotation.z = ring;
    }
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  window.addEventListener('resize', resize);
  frame();
  return { renderer, stop: () => cancelAnimationFrame(raf) };
}
