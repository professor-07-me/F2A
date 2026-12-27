// Output verification: icons and signatures.
const fs=require('fs'),path=require('path'),cp=require('child_process'),core=require('../src/core');
const files=d=>fs.readdirSync(d,{recursive:true}).map(f=>path.join(d,f)).filter(f=>fs.statSync(f).isFile());
const out=(c,a)=>{const r=cp.spawnSync(c,a,{encoding:'utf8',maxBuffer:1<<28});return {code:r.status,text:(r.stdout||'')+(r.stderr||'')+(r.error?.message||'')}};
const must=(c,a)=>{const r=out(c,a);if(r.code!==0)throw Error(`${path.basename(c)} failed: ${r.text.slice(-500)}`);return r.text};
const magick=()=>out('magick',['-version']).code===0;
function resize(src,size,dest){
  if(!magick()&&process.platform==='win32')throw Error('ImageMagick (magick) is not installed');
  must(magick()?'magick':'convert',[src,'-resize',`${size}x${size}!`,dest]);
}
const makeIco=(png,ico)=>must('magick',[png,'-define','icon:auto-resize=256,128,64,48,32,24,16',ico]);
function sameImage(png,logo,work,label){
  const ref=path.join(work,'ref.png');resize(logo,fs.readFileSync(png).readUInt32BE(16),ref);
  const args=['-metric','MAE',png,ref,'null:'],r=magick()?out('magick',['compare',...args]):out('compare',args);
  const diff=Number(/\(([\d.e-]+)\)/.exec(r.text)?.[1]??NaN);
  if(!(diff<=0.15))throw Error(`${label} does not match logo.png (${r.text.trim()})`);
}
// Windows stores icon images verbatim as resources, so the largest ICO image must be inside the EXE.
function exeHasIcon(exe,ico){
  const images=Array.from({length:ico.readUInt16LE(4)},(_,i)=>{const p=6+16*i,o=ico.readUInt32LE(p+12);return ico.subarray(o,o+ico.readUInt32LE(p+8))});
  const big=images.sort((a,b)=>b.length-a.length)[0];
  return !!big&&exe.includes(big);
}
function desktopIcon(platform,dir,logo,arch,work){
  const all=fs.readdirSync(dir,{recursive:true}).map(f=>path.join(dir,f));
  const find=(re,what)=>{const f=all.find(x=>re.test(x));if(!f)throw Error(what+' not found');return f};
  if(platform==='windows'){
    const exe=find(/win-unpacked[\\/][^\\/]+\.exe$/,'Unpacked .exe');
    if(!exeHasIcon(fs.readFileSync(exe),fs.readFileSync(path.join(work,'icon.ico'))))throw Error('EXE does not contain the project icon');
  }else if(platform==='linux'){
    const x=path.join(work,'deb');must('dpkg-deb',['-x',find(/\.deb$/,'DEB'),x]);
    const png=files(x).find(f=>/icons[\\/]hicolor.*\.png$/.test(f));if(!png)throw Error('DEB has no application icon');
    sameImage(png,logo,work,'Linux icon');
  }else{
    must('hdiutil',['verify',find(/\.dmg$/,'DMG')]);
    const x=path.join(work,'unz');must('ditto',['-xk',find(/\.zip$/,'ZIP'),x]);
    const c=path.join(x,fs.readdirSync(x).find(f=>f.endsWith('.app')),'Contents'),plist=path.join(c,'Info.plist');
    const key=k=>must('plutil',['-extract',k,'raw',plist]).trim();
    let icns=key('CFBundleIconFile');if(!icns.endsWith('.icns'))icns+='.icns';
    const png=path.join(work,'icns.png');must('sips',['-s','format','png',path.join(c,'Resources',icns),'--out',png]);
    sameImage(png,logo,work,'macOS icon');
    const got=must('lipo',['-archs',path.join(c,'MacOS',key('CFBundleExecutable'))]).trim();
    if(got!==(arch==='x64'?'x86_64':'arm64'))throw Error('Wrong architecture: '+got);
  }
}
const DENSITY={mdpi:[160,48],hdpi:[240,72],xhdpi:[320,96],xxhdpi:[480,144],xxxhdpi:[640,192]};
function androidIcon(file,logo,work,aapt2){
  const z=core.readZip(file),badging=file.endsWith('.apk')?must(aapt2,['dump','badging',file]):'';
  for(const [q,[dpi]] of Object.entries(DENSITY)){
    const entry=badging?new RegExp(`application-icon-${dpi}:'([^']+)'`).exec(badging)?.[1]:[`base/res/mipmap-${q}-v4/ic_launcher.png`,`base/res/mipmap-${q}/ic_launcher.png`].find(n=>z.has(n));
    if(!entry||!z.has(entry))throw Error(`${path.basename(file)} has no ${q} launcher icon`);
    const png=path.join(work,'packed.png');fs.writeFileSync(png,z.get(entry)());
    sameImage(png,logo,work,`${path.basename(file)} ${q} icon`);
  }
}
// 'unsigned', 'debugsigned' or 'signed', read from the file itself.
function signer(file,apksigner){
  let text;
  if(file.endsWith('.apk'))text=must(apksigner,['verify','--print-certs',file]);
  else{
    text=must('jarsigner',['-verify','-verbose','-certs',file]);
    if(/jar is unsigned/.test(text))return 'unsigned';
    if(!/jar verified/.test(text))throw Error('AAB signature does not verify');
  }
  return /CN=Android Debug/.test(text)?'debugsigned':'signed';
}
const redact=(t,secrets)=>Object.values(secrets).filter(Boolean).reduce((s,v)=>s.split(v).join('***'),t);
module.exports={files,must,resize,makeIco,desktopIcon,androidIcon,exeHasIcon,signer,redact,DENSITY};
