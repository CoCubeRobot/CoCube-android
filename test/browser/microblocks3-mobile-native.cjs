const assert=require('node:assert/strict');
const fs=require('node:fs'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const adb='/Users/mac/Library/Android/sdk/platform-tools/adb';
(async()=>{const browser=await chromium.connectOverCDP(process.env.COCUBE_CDP_URL||'http://127.0.0.1:9233');
let page;
try{
page=browser.contexts()[0].pages().find(p=>p.url().includes('/mb3-alpha/'));assert(page);
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const cdp=await page.context().newCDPSession(page);
const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
const tapXY=async(x,y)=>{await touch('touchStart',x,y);await page.waitForTimeout(60);await touch('touchEnd');await page.waitForTimeout(180);};
const tap=async locator=>{const r=await locator.boundingBox();assert(r);await tapXY(r.x+r.width/2,r.y+r.height/2);};
await page.waitForFunction(()=>window.CoCubeMB3Ready||document.querySelector('win-.confirm'));
assert.equal(await page.locator('win-.inform').count(),0,'No startup error before autosave recovery');
if(await page.locator('win-.confirm').count())await tap(page.locator('win-.confirm .window__buttons button').first());
await page.waitForFunction(()=>window.CoCubeMB3Ready);
await page.evaluate(()=>window.nativeOriginalCode=MB_editor.project.codeString());
await page.evaluate(()=>window.addEventListener('cocube-keyboard-insets',event=>window.nativeKeyboardInsets=event.detail));
const prefs=await page.evaluate(()=>({library:MB_editor.library,category:MB_editor.category}));
await page.evaluate(()=>MB_editor.selectCategory('cat;Control'));
const palette=await page.evaluate(()=>{const p=MB_editor.palette,c=world.worldCanvas.getBoundingClientRect();const b=p.allChildren().find(b=>b instanceof BlockMorph&&b.isTemplate&&b.top()>p.top()+50&&b.bottom()<p.bottom()-20);return{x:c.left+(b.left()+15)*ZOOM,y:c.top+(b.top()+10)*ZOOM,top:p.contents.top()};});
await touch('touchStart',palette.x,palette.y);
for(let i=1;i<=12;i++){await touch('touchMove',palette.x+3,palette.y-70*i/12);await page.waitForTimeout(16);}
await touch('touchEnd');
assert(await page.evaluate(()=>MB_editor.palette.contents.top())<palette.top,'Native swipe starts on a palette block');
assert.equal(await page.evaluate(()=>world.hand.children.length),0);
await page.evaluate(p=>p.library?MB_editor.selectLibrary(p.library):MB_editor.selectCategory(p.category),prefs);
for(const name of ['language','settings','project']){
 await tap(page.locator('.top-bar__main-menu-button.--'+name));await page.waitForFunction(()=>!!Menus.current());
 await tapXY(await page.evaluate(()=>innerWidth-25),190);await page.waitForFunction(()=>!Menus.current());
}
const x=await page.evaluate(()=>innerWidth-25);
await touch('touchStart',x,180);await page.waitForTimeout(500);await touch('touchEnd');
await page.waitForFunction(()=>!!Menus.current());
const outside=await page.evaluate(()=>{const r=world.worldCanvas.getBoundingClientRect();return{x:r.left+5,y:r.top+10};});
await tapXY(outside.x,outside.y);await page.waitForFunction(()=>!Menus.current());
// A scratch block is attached directly to the World, outside the project/scripts.
await page.evaluate(()=>{window.nativeNumber=MB_Parser.blockFor(['waitMillis',1000]);world.add(nativeNumber);nativeNumber.setPosition(new Point(world.width()-nativeNumber.width()-30,10));});
const pos=await page.evaluate(()=>{const c=world.worldCanvas.getBoundingClientRect(),s=nativeNumber.inputs()[0];return{x:c.left+s.center().x*ZOOM,y:c.top+s.center().y*ZOOM};});
await tapXY(pos.x,pos.y);await page.waitForFunction(()=>!!world.cursor);await page.waitForTimeout(800);
const layout=await page.evaluate(()=>({inputmode:world.keyboardHandler.inputMode,focused:document.activeElement===world.keyboardHandler,visibleHeight:window.nativeKeyboardInsets?.visibleHeight,popup:document.querySelectorAll('win-.cocube-number-input').length,cursor:!!world.cursor}));
console.log('Native inline numeric keyboard',JSON.stringify(layout));
assert.equal(layout.inputmode,'decimal');assert(layout.focused);assert(layout.cursor);assert.equal(layout.popup,0);
fs.writeFileSync('/tmp/cocube-mb3-native-numeric-20261101.png',execFileSync(adb,['-s',process.env.COCUBE_ADB_SERIAL||'80436f9','exec-out','screencap','-p']));
await tapXY(x,250);await page.waitForFunction(()=>!world.cursor);
assert.equal(await page.evaluate(()=>nativeNumber.inputs()[0].evaluate()),1000);
await page.evaluate(()=>{nativeNumber.destroy();delete window.nativeNumber;});
assert.equal(await page.evaluate(()=>MB_editor.project.codeString()===nativeOriginalCode),true,'Native checks preserve the existing project');
assert.deepEqual(errors,[]);
await page.waitForTimeout(300);
fs.writeFileSync('/tmp/cocube-mb3-native-final-20261101.png',execFileSync(adb,['-s',process.env.COCUBE_ADB_SERIAL||'80436f9','exec-out','screencap','-p']));
console.log('PASS installed device: clean autosave recovery, palette block swipe, toolbar touch dismissal, retained long-press, inline numeric keyboard without a popup and unchanged existing project');
}finally{
 if(page)await page.evaluate(()=>{if(window.nativeNumber)world.stopEditing();window.nativeNumber?.destroy();delete window.nativeNumber;}).catch(()=>{});
 await browser.close();
}})().catch(e=>{console.error(e);process.exitCode=1});
