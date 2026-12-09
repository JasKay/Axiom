/* Streaming local recordings: desktop IPC or File System Access, never cloud storage. */
(()=>{'use strict';if(window.AxiomDemo||document.body.classList.contains('output-body'))return;
let setup,recorder,capture,tracks=[],sink,queue=Promise.resolve(),sequence=0,failure,started,timer,usesCamera=false,stopping=false;
const make=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;},active=()=>recorder&&recorder.state!=='inactive';
async function allowed(){const church=window.AxiomProContext?.church;if(!church||window.AxiomProMode?.mode==='standalone')throw Error('Connect a paid Church Workspace to record a service.');const data=await window.AxiomBilling?.status(true);if(!data?.access)throw Error('Service recording requires an active Church Workspace subscription.');}
function status(){const elapsed=Math.floor((Date.now()-started)/1000),label='Recording '+String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(elapsed%60).padStart(2,'0')+' · Stop & save';let b=document.getElementById('recording-status');if(!b){b=make('button');b.id='recording-status';b.type='button';b.className='recording-status';b.onclick=stop;document.querySelector('.studio-statusbar')?.prepend(b);}b.textContent=label;window.dispatchEvent(new Event('axiom-recording-change'));}
async function writer(){const filename='Axiom-service-'+new Date().toISOString().replace(/[:.]/g,'-')+'.webm';if(window.desktopShell?.recordingStart){const value=await desktopShell.recordingStart(filename);if(!value)return null;return {write:bytes=>desktopShell.recordingWrite(value.id,sequence++,bytes),finish:()=>desktopShell.recordingFinish(value.id),abort:()=>desktopShell.recordingAbort(value.id)};}
 if(!window.showSaveFilePicker)throw Error('Direct recording to disk needs the Axiom desktop app or a browser with Save File support.');let handle;try{handle=await showSaveFilePicker({suggestedName:filename,types:[{description:'WebM recording',accept:{'video/webm':['.webm']}}]});}catch(e){if(e.name==='AbortError')return null;throw e;}const file=await handle.createWritable();return {write:bytes=>file.write(bytes),finish:async()=>{await file.close();return {name:handle.name};},abort:()=>file.abort()};}
async function begin(source,input,computerAudio=false){const withCamera=source==='camera',withVideo=source!=='audio';await allowed();if(active())throw Error('A recording is already running');if(!window.MediaRecorder)throw Error('Recording is unavailable in this browser');if(withCamera&&!window.AxiomCamera?.stream())throw Error('Start Camera in Program first.');sequence=0;failure=null;stopping=false;sink=await writer();if(!sink)return false;
 try{capture=await AxiomCapture.acquire(source,input,{computerAudio});tracks=[...capture.stream.getTracks()];usesCamera=withCamera;const media=capture.stream,mime=(withVideo?['video/webm;codecs=vp8,opus','video/webm']:['audio/webm;codecs=opus','audio/webm']).find(x=>MediaRecorder.isTypeSupported(x));if(!mime)throw Error('WebM recording is not supported on this device');recorder=new MediaRecorder(media,{mimeType:mime,...(withVideo?{videoBitsPerSecond:5000000}:{}),audioBitsPerSecond:128000});queue=Promise.resolve();
 recorder.ondataavailable=e=>{if(!e.data.size)return;queue=queue.then(async()=>{const bytes=new Uint8Array(await e.data.arrayBuffer());await sink.write(bytes);}).catch(e=>{failure=e;stop();});};recorder.onerror=e=>{failure=e.error||Error('Recording interrupted');stop();};recorder.onstop=finish;tracks.forEach(t=>t.addEventListener('ended',()=>stop(),{once:true}));recorder.start(1000);started=Date.now();status();timer=setInterval(status,1000);return true;
 }catch(e){tracks.forEach(t=>t.stop());tracks=[];capture?.release();capture=null;await sink.abort();sink=null;throw e;}}
async function finish(){clearInterval(timer);await queue;tracks.forEach(t=>t.stop());tracks=[];capture?.release();capture=null;try{if(failure){await sink?.abort();throw failure;}const saved=await sink.finish();notice('Recording saved to your computer: '+saved.name);}catch(e){notice('Recording could not finish: '+e.message+'. Any partial desktop recording remains beside your selected file.');}finally{sink=null;recorder=null;stopping=false;document.getElementById('recording-status')?.remove();window.dispatchEvent(new Event('axiom-recording-change'));}}
function stop(){if(!recorder||stopping)return;stopping=true;if(recorder.state!=='inactive')recorder.stop();}
async function open(host){
 if(active()){stop();return;}
 if(stopping||sink)return;
 const inline=host instanceof HTMLElement;
 if(setup?.node.isConnected){
  if(!inline||setup.node.parentNode===host){setup.node.querySelector('#record-source').focus();return;}
  setup.close();
 }
 const d=make(inline?'section':'dialog');d.className=inline?'next-record-form':'camera-dialog';d.setAttribute('aria-labelledby','record-title');
 d.innerHTML='<div class="tour-header"><h2 id="record-title">Record service</h2><button type="button" class="icon-btn" aria-label="Close recording">×</button></div><label>Source<select id="record-source"><option value="program">Program video</option><option value="camera">Camera video</option><option value="audio">Audio only</option></select></label><label>Microphone or mixer<select id="record-input"><option value="">System default input</option></select></label><label id="record-computer-audio" hidden><span><input type="checkbox" id="record-sound" checked> Include Program audio</span></label><p id="record-feedback" role="status"></p><div class="camera-actions"><button type="button" class="button dark" id="record-start" disabled>Choose file &amp; start recording</button></div>';
 const get=id=>d.querySelector('#'+id),feedback=get('record-feedback'),source=get('record-source'),start=get('record-start');
 const dispose=()=>{d.remove();if(setup?.node===d)setup=null;};
 const close=()=>inline?dispose():d.close();
 setup={node:d,close};(inline?host:document.body).append(d);d.querySelector('.icon-btn').onclick=close;
 if(!inline){d.addEventListener('close',dispose,{once:true});d.showModal();}
 else source.focus();
 const showAudio=()=>{get('record-computer-audio').hidden=source.value!=='program';};source.onchange=showAudio;
 try{await allowed();const devices=await navigator.mediaDevices.enumerateDevices();if(!d.isConnected)return;get('record-input').append(new Option('No microphone / mixer','none'),...devices.filter(x=>x.kind==='audioinput').map((x,i)=>new Option(x.label||'Audio input '+(i+1),x.deviceId)));showAudio();start.disabled=false;}
 catch(e){feedback.textContent=e.message;}
 start.onclick=async()=>{start.disabled=true;feedback.textContent='';try{if(await begin(source.value,get('record-input').value,get('record-sound').checked))close();}catch(e){feedback.textContent=e.name==='NotAllowedError'?'Microphone access was denied. Allow it in your system privacy settings.':e.message;}finally{if(d.isConnected)start.disabled=false;}};
}
window.addEventListener('beforeunload',e=>{if(active()||sink){e.preventDefault();e.returnValue='Stop and save your recording before closing Axiom.';}});window.addEventListener('axiom-camera-stop',()=>{if(usesCamera)stop();});window.AxiomRecorder={open,stop,active};
})();
