const {app,BrowserWindow,protocol,net,screen,Menu,ipcMain,shell,dialog,session}=require('electron');const path=require('node:path');const {pathToFileURL}=require('node:url');
if(process.env.AXIOM_SMOKE_USER_DATA&&path.isAbsolute(process.env.AXIOM_SMOKE_USER_DATA))app.setPath('userData',process.env.AXIOM_SMOKE_USER_DATA);
protocol.registerSchemesAsPrivileged([{scheme:'presenter',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true}}]);let main,output;const {checkRelease}=require('./updates.cjs');let pendingUpdate=null,updatePromise=null,workspace,nativeUpdater;const isEventsCandidate=require('./package.json').eventsCandidate===true;const getNativeUpdater=()=>!isEventsCandidate&&process.platform==='win32'?(nativeUpdater||(nativeUpdater=require('./native-updater.cjs').createNativeUpdater(require('./app/updater-runtime.cjs').autoUpdater,app.getVersion()))):null;const getWorkspace=()=>workspace||(workspace=require('./workspace.cjs').createWorkspaceStore(app.getPath('userData')));
const appInfo=()=>{let info={};try{info=require('./app/build-info.json');}catch{}return {version:app.getVersion(),commit:info.commit||'',platform:process.platform,arch:process.arch};};
function trusted(event){return event.sender===main?.webContents&&event.senderFrame?.url.startsWith('presenter://app/');}
ipcMain.handle('app-info',event=>{if(!trusted(event))throw Error('Not allowed');return appInfo();});
ipcMain.handle('check-updates',async event=>{if(!trusted(event))throw Error('Not allowed');if(isEventsCandidate)return {available:false,currentVersion:app.getVersion()};if(getNativeUpdater())return getNativeUpdater().check();if(updatePromise)return updatePromise;updatePromise=(async()=>{const result=await checkRelease({currentVersion:app.getVersion(),platform:process.platform,arch:process.arch,fetch:net.fetch});pendingUpdate=result.available?result:null;return result;})();try{return await updatePromise;}finally{updatePromise=null;}});
ipcMain.handle('open-update',async event=>{if(!trusted(event))throw Error('Not allowed');if(getNativeUpdater())return getNativeUpdater().download();if(!pendingUpdate)throw Error('Check for an update first');await shell.openExternal(pendingUpdate.url);return true;});
ipcMain.handle('update-state',event=>{if(!trusted(event))throw Error('Not allowed');return getNativeUpdater()?.snapshot()||null;});
ipcMain.handle('install-update',async event=>{if(!trusted(event)||!getNativeUpdater())throw Error('In-app installation is available on Windows.');if(output&&!output.isDestroyed()){const result=await dialog.showMessageBox(main,{type:'question',message:'Close live output and update Axiom?',detail:'Axiom will save your workspace, install the update and restart.',buttons:['Update and restart','Cancel'],defaultId:1,cancelId:1});if(result.response!==0)return false;}return getNativeUpdater().install();});
ipcMain.handle('workspace-load',event=>{if(!trusted(event))throw Error('Not allowed');return getWorkspace().load();});
ipcMain.handle('workspace-save',(event,data,revision)=>{if(!trusted(event))throw Error('Not allowed');return getWorkspace().save(data,revision);});
ipcMain.handle('workspace-recover',event=>{if(!trusted(event))throw Error('Not allowed');return getWorkspace().recover();});

const recording=require('./recordings.cjs').createRecorder();
ipcMain.handle('recording-start',async(event,name)=>{if(!trusted(event))throw Error('Not allowed');if(recording.active())throw Error('Stop and save the current recording first');const result=await dialog.showSaveDialog(main,{title:'Save service recording',defaultPath:path.join(app.getPath('videos'),path.basename(String(name||'Axiom-service.webm'))),filters:[{name:'WebM recording',extensions:['webm']}]});return result.canceled?null:recording.start(result.filePath);});
ipcMain.handle('recording-write',(event,id,sequence,bytes)=>{if(!trusted(event))throw Error('Not allowed');return recording.write(id,sequence,bytes);});
ipcMain.handle('recording-finish',(event,id)=>{if(!trusted(event))throw Error('Not allowed');return recording.finish(id);});
ipcMain.handle('recording-abort',(event,id)=>{if(!trusted(event))throw Error('Not allowed');return recording.abort(id);});
const streaming=require('./streaming.cjs').createStreaming();let programCaptureUntil=0;
const encoderFile=()=>path.join(app.getPath('userData'),'encoder.json');
function encoderPath(){try{return JSON.parse(require('node:fs').readFileSync(encoderFile(),'utf8')).path||'';}catch{return '';}}
ipcMain.handle('streaming-setup',async event=>{if(!trusted(event))throw Error('Not allowed');const result=await dialog.showOpenDialog(main,{title:'Choose installed FFmpeg encoder',properties:['openFile'],...(process.platform==='win32'?{filters:[{name:'FFmpeg executable',extensions:['exe']}]}:{})});if(result.canceled)return null;const file=result.filePaths[0];if(!/^ffmpeg(?:\.exe)?$/i.test(path.basename(file)))throw Error('Choose the FFmpeg executable');require('node:fs').writeFileSync(encoderFile(),JSON.stringify({path:file}));return {ready:true,name:path.basename(file)};});
ipcMain.handle('streaming-info',event=>{if(!trusted(event))throw Error('Not allowed');const file=encoderPath();return {ready:!!file&&require('node:fs').existsSync(file),name:file?path.basename(file):'',...streaming.status()};});
ipcMain.handle('streaming-start',(event,server,key,profile)=>{if(!trusted(event))throw Error('Not allowed');return streaming.start(encoderPath(),server,key,profile);});
ipcMain.handle('streaming-write',(event,id,sequence,bytes)=>{if(!trusted(event))throw Error('Not allowed');return streaming.write(id,sequence,bytes);});
ipcMain.handle('streaming-stop',(event,id)=>{if(!trusted(event))throw Error('Not allowed');return streaming.stop(id);});
ipcMain.handle('broadcast-help',async(event,name)=>{if(!trusted(event))throw Error('Not allowed');const urls={youtube:'https://studio.youtube.com/',facebook:'https://www.facebook.com/live/producer/',instagram:'https://www.instagram.com/',twitch:'https://dashboard.twitch.tv/',encoder:'https://ffmpeg.org/download.html'};if(!urls[name])throw Error('Unknown destination');await shell.openExternal(urls[name]);});
ipcMain.handle('prepare-program-capture',async event=>{if(!trusted(event))throw Error('Not allowed');if(hasEventOutput())throw Error('Close Events displays before opening church output.');if(!output||output.isDestroyed()){output=new BrowserWindow({width:1280,height:720,backgroundColor:'#000',autoHideMenuBar:true,show:false,webPreferences:settings()});lock(output);output.on('closed',()=>output=null);await output.loadURL('presenter://app/output.html');output.showInactive();}programCaptureUntil=Date.now()+30000;if(output.isMinimized())output.restore();output.showInactive();main.focus();return true;});
ipcMain.handle('media-import',(event,source)=>{if(!trusted(event)&&!eventOperator(event))throw Error('Not allowed');return require('./media-store.cjs').createMediaStore(app.getPath('userData')).importFile(source);});

let eventsWindow=null;
const eventOutputs=new Map();
const eventsUrl='presenter://app/events.html';
const eventOperator=event=>event.sender===eventsWindow?.webContents&&event.senderFrame?.url===eventsUrl&&event.senderFrame.parent===null;
const hasEventOutput=()=>[...eventOutputs.values()].some(x=>!x.win.isDestroyed());
function secureEventsWindow(win){
 win.webContents.on('will-navigate',event=>event.preventDefault());
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
}
ipcMain.handle('events-open',async event=>{
 if(!trusted(event))throw Error('Not allowed');
 if(eventsWindow&&!eventsWindow.isDestroyed()){if(eventsWindow.isMinimized())eventsWindow.restore();eventsWindow.focus();return true;}
 const win=new BrowserWindow({width:1440,height:900,minWidth:880,minHeight:620,backgroundColor:'#101016',title:'Axiom Events',show:false,autoHideMenuBar:true,webPreferences:{...settings(),backgroundThrottling:false}});
 eventsWindow=win;secureEventsWindow(win);
 win.on('closed',()=>{if(eventsWindow===win){eventsWindow=null;for(const {win:out} of eventOutputs.values())if(!out.isDestroyed())out.close();eventOutputs.clear();}});
 try{await win.loadURL(eventsUrl);win.show();return true;}catch(e){if(!win.isDestroyed())win.destroy();throw e;}
});
ipcMain.handle('events-displays',event=>{
 if(!eventOperator(event))throw Error('Not allowed');
 const primary=screen.getPrimaryDisplay().id;
 return screen.getAllDisplays().map((d,i)=>({id:d.id,primary:d.id===primary,label:d.label||'Display '+(i+1)}));
});
ipcMain.handle('events-save-slide',async(event,base64)=>{
 if(!eventOperator(event)||typeof base64!=='string'||base64.length>12*1024*1024)throw Error('Invalid slide image.');
 const bytes=Buffer.from(base64,'base64');
 if(bytes.length<32||!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Error('Invalid slide image.');
 const fs=require('node:fs/promises'),folder=path.join(app.getPath('userData'),'media'),name=require('node:crypto').randomUUID()+'.png';
 await fs.mkdir(folder,{recursive:true});await fs.writeFile(path.join(folder,name),bytes,{flag:'wx'});
 return {src:'presenter://app/local-media/'+name,type:'image/png',size:bytes.length};
});
ipcMain.handle('events-media-check',async (event,list)=>{
 if(!eventOperator(event)||!Array.isArray(list)||list.length>200)throw Error('Not allowed');
 const fs=require('node:fs/promises'),store=require('./media-store.cjs').createMediaStore(app.getPath('userData'));
 return Promise.all(list.map(async item=>{try{const m=/^presenter:\/\/app\/local-media\/([^/?#]+)$/.exec(item);return !!m&&(await fs.stat(store.resolve(m[1]))).isFile();}catch{return false;}}));
});
ipcMain.handle('events-output',async (event,role,token,displayId)=>{
 if(!eventOperator(event)||!['audience','speaker'].includes(role)||typeof token!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(token))throw Error('Not allowed');
 if(output&&!output.isDestroyed())throw Error('Close the church output window before opening an Events display.');
 const other=eventOutputs.get(role==='audience'?'speaker':'audience');
 const id=displayId==='windowed'?null:Number(displayId), display=id===null?null:screen.getAllDisplays().find(d=>d.id===id);
 if(id!==null&&!display)throw Error('That display is no longer connected. Refresh displays and try again.');
 if(id!==null&&other?.displayId===id&&!other.win.isDestroyed())throw Error('Choose a different display for the audience and speaker.');
 const existing=eventOutputs.get(role);
 if(existing&&!existing.win.isDestroyed()){
  if(existing.displayId===id){if(existing.win.isMinimized())existing.win.restore();existing.win.focus();return true;}
  existing.win.destroy();
 }
 const win=new BrowserWindow({width:960,height:560,backgroundColor:'#050507',title:role==='audience'?'Axiom Events · Audience':'Axiom Events · Speaker',show:false,autoHideMenuBar:true,webPreferences:{...settings(),preload:undefined,backgroundThrottling:false},...(display?display.bounds:{})});
 eventOutputs.set(role,{win,displayId:id});secureEventsWindow(win);
 win.on('closed',()=>{if(eventOutputs.get(role)?.win===win)eventOutputs.delete(role);});
 win.webContents.on('before-input-event',(e,input)=>{if(input.type==='keyDown'&&input.key==='Escape'&&win.isFullScreen()){win.setFullScreen(false);e.preventDefault();}});
 try{await win.loadURL(eventsUrl+'?view='+role+'&session='+token);if(display){if(!screen.getAllDisplays().some(d=>d.id===id))throw Error('That display was disconnected.');win.setFullScreen(true);}win.showInactive();return true;}catch(e){if(!win.isDestroyed())win.destroy();throw e;}
});

const settings=()=>({preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true,autoplayPolicy:'no-user-gesture-required'});
function lock(win){win.webContents.on('will-navigate',(event,url)=>{if(!url.startsWith('presenter://app/'))event.preventDefault();});win.webContents.setWindowOpenHandler(({url})=>{if(hasEventOutput()||url!=='presenter://app/output.html')return {action:'deny'};const primary=screen.getPrimaryDisplay(),display=screen.getAllDisplays().find(d=>d.id!==primary.id),options={width:1280,height:720,backgroundColor:'#000',autoHideMenuBar:true,webPreferences:settings()};if(display)Object.assign(options,{...display.bounds,fullscreen:true});return {action:'allow',overrideBrowserWindowOptions:options};});win.webContents.on('did-create-window',child=>{output=child;lock(child);child.on('closed',()=>{if(output===child)output=null;});});}
app.whenReady().then(()=>{screen.on('display-removed',(_event,display)=>{for(const item of eventOutputs.values())if(item.displayId===display.id&&!item.win.isDestroyed())item.win.destroy();});session.defaultSession.setDisplayMediaRequestHandler(async(request,callback)=>{try{const frame=main?.webContents.mainFrame;if(!frame||request.frame?.processId!==frame.processId||request.frame?.routingId!==frame.routingId||programCaptureUntil<Date.now()||!output||output.isDestroyed())return callback({});programCaptureUntil=0;callback({video:output.webContents.mainFrame,...(request.audioRequested?{audio:output.webContents.mainFrame,enableLocalEcho:true}:{})});}catch{callback({});}});const root=path.resolve(__dirname,'app');protocol.handle('presenter',request=>{try{const url=new URL(request.url);if(url.hostname!=='app')return new Response('Not found',{status:404});if(url.pathname.startsWith('/local-media/')){const filename=require('./media-store.cjs').createMediaStore(app.getPath('userData')).resolve(decodeURIComponent(url.pathname.slice('/local-media/'.length)));return net.fetch(pathToFileURL(filename).href,{headers:request.headers});}if(url.pathname.startsWith('/api/'))return require('./cloud-proxy.cjs').forward(request,net.fetch).catch(()=>new Response(JSON.stringify({error:'Unable to connect to your church. Check your internet connection.'}),{status:503,headers:{'Content-Type':'application/json'}}));const filename=path.resolve(root,'.'+decodeURIComponent(url.pathname));if(filename!==root&&!filename.startsWith(root+path.sep))return new Response('Not found',{status:404});return net.fetch(pathToFileURL(filename).href);}catch{return new Response('Not found',{status:404});}});Menu.setApplicationMenu(null);main=new BrowserWindow({width:1520,height:1020,minWidth:900,minHeight:650,backgroundColor:'#f6f7f3',title:'Axiom',webPreferences:settings()});const [outerWidth,outerHeight]=main.getSize(),[contentWidth,contentHeight]=main.getContentSize();main.setMinimumSize(900+outerWidth-contentWidth,650+outerHeight-contentHeight);main.on('close',event=>{if(recording.active()||streaming.active()){event.preventDefault();dialog.showMessageBox(main,{type:'info',message:'Stop and save recordings or broadcasts before closing Axiom.',buttons:['Return to recording']});}});lock(main);main.loadURL('presenter://app/index.html');main.on('closed',()=>app.quit());});
ipcMain.on('output-fullscreen',(event,mode)=>{if(event.sender!==output?.webContents)return;output.setFullScreen(mode==='toggle'?!output.isFullScreen():false);});app.on('window-all-closed',()=>app.quit());
