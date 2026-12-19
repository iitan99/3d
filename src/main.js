import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';

const canvas = document.getElementById('world');
const fallback = document.getElementById('fallback');
const titleCard = document.getElementById('titleCard');
const progressBar = document.getElementById('progress');
const replayButton = document.getElementById('replay');

let renderer;
let scene;
let camera;
let elapsed = 0;
let lastTime = 0;
let animationId = 0;
let hero;
let cape;
let eclipseRing;
let emberPositions;
let emberVelocities;
let emberGeometry;
const DURATION = 29;
const clock = new THREE.Clock();

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (v) => v * v * (3 - 2 * v);

function material(color, roughness, metalness, extra) {
  return new THREE.MeshStandardMaterial(Object.assign({
    color: color,
    roughness: roughness === undefined ? 0.8 : roughness,
    metalness: metalness === undefined ? 0.05 : metalness
  }, extra || {}));
}

function addMesh(parent, geometry, mat, x, y, z) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(x || 0, y || 0, z || 0);
  parent.add(mesh);
  return mesh;
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,224,170,0.95)');
  g.addColorStop(.16, 'rgba(255,169,87,0.42)');
  g.addColorStop(.48, 'rgba(255,113,50,0.12)');
  g.addColorStop(1, 'rgba(255,90,30,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const glowMap = glowTexture();

function makeGlow(parent, color, x, y, z, scale, opacity) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowMap,
    color: color,
    transparent: true,
    opacity: opacity === undefined ? 1 : opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  }));
  sprite.position.set(x, y, z);
  sprite.scale.set(scale, scale, 1);
  parent.add(sprite);
  return sprite;
}

function buildSky() {
  const skyGeometry = new THREE.SphereGeometry(390, 48, 24);
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      horizonColor: { value: new THREE.Color(0x5b3540) },
      middleColor: { value: new THREE.Color(0x1c263b) },
      zenithColor: { value: new THREE.Color(0x080d19) }
    },
    vertexShader: [
      'varying vec3 vWorldPosition;',
      'void main() {',
      '  vec4 worldPosition = modelMatrix * vec4(position, 1.0);',
      '  vWorldPosition = worldPosition.xyz;',
      '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
      '}'
    ].join('\n'),
    fragmentShader: [
      'uniform vec3 horizonColor;',
      'uniform vec3 middleColor;',
      'uniform vec3 zenithColor;',
      'varying vec3 vWorldPosition;',
      'void main() {',
      '  vec3 d = normalize(vWorldPosition - cameraPosition);',
      '  float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);',
      '  vec3 col = mix(horizonColor, middleColor, smoothstep(0.04, 0.42, h));',
      '  col = mix(col, zenithColor, smoothstep(0.42, 0.94, h));',
      '  float emberBand = exp(-pow((h - 0.51) * 8.0, 2.0));',
      '  col += vec3(0.23, 0.075, 0.028) * emberBand;',
      '  gl_FragColor = vec4(col, 1.0);',
      '}'
    ].join('\n')
  });
  scene.add(new THREE.Mesh(skyGeometry, skyMaterial));

  const starCount = 1450;
  const starData = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const y = Math.random() * 0.9 + 0.08;
    const radius = 270 + Math.random() * 70;
    const horizontal = Math.sqrt(1 - y * y);
    starData[i * 3] = Math.cos(angle) * horizontal * radius;
    starData[i * 3 + 1] = y * radius;
    starData[i * 3 + 2] = Math.sin(angle) * horizontal * radius - 45;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starData, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0xd5c9b3,
    size: 0.72,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.78,
    depthWrite: false
  }));
  scene.add(stars);

  const moon = addMesh(scene, new THREE.SphereGeometry(10.5, 48, 32),
    new THREE.MeshBasicMaterial({ color: 0xe6d4b5 }), 0, 34, -150);
  moon.scale.set(1, 1, 0.2);
  makeGlow(scene, 0xffa75d, 0, 34, -151, 54, 0.82);

  eclipseRing = addMesh(scene, new THREE.TorusGeometry(16.2, 0.3, 12, 180),
    new THREE.MeshBasicMaterial({ color: 0xd18b51 }), 0, 34, -151);
  eclipseRing.rotation.set(0.38, 0.02, -0.17);

  const innerRing = addMesh(scene, new THREE.TorusGeometry(12.1, 0.075, 8, 150),
    new THREE.MeshBasicMaterial({ color: 0xffd9a1, transparent: true, opacity: 0.55 }),
    0, 34, -149);
  innerRing.rotation.set(0.38, 0.02, -0.17);

  const eclipseLight = new THREE.PointLight(0xffa05d, 260, 210, 2);
  eclipseLight.position.set(0, 28, -115);
  scene.add(eclipseLight);
}

function buildTerrain() {
  const width = 270;
  const depth = 340;
  const segmentsX = 100;
  const segmentsZ = 120;
  const positions = [];
  const colors = [];
  const indices = [];
  const colorLow = new THREE.Color(0x171d2a);
  const colorHigh = new THREE.Color(0x39313a);
  for (let iz = 0; iz <= segmentsZ; iz++) {
    for (let ix = 0; ix <= segmentsX; ix++) {
      const x = (ix / segmentsX - 0.5) * width;
      const z = (iz / segmentsZ - 0.5) * depth - 82;
      const ridge = Math.sin(x * 0.041 + z * 0.018) * 1.1 +
        Math.sin(x * 0.092 - z * 0.027) * 0.48 +
        Math.cos(z * 0.052 + x * 0.018) * 0.7;
      const edge = Math.pow(Math.abs(x) / (width * 0.5), 2.3) * 5.3;
      const y = -5.3 + ridge + edge;
      positions.push(x, y, z);
      const shade = clamp((y + 6.5) / 5.5, 0, 1);
      const c = colorLow.clone().lerp(colorHigh, shade * 0.65 + Math.random() * 0.08);
      colors.push(c.r, c.g, c.b);
    }
  }
  for (let z = 0; z < segmentsZ; z++) {
    for (let x = 0; x < segmentsX; x++) {
      const a = z * (segmentsX + 1) + x;
      const b = a + 1;
      const c = a + segmentsX + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const ground = addMesh(scene, geometry, material(0xffffff, 1, 0, { vertexColors: true }), 0, 0, 0);
  ground.receiveShadow = true;
}

function mountain(x, z, w, h, d, tint) {
  const geo = new THREE.ConeGeometry(1, 1, 6, 1);
  const mesh = addMesh(scene, geo, material(tint || 0x1b2433, 0.98, 0.02), x, h * 0.46 - 4, z);
  mesh.scale.set(w, h, d);
  mesh.rotation.y = Math.random() * Math.PI;
  mesh.castShadow = true;
  return mesh;
}

function buildMountains() {
  const tones = [0x151e2d, 0x202535, 0x292a38, 0x302b38, 0x1b2635];
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 19; i++) {
      const z = -16 - i * 10 - Math.random() * 16;
      const x = side * (57 + Math.random() * 53);
      const h = 25 + Math.random() * 52;
      mountain(x, z, 18 + Math.random() * 25, h, 13 + Math.random() * 18, tones[Math.floor(Math.random() * tones.length)]);
      if (i % 3 === 0) mountain(x - side * 17, z + 7, 12 + Math.random() * 12, h * 0.55, 11, 0x202638);
    }
  }
  for (let i = 0; i < 14; i++) {
    const x = (Math.random() - 0.5) * 190;
    const z = -125 - Math.random() * 125;
    mountain(x, z, 18 + Math.random() * 25, 24 + Math.random() * 40, 18, 0x252738);
  }
}

function tower(x, z, height, width, options) {
  const opts = options || {};
  const stone = material(opts.color || 0x34313a, 0.92, 0.08);
  const dark = material(0x171b26, 0.9, 0.12);
  const metal = material(0x605044, 0.48, 0.62);
  const body = addMesh(scene, new THREE.BoxGeometry(width, height, width * 0.84),
    stone, x, height * 0.5 - 4.8, z);
  body.castShadow = true;
  body.receiveShadow = true;

  const roofY = height - 4.8;
  if (opts.broken) {
    const cap = addMesh(scene, new THREE.BoxGeometry(width * 0.52, height * 0.09, width * 0.48),
      dark, x + width * 0.12, roofY + height * 0.045, z - width * 0.1);
    cap.rotation.z = 0.12;
  } else {
    const roof = addMesh(scene, new THREE.ConeGeometry(width * 0.72, width * 0.85, 4),
      dark, x, roofY + width * 0.36, z);
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
  }

  for (let level = 0; level < Math.max(2, Math.floor(height / 4.6)); level++) {
    const wy = -3.5 + level * 4.3;
    if (wy > height - 5) break;
    const window = addMesh(scene, new THREE.BoxGeometry(width * 0.105, 0.82, 0.045),
      new THREE.MeshStandardMaterial({ color: 0x8f5030, emissive: 0xff742d, emissiveIntensity: 1.5, roughness: 0.5 }),
      x, wy, z + width * 0.424);
    makeGlow(scene, 0xff763b, x, wy, z + width * 0.46, 2.4, 0.36);
    window.castShadow = false;
  }
  for (let side = -1; side <= 1; side += 2) {
    const buttress = addMesh(scene, new THREE.BoxGeometry(width * 0.14, height * 0.78, width * 0.14),
      dark, x + side * width * 0.44, height * 0.39 - 4.8, z + width * 0.36);
    buttress.castShadow = true;
  }
}

function buildCitadel() {
  tower(0, -112, 31, 11, { color: 0x3d3540, broken: false });
  tower(-13, -105, 19, 7.3, { color: 0x332f3b, broken: true });
  tower(14, -107, 23, 8, { color: 0x403540, broken: true });
  tower(-27, -92, 14, 6.5, { color: 0x2b303e, broken: false });
  tower(28, -94, 17, 7, { color: 0x35313c, broken: true });
  const rng = (a, b) => a + Math.random() * (b - a);
  for (let i = 0; i < 42; i++) {
    const x = rng(-48, 48);
    const z = rng(-142, -72);
    if (Math.abs(x) < 17 && z < -96 && z > -125) continue;
    const h = rng(5, 13);
    tower(x, z, h, rng(3.3, 6.8), {
      color: [0x2c303b, 0x39313a, 0x282d3a][Math.floor(Math.random() * 3)],
      broken: Math.random() > 0.42
    });
  }

  const archMat = material(0x503e37, 0.55, 0.65, { emissive: 0x4b1d12, emissiveIntensity: 0.42 });
  const arch = addMesh(scene, new THREE.TorusGeometry(13.6, 0.55, 12, 160), archMat, 0, 10, -78);
  arch.scale.y = 1.18;
  arch.rotation.z = 0.035;
  arch.castShadow = true;
  makeGlow(scene, 0xff8b42, 0, 10, -79, 39, 0.25);
  const archInner = addMesh(scene, new THREE.TorusGeometry(12.7, 0.07, 8, 160),
    new THREE.MeshBasicMaterial({ color: 0xffb36e, transparent: true, opacity: 0.72 }),
    0, 10, -77.5);
  archInner.scale.y = 1.18;

  const bridge = addMesh(scene, new THREE.BoxGeometry(17, 0.8, 68),
    material(0x262935, 0.94, 0.15), 0, -3.2, -48);
  bridge.receiveShadow = true;
}

function buildRoadsideMonuments() {
  const pillarMat = material(0x34343e, 0.88, 0.18);
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xffba72, emissive: 0xff6e2e, emissiveIntensity: 2.3 });
  for (let z = -13; z >= -57; z -= 11) {
    for (let side = -1; side <= 1; side += 2) {
      const x = side * (5.4 + Math.abs(z) * 0.018);
      const plinth = addMesh(scene, new THREE.BoxGeometry(1.8, 0.7, 1.8), pillarMat, x, -0.7, z);
      plinth.castShadow = true;
      const shaft = addMesh(scene, new THREE.BoxGeometry(0.72, 3.5, 0.72), pillarMat, x, 1.35, z);
      shaft.castShadow = true;
      const cap = addMesh(scene, new THREE.ConeGeometry(0.7, 1, 4), pillarMat, x, 3.55, z);
      cap.rotation.y = Math.PI / 4;
      addMesh(scene, new THREE.OctahedronGeometry(0.22, 0), glowMat, x, 2.8, z);
      makeGlow(scene, 0xff823f, x, 2.8, z, 4.5, 0.58);
      const lamp = new THREE.PointLight(0xff8647, 5, 12, 2);
      lamp.position.set(x, 2.8, z);
      scene.add(lamp);
    }
  }
}

function buildCliff() {
  const stoneMat = material(0x30303b, 0.96, 0.08);
  const shelf = addMesh(scene, new THREE.IcosahedronGeometry(1, 2), stoneMat, 0, -1.55, 1.4);
  shelf.scale.set(10.4, 3.05, 8.6);
  shelf.rotation.set(0.13, 0.3, -0.04);
  shelf.castShadow = true;
  shelf.receiveShadow = true;
  for (let i = 0; i < 11; i++) {
    const a = Math.random() * Math.PI * 2;
    const radius = 6 + Math.random() * 5;
    const chunk = addMesh(scene, new THREE.IcosahedronGeometry(1, 1), stoneMat,
      Math.cos(a) * radius, -2.4 + Math.random() * 1.3, 1.4 + Math.sin(a) * radius * 0.72);
    chunk.scale.set(1.8 + Math.random() * 2.6, 1.1 + Math.random() * 2.4, 1.5 + Math.random() * 2.1);
    chunk.rotation.set(Math.random(), Math.random(), Math.random());
    chunk.castShadow = true;
  }
  const runeMat = new THREE.MeshStandardMaterial({
    color: 0x3f2021,
    emissive: 0xff6636,
    emissiveIntensity: 1.35,
    roughness: 0.6
  });
  for (let i = 0; i < 7; i++) {
    const shard = addMesh(scene, new THREE.OctahedronGeometry(0.45 + Math.random() * 0.45, 0),
      runeMat, (Math.random() - 0.5) * 13, -0.1, -2 - Math.random() * 8);
    shard.scale.y = 2.2;
    shard.rotation.z = Math.random() * 0.6;
    makeGlow(scene, 0xff6e3c, shard.position.x, 0.3, shard.position.z, 3.2, 0.28);
  }
}

function buildWarrior() {
  hero = new THREE.Group();
  hero.position.set(0, 1.8, 0.45);
  scene.add(hero);

  const steel = material(0x303b49, 0.32, 0.78);
  const darkSteel = material(0x171f2b, 0.4, 0.72);
  const bronze = material(0x987044, 0.35, 0.72);
  const leather = material(0x261b20, 0.86, 0.08);
  const cloth = material(0x4b1722, 0.96, 0.02, { side: THREE.DoubleSide });
  const skin = material(0x4c403b, 0.95, 0.01);

  const torso = addMesh(hero, new THREE.CapsuleGeometry(0.43, 0.7, 5, 9), darkSteel, 0, 1.78, 0);
  torso.scale.set(1.12, 1.04, 0.78);
  const chest = addMesh(hero, new THREE.BoxGeometry(0.9, 0.78, 0.23), steel, 0, 1.92, -0.34);
  chest.rotation.x = -0.06;
  for (let side = -1; side <= 1; side += 2) {
    const shoulder = addMesh(hero, new THREE.SphereGeometry(0.34, 12, 10), bronze,
      side * 0.61, 2.18, -0.01);
    shoulder.scale.set(1.15, 0.82, 0.9);
    const upperArm = addMesh(hero, new THREE.CylinderGeometry(0.17, 0.22, 0.67, 9), darkSteel,
      side * 0.69, 1.64, 0.01);
    upperArm.rotation.z = -side * 0.16;
    const forearm = addMesh(hero, new THREE.CylinderGeometry(0.13, 0.18, 0.62, 9), steel,
      side * 0.77, 1.12, -0.03);
    forearm.rotation.z = -side * 0.08;
    const glove = addMesh(hero, new THREE.SphereGeometry(0.17, 10, 8), leather,
      side * 0.79, 0.77, -0.03);
    const thigh = addMesh(hero, new THREE.CylinderGeometry(0.2, 0.18, 0.75, 9), leather,
      side * 0.27, 0.72, 0.02);
    thigh.rotation.z = side * 0.035;
    const shin = addMesh(hero, new THREE.BoxGeometry(0.34, 0.66, 0.4), steel,
      side * 0.28, 0.23, -0.015);
    const boot = addMesh(hero, new THREE.BoxGeometry(0.4, 0.22, 0.58), darkSteel,
      side * 0.28, -0.19, -0.11);
    shin.castShadow = true;
    boot.castShadow = true;
  }

  const belt = addMesh(hero, new THREE.BoxGeometry(0.91, 0.16, 0.55), bronze, 0, 1.28, -0.02);
  addMesh(hero, new THREE.BoxGeometry(0.22, 0.19, 0.08), darkSteel, 0, 1.29, -0.33);
  const head = addMesh(hero, new THREE.SphereGeometry(0.28, 16, 12), skin, 0, 2.68, -0.02);
  head.scale.set(0.9, 1.12, 0.82);
  const helmet = addMesh(hero, new THREE.SphereGeometry(0.34, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    bronze, 0, 2.83, -0.035);
  const crest = addMesh(hero, new THREE.ConeGeometry(0.14, 0.58, 5), darkSteel, 0, 3.18, 0.03);
  crest.rotation.x = -0.22;

  const capeShape = new THREE.Shape();
  capeShape.moveTo(-0.4, 0.16);
  capeShape.lineTo(0.4, 0.16);
  capeShape.bezierCurveTo(0.49, -0.55, 0.72, -1.4, 0.79, -2.02);
  capeShape.lineTo(-0.78, -2.02);
  capeShape.bezierCurveTo(-0.65, -1.2, -0.52, -0.46, -0.4, 0.16);
  const capeMesh = addMesh(hero, new THREE.ShapeGeometry(capeShape, 12), cloth, 0, 2.53, 0.24);
  cape = capeMesh;
  capeMesh.rotation.x = 0.05;

  const sword = new THREE.Group();
  sword.position.set(1.12, -0.45, -0.28);
  sword.rotation.z = -0.035;
  hero.add(sword);
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0x99e4e5,
    metalness: 0.8,
    roughness: 0.22,
    emissive: 0x177e88,
    emissiveIntensity: 0.65
  });
  addMesh(sword, new THREE.BoxGeometry(0.13, 1.42, 0.065), bladeMat, 0, 1.13, 0);
  const tip = addMesh(sword, new THREE.ConeGeometry(0.085, 0.28, 4), bladeMat, 0, 0.28, 0);
  tip.rotation.z = Math.PI;
  addMesh(sword, new THREE.BoxGeometry(0.62, 0.1, 0.17), bronze, 0, 1.88, 0);
  addMesh(sword, new THREE.CylinderGeometry(0.075, 0.075, 0.48, 9), leather, 0, 2.17, 0);
  addMesh(sword, new THREE.SphereGeometry(0.13, 10, 8), bronze, 0, 2.45, 0);
  const swordLight = new THREE.PointLight(0x47d8df, 7, 12, 2);
  swordLight.position.set(0, 1.2, -0.2);
  sword.add(swordLight);
  makeGlow(sword, 0x4ce5e7, 0, 1.15, 0.1, 3.8, 0.5);
  hero.traverse((object) => { if (object.isMesh) object.castShadow = true; });
}

function buildEmbers() {
  const count = 900;
  emberPositions = new Float32Array(count * 3);
  emberVelocities = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    emberPositions[i * 3] = (Math.random() - 0.5) * 58;
    emberPositions[i * 3 + 1] = Math.random() * 20 - 1;
    emberPositions[i * 3 + 2] = Math.random() * 95 - 45;
    emberVelocities[i * 3] = (Math.random() - 0.5) * 0.035;
    emberVelocities[i * 3 + 1] = 0.015 + Math.random() * 0.055;
    emberVelocities[i * 3 + 2] = (Math.random() - 0.5) * 0.025;
  }
  emberGeometry = new THREE.BufferGeometry();
  emberGeometry.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
  const embers = new THREE.Points(emberGeometry, new THREE.PointsMaterial({
    color: 0xffa45f,
    size: 0.19,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  }));
  scene.add(embers);
  const tinyCount = 460;
  const tiny = new Float32Array(tinyCount * 3);
  for (let i = 0; i < tinyCount; i++) {
    tiny[i * 3] = (Math.random() - 0.5) * 230;
    tiny[i * 3 + 1] = Math.random() * 24 - 3;
    tiny[i * 3 + 2] = -Math.random() * 220;
  }
  const ashGeo = new THREE.BufferGeometry();
  ashGeo.setAttribute('position', new THREE.BufferAttribute(tiny, 3));
  scene.add(new THREE.Points(ashGeo, new THREE.PointsMaterial({
    color: 0xb7a59a,
    size: 0.11,
    transparent: true,
    opacity: 0.34,
    depthWrite: false
  })));
}

function setupCameraPath() {
  const cameraPoints = [
    new THREE.Vector3(1.35, 2.8, 7.2),
    new THREE.Vector3(-1.8, 4.1, 15),
    new THREE.Vector3(2.4, 6.6, 26),
    new THREE.Vector3(-0.8, 11.2, 40),
    new THREE.Vector3(0, 13.2, 49)
  ];
  const lookPoints = [
    new THREE.Vector3(0, 1.9, -0.8),
    new THREE.Vector3(0, 2.8, -17),
    new THREE.Vector3(0, 4.1, -43),
    new THREE.Vector3(0, 6.3, -69),
    new THREE.Vector3(0, 8.5, -89)
  ];
  return {
    camera: new THREE.CatmullRomCurve3(cameraPoints),
    target: new THREE.CatmullRomCurve3(lookPoints)
  };
}

let paths;

function init() {
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: window.innerWidth > 700,
      alpha: false,
      powerPreference: 'high-performance'
    });
  } catch (error) {
    fallback.classList.add('visible');
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b111e);
  scene.fog = new THREE.FogExp2(0x171b2a, 0.0095);

  camera = new THREE.PerspectiveCamera(43, window.innerWidth / window.innerHeight, 0.1, 650);
  camera.position.set(0, 4, 8);

  buildSky();

  const ambient = new THREE.HemisphereLight(0x9da9c5, 0x251b20, 1.22);
  scene.add(ambient);

  const moonLight = new THREE.DirectionalLight(0xffc28d, 3.1);
  moonLight.position.set(-22, 32, -18);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(1536, 1536);
  moonLight.shadow.camera.left = -75;
  moonLight.shadow.camera.right = 75;
  moonLight.shadow.camera.top = 70;
  moonLight.shadow.camera.bottom = -55;
  moonLight.shadow.bias = -0.0005;
  scene.add(moonLight);

  const coolRim = new THREE.DirectionalLight(0x718db8, 1.1);
  coolRim.position.set(28, 12, 24);
  scene.add(coolRim);

  buildTerrain();
  buildMountains();
  buildCitadel();
  buildRoadsideMonuments();
  buildCliff();
  buildWarrior();
  buildEmbers();
  paths = setupCameraPath();

  replayButton.addEventListener('click', replay);
  window.addEventListener('resize', onResize);
  window.addEventListener('visibilitychange', () => {
    if (document.hidden) clock.stop();
    else clock.start();
  });

  renderer.setAnimationLoop(animate);
  setTimeout(() => titleCard.classList.add('show'), 2600);
}

function replay() {
  elapsed = 0;
  clock.elapsedTime = 0;
  titleCard.classList.remove('show');
  progressBar.style.width = '0%';
  setTimeout(() => titleCard.classList.add('show'), 2600);
}

function onResize() {
  if (!renderer || !camera) return;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.fov = window.innerWidth < 620 ? 48 : 43;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
}

function updateEmbers(delta, time) {
  for (let i = 0; i < emberPositions.length; i += 3) {
    emberPositions[i] += emberVelocities[i] * delta * 60 + Math.sin(time * 0.7 + i) * 0.0008;
    emberPositions[i + 1] += emberVelocities[i + 1] * delta * 60;
    emberPositions[i + 2] += emberVelocities[i + 2] * delta * 60;
    if (emberPositions[i + 1] > 22 || Math.abs(emberPositions[i]) > 34) {
      emberPositions[i] = (Math.random() - 0.5) * 58;
      emberPositions[i + 1] = -1 + Math.random() * 3;
      emberPositions[i + 2] = Math.random() * 95 - 45;
    }
  }
  emberGeometry.attributes.position.needsUpdate = true;
}

function animate() {
  const delta = Math.min(clock.getDelta(), 0.05);
  elapsed += delta;
  const time = elapsed;
  const linear = clamp(time / DURATION, 0, 1);
  const u = smooth(linear);
  const cameraPoint = paths.camera.getPoint(u);
  const targetPoint = paths.target.getPoint(u);
  camera.position.copy(cameraPoint);
  camera.position.x += Math.sin(time * 0.22) * 0.16;
  camera.position.y += Math.sin(time * 0.31) * 0.055;
  camera.lookAt(targetPoint);

  if (cape) {
    cape.rotation.z = Math.sin(time * 1.45) * 0.045;
    cape.rotation.x = 0.05 + Math.sin(time * 1.1) * 0.025;
  }
  if (eclipseRing) eclipseRing.rotation.z = -0.17 + Math.sin(time * 0.045) * 0.012;

  updateEmbers(delta, time);
  progressBar.style.width = (linear * 100).toFixed(2) + '%';
  renderer.render(scene, camera);

  if (linear >= 1) {
    titleCard.classList.add('show');
  }
}

init();
