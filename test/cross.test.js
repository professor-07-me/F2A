const test=require('node:test'),assert=require('assert'),fs=require('fs'),os=require('os'),p=require('path');
const D=require('../src/detect'),B=require('../scripts/ci-build');
const z=o=>new Map(Object.entries(o).map(([k,v])=>[k,()=>Buffer.from(v)]));
const status=(m,d='.')=>Object.fromEntries(D.compatibility(m,d).map(c=>[c.platform,c.status]));
test('detects type by content, not filename',()=>{
  assert.equal(D.typeOf(z({'pubspec.yaml':'name: x'}),'.'),null);
  assert.equal(D.findProject(z({'a/pubspec.yaml':'sdk: flutter'})).type,'flutter');
  const n=z({'settings.gradle':'','mobile/build.gradle':'id "com.android.application"'});
  assert.equal(D.typeOf(n,'.'),'android');assert.equal(D.appModule(n,'.'),'mobile');
});
test('compatibility is honest',()=>{
  const e=status(z({'package.json':'{"devDependencies":{"electron":"1"}}'}));
  assert.equal(e.windows,'Supported');assert.equal(e.android,'Unsupported');
  assert.equal(status(z({'pubspec.yaml':'sdk: flutter'})).android,'Requires configuration');
});
test('logo and artifact validation',()=>{
  const {checkPng}=require('../src/png'),good=fs.readFileSync('assets/logo.png');checkPng(good);
  const bad=Buffer.from(good);bad[bad.length>>1]^=1;
  for(const x of [Buffer.from('no'),good.subarray(0,1000),bad])assert.throws(()=>checkPng(x),/valid PNG/);
  const d=fs.mkdtempSync(p.join(os.tmpdir(),'f2a-'));
  for(const [n,v] of [['a.exe',''],['b.apk','nope']]){fs.writeFileSync(p.join(d,n),v);assert.throws(()=>B.validate(p.join(d,n)))}
});
test('command selection',()=>{assert.ok(B.desktopArgs('linux','i','o').includes('deb'));
  const m=B.desktopArgs('macos','i','o','x64');assert.ok(m.includes('--x64')&&!m.includes('--arm64'));assert.throws(()=>B.desktopArgs('macos','i','o'));assert.throws(()=>B.desktopArgs('ios','i','o'))});
test('workflows: runner, trigger, artifact name',()=>{
  for(const [f,r,a] of [['windows','windows','Windows'],['linux','ubuntu','Linux'],['macos','macos','macOS'],['android','ubuntu','Android']]){
    const s=fs.readFileSync(`.github/workflows/${f}-build.yml`,'utf8');
    for(const t of [`runs-on: ${r}-latest`,'workflow_dispatch',`name: F2A-${a}`,"if: needs.select.outputs.src != ''",'if-no-files-found: error',`ci-build.js ${f}`])assert.ok(s.includes(t),f+' '+t);
  }
});
test('no project selected is SKIPPED, never F2A itself',()=>{
  const r=require('child_process').spawnSync(process.execPath,[p.resolve('scripts/select.js')],{cwd:fs.mkdtempSync(p.join(os.tmpdir(),'f2a-')),env:{PATH:process.env.PATH},encoding:'utf8'});
  assert.match(r.stdout,/SKIPPED/);
});
