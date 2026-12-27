const {contextBridge,ipcRenderer:i}=require('electron');
contextBridge.exposeInMainWorld('f2a',{build:(r,l)=>i.invoke('build',r,l),onLog:f=>i.on('log',(_,t)=>f(t)),history:()=>i.invoke('history'),env:()=>i.invoke('env'),catalog:()=>i.invoke('catalog'),open:()=>i.invoke('open'),local:r=>i.invoke('local',r),compat:r=>i.invoke('compat',r),logos:r=>i.invoke('logos',r),ico:n=>i.invoke('ico',n)});
