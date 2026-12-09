function report(message){channel.postMessage({type:'playback-status',message});}
function playVideo(video){video.play().then(()=>{if(!video.isConnected)return;document.getElementById('enable-video')?.remove();report('Video playing');}).catch(error=>{if(!video.isConnected)return;if(error.name!=='NotAllowedError'){report('Video could not play. Try MP4 (H.264/AAC) or WebM.');return;}video.controls=true;report('Click Play on the live screen to enable video and sound.');if(!document.getElementById('enable-video')){const button=document.createElement('button');button.id='enable-video';button.className='enable-video';button.textContent='▶ Play video with sound';button.onclick=()=>playVideo(video);document.body.append(button);}});}
const container=document.getElementById('screen');const channel=new BroadcastChannel(window.AxiomDemo?.channel||'church-presenter-v2');let state={slide:null,black:true},muted=false,loop=false,ready=false;
function draw(s){
 const old=container.querySelector('video'),same=state.revision===s.revision;
 state=s;renderSlide(container,s.slide,s.black,true,s.clearText,same,s);
 const video=container.querySelector('video');
 if(!video){document.getElementById('enable-video')?.remove();return;}
 video.muted=muted||!!state.clearAudio;video.loop=loop;
 video.onerror=()=>report('This video format could not play. Try MP4 (H.264/AAC).');
 if(video!==old){
  document.getElementById('enable-video')?.remove();
  MediaFiles.playFromCue(video,s.videoStart,playVideo);
 }
}
function playback(action){if(action==='mute-on'||action==='mute-off')muted=action==='mute-on';if(action==='loop-on'||action==='loop-off')loop=action==='loop-on';const video=container.querySelector('video');if(!video)return;video.muted=muted||!!state.clearAudio;video.loop=loop;if(action==='pause')video.pause();if(action==='restart')video.currentTime=0;if(action==='play'||action==='restart')playVideo(video);}
channel.onmessage=e=>{if(e.data.type==='state'){muted=!!e.data.muted;loop=!!e.data.loop;draw(e.data.state);}if(e.data.type==='playback')playback(e.data.action);};channel.postMessage({type:'ready'});
window.addEventListener('keydown',e=>{if(window.desktopShell){if(e.key==='Escape')desktopShell.fullscreen('exit');if(e.key.toLowerCase()==='f')desktopShell.fullscreen('toggle');return;}if(e.key.toLowerCase()==='f'){if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen().catch(()=>{});}});
