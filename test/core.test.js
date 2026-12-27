const test=require('node:test'),assert=require('assert'),fs=require('fs'),cp=require('child_process'),os=require('os'),p=require('path');
const c=require('../src/core');
const zipOf=names=>{const f=p.join(fs.mkdtempSync(p.join(os.tmpdir(),'f2a-')),'t.zip');cp.execFileSync(process.platform==='win32'?'python':'python3',['-c','import zipfile,sys\nz=zipfile.ZipFile(sys.argv[1],"w",8)\nfor n in sys.argv[2:]: z.writestr(n,"hello")',f,...names]);return f};
test('nested root and contents',()=>{const z=c.readZip(zipOf(['a/b/app/package.json']));assert.equal(c.findRoots([...z.keys()])[0].dir,'a/b/app');assert.equal(String(z.get('a/b/app/package.json')()),'hello')});
test('logos stay in their own project; dependencies ignored',()=>{const n=['package.json','public/logo.png','apps/x/package.json','apps/x/logo.png','node_modules/y/logo.png'];const r=c.findRoots(n);assert.equal(r.length,2);assert.deepEqual(c.findLogos(n,'.',r),['public/logo.png']);assert.deepEqual(c.findLogos(n,'apps/x',r),['apps/x/logo.png'])});
test('traversal rejected',()=>assert.throws(()=>c.readZip(zipOf(['../evil'])),/Unsafe/));
test('size limit',()=>assert.throws(()=>c.readZip(zipOf(['a']),{files:9,total:2,archive:1e6}),/limit/));
test('ico header',()=>{const i=c.makeIco([{size:256,png:Buffer.from('x')}]);assert.equal(i.readUInt16LE(4),1);assert.equal(i.readUInt32LE(18),22)});
