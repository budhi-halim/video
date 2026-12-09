import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createForest, createLeafGeometry, createLeafMaterial } from './forest.js';
import { randomSource } from './procedural.js';
import { createMascot } from './mascot.js';

export const DURATION = 14;
const smooth = (a,b,x)=>THREE.MathUtils.smoothstep(x,a,b);

function makeCurtain(camera) {
  const group = new THREE.Group(); group.name='Opening foliage'; camera.add(group);
  const rand=randomSource(2408), entries=[], materials=[];
  const geometry=createLeafGeometry({length:1,width:.5,bend:.018,cup:.04,twist:.005,segments:36,across:12,serration:.01});
  for(let i=0;i<4;i++) materials.push(createLeafMaterial({color:[0xb4c47d,0x9eaf68,0xd3d99b,0x819a58][i],roughness:.54,wind:.006,seed:17+i}));
  // Overlapping broad leaves fill the entire camera frustum, then flex away in
  // staggered branch-sized groups. The motion is an absolute-time function.
  for(let row=0;row<5;row++)for(let col=0;col<9;col++){
    const x=(col-4)*.29+(rand()-.5)*.08,y=(row-2)*.25+(rand()-.5)*.06;
    const mesh=new THREE.Mesh(geometry,materials[(row+col)%4]);
    const side=x<0?-1:1;
    // Separate neighboring blades in depth so the close-up shows whole leaves,
    // instead of intersections between several curved surfaces. Scale their
    // positions with depth to preserve the full-frame projected coverage.
    const z=-1.22-((row*5+col*3)%11)*.12-rand()*.02;
    const depthScale=-z/1.22;
    const rot=side*(Math.PI*.34)+(rand()-.5)*.7;
    mesh.position.set(x*depthScale,(y-.25)*depthScale,z);mesh.rotation.set((rand()-.5)*.04,(rand()-.5)*.04,rot);
    const scale=(.78+rand()*.42)*depthScale;mesh.scale.setScalar(scale);
    mesh.castShadow=false;mesh.receiveShadow=true;group.add(mesh);
    entries.push({mesh,x:x*depthScale,y:(y-.25)*depthScale,z,rot,side,delay:.55+rand()*.55+Math.abs(x)*.18,phase:rand()*6,scale,depthScale});
  }
  const stemMat=new THREE.MeshStandardMaterial({color:0x435d25,roughness:.75});
  // Fine stems are visible only where they meet the edges of the opening.
  for(let side of [-1,1]){
    const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(side*1.7,-.7,-1.4),new THREE.Vector3(side*.8,.05,-1.4),new THREE.Vector3(side*.1,.45,-1.4)]);
    const stem=new THREE.Mesh(new THREE.TubeGeometry(curve,30,.011,7,false),stemMat); group.add(stem);
    entries.push({mesh:stem,stem:true,side});
  }
  function update(t){
    for(const m of materials)m.userData.windTime.value=t;
    for(const e of entries){
      if(e.stem){const a=smooth(.8,4.1,t);e.mesh.position.x=e.side*a*2.5;e.mesh.rotation.z=-e.side*a*.4;continue;}
      const a=smooth(e.delay,e.delay+3,t);
      const settled=Math.max(0,t-(e.delay+2.1));
      const rebound=Math.sin(settled*4.2)*Math.exp(-settled*1.5)*.055*a;
      const sweep=e.side*(a*2.35+rebound)*e.depthScale;
      e.mesh.position.set(e.x+sweep,e.y+(a*(e.y>.1?.55:-.2)+Math.sin(t*1.6+e.phase)*.008)*e.depthScale,e.z-a*.08);
      e.mesh.rotation.z=e.rot-e.side*(a*.76+rebound*2);
      e.mesh.rotation.y=e.side*a*.33+Math.sin(t*.9+e.phase)*.02;
      e.mesh.rotation.x=.02+Math.sin(t*1.2+e.phase)*.012;
    }
    group.visible=t<5.4;
  }
  update(0);return {group,update};
}

function createAtmosphere(scene) {
  const rand=randomSource(837), count=220;
  const positions=new Float32Array(count*3), sizes=new Float32Array(count), phases=new Float32Array(count);
  for(let i=0;i<count;i++){positions[i*3]=(rand()-.5)*16;positions[i*3+1]=.15+rand()*7;positions[i*3+2]=3-rand()*18;sizes[i]=.018+rand()*.028;phases[i]=rand()*6.28;}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(positions,3));geo.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));geo.setAttribute('aPhase',new THREE.BufferAttribute(phases,1));
  const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{time:{value:0},pixelScale:{value:720}},vertexShader:`
    uniform float time;uniform float pixelScale;attribute float aSize;attribute float aPhase;varying float vAlpha;
    void main(){vec3 p=position;p.x+=sin(time*.2+aPhase+p.y)*.13;p.y+=sin(time*.17+aPhase)*.08;p.z+=cos(time*.13+aPhase)*.08;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*pixelScale/-mv.z,1.,8.);vAlpha=.2+.35*pow(sin(aPhase+time*.3)*.5+.5,2.);}
  `,fragmentShader:`varying float vAlpha;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-d),2.)*vAlpha;gl_FragColor=vec4(1.,.88,.57,a);}`});
  const dust=new THREE.Points(geo,mat);dust.name='Sunlit pollen';scene.add(dust);
  const shafts=new THREE.Group();scene.add(shafts);
  for(let i=0;i<5;i++){
    const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{uOpacity:{value:.027-i*.002},uTime:{value:0}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 vUv;uniform float uOpacity;uniform float uTime;void main(){float across=pow(sin(vUv.x*3.14159265),3.);float ends=smoothstep(0.,.13,vUv.y)*(1.-smoothstep(.75,1.,vUv.y));float striation=.75+.25*sin(vUv.x*37.+vUv.y*8.+uTime*.1);gl_FragColor=vec4(.9,1.,.69,across*ends*striation*uOpacity);}`});
    const beam=new THREE.Mesh(new THREE.PlaneGeometry(.5+i*.19,12),material);beam.position.set(2.2+i*.9,4.5,-4-i*2);beam.rotation.z=.37;beam.rotation.y=-.15;shafts.add(beam);
  }
  return {shafts,update(t,height){mat.uniforms.time.value=t;mat.uniforms.pixelScale.value=height;shafts.children.forEach(s=>s.material.uniforms.uTime.value=t);}};
}

function createEnvironment(renderer) {
  const envScene = new THREE.Scene();
  const sphere=new THREE.Mesh(new THREE.SphereGeometry(40,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:{},vertexShader:'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 vDir;void main(){vec3 d=normalize(vDir);float h=clamp(d.y*.5+.5,0.,1.);vec3 c=mix(vec3(.065,.092,.045),vec3(.38,.46,.31),pow(h,.8));float sun=pow(max(0.,dot(d,normalize(vec3(-.3,.8,.2)))),35.);c+=vec3(1.,.75,.35)*sun*1.8;gl_FragColor=vec4(c,1.);}`}));envScene.add(sphere);
  const pmrem=new THREE.PMREMGenerator(renderer);const target=pmrem.fromScene(envScene,.06,.1,100);pmrem.dispose();sphere.geometry.dispose();sphere.material.dispose();return target;
}

export function createMovie(canvas,{mouthAt,quality='high'}={}) {
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:true});
  renderer.setPixelRatio(1);renderer.setSize(1280,720,false);
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
  const scene=new THREE.Scene();scene.background=new THREE.Color('#7f9d84');scene.fog=new THREE.FogExp2('#67856b',.029);
  const camera=new THREE.PerspectiveCamera(38,16/9,.08,90);scene.add(camera);
  const env=createEnvironment(renderer);scene.environment=env.texture;scene.environmentIntensity=.65;
  const hemi=new THREE.HemisphereLight(0xc5ddc1,0x35351b,1.05);scene.add(hemi);
  const sun=new THREE.DirectionalLight(0xffe5ae,4.2);sun.position.set(-3.5,10,5);sun.target.position.set(0,1,-2);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-10,right:10,top:13,bottom:-9,near:.5,far:40});sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00012;sun.shadow.normalBias=.045;sun.shadow.radius=3;scene.add(sun,sun.target);
  const rim=new THREE.DirectionalLight(0xdff4c5,2.3);rim.position.set(4,8,-7);scene.add(rim);
  const fill=new THREE.DirectionalLight(0xd6e5f3,.65);fill.position.set(0,3,9);scene.add(fill);
  const forest=createForest({quality:'high',seed:419});scene.add(forest.group);
  const mascot=createMascot({mouthAt});scene.add(mascot.group);
  const curtain=makeCurtain(camera);const atmosphere=createAtmosphere(scene);
  const target=new THREE.WebGLRenderTarget(1280,720,{type:THREE.HalfFloatType,samples:4});
  const composer=new EffectComposer(renderer,target);composer.addPass(new RenderPass(scene,camera));
  const ao=new GTAOPass(scene,camera,1280,720);ao.normalMaterial.side=THREE.DoubleSide;ao.blendIntensity=.38;ao.updateGtaoMaterial({radius:.38,distanceExponent:1.5,thickness:.45,scale:1,samples:12});ao.updatePdMaterial({lumaPhi:10,depthPhi:2,normalPhi:3,radius:4,samples:8});
  // The pinned GTAOPass overrides mesh materials for its normal/depth buffer.
  // Light-shaft planes are additive atmosphere, so they must not become solid
  // surfaces in that buffer. Preserve their previous visibility even on errors.
  const renderAoOverride=ao._renderOverride;
  ao._renderOverride=function(...args){
    const visible=atmosphere.shafts.visible;
    atmosphere.shafts.visible=false;
    try{return renderAoOverride.apply(this,args);}
    finally{atmosphere.shafts.visible=visible;}
  };
  composer.addPass(ao);
  const bloom=new UnrealBloomPass(new THREE.Vector2(1280,720),.14,.55,1.3);composer.addPass(bloom);
  const finish=new ShaderPass({uniforms:{tDiffuse:{value:null},fade:{value:1}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`uniform sampler2D tDiffuse;uniform float fade;varying vec2 vUv;void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;vec2 p=(vUv-.5)*vec2(1.,.85);float v=1.-smoothstep(.28,.73,length(p))*.28;gl_FragColor=vec4(c*v*fade,1.);}`});composer.addPass(finish);composer.addPass(new OutputPass());
  let w=1280,h=720,currentQuality=quality,currentShadow=2048;
  function setSize(width,height){width=Math.round(width);height=Math.round(height);if(width===w&&height===h)return;w=width;h=height;renderer.setSize(w,h,false);composer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();}
  function renderFrame(t,opts={}){
    if(opts.width&&opts.height)setSize(opts.width,opts.height);
    const q=opts.quality||currentQuality;
    currentQuality=q;ao.enabled=q!=='draft';bloom.enabled=q!=='draft';
    const shadows=q==='ultra'?4096:2048;
    if(shadows!==currentShadow){sun.shadow.mapSize.set(shadows,shadows);sun.shadow.map?.dispose();sun.shadow.map=null;currentShadow=shadows;}
    const move=smooth(.7,7.8,t);
    camera.position.set(.28*(1-move)+.035*Math.sin(t*.27),1.79-.05*move,8.7-1.15*move);
    camera.lookAt(new THREE.Vector3(0,1.55+.035*move,-.1));
    forest.update(t);mascot.update(t);curtain.update(t);atmosphere.update(t,h);
    finish.uniforms.fade.value=1-smooth(13.6,14,t);
    composer.render(0);
  }
  function getStats(){return {...forest.stats,triangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,width:w,height:h};}
  return {renderer,scene,camera,renderFrame,setSize,getStats,forest,mascot,duration:DURATION,dispose(){forest.dispose();mascot.dispose();composer.dispose();env.dispose();renderer.dispose();}};
}
