import * as THREE from 'three';

export function randomSource(seed = 419) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (t) => t * t * (3 - 2 * t);
function hash(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export function noise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), u = smooth(x - ix), v = smooth(y - iy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(a, b, u), THREE.MathUtils.lerp(c, d, u), v);
}

function textureCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d', { willReadFrequently: true }) };
}

function canvasTexture(canvas, repeat = false, color = true) {
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  map.wrapS = map.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  map.anisotropy = 8;
  return map;
}

export function makeLeafTexture(seed = 11, dry = false) {
  const { canvas, ctx } = textureCanvas(128, 256);
  const im = ctx.createImageData(128, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) {
    const u = x / 127, v = y / 255;
    const n = noise2(u * 11 + seed, v * 23) * .55 + noise2(u * 42, v * 65 + seed) * .30;
    const middle = Math.exp(-Math.pow((u - .5) * 32, 2));
    const variegation = Math.pow(noise2(u * 4 + seed, v * 6), 2);
    const shade = .76 + .23 * Math.sin(Math.PI * u) + .19 * n + .16 * variegation;
    const i = (y * 128 + x) * 4;
    im.data[i] = (dry ? 106 : 57) * shade + middle * 13;
    im.data[i + 1] = (dry ? 67 : 100) * shade + middle * 18;
    im.data[i + 2] = (dry ? 31 : 31) * shade + middle * 7;
    im.data[i + 3] = 255;
  }
  ctx.putImageData(im, 0, 0);
  // A continuous central rib and fine oblique secondary veins.
  ctx.strokeStyle = dry ? 'rgba(210,174,99,.24)' : 'rgba(173,196,91,.28)';
  ctx.lineWidth = .8;
  for (let side of [-1, 1]) for (let i = 0; i < 16; i++) {
    const y = 19 + i * 14;
    ctx.beginPath(); ctx.moveTo(64, y + 11);
    ctx.bezierCurveTo(64 + side * 15, y + 4, 64 + side * 38, y - 13, 64 + side * 68, y - 28);
    ctx.stroke();
  }
  ctx.strokeStyle = dry ? 'rgba(210,185,124,.55)' : 'rgba(167,188,96,.68)';
  ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(64, 256); ctx.lineTo(64, 0); ctx.stroke();
  return canvasTexture(canvas);
}

export function makeBarkTextures(seed = 12) {
  const { canvas, ctx } = textureCanvas(256, 512);
  const bump = textureCanvas(256, 512);
  const image = ctx.createImageData(256, 512), relief = bump.ctx.createImageData(256, 512);
  for (let y = 0; y < 512; y++) for (let x = 0; x < 256; x++) {
    const u = x / 256, v = y / 512;
    const warp = noise2(u * 7 + seed, v * 10) * 3;
    const ridge = Math.pow(.5 + .5 * Math.sin(u * 145 + warp), 3);
    const coarse = noise2(u * 29, v * 12 + seed);
    const detail = noise2(u * 130 + seed, v * 145);
    const pits = Math.max(0, .25 - noise2(u * 65, v * 80)) * 70;
    const value = 38 + ridge * 38 + coarse * 24 + detail * 15 - pits;
    const lichen = Math.max(0, noise2(u * 15 + 4, v * 19 + 5) - .64) * 95;
    const i = (y * 256 + x) * 4;
    image.data[i] = value * .92 + lichen * .55;
    image.data[i + 1] = value * .85 + lichen * .83;
    image.data[i + 2] = value * .67 + lichen * .56;
    image.data[i + 3] = 255;
    relief.data[i] = relief.data[i + 1] = relief.data[i + 2] = 70 + ridge * 100 + coarse * 34 + detail * 30;
    relief.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0); bump.ctx.putImageData(relief, 0, 0);
  return { map: canvasTexture(canvas, true), bumpMap: canvasTexture(bump.canvas, true, false) };
}

export function makeGroundTexture(seed = 12) {
  const { canvas, ctx } = textureCanvas(512, 512);
  const image = ctx.createImageData(512, 512);
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
    const n = noise2(x / 28, y / 28 + seed), f = noise2(x / 3.5 + seed, y / 3.5);
    const soil = noise2(x / 85 + seed, y / 85);
    const moss = smooth(Math.max(0, Math.min(1, (soil - .30) * 2.2)));
    const i = (y * 512 + x) * 4;
    image.data[i] = (38 + n * 27 + f * 20) * (1 - moss * .30);
    image.data[i + 1] = 31 + n * 26 + f * 19 + moss * 25;
    image.data[i + 2] = 19 + n * 11 + f * 10;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  const map = canvasTexture(canvas, true); map.repeat.set(11, 11);
  return map;
}

export function makeMushroomTextures(seed = 12) {
  const { canvas, ctx } = textureCanvas(256, 256);
  const bump = textureCanvas(256, 256);
  const image = ctx.createImageData(256, 256), height = bump.ctx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = (x - 128) / 128, v = (y - 128) / 128, r = Math.hypot(u, v), a = Math.atan2(v, u);
    const fiber = noise2(a * 29, r * 9 + seed);
    const speckle = noise2(x / 3, y / 3), broad = noise2(x / 43, y / 43);
    const ring = .5 + .5 * Math.sin(r * 44 + broad * 3);
    const value = .65 + .22 * fiber + .14 * broad + .10 * ring + .1 * speckle;
    const rim = smooth(Math.max(0, Math.min(1, (r - .79) * 6)));
    const i = (y * 256 + x) * 4;
    image.data[i] = 169 * value + 27 * rim;
    image.data[i + 1] = 106 * value + 29 * rim;
    image.data[i + 2] = 52 * value + 24 * rim;
    image.data[i + 3] = 255;
    height.data[i] = height.data[i + 1] = height.data[i + 2] = 100 + 52 * fiber + 18 * speckle;
    height.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0); bump.ctx.putImageData(height, 0, 0);
  return { map: canvasTexture(canvas), bumpMap: canvasTexture(bump.canvas, false, false) };
}

// A local +Y leaf with a shaped silhouette, cupped blade and slightly turned tip.
export function createLeafGeometry({ length = 1, width = .34, bend = .13, cup = .18, twist = .02, segments = 12, across = 4, serration = .015 } = {}) {
  const positions = [], uvs = [], indices = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const silhouette = Math.pow(Math.max(.002, Math.sin(Math.PI * Math.pow(t, .84))), .72);
    const edge = 1 + serration * Math.sin(i * Math.PI * 1.4);
    for (let j = 0; j <= across; j++) {
      const side = j / across * 2 - 1;
      const x = side * width * .5 * silhouette * edge;
      const z = bend * (t * t * 1.7 - Math.sin(t * Math.PI) * .45) + side * side * width * cup * Math.sin(t * Math.PI) + twist * Math.sin(t * 8) * side;
      positions.push(x, t * length, z);
      uvs.push(j / across, t);
      if (i < segments && j < across) {
        const a = i * (across + 1) + j, b = a + across + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}

export function mergeGeometryParts(parts) {
  const pos = [], norm = [], uv = [], colors = [];
  let anyColors = false;
  for (const { geometry, matrix = new THREE.Matrix4(), color } of parts) {
    const geo = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    geo.applyMatrix4(matrix);
    const p = geo.attributes.position, n = geo.attributes.normal, u = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      norm.push(n ? n.getX(i) : 0, n ? n.getY(i) : 1, n ? n.getZ(i) : 0);
      uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
      if (color) anyColors = true;
      colors.push(color?.r ?? 1, color?.g ?? 1, color?.b ?? 1);
    }
    geo.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  merged.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (anyColors) merged.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return merged;
}

export function addWind(material, amplitude = .035) {
  const time = { value: 0 };
  material.userData.windTime = time;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.forestTime = time;
    shader.vertexShader = `uniform float forestTime;\n${shader.vertexShader}`;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float foliagePhase = 0.0;
      #ifdef USE_INSTANCING
        foliagePhase = instanceMatrix[3].x * 1.19 + instanceMatrix[3].z * .63;
      #endif
      float foliageWeight = uv.y * uv.y;
      float foliageWind = sin(forestTime * .83 + foliagePhase) + .37 * sin(forestTime * 1.71 + foliagePhase * 1.43);
      transformed.x += foliageWind * foliageWeight * ${amplitude.toFixed(5)};
      transformed.z += sin(forestTime * .69 + foliagePhase + uv.y * 1.4) * foliageWeight * ${(amplitude * .63).toFixed(5)};
    `);
  };
  material.customProgramCacheKey = () => `forest-wind-${amplitude}`;
  return material;
}

export function createLeafMaterial({ color = 0xa7bd71, roughness = .68, wind = .035, seed = 13, dry = false, map } = {}) {
  const material = new THREE.MeshStandardMaterial({
    color, map: map || makeLeafTexture(seed, dry), side: THREE.DoubleSide,
    roughness, metalness: 0, envMapIntensity: .42,
  });
  if (wind > 0) addWind(material, wind);
  return material;
}
