import * as THREE from 'three';

// A modeled interpretation of Sweet Times' original crowned tempe mascot.
// Every surface, soybean, facial feature, glove and shoe is generated here.
const clamp = THREE.MathUtils.clamp;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function random(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function tempeTextures() {
  const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 1024;
  const ctx = canvas.getContext('2d'); const rand = random(2731);
  const bg = ctx.createLinearGradient(0, 0, 768, 1024);
  bg.addColorStop(0, '#dea14b'); bg.addColorStop(.45, '#ca8431'); bg.addColorStop(1, '#b9712b');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 768, 1024);
  for (let i = 0; i < 125; i++) {
    const x = rand() * 800 - 16, y = rand() * 1060 - 18, rx = 15 + rand() * 26, ry = 14 + rand() * 29;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rand() * Math.PI * 2);
    const g = ctx.createRadialGradient(-rx * .3, -ry * .35, 2, 0, 0, Math.max(rx, ry));
    g.addColorStop(0, '#ffe4a1'); g.addColorStop(.65, '#edc77b'); g.addColorStop(1, '#c89444');
    ctx.fillStyle = '#a9702d'; ctx.beginPath(); ctx.ellipse(1, 3, rx + 2, ry + 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -ry);
    ctx.bezierCurveTo(rx * 1.2, -ry * .85, rx * 1.15, ry * .6, rx * .1, ry);
    ctx.bezierCurveTo(-rx * .8, ry * 1.12, -rx * 1.1, ry * .3, -rx * .66, -ry * .08);
    ctx.bezierCurveTo(-rx * .12, -ry * .1, -rx * .7, -ry * .9, 0, -ry);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(112,75,24,.13)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-rx * .05, -ry * .3); ctx.quadraticCurveTo(rx * .2, 0, -rx * .08, ry * .3); ctx.stroke();
    ctx.restore();
  }
  const data = ctx.getImageData(0, 0, 768, 1024);
  for (let i = 0; i < data.data.length; i += 4) {
    const n = (rand() - .5) * 12;
    data.data[i] += n; data.data[i + 1] += n; data.data[i + 2] += n;
  }
  ctx.putImageData(data, 0, 0);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const pores = document.createElement('canvas'); pores.width = pores.height = 256;
  const pc = pores.getContext('2d'); pc.fillStyle = '#999'; pc.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 7000; i++) { const v = 70 + Math.floor(rand() * 130); pc.fillStyle = `rgb(${v},${v},${v})`; pc.beginPath(); pc.ellipse(rand() * 256, rand() * 256, .3 + rand() * 1.2, .4 + rand(), 0, 0, 7); pc.fill(); }
  const bump = new THREE.CanvasTexture(pores); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.set(3, 5);
  return {map, bump};
}

function sphere(parent, material, position, scale, segments = 28) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, segments, Math.round(segments * .75)), material);
  mesh.position.set(...position); mesh.scale.set(...scale); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function tube(parent, points, radius, material, segments = 24) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, segments, radius, 10, false), material);
  mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}

function glove(material, seamMat, side) {
  const g = new THREE.Group();
  sphere(g, material, [0, 0, 0], [.18, .22, .1]);
  sphere(g, material, [0, -.19, -.008], [.19, .075, .12]);
  const fingerSpecs = [[-.13, .17, -.12, .42], [-.045, .21, -.045, .51], [.055, .19, .075, .45]];
  for (const [sx, sy, ex, ey] of fingerSpecs) {
    tube(g, [[sx, sy, 0], [sx * 1.1, (sy + ey) * .55, .005], [ex, ey, .01]], .061, material, 12);
    sphere(g, material, [ex, ey, .01], [.061, .061, .061], 16);
  }
  tube(g, [[.12, -.02, .02], [.27, .09, .04], [.31, .23, .02]], .075, material, 14);
  sphere(g, material, [.31, .23, .02], [.075, .075, .075], 16);
  for (const x of [-.07, .025]) tube(g, [[x, .055, .097], [x - .012, .095, .103], [x, .135, .09]], .006, seamMat, 7);
  if (side < 0) g.scale.x = -1;
  return g;
}

function createCrown(metal, darkGold) {
  const group = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-.48, -.05); shape.lineTo(.48, -.05); shape.lineTo(.49, .49);
  shape.bezierCurveTo(.35, .18, .29, .18, .25, .56);
  shape.bezierCurveTo(.12, .22, .04, .21, -.02, .53);
  shape.bezierCurveTo(-.12, .16, -.22, .13, -.29, .43);
  shape.bezierCurveTo(-.3, .12, -.41, .1, -.55, .23);
  shape.lineTo(-.48, -.05);
  const geo = new THREE.ExtrudeGeometry(shape, {depth: .055, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: .025, bevelThickness: .025, curveSegments: 20});
  const mesh = new THREE.Mesh(geo, metal); mesh.castShadow = true; group.add(mesh);
  for (const [x, y] of [[.49, .49], [.25, .56], [-.02, .53], [-.29, .43], [-.55, .23]]) sphere(group, metal, [x, y, .032], [.055, .055, .048], 20);
  tube(group, [[-.49, -.025, .074], [0, -.02, .075], [.48, -.02, .074]], .018, darkGold, 20);
  group.rotation.z = .2; group.rotation.y = -.08;
  return group;
}

export function createMascot({mouthAt = () => 0} = {}) {
  const group = new THREE.Group(); group.name = 'Sweet Times — crowned tempe mascot';
  const rig = new THREE.Group(); group.add(rig);
  const textures = tempeTextures();
  const bodyMaterial = new THREE.MeshPhysicalMaterial({map: textures.map, bumpMap: textures.bump, bumpScale: .012, roughness: .54, metalness: 0, clearcoat: .08, clearcoatRoughness: .62});
  const sideMaterial = new THREE.MeshStandardMaterial({color: '#b56825', map: textures.map, bumpMap: textures.bump, bumpScale: .022, roughness: .66});
  const limbMaterial = new THREE.MeshStandardMaterial({color: '#20180f', roughness: .55});
  const whiteMaterial = new THREE.MeshPhysicalMaterial({color: '#fff5df', roughness: .5, clearcoat: .12});
  const seamMaterial = new THREE.MeshStandardMaterial({color: '#817868', roughness: .9});
  const soleMaterial = new THREE.MeshStandardMaterial({color: '#31291c', roughness: .85});
  const eyeMaterial = new THREE.MeshPhysicalMaterial({color: '#23150d', roughness: .12, metalness: 0, clearcoat: 1, clearcoatRoughness: .06});
  const glintMaterial = new THREE.MeshBasicMaterial({color: '#fff9e9'});
  const crownMaterial = new THREE.MeshStandardMaterial({color: '#e7ae41', metalness: .65, roughness: .3});
  const crownDark = new THREE.MeshStandardMaterial({color: '#91601f', metalness: .6, roughness: .4});
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-.51, .7);
  bodyShape.bezierCurveTo(-.66, .85, -.59, 1.1, -.62, 1.32);
  bodyShape.bezierCurveTo(-.67, 1.6, -.56, 1.76, -.59, 1.98);
  bodyShape.bezierCurveTo(-.65, 2.35, -.41, 2.6, -.07, 2.65);
  bodyShape.bezierCurveTo(.3, 2.7, .62, 2.41, .64, 2.11);
  bodyShape.bezierCurveTo(.65, 1.92, .53, 1.82, .6, 1.6);
  bodyShape.bezierCurveTo(.66, 1.39, .57, 1.25, .62, 1.04);
  bodyShape.bezierCurveTo(.69, .8, .52, .59, .21, .62);
  bodyShape.bezierCurveTo(-.08, .52, -.3, .61, -.51, .7);
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {depth: .32, bevelEnabled: true, bevelSegments: 5, steps: 1, bevelSize: .105, bevelThickness: .11, curveSegments: 32});
  const uv = bodyGeo.attributes.uv, p = bodyGeo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + .78) / 1.56, (p.getY(i) - .5) / 2.26);
  const body = new THREE.Mesh(bodyGeo, [bodyMaterial, sideMaterial]); body.position.z = -.16;
  body.castShadow = true; body.receiveShadow = true; rig.add(body);
  // Small modeled soybean flecks give the silhouette and grazing highlights relief.
  const rand = random(91); const beanMat = new THREE.MeshStandardMaterial({color:'#f0cc87',roughness:.6});
  for(let i=0;i<21;i++){
    const x=(rand()-.5)*1.08,y=.82+rand()*1.5;
    if(y>1.67&&y<2.3&&Math.abs(x)<.5)continue;
    const bean=sphere(rig,beanMat,[x,y,.272],[.03+rand()*.025,.037+rand()*.04,.012],14);bean.rotation.z=rand()*6;
  }
  const face = new THREE.Group(); rig.add(face);
  const eyes = [];
  for (const x of [-.245, .245]) {
    const eye = new THREE.Group(); eye.position.set(x, 2.12, .305); face.add(eye);
    sphere(eye, eyeMaterial, [0, 0, 0], [.157, .173, .095]);
    sphere(eye, glintMaterial, [-.044, .061, .083], [.038, .04, .014], 16);
    sphere(eye, glintMaterial, [.014, .005, .094], [.015, .016, .01], 12);
    eyes.push(eye);
  }
  const smile = tube(face, [[-.24,1.86,.305],[-.13,1.77,.333],[.04,1.75,.339],[.19,1.81,.32],[.24,1.86,.305]], .018, limbMaterial, 32);
  const mouth = new THREE.Group(); mouth.position.set(0,1.797,.336); face.add(mouth);
  sphere(mouth, new THREE.MeshStandardMaterial({color:'#241109',roughness:.95}), [0,0,0], [.205,.1,.025]);
  const tongue = sphere(mouth,new THREE.MeshStandardMaterial({color:'#b56048',roughness:.72}),[0,-.045,.025],[.105,.035,.008],20);
  const crown = createCrown(crownMaterial, crownDark); crown.position.set(-.22,2.61,-.015);rig.add(crown);
  // Articulated arms: elbows and hands are anchored to their own pivot groups.
  const waveShoulder = new THREE.Group(); waveShoulder.position.set(-.61,1.52,0); rig.add(waveShoulder);
  tube(waveShoulder, [[0,0,0],[-.26,-.1,.03],[-.46,-.08,.08]], .052, limbMaterial);
  const forearm = new THREE.Group(); forearm.position.set(-.46,-.08,.08); waveShoulder.add(forearm);
  tube(forearm, [[0,0,0],[-.05,.23,.07],[-.04,.48,.09]], .05, limbMaterial);
  const waveHand = glove(whiteMaterial,seamMaterial,-1); waveHand.position.set(-.04,.63,.09);forearm.add(waveHand);
  const restShoulder = new THREE.Group(); restShoulder.position.set(.62,1.54,0);rig.add(restShoulder);
  tube(restShoulder,[[0,0,0],[.34,-.15,.02],[.31,-.36,.2],[.19,-.43,.29]],.052,limbMaterial);
  const restHand=glove(whiteMaterial,seamMaterial,1);restHand.position.set(.2,-.45,.3);restHand.rotation.z=-1.05;restHand.scale.setScalar(.8);restShoulder.add(restHand);
  // Planted legs and rounded white boots, retaining the original mascot's dark soles.
  for (const x of [-.27,.27]) {
    tube(group, [[x,.73,0],[x*1.12,.46,.035],[x*1.15,.2,.07]], .063, limbMaterial, 20);
    const boot=new THREE.Group();boot.position.set(x*1.15,.12,.105);boot.rotation.y=x<0?-.13:.13;group.add(boot);
    sphere(boot,soleMaterial,[0,-.065,.08],[.21,.065,.29]);
    sphere(boot,whiteMaterial,[0,.02,.07],[.205,.115,.275]);
    sphere(boot,whiteMaterial,[0,.12,-.05],[.125,.155,.145]);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(.115,.018,8,28),whiteMaterial);cuff.rotation.x=Math.PI/2;cuff.position.set(0,.245,-.05);boot.add(cuff);
    for(const y of [0,.035])tube(boot,[[-.09,.13+y,.08],[0,.15+y,.09],[.09,.13+y,.08]],.008,seamMaterial,12);
  }
  function update(t) {
    const hello = smooth(4.65,5.55,t)*(1-smooth(9.6,10.6,t));
    const wave = Math.sin((t-5.5)*Math.PI*3.3)*hello;
    rig.position.y = .012*Math.sin(t*2.2);
    rig.rotation.z = .012*Math.sin(t*1.3)+.017*hello;
    rig.rotation.y = -.09 + .035*Math.sin(t*.45);
    waveShoulder.rotation.z = -.15 + .1*hello;
    forearm.rotation.z = -.2*hello + wave*.22;
    forearm.rotation.x = .06*Math.sin(t*2);
    waveHand.rotation.z = wave*.12;
    restShoulder.rotation.x = .025*Math.sin(t*1.7);
    crown.rotation.z = .2+.008*Math.sin(t*1.8);
    const blink = Math.max(Math.exp(-Math.pow((t-4.85)/.075,2)),Math.exp(-Math.pow((t-9.9)/.08,2)),Math.exp(-Math.pow((t-12.8)/.08,2)));
    eyes.forEach(e=>e.scale.y=Math.max(.075,1-blink*.95));
    const open=clamp(mouthAt(t),0,1);
    mouth.scale.y=.06+open*1.12; mouth.scale.x=1-.25*open;
    tongue.visible=open>.15; smile.visible=open<.24;
    group.rotation.y = .035*Math.sin(t*.36);
  }
  update(0);
  return {group, update, dispose(){ group.traverse(o=>{if(o.isMesh)o.geometry.dispose();}); const mats=new Set();group.traverse(o=>{if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>mats.add(m));});mats.forEach(m=>m.dispose());textures.map.dispose();textures.bump.dispose(); }};
}
