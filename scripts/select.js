// Chooses what to build: explicit input, else project/, else SKIPPED. F2A itself only with input "."
const fs=require('fs');
let skip;const input=(process.env.INPUT||'').trim();let src=input||(fs.existsSync('project')?'project':'');
let java='17',type='';
const say=(f,t)=>process.env[f]&&fs.appendFileSync(process.env[f],t+'\n');
if(src){
  if(!fs.existsSync(src))throw Error('Project path not found: '+src);
  const D=require('../src/detect'),z=require('./ci-build').load(src),found=D.findProject(z);type=found.type;
  const c=D.compatibility(z,found.dir).find(x=>x.platform===process.env.PLATFORM);
  if(c?.status==='Unsupported'){skip=`SKIPPED: ${type} project, ${c.reason}`;src=''}
  if(type==='capacitor'){
    const p=JSON.parse(z.get((found.dir==='.'?'':found.dir+'/')+'package.json')()),v={...p.dependencies,...p.devDependencies}['@capacitor/android'];
    if(parseInt(String(v).replace(/^\D+/,''))>=7)java='21';
  }
}
const msg=src?`SELECTED: ${src} (${type})`:skip||'SKIPPED: nothing was built. Add a project/ folder or enter a folder or .zip path ("." builds F2A itself).';
console.log(msg);if(!src)console.log('::warning title=SKIPPED::'+msg);
say('GITHUB_STEP_SUMMARY',msg);
for(const [k,v] of Object.entries({src,type,java}))say('GITHUB_OUTPUT',`${k}=${v}`);
