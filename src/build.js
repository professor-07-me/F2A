const fs=require('fs'),path=require('path'),cp=require('child_process');
function run(args,cwd,log){
  const win=process.platform==='win32';
  return new Promise((res,rej)=>{
    // Arguments are constants from this file, never project data.
    const c=cp.spawn(win?'cmd.exe':args[0],win?['/d','/s','/c',...args]:args.slice(1),{cwd,env:process.env});
    c.stdout.on('data',d=>log(String(d)));c.stderr.on('data',d=>log(String(d)));
    c.on('error',rej);c.on('close',n=>n?rej(Error(`${args.join(' ')} failed (exit ${n})`)):res());
  });
}
function inspect(zip,root){
  const pre=root==='.'?'':root+'/';
  if(!zip.has(pre+'package.json'))throw Error('No package.json in this root');
  const pkg=JSON.parse(zip.get(pre+'package.json')()),dep={...pkg.dependencies,...pkg.devDependencies};
  if(!dep.react||!dep.vite||!pkg.scripts?.build)throw Error('Needs react, vite and a "build" script');
  if(zip.has(pre+'pnpm-lock.yaml')||zip.has(pre+'yarn.lock'))throw Error('Only npm projects can be built in this version');
  if(Object.values(dep).some(v=>String(v).startsWith('workspace:')))throw Error('Workspace dependencies are not supported yet');
  const name=String(pkg.name||'app').replace(/[^a-z0-9 _-]/gi,'-').replace(/^-+/,'')||'app';
  const version=/^\d+\.\d+\.\d+$/.test(pkg.version)?pkg.version:'1.0.0';
  return {pre,name,version,lock:zip.has(pre+'package-lock.json')};
}
async function build({zip,root,ico,work,log,exec=run}){
  const info=inspect(zip,root),src=path.join(work,'source'),shell=path.join(work,'desktop');
  for(const [n,get] of zip){
    if(!n.startsWith(info.pre)||/(^|\/)(node_modules|dist|\.git)\//.test(n))continue;
    const dest=path.join(src,n.slice(info.pre.length));
    fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,get(),{flag:'wx'});
  }
  await exec(['npm',info.lock?'ci':'install','--include=dev'],src,log);
  await exec(['npm','run','build','--','--base=./'],src,log);
  if(!fs.existsSync(path.join(src,'dist','index.html')))throw Error('Build produced no dist/index.html');
  fs.cpSync(path.join(src,'dist'),path.join(shell,'web'),{recursive:true});
  fs.writeFileSync(path.join(shell,'icon.ico'),ico);
  fs.writeFileSync(path.join(shell,'main.js'),"const {app,BrowserWindow}=require('electron');\napp.whenReady().then(()=>new BrowserWindow({width:1100,height:750,autoHideMenuBar:true,webPreferences:{sandbox:true}}).loadFile('web/index.html'));\napp.on('window-all-closed',()=>app.quit());\n");
  fs.writeFileSync(path.join(shell,'package.json'),JSON.stringify({name:info.name.toLowerCase().replace(/ /g,'-'),productName:info.name,version:info.version,main:'main.js',
    devDependencies:{electron:'45.8.2','electron-builder':'26.18.0'},
    build:{appId:'local.f2a.app',files:['main.js','web/**'],directories:{output:'out'},win:{target:'nsis',icon:'icon.ico'},nsis:{artifactName:'Setup.exe'}}}));
  await exec(['npm','install'],shell,log);
  await exec(['npx','electron-builder','--win','--x64','--publish','never'],shell,log);
  const exe=path.join(shell,'out','Setup.exe');
  if(!fs.existsSync(exe)||fs.readFileSync(exe).subarray(0,2).toString()!=='MZ')throw Error('No valid installer was produced');
  return exe;
}
module.exports={inspect,build};
