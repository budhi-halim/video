import {createMovie,DURATION} from './movie.js';
import {createSoundtrack} from './audio.js';
import {getExportCapabilities,prepareExportTarget,exportMovie,downloadExport} from './exporter.js';

const $=id=>document.getElementById(id);
const state={ready:false,playing:false,exporting:false,muted:false,time:0,audio:null,source:null,gain:null,clockOrigin:0,capabilities:null,capabilityVersion:0,controller:null,lastUrl:null};
let movie,soundtrack,raf=0,seekScheduled=0,playRequest=0;
const timeLabel=t=>`00:${String(Math.floor(t)).padStart(2,'0')}`;
const durationLabel=s=>Number.isFinite(s)&&s>0?(s<60?`${Math.ceil(s)}s`:`${Math.floor(s/60)}m ${Math.round(s%60)}s`):'estimating';
function settings(){const [width,height]=$('resolution').value.split(',').map(Number);return {width,height,fps:Number($('fps').value),quality:$('quality').value,hasAudio:$('include-audio').checked};}
function setStatus(text,error=false){$('export-note').textContent=text;$('export-note').classList.toggle('error',error);}
function setPlayingUI(){
  $('play').setAttribute('aria-label',state.playing?'Pause film':'Play film');
  $('play-icon').innerHTML=state.playing?'<path d="M6 4h4v16H6zm8 0h4v16h-4Z"/>':'<path d="m8 4 12 8-12 8Z"/>';
  $('poster-play').classList.toggle('hidden',state.playing||state.exporting||(state.time>.04&&state.time<DURATION));
  $('poster-play').querySelector('span').textContent=state.time>=DURATION?'Replay film':'Play film';
}
function updateTimeline(){
  $('timeline').value=state.time;$('time').textContent=timeLabel(state.time);
  $('timeline').style.background=`linear-gradient(to right,#c5d49a ${state.time/DURATION*100}%,#45543b ${state.time/DURATION*100}%)`;
}
function renderPreview(){if(!state.ready||state.exporting)return;movie.renderFrame(state.time,{quality:'high'});updateTimeline();}
function stopAudio(){if(state.source){try{state.source.stop();}catch{}state.source.disconnect();state.source=null;}}
async function ensureAudio(){
  if(!state.audio){state.audio=new AudioContext({sampleRate:48000});state.gain=state.audio.createGain();state.gain.connect(state.audio.destination);}
  if(state.audio.state!=='running')await state.audio.resume();state.gain.gain.value=state.muted?0:1;
}
function startAudioAt(offset){
  stopAudio();const source=state.audio.createBufferSource();source.buffer=soundtrack.buffer;source.connect(state.gain);
  source.start(0,Math.max(0,Math.min(DURATION-.001,offset)));state.source=source;state.clockOrigin=state.audio.currentTime-offset;
}
function loop(){
  if(!state.playing||state.exporting)return;
  state.time=Math.min(DURATION,state.audio.currentTime-state.clockOrigin);
  renderPreview();
  if(state.time>=DURATION){state.playing=false;stopAudio();setPlayingUI();return;}
  raf=requestAnimationFrame(loop);
}
async function play(){
  if(!state.ready||state.exporting)return;
  const request=++playRequest;
  try{
    await ensureAudio();if(request!==playRequest||state.exporting)return;if(state.time>=DURATION-.02)state.time=0;
    startAudioAt(state.time);state.playing=true;setPlayingUI();cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);
  }catch(e){setStatus(`Sound could not start: ${e.message}`,true);}
}
function pause(){++playRequest;if(state.playing&&state.audio)state.time=Math.min(DURATION,state.audio.currentTime-state.clockOrigin);state.playing=false;stopAudio();cancelAnimationFrame(raf);setPlayingUI();}
function seek(t){state.time=Math.max(0,Math.min(DURATION,t));if(state.playing&&state.audio)startAudioAt(state.time);setPlayingUI();renderPreview();}
function resize(){
  if(!state.ready||state.exporting)return;
  const rect=$('viewport').getBoundingClientRect();
  const width=Math.min(1280,Math.max(640,Math.round(rect.width*1.2/2)*2));
  const height=Math.round(width*9/16/2)*2;
  movie.setSize(width,height);renderPreview();$('preview-spec').textContent=`${width} × ${height}`;
}
async function refreshCapabilities(){
  const nonce=++state.capabilityVersion;
  const s=settings();$('frame-count').textContent=`${Math.ceil(DURATION*s.fps).toLocaleString()} frames`;
  $('render').disabled=true;$('format').disabled=true;
  if(!state.ready)return;
  setStatus('Checking export settings…');
  try{
    const caps=await getExportCapabilities(s);if(nonce!==state.capabilityVersion)return;
    state.capabilities=caps;const prev=$('format').value;$('format').replaceChildren();
    if(!caps.supported){const o=new Option('Unavailable','');$('format').add(o);setStatus(caps.reason,true);return;}
    for(const f of caps.formats)$('format').add(new Option(f.container==='mp4'?'MP4 · H.264':'WebM · VP9',f.container));
    $('format').value=caps.formats.some(f=>f.container===prev)?prev:caps.preferred.container;
    $('format').disabled=state.exporting;$('render').disabled=state.exporting;
    setStatus('The export includes every frame and can take longer than playback.');
  }catch(e){if(nonce===state.capabilityVersion)setStatus(`Export check failed: ${e.message}`,true);}
}
function lockUI(locked){
  for(const id of ['resolution','fps','quality','format','include-audio','play','restart','timeline','jump-greeting','render','download-audio'])$(id).disabled=locked;
  if(!locked)$('render').disabled=!state.capabilities?.supported;
  $('render-overlay').classList.toggle('hidden',!locked);setPlayingUI();
}
function exportProgress(p){
  const percent=Math.min(100,Math.round(p.progress*100));$('render-percent').textContent=`${percent}%`;$('render-bar').style.width=`${percent}%`;
  $('render-detail').textContent=p.phase==='rendering'?`${p.frame.toLocaleString()} / ${p.totalFrames.toLocaleString()} frames · ${durationLabel(p.etaSeconds)} remaining`:p.phase==='encoding'?'Finishing the video…':p.phase==='finalizing'?'Saving the video…':'Preparing the export…';
}
async function startExport(){
  if(!state.ready||state.exporting||!state.capabilities?.supported)return;
  const s=settings(),container=$('format').value;
  // Keep the picker call in the user's activation event, before any awaited work.
  const targetPromise=prepareExportTarget({container,filename:`sweet-times-forest-${s.height}p-${s.fps}fps`});
  pause();
  let target;
  try{target=await targetPromise;}catch(e){if(e.name!=='AbortError')setStatus(e.message,true);return;}
  state.exporting=true;state.controller=new AbortController();lockUI(true);
  $('download-result').classList.add('hidden');$('saved-status').classList.add('hidden');
  exportProgress({progress:0,phase:'preparing'});
  const startTime=state.time;
  try{
    const result=await exportMovie({...movie,...s,renderFrame:movie.renderFrame,audioBuffer:s.hasAudio?soundtrack.buffer:null,duration:DURATION,target,container,filename:target.filename,signal:state.controller.signal,onProgress:exportProgress});
    if(result.blob){
      if(state.lastUrl)URL.revokeObjectURL(state.lastUrl);state.lastUrl=URL.createObjectURL(result.blob);
      const a=$('download-result');a.href=state.lastUrl;a.download=result.filename;a.classList.remove('hidden');downloadExport(result);
    }
    $('saved-status').textContent=`${result.savedToDisk?'Saved':'Ready'} · ${result.width} × ${result.height} · ${result.fps} fps · ${result.frames} frames`;
    $('saved-status').classList.remove('hidden');setStatus(`Finished in ${durationLabel(result.elapsedSeconds)}.`);
    window.__filmLastExport={...result,blob:undefined};
  }catch(e){
    setStatus(e.name==='AbortError'?'Render cancelled. Your preview is ready.':`Render failed: ${e.message}`,e.name!=='AbortError');
    if(e.name!=='AbortError')console.error('Video export:',e);
  }finally{
    state.exporting=false;state.controller=null;state.time=startTime;lockUI(false);resize();
  }
}
function wavFile(buffer){
  const channels=buffer.numberOfChannels,frames=buffer.length,bytes=44+frames*channels*2;const array=new ArrayBuffer(bytes),v=new DataView(array);
  const str=(offset,text)=>{for(let i=0;i<text.length;i++)v.setUint8(offset+i,text.charCodeAt(i));};
  str(0,'RIFF');v.setUint32(4,bytes-8,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,channels,true);v.setUint32(24,buffer.sampleRate,true);v.setUint32(28,buffer.sampleRate*channels*2,true);v.setUint16(32,channels*2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,bytes-44,true);
  const data=Array.from({length:channels},(_,c)=>buffer.getChannelData(c));let offset=44;
  for(let i=0;i<frames;i++)for(let c=0;c<channels;c++){const x=Math.max(-1,Math.min(1,data[c][i]));v.setInt16(offset,Math.round(x<0?x*32768:x*32767),true);offset+=2;}
  return new Blob([array],{type:'audio/wav'});
}
function downloadAudio(){const url=URL.createObjectURL(wavFile(soundtrack.buffer)),a=document.createElement('a');a.href=url;a.download='sweet-times-forest-soundtrack.wav';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}

$('play').addEventListener('click',()=>state.playing?pause():play());
$('poster-play').addEventListener('click',()=>play());
$('restart').addEventListener('click',()=>{pause();seek(0);play();});
$('timeline').addEventListener('input',()=>{const t=Number($('timeline').value);cancelAnimationFrame(seekScheduled);seekScheduled=requestAnimationFrame(()=>seek(t));});
$('mute').addEventListener('click',()=>{
  state.muted=!state.muted;if(state.gain)state.gain.gain.setValueAtTime(state.muted?0:1,state.audio.currentTime);
  $('mute').setAttribute('aria-label',state.muted?'Unmute sound':'Mute sound');$('mute').setAttribute('aria-pressed',String(state.muted));
  $('sound-icon').innerHTML=state.muted?'<path d="M4 9v6h4l5 4V5L8 9H4Zm13 0 5 6m0-6-5 6"/>':'<path d="M4 9v6h4l5 4V5L8 9H4ZM17 8a6 6 0 0 1 0 8M20 5a10 10 0 0 1 0 14"/>';
});
$('fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('viewport').requestFullscreen();}catch(e){setStatus('Fullscreen is unavailable in this view.');}});
$('jump-greeting').addEventListener('click',()=>{pause();seek(5.7);play();});
for(const id of ['resolution','fps','quality','include-audio'])$(id).addEventListener('change',refreshCapabilities);
$('render').addEventListener('click',startExport);$('cancel-render').addEventListener('click',()=>state.controller?.abort());
$('download-audio').addEventListener('click',downloadAudio);
new ResizeObserver(()=>resize()).observe($('viewport'));
document.addEventListener('keydown',e=>{if(e.code==='Space'&&!['INPUT','SELECT','BUTTON','A'].includes(document.activeElement.tagName)){e.preventDefault();state.playing?pause():play();}});
$('film').addEventListener('webglcontextlost',e=>{e.preventDefault();pause();state.controller?.abort();$('viewport-error').textContent='The graphics device stopped responding. Reload the page to rebuild the scene, then try a lower export resolution.';$('viewport-error').classList.remove('hidden');});

async function boot(){
  try{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    $('loading-label').textContent='Preparing the soundtrack';
    soundtrack=await createSoundtrack({sampleRate:48000,duration:DURATION});
    // Keep the independent soundtrack available even on machines without WebGL.
    $('download-audio').disabled=false;
    $('loading-label').textContent='Growing the forest';
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    movie=createMovie($('film'),{mouthAt:soundtrack.mouthAt});
    state.ready=true;resize();
    $('loading').classList.add('hidden');for(const id of ['play','restart','timeline','mute','jump-greeting','download-audio'])$(id).disabled=false;
    setPlayingUI();
    const stats=movie.getStats();$('scene-stats').textContent=`${stats.trees.toLocaleString()} trees · ${stats.canopyLeaves.toLocaleString()} canopy leaves · ${stats.fernFronds.toLocaleString()} fern fronds · ${stats.mushrooms.toLocaleString()} mushrooms. Geometry and random seeds are fixed between previews and exports.`;
    await refreshCapabilities();
    // Explicit diagnostic surface for reproducible development checks.
    window.__forestFilm={ready:true,movie,soundtrack,seek,pause,play,get time(){return state.time;},get exporting(){return state.exporting;},async testExport(opts={}){pause();state.exporting=true;try{return await exportMovie({...movie,renderFrame:movie.renderFrame,audioBuffer:soundtrack.buffer,duration:DURATION,width:640,height:360,fps:24,quality:'draft',target:null,...opts});}finally{state.exporting=false;resize();}}};
    document.body.dataset.ready='true';
  }catch(e){
    console.error('Film initialization:',e);$('loading').classList.add('hidden');
    if(/WebGL.*context|context.*WebGL/i.test(e.message)){
      $('film').classList.add('hidden');
      const fallback=$('fallback-film');fallback.src='./previews/forest-greeting.mp4';fallback.classList.remove('hidden');
      $('transport').classList.add('hidden');
      $('preview-kind').textContent='Rendered draft';$('preview-spec').textContent='640 × 360 · 24 fps';
      $('jump-greeting').classList.add('hidden');
      $('format').replaceChildren(new Option('Requires 3D graphics',''));
      for(const id of ['resolution','fps','quality','include-audio'])$(id).disabled=true;
      setStatus('This browser cannot start 3D graphics. You can watch the rendered draft; local export needs desktop Chrome or Edge with graphics acceleration.',true);
      document.body.dataset.ready='video-fallback';
    }else{
      $('viewport-error').textContent=`The film could not start: ${e.message}. Use a current desktop Chrome or Edge browser with graphics acceleration enabled.`;$('viewport-error').classList.remove('hidden');setStatus('The scene must finish loading before export.',true);document.body.dataset.ready='error';
    }
  }
}
boot();
