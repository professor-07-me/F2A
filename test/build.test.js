const test=require('node:test'),assert=require('assert'),fs=require('fs'),os=require('os'),p=require('path');
const b=require('../src/build');
const zip=()=>new Map(Object.entries({'x/package.json':JSON.stringify({name:'demo',version:'2.0.0',scripts:{build:'vite build'},dependencies:{react:'1'},devDependencies:{vite:'1'}})}).map(([k,v])=>[k,()=>Buffer.from(v)]));
// npm and electron-builder are simulated: this checks orchestration only.
const fake=installer=>async(a,cwd)=>{const put=(f,d)=>{fs.mkdirSync(p.dirname(p.join(cwd,f)),{recursive:true});fs.writeFileSync(p.join(cwd,f),d)};if(a[1]==='run')put('dist/index.html','ok');if(a[0]==='npx'&&installer)put('out/Setup.exe',installer)};
const go=i=>b.build({zip:zip(),root:'x',ico:Buffer.from('i'),work:fs.mkdtempSync(p.join(os.tmpdir(),'f2a-')),log(){},exec:fake(i)});
test('pipeline returns a verified installer path',async()=>assert.match(await go('MZxx'),/Setup\.exe$/));
test('missing or bad installer is a failure',async()=>{await assert.rejects(go(null),/No valid/);await assert.rejects(go('no'),/No valid/)});
test('non-React project rejected',()=>assert.throws(()=>b.inspect(new Map([['package.json',()=>Buffer.from('{}')]]),'.'),/Needs react/));
