const $=id=>document.getElementById(id),say=t=>$('msg').textContent=t;
const button=(text,fn)=>{const b=document.createElement('button');b.textContent=text;b.onclick=()=>fn().catch(e=>say(e.message));return b};
$('open').onclick=async()=>{try{
  const roots=await f2a.open();if(!roots)return;
  $('logos').replaceChildren();
  $('roots').replaceChildren(...roots.map(r=>button(`${r.dir} (${r.types.join(', ')})`,()=>show(r.dir))));
  say(roots.length?'Choose a project root.':'No supported project found in this ZIP.');
  if(roots.length===1)await show(roots[0].dir);
}catch(e){say(e.message)}};
f2a.onLog(t=>{$('log').append(t);$('log').scrollTop=1e9});
async function show(dir){
  const list=await f2a.logos(dir),blocked=await f2a.local(dir);
  $('info').textContent=`Local build (this computer): ${blocked?'not available. '+blocked:'Windows installer for React/Vite'}\n\nGitHub Actions builds (not started or tracked by this app):\n`+(await f2a.compat(dir)).map(c=>`${c.platform}: ${c.status} | ${c.format} | ${c.reason} `).join('\n');
  say(list.length?'':'Warning: no logo.png found for this project.');
  $('logos').replaceChildren(...list.map(l=>{
    const p=document.createElement('p'),img=new Image();img.src=l.preview;
    p.append(img,` ${l.name}, ${l.width}×${l.height} `,l.valid?button('Save Windows icon',async()=>{const f=await f2a.ico(l.name);if(f)say('Saved '+f)}):'Unreadable image');
    if(l.valid&&!blocked)p.append(button('Build Windows installer locally',async()=>{$('log').textContent='';say('Building…');const f=await f2a.build(dir,l.name);say(f?'Installer created: '+f:'Build cancelled.')}));
    return p;
  }));
}

const view=(id,load,line,empty)=>$(id).onclick=async()=>{try{$('info').textContent='Loading…';const rows=await load();$('info').textContent=rows.map(line).join('\n')||empty}catch(e){$('info').textContent=e.message}};
view('history',()=>f2a.history(),r=>`${r.started}  ${r.project}  ${r.status}  ${r.artifact||r.error}`,'No builds yet.');
view('env',()=>f2a.env(),t=>`${t.name}: ${t.installed?t.version:'not found on PATH'}`,'');
view('catalog',()=>f2a.catalog(),c=>`${c.name}: ${c.status}`,'');
