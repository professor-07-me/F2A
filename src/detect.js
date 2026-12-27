const path=require('path').posix;
const SKIP=/(^|\/)(node_modules|dist|build|\.git|__MACOSX|examples?)(\/|$)/;
const DESK=['windows','linux','macos'],OUT={windows:'NSIS .exe',linux:'AppImage, DEB',macos:'DMG, ZIP',android:'APK, AAB'};
const text=(z,f)=>z.has(f)?String(z.get(f)()):'';
function typeOf(z,dir){
  const pre=dir==='.'?'':dir+'/',has=f=>z.has(pre+f);
  if(/sdk:\s*flutter/.test(text(z,pre+'pubspec.yaml')))return 'flutter';
  if(has('package.json')){
    let p;try{p=JSON.parse(text(z,pre+'package.json'))}catch{return null}
    const d={...p.dependencies,...p.devDependencies};
    if(['ts','js','json'].some(e=>has('capacitor.config.'+e)))return 'capacitor';
    if(d.electron)return 'electron';
    if(d.react&&d.vite&&p.scripts?.build)return 'react-vite';
  }
  if((has('settings.gradle')||has('settings.gradle.kts'))&&appModule(z,dir))return 'android';
  return null;
}
function appModule(z,dir){
  const pre=dir==='.'?'':dir+'/';
  for(const f of z.keys()){
    const m=f.startsWith(pre)&&f.slice(pre.length).match(/^(.+)\/build\.gradle(\.kts)?$/);
    if(m&&/com\.android\.application|plugins\.android\.?[Aa]pplication/.test(text(z,f)))return m[1].replace(/\//g,':');
  }
}
function findProject(z){
  const dirs=[...new Set([...z.keys()].map(f=>path.dirname(f)).filter(d=>!SKIP.test(d)))];
  const depth=d=>d==='.'?0:d.split('/').length;
  const hits=dirs.map(dir=>({dir,type:typeOf(z,dir)})).filter(x=>x.type).sort((a,b)=>depth(a.dir)-depth(b.dir));
  if(!hits.length)throw Error('No supported project detected');
  if(hits[1]&&depth(hits[1].dir)===depth(hits[0].dir))throw Error('Several projects found: '+hits.map(h=>h.dir).join(', '));
  return hits[0];
}
function compatibility(z,dir){
  const type=typeOf(z,dir),pre=dir==='.'?'':dir+'/';
  const has=f=>z.has(pre+f),a=pre+'android';
  const app=()=>!!appModule(z,a)&&(has('android/settings.gradle')||has('android/settings.gradle.kts'));
  const wrap=r=>has(r+'gradlew')&&has(r+'gradle/wrapper/gradle-wrapper.jar');
  const cap=()=>{const p=JSON.parse(text(z,pre+'package.json')),d={...p.dependencies,...p.devDependencies};return d['@capacitor/cli']&&d['@capacitor/android']&&p.scripts?.build};
  return Object.keys(OUT).map(platform=>{
    let status='Unsupported',reason='No build pipeline for this project type';
    const ok=()=>{status='Supported';reason='Build with GitHub Actions'};
    const need=r=>{status='Requires configuration';reason=r};
    if(DESK.includes(platform)){
      if(type==='electron'||type==='react-vite')ok();
      else if(type==='flutter')reason='Flutter desktop packaging is not implemented yet';
    }else if(type==='flutter'){app()?ok():need('Needs a valid android/ folder (settings.gradle and an application module)')}
    else if(type==='capacitor'){app()&&wrap('android/')&&cap()?ok():need('Needs android/ with Gradle wrapper, @capacitor/cli, @capacitor/android and a build script')}
    else if(type==='android'){wrap('')?ok():need('Needs gradlew and gradle/wrapper/gradle-wrapper.jar')}
    else if(type==='react-vite')need('Add Capacitor and an android/ platform');
    else if(type==='electron')reason='Electron cannot produce Android packages';
    return {platform,status,reason,format:OUT[platform]};
  });
}
module.exports={typeOf,appModule,findProject,compatibility};
