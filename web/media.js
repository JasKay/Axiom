(function(root){
const extensions={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',bmp:'image/bmp',avif:'image/avif',svg:'image/svg+xml',mp4:'video/mp4',m4v:'video/mp4',webm:'video/webm',ogv:'video/ogg',mov:'video/quicktime'};
function type(file){const declared=typeof file?.type==='string'?file.type.toLowerCase():'';return extensions[String(file?.name||'').split('.').pop().toLowerCase()]||(/^(image|video)\//.test(declared)?declared:'');}
// Set the start only on a new program video. A layer redraw can retain a
// video whose initial metadata and seek are still pending.
function playFromCue(video, cue, play) {
 if(!Number.isFinite(cue)||cue<=0)return play(video);
 const start=()=>{
  if(!video.isConnected)return;
  if(Number.isFinite(video.duration)&&video.duration>0)
   video.currentTime=Math.min(cue, Math.max(0,video.duration-.05));
  play(video);
 };
 if(video.readyState>=1)start();
 else video.addEventListener('loadedmetadata',start,{once:true});
}
const api={type,playFromCue};if(typeof module!=='undefined')module.exports=api;else root.MediaFiles=api;
})(globalThis);
