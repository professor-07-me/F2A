const fs=require('fs'),zlib=require('zlib'),path=require('path').posix;
const LIMIT={files:20000,total:1024**3,archive:512*1024**2};
function readZip(file,limit=LIMIT){
  if(fs.statSync(file).size>limit.archive)throw Error('Archive is too large');
  const b=fs.readFileSync(file);
  let e=b.length-22;while(e>=0&&b.readUInt32LE(e)!==0x06054b50)e--;
  if(e<0)throw Error('Not a ZIP file');
  const n=b.readUInt16LE(e+10);let p=b.readUInt32LE(e+16),total=0;
  if(n>limit.files)throw Error('Too many files (or ZIP64, not supported)');
  const out=new Map();
  for(let i=0;i<n;i++){
    const flag=b.readUInt16LE(p+8),method=b.readUInt16LE(p+10),csize=b.readUInt32LE(p+20),size=b.readUInt32LE(p+24);
    const nl=b.readUInt16LE(p+28),skip=b.readUInt16LE(p+30)+b.readUInt16LE(p+32);
    const mode=b.readUInt32LE(p+38)>>>16,local=b.readUInt32LE(p+42);
    const name=b.toString('utf8',p+46,p+46+nl).replace(/\\/g,'/');p+=46+nl+skip;
    if(/^\/|^[a-z]:|\0/i.test(name)||name.split('/').includes('..'))throw Error('Unsafe path: '+name);
    if((mode&0xF000)===0xA000)throw Error('Symbolic link: '+name);
    if(flag&1||![0,8].includes(method))throw Error('Encrypted or unsupported entry: '+name);
    if(name.endsWith('/'))continue;
    if(out.has(name))throw Error('Duplicate entry: '+name);
    if((total+=size)>limit.total)throw Error('Expanded size limit exceeded');
    out.set(name,()=>{
      const s=local+30+b.readUInt16LE(local+26)+b.readUInt16LE(local+28),raw=b.subarray(s,s+csize);
      const data=method?zlib.inflateRawSync(raw,{maxOutputLength:size||1}):raw;
      if(data.length!==size)throw Error('Size mismatch: '+name);
      return data;
    });
  }
  return out;
}
const MARK=[[/^package\.json$/,'Node.js'],[/^(pyproject\.toml|requirements\.txt|setup\.py)$/,'Python'],[/^Cargo\.toml$/,'Rust'],[/^go\.mod$/,'Go'],[/^pubspec\.yaml$/,'Flutter/Dart'],[/^(pom\.xml|build\.gradle(\.kts)?)$/,'Java/Kotlin'],[/\.(csproj|sln)$/,'.NET'],[/^CMakeLists\.txt$/,'C/C++'],[/^project\.godot$/,'Godot']];
const SKIP=/(^|\/)(node_modules|vendor|dist|build|target|examples?|\.git|__MACOSX)(\/|$)/i;
function findRoots(names){
  const roots=new Map();
  for(const f of names){
    const dir=path.dirname(f);if(SKIP.test(dir))continue;
    const hit=MARK.find(([r])=>r.test(path.basename(f)));
    if(hit)roots.set(dir,(roots.get(dir)||new Set()).add(hit[1]));
  }
  return [...roots].map(([dir,t])=>({dir,types:[...t]})).sort((a,b)=>a.dir.split('/').length-b.dir.split('/').length||a.dir.localeCompare(b.dir));
}
// Only logos belonging to this root: not another project's, not a dependency's.
function findLogos(names,root,roots){
  const pre=root==='.'?'':root+'/';
  const others=roots.map(r=>r.dir).filter(d=>d!==root&&d!=='.'&&d.startsWith(pre));
  const rank=f=>{const d=path.dirname(f.slice(pre.length));const i=['.','assets','public','src/assets','resources','icons','images','app'].indexOf(d);return i<0?99:i};
  return names.filter(f=>path.basename(f).toLowerCase()==='logo.png'&&f.startsWith(pre)&&!SKIP.test(f.slice(pre.length))&&!others.some(o=>f.startsWith(o+'/')))
    .sort((a,b)=>rank(a)-rank(b)||a.localeCompare(b));
}
function makeIco(images){
  const head=Buffer.alloc(6+16*images.length);head.writeUInt16LE(1,2);head.writeUInt16LE(images.length,4);
  let off=head.length;
  images.forEach(({size,png},i)=>{const p=6+16*i;head[p]=head[p+1]=size%256;head.writeUInt16LE(1,p+4);head.writeUInt16LE(32,p+6);head.writeUInt32LE(png.length,p+8);head.writeUInt32LE(off,p+12);off+=png.length});
  return Buffer.concat([head,...images.map(x=>x.png)]);
}
module.exports={readZip,findRoots,findLogos,makeIco};
