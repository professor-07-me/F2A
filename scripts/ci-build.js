// Usage: node scripts/ci-build.js <windows|linux|macos|android> <project dir or .zip>
// Runs the project's own code. Only build projects you trust.
const fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process');
const {checkPng}=require('../src/png');
const V=require('./verify');
const core=require('../src/core'),D=require('../src/detect');
const SECRETS=['ANDROID_KEYSTORE_BASE64','ANDROID_KEYSTORE_PASSWORD','ANDROID_KEY_ALIAS','ANDROID_KEY_PASSWORD'];
const EB=['--yes','electron-builder@26.18.0'];
const STALE=/(^|\/)(node_modules|\.git|\.gradle|dist|out|release|artifacts)\/|(^|\/)build\/(.*\/)?(outputs|intermediates)\//;
function load(src){
  if(src.endsWith('.zip'))return new Map([...core.readZip(src)].filter(([n])=>!STALE.test(n)));
  const z=new Map(),walk=d=>{for(const e of fs.readdirSync(path.join(src,d),{withFileTypes:true})){
    const r=d?d+'/'+e.name:e.name;
    if(STALE.test(e.isDirectory()?r+'/':r))continue;
    if(e.isDirectory())walk(r);else if(e.isFile())z.set(r,()=>fs.readFileSync(path.join(src,r)));
  }};walk('');return z;
}
function validate(file){
  const b=fs.readFileSync(file),e=path.extname(file).toLowerCase();
  if(!b.length)throw Error('Empty output: '+file);
  const good={'.exe':()=>b.toString('latin1',0,2)==='MZ','.appimage':()=>b.toString('latin1',1,4)==='ELF','.deb':()=>b.toString('latin1',0,7)==='!<arch>',
    '.dmg':()=>b.toString('latin1',b.length-512,b.length-508)==='koly','.zip':zip,'.apk':()=>has('AndroidManifest.xml'),'.aab':()=>has('BundleConfig.pb')&&has('base/manifest/AndroidManifest.xml')};
  function has(n){return core.readZip(file).has(n)}
  function zip(){return b.toString('latin1',0,2)==='PK'}
  if(!good[e]?.())throw Error('Invalid output: '+file);
}
function desktopArgs(platform,icon,out,arch){
  if(platform==='macos'&&!['x64','arm64'].includes(arch))throw Error('macOS needs one architecture: x64 or arm64');
  const target={windows:['--win','nsis','--x64'],linux:['--linux','AppImage','deb','--x64'],macos:['--mac','dmg','zip','--'+arch]}[platform];
  if(!target)throw Error('Unknown platform: '+platform);
  return [...target,'--publish','never',`-c.directories.output=${out}`,`-c.icon=${icon}`,'-c.linux.maintainer=F2A <noreply@example.com>','-c.mac.identity=-',
    '-c.artifactName=${productName}-${version}-${arch}.${ext}'];
}
function run(cmd,args,cwd,log){
  log(`> ${cmd} ${args.join(' ')}\n`);
  // npm/npx/flutter are .cmd files on Windows and need a shell; arguments are quoted.
  const win=process.platform==='win32';
  const r=cp.spawnSync(cmd,win?args.map(a=>`"${a}"`):args,{cwd,shell:win,encoding:'utf8',maxBuffer:1<<28});
  log((r.stdout||'')+(r.stderr||''));
  if(r.status!==0)throw Error(`${cmd} failed (exit ${r.status??r.error?.code})`);
}
const files=d=>fs.existsSync(d)?fs.readdirSync(d,{recursive:true}).map(f=>path.join(d,f)).filter(f=>fs.statSync(f).isFile()):[];
function main(platform,source,arch){
  const secrets={};for(const k of SECRETS){secrets[k]=process.env[k];delete process.env[k]} // not visible to project code
  fs.mkdirSync('logs',{recursive:true});fs.rmSync('artifacts',{recursive:true,force:true});fs.mkdirSync('artifacts');
  const log=t=>{t=V.redact(t,secrets);process.stdout.write(t);fs.appendFileSync(`logs/build-${platform}.log`,t)};
  try{
    const z=load(source),{dir,type}=D.findProject(z),pre=dir==='.'?'':dir+'/';
    const c=D.compatibility(z,dir).find(x=>x.platform===platform);
    if(!c||c.status!=='Supported')throw Error(`${platform}: ${c?c.status+' - '+c.reason:'unknown platform'}`);
    const roots=core.findRoots([...z.keys()]);if(!roots.some(r=>r.dir===dir))roots.push({dir});
    const logo=core.findLogos([...z.keys()],dir,roots)[0];
    if(!logo)throw Error('logo.png is missing from the project');
    const png=z.get(logo)();checkPng(png);
    const work=fs.mkdtempSync(path.join(os.tmpdir(),'f2a-')),app=path.join(work,'app');
    for(const [n,get] of z){if(!n.startsWith(pre))continue;const d=path.join(app,n.slice(pre.length));fs.mkdirSync(path.dirname(d),{recursive:true});fs.writeFileSync(d,get())}
    const icon=path.join(work,'logo.png');fs.writeFileSync(icon,png);
    const sh=(cmd,a,cwd=app)=>run(cmd,a,cwd,log);
    const npm=()=>sh('npm',[fs.existsSync(path.join(app,'package-lock.json'))?'ci':'install','--include=dev']);
    let made;
    const ico=path.join(work,'icon.ico');if(platform==='windows')V.makeIco(icon,ico);
    if(platform!=='android'){
      npm();let shell=app;const out=path.join(work,'out');
      if(type==='electron')sh('npm',['run','build','--if-present']);
      else{
        sh('npm',['run','build','--','--base=./']);
        shell=path.join(work,'shell');fs.cpSync(path.join(app,'dist'),path.join(shell,'web'),{recursive:true});
        const p=JSON.parse(fs.readFileSync(path.join(app,'package.json'))),name=String(p.name||'app').replace(/[^a-z0-9-]/gi,'-').replace(/^-+/,'').toLowerCase()||'app';
        fs.writeFileSync(path.join(shell,'main.js'),"const {app,BrowserWindow}=require('electron');\napp.whenReady().then(()=>new BrowserWindow({width:1100,height:750,webPreferences:{sandbox:true}}).loadFile('web/index.html'));\napp.on('window-all-closed',()=>app.quit());\n");
        fs.writeFileSync(path.join(shell,'package.json'),JSON.stringify({name,productName:name,version:/^\d+\.\d+\.\d+$/.test(p.version)?p.version:'1.0.0',main:'main.js',author:'F2A',description:name,homepage:'https://example.com',
          devDependencies:{electron:require('../package.json').devDependencies.electron},build:{appId:'local.f2a.'+name.replace(/-/g,''),files:['main.js','web/**']}}));
        sh('npm',['install'],shell);
      }
      sh('npx',[...EB,...desktopArgs(platform,platform==='windows'?ico:icon,out,arch),...(platform==='windows'?[`-c.nsis.installerIcon=${ico}`]:[]),...(type==='electron'&&!JSON.parse(fs.readFileSync(path.join(app,'package.json'))).homepage?['-c.extraMetadata.homepage=https://example.com']:[])],shell);
      made=fs.readdirSync(out).filter(f=>/\.(exe|AppImage|deb|dmg|zip)$/.test(f)).map(f=>[path.join(out,f),f]);
      V.desktopIcon(platform,out,icon,arch,work);
      const want={windows:['exe'],linux:['AppImage','deb'],macos:['dmg','zip']}[platform];
      for(const e of want)if(!made.some(([,n])=>n.endsWith('.'+e)))throw Error(`No .${e} was produced`);
    }else{
      const android=type==='android'?app:path.join(app,'android');
      const module=D.appModule(load(android),'.');if(!module)throw Error('No Android application module found');
      const main=path.join(android,...module.split(':'),'src','main'),res=path.join(main,'res'),manifest=path.join(main,'AndroidManifest.xml');
      if(!fs.existsSync(manifest)||!fs.readFileSync(manifest,'utf8').includes('@mipmap/ic_launcher'))throw Error('AndroidManifest.xml must use @mipmap/ic_launcher, otherwise logo.png would not be the app icon');
      for(const d of ['mipmap-anydpi','mipmap-anydpi-v26'])fs.rmSync(path.join(res,d),{recursive:true,force:true});
      for(const [q,[,size]] of Object.entries(V.DENSITY)){
        const d=path.join(res,'mipmap-'+q);fs.mkdirSync(d,{recursive:true});
        for(const n of ['ic_launcher','ic_launcher_round']){fs.rmSync(path.join(d,n+'.webp'),{force:true});V.resize(icon,size,path.join(d,n+'.png'))}
      }
      const set=SECRETS.filter(k=>secrets[k]).length;
      if(set&&set<4)throw Error('Set all four ANDROID signing secrets, or none');
      const signing=SECRETS.every(k=>secrets[k]),variant=signing?'release':'debug';
      if(type==='flutter'){
        sh('flutter',['pub','get']);sh('flutter',['build','apk',`--${variant}`]);sh('flutter',['build','appbundle','--release']);
      }else{
        if(type==='capacitor'){npm();sh('npm',['run','build']);sh('npx',['cap','sync','android'])}
                sh('bash',['gradlew','--no-daemon',`:${module}:assemble${signing?'Release':'Debug'}`,`:${module}:bundleRelease`],android);
      }
      made=[...new Map(V.files(app).filter(f=>/[\\/]outputs[\\/].*\.(apk|aab)$/.test(f)&&!/intermediates/.test(f)).map(f=>[path.basename(f),f]))].map(([n,f])=>[f,n]);
      for(const e of ['.apk','.aab'])if(!made.some(([f])=>f.endsWith(e)))throw Error(`No ${e} was produced`);
      const bt=path.join(process.env.ANDROID_HOME,'build-tools'),v=fs.readdirSync(bt).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).pop();
      const apksigner=path.join(bt,v,'apksigner'),aapt2=path.join(bt,v,'aapt2');
      if(signing){
        const ks=path.join(work,'release.jks');fs.writeFileSync(ks,Buffer.from(secrets.ANDROID_KEYSTORE_BASE64,'base64'),{mode:0o600});
        Object.assign(process.env,secrets);
        try{for(const [f] of made){
          if(f.endsWith('.apk'))sh(apksigner,['sign','--ks',ks,'--ks-key-alias',secrets.ANDROID_KEY_ALIAS,'--ks-pass','env:ANDROID_KEYSTORE_PASSWORD','--key-pass','env:ANDROID_KEY_PASSWORD',f]);
          else{
            if(V.signer(f)!=='unsigned')sh('zip',['-q','-d',f,'META-INF/*.SF','META-INF/*.RSA','META-INF/*.DSA','META-INF/*.EC','META-INF/MANIFEST.MF']);
            sh('jarsigner',['-keystore',ks,'-storepass:env','ANDROID_KEYSTORE_PASSWORD','-keypass:env','ANDROID_KEY_PASSWORD',f,secrets.ANDROID_KEY_ALIAS]);
          }
        }}finally{fs.rmSync(ks,{force:true});for(const k of SECRETS)delete process.env[k]}
      }
      made=made.map(([f,n])=>{
        V.androidIcon(f,icon,work,aapt2);
        const kind=V.signer(f,apksigner);if(signing&&kind!=='signed')throw Error(n+' is not release signed');
        log(`SIGNING: ${n} is ${kind}\n`);return [f,n.replace(/(-unsigned)?(\.\w+)$/,`-${kind}$2`)];
      });
    }
    for(const [f,n] of made){validate(f);fs.copyFileSync(f,path.join('artifacts',n));log('OK '+n+'\n')}
    log(`STATUS: PASS (${platform}${arch?' '+arch:''})\n`);
  }catch(e){log('STATUS: FAIL - '+e.message+'\n');fs.rmSync('artifacts',{recursive:true,force:true});process.exitCode=1}
}
module.exports={load,validate,desktopArgs,main};
if(require.main===module){
  if(process.argv[3])main(process.argv[2],process.argv[3],process.argv[4]);
  else{console.error('STATUS: SKIPPED - no project path given');process.exitCode=2}
}
