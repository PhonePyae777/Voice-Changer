import lamejs from "lamejs";

const $ = (id) => document.getElementById(id);
const state = { file:null, original:null, processed:null, duration:0, mode:"processed", playing:false, startedAt:0, offset:0, source:null, ctx:null, raf:null };
const audioCtx = () => state.ctx || (state.ctx = new (window.AudioContext || window.webkitAudioContext)());
const fmt = s => { s=Math.max(0,Math.floor(s||0)); return `${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`; };
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2600)}
function showEditor(){["editor","previewSection"].forEach(id=>$(id).classList.remove("hidden"))}
function activeBuffer(){return state.mode==="original"?state.original:state.processed||state.original}
function stop(){if(state.source){try{state.source.stop()}catch{} state.source.disconnect();state.source=null}state.playing=false;cancelAnimationFrame(state.raf);$("playBtn").textContent="▶"}
function play(){if(!state.original)return;if(state.playing){state.offset=Math.min(state.duration,state.offset+(audioCtx().currentTime-state.startedAt)*Number($("speed").value));stop();return}
  const ctx=audioCtx(); if(ctx.state==="suspended")ctx.resume(); const buf=activeBuffer(); if(state.offset>=state.duration)state.offset=0;
  const src=ctx.createBufferSource();src.buffer=buf;src.playbackRate.value=Number($("speed").value);src.detune.value=Number($("pitch").value)*100;
  const gain=ctx.createGain();gain.gain.value=.96;src.connect(gain).connect(ctx.destination);src.onended=()=>{if(state.playing){state.offset=0;stop();updateProgress()}};src.start(0,state.offset);state.source=src;state.startedAt=ctx.currentTime;state.playing=true;$("playBtn").textContent="Ⅱ";$("playStatus").textContent=state.mode==="original"?"Playing original":"Playing processed preview";tick();}
function tick(){if(!state.playing)return;const elapsed=(audioCtx().currentTime-state.startedAt)*Number($("speed").value);const pos=Math.min(state.duration,state.offset+elapsed);$("currentTime").textContent=fmt(pos);$("seek").value=state.duration?pos/state.duration*1000:0;state.raf=requestAnimationFrame(tick)}
function updateProgress(){$("currentTime").textContent=fmt(state.offset);$("seek").value=state.duration?state.offset/state.duration*1000:0}
function drawWave(buffer){const c=$("waveform"),dpr=window.devicePixelRatio||1,w=c.clientWidth,h=108;c.width=w*dpr;c.height=h*dpr;const g=c.getContext("2d");g.scale(dpr,dpr);g.clearRect(0,0,w,h);const data=buffer.getChannelData(0),step=Math.max(1,Math.floor(data.length/w/2));for(let x=0;x<w;x++){let min=1,max=-1;for(let j=0;j<step*2;j++){const v=data[x*step*2+j]||0;if(v<min)min=v;if(v>max)max=v}const mid=h/2;g.fillStyle=x<w/2?"#657187":"#a78bfa";g.globalAlpha=.8;g.fillRect(x,mid+min*mid*.85,1,Math.max(1,(max-min)*mid*.85))}g.globalAlpha=1}
function cloneBuffer(buf){const ctx=audioCtx();const out=ctx.createBuffer(buf.numberOfChannels,buf.length,buf.sampleRate);for(let c=0;c<buf.numberOfChannels;c++)out.copyToChannel(buf.getChannelData(c),c);return out}
function processAudio(){
 if(!state.original)return;stop();$("playStatus").textContent="Applying your settings…";
 const src=state.original, out=cloneBuffer(src), denoise=$("denoise").checked, denoiseAmt=Number($("noiseAmount").value)/100, enhance=$("enhance").checked, polish=Number($("polish").value)/100;
 for(let ch=0;ch<out.numberOfChannels;ch++){
  const a=out.getChannelData(ch), original=src.getChannelData(ch);let smooth=0,env=0;
  // Adaptive low-level noise suppression: a soft expander with a short envelope, preserving louder voice transients.
  const threshold=.0018+denoiseAmt*.012, floor=1-denoiseAmt*.82, attack=.18, release=.006;
  for(let i=0;i<a.length;i++){
   let x=original[i];
   if(denoise){env += (Math.abs(x)-env)*(Math.abs(x)>env?attack:release);const ratio=Math.max(0,Math.min(1,(env-threshold)/(threshold*2.5)));const gain=floor+(1-floor)*ratio;x*=gain;}
   if(enhance){
    // Presence / rumble shaping using a gentle high-pass-like difference and low-frequency smoothing.
    smooth += (x-smooth)*.035;const high=x-smooth;const presence=1+polish*.42;x=(x-smooth*.16)+high*(presence-1)*.38;
    // Soft saturation and level control emulate a light vocal polish chain.
    x=Math.tanh(x*(1+polish*.65))/(1+polish*.12);
   }
   a[i]=Math.max(-1,Math.min(1,x));
  }
 }
 state.processed=out;drawWave(out);$("playStatus").textContent="Preview ready · local processing";toast("Audio processing updated");
}
async function loadFile(file){
 if(!file)return;if(!/\.(mp3|wav|m4a)$/i.test(file.name)){toast("Please choose an MP3, WAV or M4A file.");return}
 if(file.size>150*1024*1024){toast("File is over 150 MB. Choose a smaller file.");return}
 stop();try{const bytes=await file.arrayBuffer();const decoded=await audioCtx().decodeAudioData(bytes);state.file=file;state.original=decoded;state.duration=decoded.duration;state.offset=0;state.processed=cloneBuffer(decoded);
 $("uploadTitle").textContent=file.name;$("uploadHint").textContent="Audio loaded successfully";$("fileName").textContent=file.name;$("fileMeta").textContent=`${fmt(decoded.duration)} · ${(file.size/1024/1024).toFixed(1)} MB`;$("fileInfo").classList.remove("hidden");$("dropZone").classList.add("hidden");$("durationLabel").textContent=fmt(decoded.duration);$("totalTime").textContent=fmt(decoded.duration);showEditor();drawWave(decoded);processAudio();toast("Voice file loaded");}catch(e){console.error(e);toast("Could not read this audio file in your browser.")}}
function updateLabels(){$("speedVal").textContent=Number($("speed").value).toFixed(2)+"×";$("pitchVal").textContent=(Number($("pitch").value)>0?"+":"")+$("pitch").value+" st";$("noiseVal").textContent=$("noiseAmount").value+"%";$("polishVal").textContent=$("polish").value+"%"}
function renderOffline(){
 const src=activeBuffer(),rate=Number($("speed").value),pitch=Number($("pitch").value);
 // Render speed and pitch into an offline buffer. Browser detune is applied separately from the user speed control.
 const factor=rate*Math.pow(2,pitch/12), length=Math.ceil(src.length/factor);
 const off=new OfflineAudioContext(src.numberOfChannels,length,src.sampleRate);const node=off.createBufferSource();node.buffer=src;node.playbackRate.value=rate;node.detune.value=pitch*100;node.connect(off.destination);node.start();return off.startRendering();
}
function encodeMp3(buffer,bitrate){
 const channels=Math.min(2,buffer.numberOfChannels),encoder=new lamejs.Mp3Encoder(channels,buffer.sampleRate,bitrate),chunk=1152,parts=[];
 const left=buffer.getChannelData(0),right=channels===2?buffer.getChannelData(1):null;
 const to16=a=>{const out=new Int16Array(a.length);for(let i=0;i<a.length;i++){const s=Math.max(-1,Math.min(1,a[i]));out[i]=s<0?s*32768:s*32767}return out};
 const L=to16(left),R=right?to16(right):null;
 for(let i=0;i<L.length;i+=chunk){const l=L.subarray(i,i+chunk),r=R?R.subarray(i,i+chunk):undefined;const data=channels===2?encoder.encodeBuffer(l,r):encoder.encodeBuffer(l);if(data.length)parts.push(new Uint8Array(data))}
 const end=encoder.flush();if(end.length)parts.push(new Uint8Array(end));return new Blob(parts,{type:"audio/mpeg"});
}
async function exportMp3(){
 if(!state.original)return;const btn=$("exportBtn");btn.disabled=true;btn.querySelector("span").textContent="Rendering…";
 try{const rendered=await renderOffline();const blob=encodeMp3(rendered,Number($("bitrate").value));const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=(state.file.name.replace(/\.[^.]+$/,"")||"voice")+"_processed.mp3";a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);toast(`MP3 exported · ${$("bitrate").value} Kbps`)}catch(e){console.error(e);toast("Export failed. Try a shorter audio file.")}finally{btn.disabled=false;btn.querySelector("span").textContent="Export MP3"}}
$("fileInput").addEventListener("change",e=>loadFile(e.target.files[0]));
$("removeFile").addEventListener("click",()=>{stop();state.file=null;state.original=null;state.processed=null;state.offset=0;$("fileInfo").classList.add("hidden");$("dropZone").classList.remove("hidden");$("editor").classList.add("hidden");$("previewSection").classList.add("hidden");$("fileInput").value=""});
const dz=$("dropZone");["dragenter","dragover"].forEach(ev=>dz.addEventListener(ev,e=>{e.preventDefault();dz.classList.add("drag")}));["dragleave","drop"].forEach(ev=>dz.addEventListener(ev,e=>{e.preventDefault();dz.classList.remove("drag")}));dz.addEventListener("drop",e=>loadFile(e.dataTransfer.files[0]));
["speed","pitch","noiseAmount","polish"].forEach(id=>$(id).addEventListener("input",()=>{updateLabels();if(state.original)processAudio()}));
["denoise","enhance"].forEach(id=>$(id).addEventListener("change",()=>{if(state.original)processAudio()}));
document.querySelectorAll(".preset").forEach(b=>b.addEventListener("click",()=>{$("speed").value=b.dataset.speed;$("pitch").value=b.dataset.pitch;updateLabels();if(state.original)processAudio()}));
$("playBtn").addEventListener("click",play);
document.querySelectorAll(".mode").forEach(b=>b.addEventListener("click",()=>{if(state.playing){stop();state.offset=0}state.mode=b.dataset.mode;document.querySelectorAll(".mode").forEach(x=>x.classList.toggle("active",x===b));$("playStatus").textContent=state.mode==="original"?"Original audio selected":"Processed preview selected"}));
$("seek").addEventListener("input",()=>{state.offset=state.duration*Number($("seek").value)/1000;if(state.playing){stop();play()}else updateProgress()});
$("exportBtn").addEventListener("click",exportMp3);
window.addEventListener("resize",()=>{if(state.original)drawWave(activeBuffer())});
updateLabels();