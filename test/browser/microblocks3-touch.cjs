const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.COCUBE_TEST_URL||'http://127.0.0.1:4220';
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{
for(const [width,height] of [[740,360],[853,394],[1024,768]]){
 const context=await browser.newContext({viewport:{width,height},hasTouch:true,locale:'en'});
 const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>localStorage.setItem('user-prefs',JSON.stringify({locale:'en'})));
 const cdp=await context.newCDPSession(p);
 const touch=async(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
 const tapXY=async(x,y)=>{await p.touchscreen.tap(x,y);await p.waitForTimeout(150);};
 const tap=async(locator)=>{await locator.waitFor({state:'visible'});await locator.scrollIntoViewIfNeeded();const r=await locator.boundingBox();assert(r&&r.y>=0&&r.y+r.height<=height+1,'tap target must fit '+await locator.innerText());await locator.tap();await p.waitForTimeout(100);};
 const swipe=async(x,y,toX,toY)=>{await touch('touchStart',x,y);for(let i=1;i<=12;i++){await touch('touchMove',x+(toX-x)*i/12,y+(toY-y)*i/12);await p.waitForTimeout(20);}await touch('touchEnd');await p.waitForTimeout(150);};
 const clearMenu=async()=>{
 const point=await p.evaluate(()=>{const canvas=document.querySelector('#canvas'),r=canvas.getBoundingClientRect();
  for(let y=r.bottom-8;y>r.top+8;y-=20)for(let x=r.right-8;x>r.left+8;x-=20)if(document.elementFromPoint(x,y)===canvas)return{x,y};
  throw new Error('No uncovered canvas point for menu dismissal');
 });await tapXY(point.x,point.y);await p.waitForFunction(()=>!Menus.current());
};
 await p.goto(base+'/');await p.waitForFunction(()=>window.CoCubeMB3Ready);await p.locator('.app-preloader').waitFor({state:'hidden'});
 // All top menus close with a canvas touch, including overflowing languages.
 for(const selector of ['language','settings','project']){
  await tap(p.locator('.top-bar__main-menu-button.--'+selector));
  await p.waitForFunction(()=>!!Menus.current());await clearMenu();console.log('menu',width,selector);
 }
 await tap(p.locator('.top-bar__main-menu-button.--language'));
 let r=await p.locator('#menu-language').boundingBox();
 const before=await p.locator('#menu-language').evaluate(e=>e.scrollTop);
 await swipe(r.x+r.width/2,r.y+r.height-25,r.x+r.width/2,r.y+25);
 assert(await p.locator('#menu-language').evaluate(e=>e.scrollTop)>before,'language touch swipe');
 await clearMenu();
 // Settings toggles, about and graph use real taps, with usable close controls.
 await tap(p.locator('.top-bar__main-menu-button.--settings'));
 await tap(p.locator('#menu-settings button').filter({hasText:'dark mode'}));
 assert(await p.locator('.ide').evaluate(e=>e.classList.contains('--dark-mode')));
 await tap(p.locator('.top-bar__main-menu-button.--settings'));
 await tap(p.locator('#menu-settings button').filter({hasText:'dark mode'}));
 await tap(p.locator('.top-bar__main-menu-button.--settings'));
 await tap(p.locator('#menu-settings button').filter({hasText:'about...'}));
 await tap(p.locator('win- .window__close'));assert.equal(await p.locator('win-').count(),0);
 await tap(p.locator('.top-bar__button-rounded.--graph'));
 await tap(p.locator('win- .window__close'));assert.equal(await p.locator('win-').count(),0);
 // Sidebar scrolling and library selection.
 r=await p.locator('.workspace__left').boundingBox();
 await swipe(r.x+80,r.y+r.height-70,r.x+80,r.y+20);
 assert(await p.locator('.workspace__left').evaluate(e=>e.scrollHeight<=e.clientHeight||e.scrollTop>0));
 await tap(p.locator('[data-ide="libraries-list"] .category-button').filter({hasText:'CoCube Module'}));
 assert.equal(await p.evaluate(()=>MB_editor.library),'CoCube Module');
 await swipe(80,100,80,height-90);
 await tap(p.locator('[data-ide="categories-list"] .category-button').filter({hasText:'Control',exact:true}));
 // Scroll the palette on its clear right margin, then drag a visible wait block.
 if(await p.evaluate(()=>{const b=MB_editor.palette.allChildren().find(b=>b instanceof BlockMorph&&b.selector==='waitMillis');return b.bottom()*ZOOM+document.querySelector('#canvas').getBoundingClientRect().y>innerHeight-45;}))await swipe(395,height-90,395,100);
 // Drag a real wait block from the palette; no browser keyboard on a normal drag.
 const point=await p.evaluate(()=>{const b=MB_editor.palette.allChildren().find(b=>b instanceof BlockMorph&&b.selector==='waitMillis');const c=document.querySelector('#canvas').getBoundingClientRect();return{x:c.x+(b.left()+15)*ZOOM,y:c.y+(b.top()+10)*ZOOM};});
 await swipe(point.x,point.y,width-180,115);
 await p.waitForFunction(()=>MB_editor.scripts.children.some(b=>b instanceof BlockMorph&&b.selector==='waitMillis'));
 await tapXY(width-25,200);
 assert.equal(await p.evaluate(()=>document.activeElement===world.keyboardHandler),false);
 await p.waitForFunction(()=>MB_editor.undoAvailable());
 await tap(p.locator('.scripts-pane-controls__button.--undo'));
 await p.waitForFunction(()=>!MB_editor.coCubeRestoringHistory&&MB_editor.project.main.scripts.length===0);
 await tap(p.locator('.scripts-pane-controls__button.--redo'));
 await p.waitForFunction(()=>!MB_editor.coCubeRestoringHistory&&MB_editor.project.main.scripts.length===1);
 // A touch edits the existing slot directly with the numeric keyboard.
 const num=await p.evaluate(()=>{const b=MB_editor.scripts.children.find(b=>b instanceof BlockMorph&&b.selector==='waitMillis');const slot=b.inputs()[0],c=document.querySelector('#canvas').getBoundingClientRect();return{x:c.x+slot.center().x*ZOOM,y:c.y+slot.center().y*ZOOM};});
 await tapXY(num.x,num.y);await p.waitForFunction(()=>!!world.cursor);
 assert.equal(await p.evaluate(()=>world.keyboardHandler.inputMode),'decimal');
 assert.equal(await p.locator('win-.cocube-number-input').count(),0);
 await tapXY(width-30,210);await p.waitForFunction(()=>!world.cursor);
 // Touch and hold a blank part of the canvas: its context menu must dismiss too.
 await touch('touchStart',width-35,190);await p.waitForTimeout(500);await touch('touchEnd');
 await p.waitForFunction(()=>!!Menus.current());await clearMenu();
 assert.equal(await p.evaluate(()=>document.getSelection()?.toString()||''),'');
 const size=await p.evaluate(()=>IDE.blockSizePercent());
 await tap(p.locator('.scripts-pane-controls__button.--zoomIn'));
 assert(await p.evaluate(()=>IDE.blockSizePercent())>size);
 await tap(p.locator('.scripts-pane-controls__button.--restoreZoom'));
 assert.equal(await p.evaluate(()=>IDE.blockSizePercent()),100);
 // Open project browser and URL prompt, then cancel without replacing the project.
 await tap(p.locator('.top-bar__main-menu-button.--project'));
 await tap(p.locator('#menu-project button').filter({hasText:/^Open$/}));
 await tap(p.locator('browser- .window__close'));
 await tap(p.locator('.top-bar__main-menu-button.--project'));
 await tap(p.locator('#menu-project button').filter({hasText:/^Open$/}));
 await tap(p.locator('browser- button').filter({hasText:/^Cloud$/}));
 await tap(p.locator('win- .window__close'));
 await tap(p.locator('.top-bar__main-menu-button.--project'));
 await tap(p.locator('#menu-project button').filter({hasText:/^New$/}));
 await tap(p.locator('win- .window__buttons button').filter({hasText:/^No$/}));
 assert.equal(await p.evaluate(()=>MB_editor.project.main.scripts.length),1);
 await tap(p.locator('.top-bar__main-menu-button.--project'));
 await tap(p.locator('#menu-project button').filter({hasText:/^New$/}));
 await tap(p.locator('win- .window__buttons button').filter({hasText:/^Yes$/}));
 await p.waitForFunction(()=>MB_editor.project.main.scripts.length===0&&!!MB_editor.project.libraryNamed('CoCube Module'));
 await p.screenshot({path:`/tmp/cocube-mb3-touch-${width}.png`});
 assert.deepEqual(errors,[]);await context.close();
 console.log('PASS touch '+width+'x'+height+': toolbar dismissal, language swipe, settings, about/graph, library swipe/select, block drag, no spurious keyboard, undo/redo, number editing, zoom, file browser/URL cancel and New cancel/accept');
}
// Startup recovery is already a dialog before the robot libraries initialize.
const context=await browser.newContext({viewport:{width:394,height:853},hasTouch:true,locale:'en'});
const p=await context.newPage();await p.addInitScript(()=>localStorage.setItem('user-prefs',JSON.stringify({locale:'en'})));
const startupErrors=[];p.on('pageerror',error=>startupErrors.push(error.message));
await p.goto(base+'/');await p.waitForFunction(()=>window.CoCubeMB3Ready);
await p.evaluate(async()=>{const block=MB_Parser.blockFor([['whenStarted'],['waitMillis',1000]]);MB_editor.addBlockToScriptsAt(block,100,100);MB_editor.scriptChanged();await MB_editor.step();await MB_editor.autosave.writeNow();});
await p.reload();await p.locator('win-:is(.confirm,.--confirm)').waitFor();await p.setViewportSize({width:853,height:394});
const fit=await p.locator('win-:is(.confirm,.--confirm)').evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth;});assert(fit,'startup restore dialog must fit after rotation');
await p.locator('win-:is(.confirm,.--confirm) .window__buttons button').filter({hasText:/^Yes$/}).tap();
await p.waitForFunction(()=>window.CoCubeMB3Ready&&MB_editor.project.main.scripts.length===1);
assert.equal(await p.locator('win-:is(.inform,.--inform)').count(),0,'Startup recovery must not produce an IDE error window');
assert.deepEqual(startupErrors,[]);
console.log('PASS startup restore dialog orientation change, bounds and touch accept');await context.close();
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
