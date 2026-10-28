const assert=require('node:assert/strict');
const{chromium}=require('playwright');
const fs=require('node:fs'),{execFileSync}=require('node:child_process');
const adb='/Users/mac/Library/Android/sdk/platform-tools/adb';
const shot=name=>fs.writeFileSync('/tmp/'+name,execFileSync(adb,['-s',process.env.COCUBE_ADB_SERIAL||'80436f9','exec-out','screencap','-p']));
(async()=>{const b=await chromium.connectOverCDP(process.env.COCUBE_CDP_URL||'http://127.0.0.1:9233');try{
 const p=b.contexts()[0].pages().find(p=>p.url().includes('/mb3-alpha/'));assert(p,'Open CoCube 3 Test first');
 const c=await p.context().newCDPSession(p),errors=[];p.on('pageerror',e=>errors.push(e.message));
 const touch=async(type,x,y)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
 const tapXY=async(x,y)=>{await touch('touchStart',x,y);await p.waitForTimeout(60);await touch('touchEnd');await p.waitForTimeout(180);};
 const tap=async l=>{const r=await l.boundingBox();assert(r);await tapXY(r.x+r.width/2,r.y+r.height/2);};
 await p.waitForFunction(()=>window.CoCubeMB3Ready||document.querySelector('win-.confirm'));
 const restore=p.locator('win-.confirm');
 if(await restore.count()){
  assert(await restore.evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;}));
  await tap(restore.locator('.window__buttons button').first());
 }
 await p.waitForFunction(()=>window.CoCubeMB3Ready);
 assert(await p.evaluate(()=>CoCubeMB3Platform.native));
 await p.evaluate(()=>MB_editor.selectLibrary('LED Display'));
 const slot=await p.evaluate(()=>{const s=MB_editor.scripts.allChildren().find(m=>m instanceof InputSlotMorph&&m.choices==='led_imageMenu')||MB_editor.palette.allChildren().find(m=>m instanceof InputSlotMorph&&m.choices==='led_imageMenu'),r=document.querySelector('#canvas').getBoundingClientRect();return{x:r.x+(s.right()-8*s.scale)*ZOOM,y:r.y+s.center().y*ZOOM};});
 await tapXY(slot.x,slot.y);await p.waitForFunction(()=>!!Menus.current());
 shot('cocube-mb3-native-happy-open.png');
 const blankX=await p.evaluate(()=>innerWidth-35);
 await tapXY(blankX,190);await p.waitForFunction(()=>!Menus.current());
 for(const name of ['language','settings','project']){
  await tap(p.locator('.--'+name+'.top-bar__main-menu-button'));
  await p.waitForFunction(()=>!!Menus.current());await tapXY(blankX,190);await p.waitForFunction(()=>!Menus.current());
 }
 await tap(p.locator('.top-bar__main-menu-button.--project'));
 await tap(p.locator('#menu-project button').filter({hasText:/^打开$|^Open$/}));await p.locator('browser-').waitFor();
 assert(await p.locator('browser-').evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;}));
 await tap(p.locator('browser- .window__close'));
 await tap(p.locator('[data-editor-switch="icon"]'));
 await p.waitForFunction(()=>CoCubeAndroid.iconActive()&&!document.querySelector('.cocube-mb3-transition'));
 const f=p.frames().find(f=>f.url().endsWith('/icon.html'));assert(await f.evaluate(()=>CoCubeEditorShell.isReady()));
 const project=f.locator('.icon-project-card');const r=await project.boundingBox();await tapXY(r.x+r.width/2,r.y+r.height/2);
 const back=f.getByRole('button',{name:/^积木编程$|^Blocks$|^Bloques$/});const backRect=await back.boundingBox();await tapXY(backRect.x+backRect.width/2,backRect.y+backRect.height/2);
 await p.waitForFunction(()=>!CoCubeAndroid.iconActive());
 shot('cocube-mb3-native-checked.png');assert.deepEqual(errors,[]);
 console.log('PASS installed Android: native platform, startup restore, happy choice outside touch, language/settings/project menu touch, fitted file browser/close, complete ICON load and round trip');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
