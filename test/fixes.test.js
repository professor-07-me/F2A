const test=require('node:test'),assert=require('assert'),fs=require('fs'),os=require('os'),p=require('path'),cp=require('child_process');
const V=require('../scripts/verify');
const tmp=()=>fs.mkdtempSync(p.join(os.tmpdir(),'f2a-'));
test('EXE icon check',()=>{
  const h=Buffer.alloc(22);h.writeUInt16LE(1,4);h.writeUInt32LE(5,14);h.writeUInt32LE(22,18);const ico=Buffer.concat([h,Buffer.from('IMAGE')]);
  assert.ok(V.exeHasIcon(Buffer.from('MZ..IMAGE..'),ico));assert.ok(!V.exeHasIcon(Buffer.from('MZ..OTHER..'),ico));
});
test('secrets are redacted from logs',()=>assert.equal(V.redact('--ks-key-alias myalias',{a:'myalias',b:''}),'--ks-key-alias ***'));
const has=c=>!cp.spawnSync(c,['-help']).error;
test('AAB signature state is read from the file',{skip:!(has('jarsigner')&&has('keytool'))&&'no JDK'},()=>{
  const d=tmp(),jar=p.join(d,'a.aab'),ks=p.join(d,'k.jks');
  cp.execFileSync(process.platform==='win32'?'python':'python3',['-c','import zipfile,sys;zipfile.ZipFile(sys.argv[1],"w").writestr("x","y")',jar]);
  assert.equal(V.signer(jar),'unsigned');
  cp.execFileSync('keytool',['-genkeypair','-keystore',ks,'-storepass','testpass','-keypass','testpass','-alias','t','-keyalg','RSA','-dname','CN=Release'],{stdio:'ignore'});
  cp.execFileSync('jarsigner',['-keystore',ks,'-storepass','testpass',jar,'t'],{stdio:'ignore'});
  assert.equal(V.signer(jar),'signed');
});
test('unsupported platform is SKIPPED',()=>{
  const d=tmp();fs.mkdirSync(p.join(d,'project'));fs.writeFileSync(p.join(d,'project/package.json'),'{"devDependencies":{"electron":"1"}}');
  const r=cp.spawnSync(process.execPath,[p.resolve('scripts/select.js')],{cwd:d,env:{PATH:process.env.PATH,PLATFORM:'android'},encoding:'utf8'});
  assert.match(r.stdout,/SKIPPED: electron/);
});
test('workflows install ImageMagick; README matches version',()=>{
  for(const f of ['linux-build','windows-build','macos-build','android-build','integration'])assert.match(fs.readFileSync(`.github/workflows/${f}.yml`,'utf8'),/install.*imagemagick/);
  assert.ok(fs.readFileSync('README.md','utf8').includes(require('../package.json').version));
});
