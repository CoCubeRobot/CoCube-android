const assert = require('node:assert/strict');
const {chromium} = require('playwright');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{
 for(const [width,height] of [[740,360],[853,394],[394,853]]){
 const page=await browser.newPage({viewport:{width,height},hasTouch:true,locale:'en'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem('user-prefs',JSON.stringify({locale:'en'})));
 await page.goto((process.env.COCUBE_TEST_URL||'http://127.0.0.1:4241')+'/');
 await page.waitForFunction(()=>window.CoCubeMB3Ready);await page.locator('.app-preloader').waitFor({state:'hidden'});
 const cdp=await page.context().newCDPSession(page);
 const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:['touchEnd','touchCancel'].includes(type)?[]:[{x,y}]});
 const swipe=async(a,b)=>{await touch('touchStart',a.x,a.y);for(let i=1;i<=12;i++){await touch('touchMove',a.x+(b.x-a.x)*i/12,a.y+(b.y-a.y)*i/12);await page.waitForTimeout(16);}await touch('touchEnd');await page.waitForTimeout(100);};
 // Vertical scrolling begins on a real template, without copying or executing it.
 await page.evaluate(()=>MB_editor.selectLibrary('CoCube Module'));
 const visible=()=>page.evaluate(()=>{const p=MB_editor.palette,c=world.worldCanvas.getBoundingClientRect();const b=p.allChildren().find(b=>b instanceof BlockMorph&&b.isTemplate&&b.top()>p.top()+65&&b.top()<p.bottom()-30);return{x:c.left+(b.left()+15)*ZOOM,y:c.top+(b.top()+10)*ZOOM};});
 let point=await visible(), before=await page.evaluate(()=>MB_editor.palette.contents.top());
 await swipe(point,{x:point.x+4,y:point.y-85});
 assert(await page.evaluate(()=>MB_editor.palette.contents.top())<before,'swipe on block scrolls palette');
 assert.equal(await page.evaluate(()=>world.hand.children.length),0);
 assert.equal(await page.evaluate(()=>MB_editor.project.main.scripts.length),0);
 // Long presses on both canvas and palette remain available.
 if(width<500){await page.evaluate(()=>{IDE.element.classList.add('--is-left-collapsed');IDE.resize();});await page.waitForTimeout(450);}
 const canvasLongPressY=await page.locator('#canvas').evaluate(e=>e.getBoundingClientRect().top+82);
 await touch('touchStart',width-20,canvasLongPressY);await page.waitForTimeout(450);await touch('touchEnd');
 await page.waitForFunction(()=>!!Menus.current());await page.touchscreen.tap(width-20,height-80);await page.waitForFunction(()=>!Menus.current());
 point=await visible();await touch('touchStart',point.x,point.y);await page.waitForTimeout(450);await touch('touchEnd');
 await page.waitForFunction(()=>!!Menus.current());await page.touchscreen.tap(width-20,130);await page.waitForFunction(()=>!Menus.current());
 // Menus use exact coordinates even when a menu is already open.
 const mapped=await page.evaluate(()=>world.hand.touchPoint({pageX:123,pageY:234}));assert.deepEqual(mapped,{pageX:123,pageY:234});
 if(width>500){
 for(const zoom of [75,100,150]){
 await page.evaluate(z=>{IDE.setUserPreference('blockSizePercent',z);MB_editor.selectCategory('cat;Control');},zoom);
 const p=await page.evaluate(()=>{const b=MB_editor.palette.allChildren().find(b=>b instanceof BlockMorph&&b.selector==='waitMillis'),c=world.worldCanvas.getBoundingClientRect();MB_editor.palette.scrollY(-Math.max(0,b.top()-MB_editor.palette.top()-25));return{x:c.left+(b.left()+15)*ZOOM,y:c.top+(b.top()+10)*ZOOM};});
 await swipe(p,{x:width-170,y:130});
 assert(await page.evaluate(()=>MB_editor.scripts.children.some(b=>b instanceof BlockMorph&&b.selector==='waitMillis')),'right diagonal drag at zoom '+zoom);
 await page.evaluate(()=>{MB_editor.removeAllScripts();MB_editor.updateProject();});
 }
 }
 // A canceled palette drag leaves neither a script nor a cached floating image.
 if(width>500){const a=await visible();await touch('touchStart',a.x,a.y);await touch('touchMove',a.x+60,a.y-20);assert.equal(await page.evaluate(()=>world.hand.children.length),1);await touch('touchCancel');assert.equal(await page.evaluate(()=>world.hand.children.length),0);assert.equal(await page.evaluate(()=>world.hand.cachedFullImage),null);assert.equal(await page.evaluate(()=>MB_editor.project.main.scripts.length),0);}
 // Preserve upstream inline editing and choose a numeric keyboard for numbers.
 await page.evaluate(()=>{IDE.setUserPreference('blockSizePercent',100);window.numberBlock=MB_Parser.blockFor(['waitMillis',1000]);MB_editor.addBlockToScriptsAt(numberBlock,100,80);MorphicPreferences.isTouchDevice=true;numberBlock.inputs()[0].contents().edit();});
 assert.equal(await page.evaluate(()=>world.keyboardHandler.inputMode),'decimal');
 assert.equal(await page.locator('win-.cocube-number-input').count(),0);
 await page.evaluate(()=>world.cursor.target.selectAll());
 await cdp.send('Input.insertText',{text:'-12'});
 await page.keyboard.press('Enter');
 assert.equal(await page.evaluate(()=>numberBlock.inputs()[0].evaluate()),-12);
 await page.evaluate(()=>{window.textSample=new StringMorph('hello');textSample.isEditable=true;world.add(textSample);textSample.edit();});
 assert.equal(await page.evaluate(()=>world.keyboardHandler.inputMode),'text');
 await page.evaluate(()=>{world.stopEditing();textSample.destroy();});
 await page.screenshot({path:`/tmp/cocube-mb3-improved-${width}.png`});
 assert.deepEqual(errors,[]);await page.close();console.log('PASS '+width+'x'+height+' vertical block swipe, retained long-press, exact menu point, zoomed drag, inline numeric editing and ordinary text keyboard');
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
