import * as THREE from 'three';
import {
  randomSource, noise2, makeBarkTextures, makeGroundTexture, makeMushroomTextures,
  createLeafGeometry, createLeafMaterial, mergeGeometryParts, addWind,
} from './procedural.js';

export { createLeafGeometry, createLeafMaterial } from './procedural.js';

const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const dummy = new THREE.Object3D();

function transform(position, rotation, scale = 1) {
  dummy.position.copy(position);
  if (rotation?.isQuaternion) dummy.quaternion.copy(rotation);
  else dummy.rotation.set(rotation?.x ?? 0, rotation?.y ?? 0, rotation?.z ?? 0);
  if (typeof scale === 'number') dummy.scale.setScalar(scale);
  else dummy.scale.copy(scale);
  dummy.updateMatrix(); return dummy.matrix.clone();
}

function joinPoints(a, b, radius = 1) {
  const direction = new THREE.Vector3().subVectors(b, a);
  const length = direction.length();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, direction.normalize());
  return transform(a.clone().add(b).multiplyScalar(.5), q, new THREE.Vector3(radius, length, radius));
}

function makeTrunkGeometry(seed = 1) {
  const positions = [], uvs = [], indices = [];
  const rings = 30, radial = 15;
  for (let j = 0; j <= rings; j++) {
    const t = j / rings;
    const taper = .96 - t * .55;
    const base = Math.pow(1 - Math.min(1, t * 6), 3);
    const cx = .16 * Math.sin(t * 3 + seed) * t, cz = .14 * Math.sin(t * 4 + seed * 3) * t;
    for (let i = 0; i <= radial; i++) {
      const a = i / radial * TAU;
      const buttress = Math.pow(.5 + .5 * Math.cos(a * 5 + seed), 5) * base * 1.35;
      const flute = Math.sin(a * 7 + seed) * .075 + Math.sin(a * 13 + t * 4) * .035;
      const r = taper + buttress + flute + noise2(a * 4, t * 21 + seed) * .08;
      positions.push(cx + Math.sin(a) * r, t, cz + Math.cos(a) * r);
      uvs.push(i / radial * 2, t * 4);
      if (i < radial && j < rings) {
        const k = j * (radial + 1) + i, n = k + radial + 1;
        indices.push(k, k + 1, n, n, k + 1, n + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices); g.computeVertexNormals(); return g;
}

function makeBranchGeometry() {
  const g = new THREE.CylinderGeometry(.30, 1, 1, 7, 8, true);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setX(i, p.getX(i) + .07 * Math.sin(y * 6));
    p.setZ(i, p.getZ(i) + .05 * Math.sin(y * 4 + 2));
  }
  g.computeVertexNormals(); return g;
}

function makeFernFrondGeometry() {
  const parts = [];
  const leaf = createLeafGeometry({ length: 1, width: .20, bend: .11, segments: 5, across: 2, serration: .045 });
  const points = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    points.push(new THREE.Vector3(0, Math.sin(t * Math.PI * .80) * .71, t * 1.10));
  }
  const spine = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 18, .0075, 3, false);
  parts.push({ geometry: spine, color: new THREE.Color(.72, .91, .39) });
  for (let i = 1; i <= 15; i++) {
    const t = i / 16, pos = points[i];
    const length = (.10 + .33 * Math.pow(Math.sin(t * Math.PI), .7)) * (1 - t * .32);
    for (const side of [-1, 1]) {
      const dir = new THREE.Vector3(side * .89, .09 - t * .10, .38).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(UP, dir);
      parts.push({ geometry: leaf, matrix: transform(pos, q, new THREE.Vector3(length, length, length)), color: new THREE.Color(.78 + .12 * t, 1, .72) });
    }
  }
  const tipQ = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(0, -.25, 1).normalize());
  parts.push({ geometry: leaf, matrix: transform(points[16], tipQ, .14) });
  const result = mergeGeometryParts(parts);
  spine.dispose(); leaf.dispose(); return result;
}

function makeGrassGeometry(seed = 43) {
  const rand = randomSource(seed), parts = [];
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU + rand() * .6;
    const length = .18 + rand() * .22;
    const leaf = createLeafGeometry({ length, width: .016 + rand() * .018, bend: .05 + rand() * .08, segments: 5, across: 2 });
    parts.push({ geometry: leaf, matrix: transform(new THREE.Vector3(Math.sin(a) * .015, 0, Math.cos(a) * .015), new THREE.Euler(rand() * .5, a, rand() * .45)), color: new THREE.Color(.7 + rand() * .3, 1, .6 + rand() * .3) });
  }
  const result = mergeGeometryParts(parts); parts.forEach(p => p.geometry.dispose()); return result;
}

function makeCapGeometry() {
  const p = [], uv = [], idx = [], radial = 32, rings = 13;
  for (let j = 0; j <= rings; j++) {
    const t = j / rings;
    for (let i = 0; i <= radial; i++) {
      const a = i / radial * TAU;
      const r = t * (1 + .035 * Math.sin(a * 5) + .018 * Math.sin(a * 9));
      const y = 1.02 + .39 * Math.sqrt(Math.max(0, 1 - t * t)) + .025 * Math.sin(a * 3) * t * t;
      p.push(Math.sin(a) * r, y, Math.cos(a) * r);
      uv.push(.5 + Math.sin(a) * t * .5, .5 + Math.cos(a) * t * .5);
      if (j < rings && i < radial) {
        const k = j * (radial + 1) + i, n = k + radial + 1;
        idx.push(k, n, k + 1, n, n + 1, k + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

function makeGillsGeometry() {
  const p = [], uv = [];
  for (let i = 0; i < 52; i++) {
    const a = i / 52 * TAU, next = (i + 1) / 52 * TAU;
    const r0 = .13, r1 = .98;
    const a0 = new THREE.Vector3(Math.sin(a) * r0, .97, Math.cos(a) * r0);
    const a1 = new THREE.Vector3(Math.sin(a) * r1, 1.017, Math.cos(a) * r1);
    const b0 = new THREE.Vector3(Math.sin(next) * r0, .97, Math.cos(next) * r0);
    const b1 = new THREE.Vector3(Math.sin(next) * r1, 1.017, Math.cos(next) * r1);
    for (const v of [a0, b1, a1, a0, b0, b1]) { p.push(v.x, v.y, v.z); uv.push(v.x * .5 + .5, v.z * .5 + .5); }
    const low0 = a0.clone(); low0.y -= .032;
    const low1 = a1.clone(); low1.y -= .021;
    for (const v of [a0, a1, low1, a0, low1, low0]) { p.push(v.x, v.y, v.z); uv.push(v.x * .5 + .5, v.z * .5 + .5); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}

function makeStemGeometry() {
  const g = new THREE.CylinderGeometry(.115, .17, 1.06, 10, 10);
  g.translate(0, .53, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setX(i, p.getX(i) + Math.sin(y * 3) * .045);
    p.setZ(i, p.getZ(i) + y * y * .035);
  }
  g.computeVertexNormals(); return g;
}

function makeRockGeometry(seed) {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = .83 + noise2(x * 3 + seed, z * 3 + y) * .29;
    p.setXYZ(i, x * r, y * r * .48, z * r);
  }
  g.computeVertexNormals(); return g;
}

export function createForest({ quality = 'high', seed = 419 } = {}) {
  const rand = randomSource(seed);
  const dense = quality === 'high' ? 1 : quality === 'medium' ? .66 : .36;
  const group = new THREE.Group(); group.name = 'Procedural rainforest';
  const materials = [], geometries = [], meshes = [], textureSet = new Set();
  const branchMatrices = [], branchColors = [], leafMatrices = [], leafColors = [];
  const stats = { trees: 0, canopyLeaves: 0, fernFronds: 0, groundPlants: 0, mushrooms: 0, drawCalls: 0, procedural: true };
  const color = new THREE.Color();
  const ownMaterial = (m) => { materials.push(m); for (const k of ['map', 'bumpMap', 'normalMap', 'roughnessMap']) if (m[k]) textureSet.add(m[k]); return m; };
  const ownGeometry = g => { geometries.push(g); return g; };
  function batch(name, geometry, material, matrices, colors, shadows = true) {
    if (!matrices.length) return null;
    const mesh = new THREE.InstancedMesh(geometry, material, matrices.length); mesh.name = name;
    matrices.forEach((m, i) => { mesh.setMatrixAt(i, m); if (colors?.[i]) mesh.setColorAt(i, colors[i]); });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = shadows; mesh.receiveShadow = true;
    mesh.computeBoundingSphere(); group.add(mesh); meshes.push(mesh); stats.drawCalls++;
    return mesh;
  }
  function plantPosition(minRadius = 1.65, far = 22) {
    let x, z;
    do {
      x = (rand() * 2 - 1) * (far * .76);
      z = 5.5 - rand() * (far + 5.5);
    } while (Math.hypot(x, z) < minRadius || (z > 3.7 && Math.abs(x) < 1.85));
    return new THREE.Vector3(x, 0, z);
  }

  // Uneven soil/moss substrate; the gently worn clearing stays at ground level.
  const groundMap = makeGroundTexture(seed);
  const groundMat = ownMaterial(new THREE.MeshStandardMaterial({ color: 0xc4bd91, map: groundMap, roughness: .98, bumpMap: groundMap, bumpScale: .035 }));
  const groundGeo = ownGeometry(new THREE.PlaneGeometry(54, 54, 96, 96));
  groundGeo.rotateX(-Math.PI / 2); groundGeo.translate(0, -.035, -10);
  const groundPositions = groundGeo.attributes.position;
  for (let i = 0; i < groundPositions.count; i++) {
    const x = groundPositions.getX(i), z = groundPositions.getZ(i), d = Math.hypot(x, z);
    groundPositions.setY(i, -.035 + Math.min(1, Math.max(0, d - 1.5) * .3) * (noise2(x * .6 + seed, z * .6) - .5) * .21);
  }
  groundGeo.computeVertexNormals();
  const ground = new THREE.Mesh(groundGeo, groundMat); ground.receiveShadow = true; ground.name = 'Moss and soil'; group.add(ground); stats.drawCalls++;

  const bark = makeBarkTextures(seed);
  const barkMat = ownMaterial(new THREE.MeshStandardMaterial({ ...bark, color: 0xc3bda6, roughness: .94, bumpScale: .12 }));
  const branchGeo = ownGeometry(makeBranchGeometry());
  const treeGroups = Array.from({ length: 4 }, () => ({ matrices: [], colors: [] }));
  const treePositions = [
    [-3.8, 3.1, .72, 10.8], [4.2, 2.3, .82, 12.6], [-5.4, -2.8, .72, 11.5],
    [4.9, -5.9, .74, 14.0], [-2.9, -5.4, .52, 11.7], [1.8, -9.1, .65, 13.3],
  ];
  const treeCount = Math.round(75 * dense);
  for (let i = treePositions.length; i < treeCount; i++) {
    const pos = plantPosition(3.5, 27);
    if (pos.z > .5) pos.z -= 6;
    treePositions.push([pos.x, pos.z, .21 + rand() * .54, 7.5 + rand() * 8.5]);
  }
  treePositions.forEach(([x, z, radius, height], index) => {
    const yaw = rand() * TAU;
    const treeColor = new THREE.Color().setHSL(.10 + rand() * .05, .13 + rand() * .12, .56 + rand() * .15);
    treeGroups[index % 4].matrices.push(transform(new THREE.Vector3(x, -.07, z), new THREE.Euler(0, yaw, (rand() - .5) * .025), new THREE.Vector3(radius, height, radius)));
    treeGroups[index % 4].colors.push(treeColor);
    stats.trees++;
    // Surface roots: all endpoints remain attached to the flared trunk.
    for (let root = 0; root < 5; root++) {
      const a = yaw + root / 5 * TAU, length = radius * (1.65 + rand() * 1.5);
      const a0 = new THREE.Vector3(x + Math.sin(a) * radius * .42, .28 + radius * .28, z + Math.cos(a) * radius * .42);
      const a1 = new THREE.Vector3(x + Math.sin(a) * length, .015, z + Math.cos(a) * length);
      branchMatrices.push(joinPoints(a0, a1, radius * .34)); branchColors.push(treeColor);
    }
    const limbs = 4 + Math.floor(rand() * 4);
    for (let n = 0; n < limbs; n++) {
      const t = .34 + n / limbs * .49;
      const a = yaw + n * 2.40;
      const len = 1.3 + rand() * 2.3;
      const start = new THREE.Vector3(x, height * t, z);
      const end = new THREE.Vector3(x + Math.sin(a) * len, height * t + .4 + rand() * 1.0, z + Math.cos(a) * len);
      branchMatrices.push(joinPoints(start, end, radius * (.19 + (1 - t) * .27))); branchColors.push(treeColor);
      // Branchlets and irregular leaf sprays, avoiding uniform green blobs.
      for (let twig = 0; twig < 4; twig++) {
        const k = .45 + twig * .17, stem = start.clone().lerp(end, k);
        const angle = a + (twig % 2 ? -1 : 1) * (.65 + rand() * .6);
        const tip = stem.clone().add(new THREE.Vector3(Math.sin(angle) * .70, .25 + rand() * .45, Math.cos(angle) * .70));
        branchMatrices.push(joinPoints(stem, tip, radius * .055)); branchColors.push(treeColor);
        for (let l = 0; l < 8; l++) {
          const along = .12 + rand() * 1.05;
          const p = stem.clone().lerp(tip, along);
          p.x += (rand() - .5) * .75; p.z += (rand() - .5) * .75; p.y += (rand() - .5) * .30;
          const length = .26 + rand() * .40;
          const q = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(Math.sin(angle + rand() * 2), .05 + rand() * .65, Math.cos(angle + rand() * 2)).normalize());
          leafMatrices.push(transform(p, q, new THREE.Vector3(length * (1 + rand() * .3), length, length)));
          leafColors.push(new THREE.Color().setHSL(.23 + rand() * .08, .25 + rand() * .24, .64 + rand() * .26));
        }
      }
    }
  });
  treeGroups.forEach((data, index) => batch(`Layered tree trunks ${index + 1}`, ownGeometry(makeTrunkGeometry(index + 2)), barkMat, data.matrices, data.colors));
  batch('Branch architecture and buttress roots', branchGeo, barkMat, branchMatrices, branchColors);
  const canopyMat = ownMaterial(createLeafMaterial({ color: 0xd2ddb4, roughness: .70, wind: .045, seed: 31 }));
  const canopyGeo = ownGeometry(createLeafGeometry({ length: 1, width: .38, bend: .18, segments: 7, across: 2 }));
  batch('Individual canopy leaves', canopyGeo, canopyMat, leafMatrices, leafColors, true);
  stats.canopyLeaves = leafMatrices.length;

  // Saplings put foliage behind the hero at eye level, connecting floor to canopy.
  const shrubLeaves = [], shrubColors = [], shrubStems = [], shrubStemColors = [];
  const shrubs = Math.round(130 * dense);
  for (let s = 0; s < shrubs; s++) {
    const p = plantPosition(2.25, 22);
    // Keep tall foreground saplings outside the camera-to-mascot corridor.
    // Deterministic displacement preserves the seeded layout of every other plant.
    if (p.z > 0 && Math.abs(p.x) < 1.65) p.x = (Math.sign(p.x) || 1) * 2.25;
    const height = .65 + rand() * 2.2, yaw = rand() * TAU;
    const top = p.clone().add(new THREE.Vector3(.1, height, .08));
    shrubStems.push(joinPoints(p, top, .025 + height * .007)); shrubStemColors.push(new THREE.Color(.63, .73, .45));
    for (let l = 0; l < 16; l++) {
      const h = .25 + l / 16 * .67, a = yaw + l * 2.39;
      const base = p.clone().lerp(top, h);
      const dir = new THREE.Vector3(Math.sin(a), .14 + rand() * .45, Math.cos(a)).normalize();
      const length = (.25 + rand() * .37) * (1 - h * .25);
      shrubLeaves.push(transform(base, new THREE.Quaternion().setFromUnitVectors(UP, dir), new THREE.Vector3(length, length, length)));
      shrubColors.push(new THREE.Color().setHSL(.235 + rand() * .08, .25 + rand() * .2, .63 + rand() * .25));
    }
  }
  batch('Understory sapling stems', branchGeo, barkMat, shrubStems, shrubStemColors);
  batch('Dense understory leaves', canopyGeo, canopyMat, shrubLeaves, shrubColors);

  const fernMat = ownMaterial(createLeafMaterial({ color: 0xc4d6a0, wind: .035, seed: 9, roughness: .74 })); fernMat.vertexColors = true;
  const fernGeo = ownGeometry(makeFernFrondGeometry());
  const fernMatrices = [], fernColors = [];
  const fernPositions = [new THREE.Vector3(-2.15, 0, 1.8), new THREE.Vector3(2.3, 0, 1.5), new THREE.Vector3(-1.9, 0, -1.3), new THREE.Vector3(2.6, 0, -1.8), new THREE.Vector3(-3.2, 0, 4.0), new THREE.Vector3(3.4, 0, 3.5)];
  for (let i = fernPositions.length; i < Math.round(230 * dense); i++) fernPositions.push(plantPosition(1.85, 22));
  fernPositions.forEach((p, index) => {
    const scale = index < 6 ? .85 + rand() * .27 : .37 + rand() * .7;
    const count = 6 + Math.floor(rand() * 4), yaw = rand() * TAU;
    for (let j = 0; j < count; j++) {
      const a = yaw + j / count * TAU;
      const size = scale * (.74 + rand() * .35);
      fernMatrices.push(transform(p.clone().add(new THREE.Vector3(0, .015, 0)), new THREE.Euler((rand() - .5) * .23, a, (rand() - .5) * .14), new THREE.Vector3(size, size * (.84 + rand() * .35), size)));
      fernColors.push(new THREE.Color().setHSL(.235 + rand() * .055, .19 + rand() * .25, .64 + rand() * .28));
    }
  });
  batch('Arching fern fronds with individual pinnae', fernGeo, fernMat, fernMatrices, fernColors);
  stats.fernFronds = fernMatrices.length;

  // Large rainforest leaves in rosettes: foreground shape, glossy ridges, layered depth.
  const broadGeo = ownGeometry(createLeafGeometry({ length: 1, width: .52, bend: .24, segments: 14, across: 6, serration: .012 }));
  const broadMat = ownMaterial(createLeafMaterial({ color: 0xc1d1a1, roughness: .44, wind: .022, seed: 72 }));
  const broadMatrices = [], broadColors = [], broadStems = [], broadStemColors = [];
  const broadPlants = [new THREE.Vector3(-3.4, 0, 2.3), new THREE.Vector3(3.8, 0, 1.6), new THREE.Vector3(-3.1, 0, -.6), new THREE.Vector3(3.1, 0, -2.6)];
  for (let i = broadPlants.length; i < Math.round(95 * dense); i++) broadPlants.push(plantPosition(2.2, 24));
  broadPlants.forEach((p, index) => {
    const plantScale = index < 4 ? 1.05 : .45 + rand() * .8, yaw = rand() * TAU;
    for (let j = 0; j < 6; j++) {
      const a = yaw + j * 2.40, height = (.17 + rand() * .31) * plantScale;
      const end = p.clone().add(new THREE.Vector3(Math.sin(a) * .20 * plantScale, height, Math.cos(a) * .20 * plantScale));
      const dir = new THREE.Vector3(Math.sin(a) * .8, .42 + rand() * .64, Math.cos(a) * .8).normalize();
      const size = (.68 + rand() * .55) * plantScale;
      broadMatrices.push(transform(end, new THREE.Quaternion().setFromUnitVectors(UP, dir), new THREE.Vector3(size, size, size)));
      broadColors.push(new THREE.Color().setHSL(.23 + rand() * .055, .23 + rand() * .21, .64 + rand() * .25));
      broadStems.push(joinPoints(p, end, .016 * plantScale)); broadStemColors.push(new THREE.Color(.65, .76, .43));
    }
  });
  batch('Rainforest broadleaf rosettes', broadGeo, broadMat, broadMatrices, broadColors);
  batch('Broadleaf petioles', branchGeo, barkMat, broadStems, broadStemColors);

  const grassGeo = ownGeometry(makeGrassGeometry());
  const grassMat = ownMaterial(createLeafMaterial({ color: 0xc6d1a2, wind: .025, roughness: .92, seed: 91 })); grassMat.vertexColors = true;
  const grassMatrices = [], grassColors = [];
  for (let i = 0; i < Math.round(4400 * dense); i++) {
    const p = plantPosition(1.20, 25);
    const near = Math.hypot(p.x, p.z);
    const size = near < 1.9 ? .17 + rand() * .28 : .4 + rand() * .95;
    grassMatrices.push(transform(p, new THREE.Euler(0, rand() * TAU, 0), size));
    grassColors.push(new THREE.Color().setHSL(.19 + rand() * .13, .22 + rand() * .25, .55 + rand() * .35));
  }
  batch('Fine forest floor grasses and moss shoots', grassGeo, grassMat, grassMatrices, grassColors, false);
  stats.groundPlants = grassMatrices.length;

  const litterGeo = ownGeometry(createLeafGeometry({ length: 1, width: .40, bend: .10, segments: 6, across: 2 }));
  const litterMat = ownMaterial(createLeafMaterial({ color: 0xc8b18a, roughness: .95, wind: 0, dry: true, seed: 41 }));
  const litterMatrices = [], litterColors = [];
  for (let i = 0; i < Math.round(2900 * dense); i++) {
    const x = (rand() - .5) * 40, z = 7 - rand() * 34;
    const size = .09 + rand() * .24;
    litterMatrices.push(transform(new THREE.Vector3(x, .005 + rand() * .025, z), new THREE.Euler(-Math.PI / 2 + (rand() - .5) * .35, 0, rand() * TAU), new THREE.Vector3(size, size, size)));
    litterColors.push(new THREE.Color().setHSL(.08 + rand() * .07, .18 + rand() * .25, .40 + rand() * .30));
  }
  batch('Curled fallen leaves', litterGeo, litterMat, litterMatrices, litterColors, false);

  // Pebbles and a few mossy fallen branches provide grounded, asymmetric detail.
  const rockMat = ownMaterial(new THREE.MeshStandardMaterial({ color: 0x65734c, roughness: .97, map: groundMap, bumpMap: groundMap, bumpScale: .035 }));
  const rockMatrices = [], rockColors = [];
  for (let i = 0; i < Math.round(180 * dense); i++) {
    const p = plantPosition(1.65, 22), s = .08 + rand() * .30;
    rockMatrices.push(transform(p, new THREE.Euler(rand(), rand() * TAU, rand()), new THREE.Vector3(s * 1.5, s, s)));
    rockColors.push(new THREE.Color().setHSL(.15 + rand() * .08, .10 + rand() * .12, .65 + rand() * .25));
  }
  batch('Mossy rocks', ownGeometry(makeRockGeometry(24)), rockMat, rockMatrices, rockColors);
  const logMatrices = [
    joinPoints(new THREE.Vector3(-4.4, .11, -.4), new THREE.Vector3(-2.4, .16, -2.7), .16),
    joinPoints(new THREE.Vector3(2.6, .09, 3.4), new THREE.Vector3(4.0, .12, 1.4), .13),
    joinPoints(new THREE.Vector3(.3, .13, -4.5), new THREE.Vector3(3.5, .16, -5.3), .17),
  ];
  batch('Fallen branches', branchGeo, barkMat, logMatrices, null);

  // Natural clusters of ochre/brown mushrooms, with modeled gills beneath caps.
  const mushroomTextures = makeMushroomTextures(94);
  const capMat = ownMaterial(new THREE.MeshStandardMaterial({ ...mushroomTextures, color: 0xf1d6b3, roughness: .48, bumpScale: .018, side: THREE.DoubleSide }));
  const gillMat = ownMaterial(new THREE.MeshStandardMaterial({ color: 0xbfb092, roughness: .87, side: THREE.DoubleSide }));
  const stemMat = ownMaterial(new THREE.MeshStandardMaterial({ color: 0xd5c5a6, roughness: .83, bumpMap: bark.bumpMap, bumpScale: .013 }));
  const mushroomMatrices = [], mushroomColors = [], stemColors = [];
  const clusters = [[-1.65, 2.35, .24], [1.78, 2.7, .27], [-2.75, 4.05, .28], [3.15, 3.8, .22], [-2.2, -.45, .18], [2.65, -.95, .21]];
  for (let i = clusters.length; i < Math.round(38 * dense); i++) {
    const p = plantPosition(1.6, 19); clusters.push([p.x, p.z, .10 + rand() * .16]);
  }
  clusters.forEach(([x, z, scale], index) => {
    const count = index < 6 ? 8 : 3 + Math.floor(rand() * 5);
    for (let j = 0; j < count; j++) {
      const a = rand() * TAU, r = Math.sqrt(rand()) * .48;
      const s = scale * (.44 + rand() * .76);
      const p = new THREE.Vector3(x + Math.sin(a) * r, .005, z + Math.cos(a) * r);
      mushroomMatrices.push(transform(p, new THREE.Euler((rand() - .5) * .18, rand() * TAU, (rand() - .5) * .15), new THREE.Vector3(s, s * (1.0 + rand() * .6), s)));
      mushroomColors.push(new THREE.Color().setHSL(.07 + rand() * .07, .28 + rand() * .26, .62 + rand() * .31));
      stemColors.push(new THREE.Color().setHSL(.10 + rand() * .035, .08 + rand() * .16, .76 + rand() * .20));
    }
  });
  batch('Mushroom caps with radial fibers', ownGeometry(makeCapGeometry()), capMat, mushroomMatrices, mushroomColors);
  batch('Mushroom radial gills', ownGeometry(makeGillsGeometry()), gillMat, mushroomMatrices, stemColors, false);
  batch('Curved mushroom stems', ownGeometry(makeStemGeometry()), stemMat, mushroomMatrices, stemColors);
  stats.mushrooms = mushroomMatrices.length;

  // Distant hanging vines make the vertical space feel occupied without hiding the face.
  const vineMat = ownMaterial(new THREE.MeshStandardMaterial({ color: 0x52603a, roughness: .86 }));
  const vineParts = [];
  for (let i = 0; i < Math.round(35 * dense); i++) {
    const x = (rand() - .5) * 27, z = -3 - rand() * 21;
    if (Math.abs(x) < 2.2 && z > -7) continue;
    const high = 6 + rand() * 4, low = 1.8 + rand() * 2.5, points = [];
    for (let j = 0; j <= 16; j++) {
      const t = j / 16;
      points.push(new THREE.Vector3(x + Math.sin(t * 6 + i) * .25 * t, high - (high - low) * t, z + Math.cos(t * 5) * .25));
    }
    vineParts.push({ geometry: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, .013 + rand() * .015, 4, false) });
  }
  if (vineParts.length) {
    const mergedVines = ownGeometry(mergeGeometryParts(vineParts)); vineParts.forEach(p => p.geometry.dispose());
    const vines = new THREE.Mesh(mergedVines, vineMat); vines.name = 'Hanging lianas'; vines.castShadow = true; vines.receiveShadow = true; group.add(vines); stats.drawCalls++;
  }

  return {
    group, stats,
    update(time) { for (const m of materials) if (m.userData.windTime) m.userData.windTime.value = time; },
    dispose() {
      for (const mesh of meshes) mesh.dispose();
      geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); textureSet.forEach(t => t.dispose());
      group.clear();
    },
  };
}
