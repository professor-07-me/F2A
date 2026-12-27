// Creates a minimal REAL project for integration builds: node scripts/make-sample.js <type> <dir>
const fs=require('fs'),path=require('path'),cp=require('child_process');
const [type,dir]=process.argv.slice(2);
const put=(f,t)=>{const d=path.join(dir,f);fs.mkdirSync(path.dirname(d),{recursive:true});fs.writeFileSync(d,typeof t==='string'?t:JSON.stringify(t))};
const sh=(c,cwd=dir)=>cp.execSync(c,{cwd,stdio:'inherit'});
const html='<!doctype html><title>sample</title><h1>F2A sample</h1>';
const pkg=(o)=>put('package.json',{name:'sample',version:'1.0.0',author:'F2A',description:'sample',...o});
fs.mkdirSync(dir,{recursive:true});
if(type==='react-vite'){
  pkg({scripts:{build:'vite build'},dependencies:{react:'19.1.0','react-dom':'19.1.0'},devDependencies:{vite:'7.1.0'}});
  put('index.html',html+'<div id="r"></div><script type="module" src="/main.jsx"></script>');
  put('main.jsx',"import React from 'react';import {createRoot} from 'react-dom/client';createRoot(document.getElementById('r')).render(React.createElement('p',null,'ok'));");
}else if(type==='electron'){
  pkg({main:'main.js',homepage:'https://example.com',devDependencies:{electron:'45.8.2'}});
  put('main.js',"const {app,BrowserWindow}=require('electron');app.whenReady().then(()=>new BrowserWindow().loadFile('index.html'));");put('index.html',html);
}else if(type==='capacitor'){
  pkg({scripts:{build:'node build.js'},dependencies:{'@capacitor/core':'7','@capacitor/android':'7'},devDependencies:{'@capacitor/cli':'7'}});
  put('build.js',`require('fs').mkdirSync('dist',{recursive:true});require('fs').writeFileSync('dist/index.html',${JSON.stringify(html)})`);
  put('capacitor.config.json',{appId:'com.example.sample',appName:'Sample',webDir:'dist'});
  sh('npm install');sh('npm run build');sh('npx cap add android');
}else if(type==='flutter')sh('flutter create --platforms=android --project-name sample .');
else if(type==='android'){
  put('settings.gradle',"pluginManagement{repositories{google();mavenCentral();gradlePluginPortal()}}\ndependencyResolutionManagement{repositories{google();mavenCentral()}}\ninclude ':app'\n");
  put('app/build.gradle',"plugins{id 'com.android.application' version '8.7.3'}\nandroid{namespace 'com.example.sample'; compileSdk 35\n defaultConfig{applicationId 'com.example.sample'; minSdk 24; targetSdk 35; versionCode 1; versionName '1.0'}}\n");
  put('app/src/main/AndroidManifest.xml','<manifest xmlns:android="http://schemas.android.com/apk/res/android"><application android:label="Sample" android:icon="@mipmap/ic_launcher"/></manifest>');
  put('app/src/main/res/values/strings.xml','<resources/>');
  const w=fs.mkdtempSync(path.join(require('os').tmpdir(),'gw-'));fs.writeFileSync(path.join(w,'settings.gradle'),'');
  sh('gradle wrapper --gradle-version 8.9',w);fs.cpSync(w,dir,{recursive:true,filter:s=>!/settings\.gradle$|\.gradle$/.test(path.relative(w,s))});
}else throw Error('Unknown sample type');
fs.copyFileSync(path.join(__dirname,'../assets/logo.png'),path.join(dir,'logo.png'));
