const {app,BrowserWindow,ipcMain,dialog,nativeImage}=require('electron');
const fs=require('fs'),path=require('path'),core=require('./src/core'),builder=require('./src/build');
let zip,roots=[],db;
const history=()=>db||=require('./src/db').open(path.join(app.getPath('userData'),'f2a.db'));
ipcMain.handle('history',()=>history().list());
ipcMain.handle('env',()=>require('./src/env').detect());
ipcMain.handle('catalog',()=>require('./src/catalog'));
ipcMain.handle('open',async()=>{
  const r=await dialog.showOpenDialog({filters:[{name:'ZIP',extensions:['zip']}],properties:['openFile']});
  if(r.canceled)return null;
  zip=core.readZip(r.filePaths[0]);roots=core.findRoots([...zip.keys()]);
  return roots;
});
ipcMain.handle('compat',(_,root)=>require('./src/detect').compatibility(zip,root));
ipcMain.handle('local',(_,root)=>{
  if(process.platform!=='win32')return 'Local installer builds need Windows';
  try{builder.inspect(zip,root);return ''}catch(e){return e.message}
});
ipcMain.handle('logos',(_,root)=>{
  if(!zip||!roots.some(r=>r.dir===root))throw Error('Unknown project root');
  return core.findLogos([...zip.keys()],root,roots).map(name=>{
    const img=nativeImage.createFromBuffer(zip.get(name)()),s=img.getSize();
    return {name,valid:!img.isEmpty(),...s,preview:img.isEmpty()?'':img.resize({width:128}).toDataURL()};
  });
});
function icoOf(name){
  if(!zip||!zip.has(name)||!/(^|\/)logo\.png$/i.test(name))throw Error('Unknown logo');
  const img=nativeImage.createFromBuffer(zip.get(name)()),{width:w,height:h}=img.getSize();
  require('./src/png').checkPng(zip.get(name)(),256);
  if(img.isEmpty()||w!==h||w<256)throw Error('logo.png must be a square PNG, at least 256 px');
  return core.makeIco([16,24,32,48,64,128,256].map(size=>({size,png:img.resize({width:size,height:size,quality:'best'}).toPNG()})));
}
let busy=false;
ipcMain.handle('build',async(e,root,logo)=>{
  if(busy)throw Error('A build is already running');
  if(process.platform!=='win32')throw Error('Installer builds need Windows');
  if(!roots.some(r=>r.dir===root)||!core.findLogos([...zip.keys()],root,roots).includes(logo))throw Error('Select a project and its logo');
  busy=true;
  try{
    const current=zip,ico=icoOf(logo);builder.inspect(current,root);
    const ok=await dialog.showMessageBox({type:'warning',buttons:['Cancel','Install and build'],defaultId:0,cancelId:0,
      message:'Run this project\'s code on your computer?',detail:'npm will download dependencies and run their scripts and the project\'s build script with your user permissions. There is no sandbox. Continue only if you trust this project.'});
    if(ok.response!==1)return null;
    const work=fs.mkdtempSync(path.join(app.getPath('userData'),'build-'));
    const row={project:builder.inspect(current,root).name,root,logo,started:new Date().toISOString()};
    try{
      const exe=await builder.build({zip:current,root,ico,work,log:t=>e.sender.send('log',t)});
      history().add({...row,status:'success',artifact:exe});return exe;
    }catch(err){history().add({...row,status:'failed',error:err.message});throw err}
  }finally{busy=false}
});
ipcMain.handle('ico',async(_,name)=>{
  const ico=icoOf(name),r=await dialog.showSaveDialog({defaultPath:'app.ico'});
  if(r.canceled)return null;
  fs.writeFileSync(r.filePath,ico);return r.filePath;
});
// The window only ever shows the bundled index.html: block popups and navigation away from it.
app.on('web-contents-created',(_,wc)=>{
  wc.setWindowOpenHandler(()=>({action:'deny'}));
  wc.on('will-navigate',e=>e.preventDefault());
});
app.whenReady().then(()=>new BrowserWindow({width:900,height:650,title:'F2A',icon:path.join(__dirname,'assets/logo.png'),autoHideMenuBar:true,
  webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true}}).loadFile('index.html'));
app.on('window-all-closed',()=>app.quit());
