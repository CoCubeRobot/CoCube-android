// Shared mobile fault scenarios, driven through the actual JS editor in a browser.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {chromium} = require('playwright');
const base = process.env.COCUBE_TEST_URL || 'http://127.0.0.1:4247';
const out = process.env.COCUBE_QA_OUT || 'artifacts/upstream-20261201';
fs.mkdirSync(out, {recursive:true});
const results=[];

(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try {
  for(const [width,height] of [[740,360],[1024,768],[1280,800]]) {
   const context=await browser.newContext({viewport:{width,height},hasTouch:true,locale:'en'});
   const page=await context.newPage(), errors=[], missing=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))missing.push(r.url())});
   await page.addInitScript(()=>localStorage.setItem('user-prefs',JSON.stringify({locale:'en'})));
   await page.goto(base);await page.waitForFunction(()=>window.CoCubeMB3Ready);
   await page.locator('.app-preloader').waitFor({state:'hidden'});
   const check=(name,value)=>{assert(value,name);results.push({width,height,name,passed:true})};
   const cdp=await context.newCDPSession(page);
   const tap=async point=>{
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
    await page.waitForTimeout(70);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   };
   // MB-KEY-01: the very first editing action after a fresh start is a real tap.
   const point=await page.evaluate(()=>{
    window.qaNumber=MB_Parser.blockFor(['waitMillis',2718]);
    MB_editor.addBlockToScriptsAt(qaNumber,50,55);MB_editor.updateProject();
    const s=qaNumber.inputs()[0].center(),r=world.worldCanvas.getBoundingClientRect();
    return {x:r.left+s.x*ZOOM,y:r.top+s.y*ZOOM};
   });
   await tap(point);await page.waitForFunction(()=>!!world.cursor);
   check('first touch opens a numeric editing target',await page.evaluate(()=>world.keyboardHandler.inputMode==='decimal'&&document.activeElement===world.keyboardHandler));
   await page.evaluate(()=>world.cursor.target.selectAll());
   await cdp.send('Input.insertText',{text:'-12'});await page.keyboard.press('Enter');
   check('numeric value is written back',await page.evaluate(()=>qaNumber.inputs()[0].evaluate()===-12));
   await tap(point);await page.waitForFunction(()=>!!world.cursor);
   check('same numeric field can reopen',await page.evaluate(()=>qaNumber.inputs()[0].evaluate()===-12));
   await page.keyboard.press('Escape');
   check('ending editing retains confirmed value',await page.evaluate(()=>qaNumber.inputs()[0].evaluate()===-12));
   await page.touchscreen.tap(width-25,height-90);
   check('canvas touch releases hidden keyboard focus',await page.evaluate(()=>document.activeElement!==world.keyboardHandler));

   // MODE/PROJ: restore/history must keep the same project and compiler owner.
   const ownership=await page.evaluate(async()=>{
    const p=MB_editor.project,c=MB_editor.codeManager;
    c.compiledBytesFor(qaNumber);
    MB_editor.updateProject();MB_editor.storeUndoState();
    const source=p.codeString();
    await MB_editor.restoreUndoState(source);
    return p===MB_editor.project&&c.project===p&&c.compiler.project===p&&MB_editor.project.functionNamed('ccmodule_gripper open')!=null;
   });
   check('history keeps project/compiler and robot dependencies aligned',ownership);

   // UI-DLG: use the real add-library window and its close button.
   await page.locator('.libraries__add-button').tap();
   const win=page.locator('browser-');await win.waitFor();
   const bounds=await win.boundingBox();
   check('library window fits visible screen',bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=width+1&&bounds.y+bounds.height<=height+1);
   await win.locator('.window__close svg').waitFor();
   await page.screenshot({path:`${out}/library-${width}.png`});
   await win.locator('.window__close').tap();await win.waitFor({state:'detached'});
   check('cancel library chooser preserves numeric script',await page.evaluate(()=>MB_editor.project.codeString().includes('-12')));

   // MB-LANG: actual language changes, not only inspecting translated strings.
   for(const locale of ['zh-chs','zh-cht','es','en']) {
    await page.evaluate(locale=>GetText.setLocale(locale),locale);
    await page.waitForFunction(locale=>GetText.currentLocale===locale,locale);
    await page.evaluate(async()=>{await MB_editor.coCubeLearningLanguageChange});
    check('language '+locale+' retains compiler/project',await page.evaluate(()=>MB_editor.codeManager.project===MB_editor.project&&MB_editor.project.functionNamed('CoCube move to')!=null));
    await page.locator('.top-bar__main-menu-button.--project').tap();
    await page.waitForFunction(()=>!!Menus.current());
    check('localized project menu has visible actions '+locale,await page.locator('.menu__button').count()>3);
    await page.touchscreen.tap(width-25,height-80);await page.waitForFunction(()=>!Menus.current());
   }

   // PROJ: browser save-dialog cancellation and exact UTF-8 project write/read.
   const saved=await page.evaluate(async()=>{
    MB_editor.project.main.description="CoCube 中文 español — child's project";
    MB_editor.updateProject();const original=MB_editor.project.codeString();
    const picker=window.showSaveFilePicker;
    window.showSaveFilePicker=async()=>{throw new DOMException('cancel','AbortError')};
    const wasUnsaved=MB_editor.unsavedEdits;
    await MB_editor.saveProject();
    const cancelPreserved=MB_editor.project.codeString()===original&&MB_editor.unsavedEdits===wasUnsaved;
    let blob;
    window.showSaveFilePicker=async()=>({name:'school-test.ubp',createWritable:async()=>({write:async data=>blob=data,close:async()=>{}})});
    await MB_editor.saveProject();window.showSaveFilePicker=picker;
    const text=await blob.text(),restored=new MB_Project().loadFromString(text);
    return {cancelPreserved,exact:text===original,description:restored.main.description,script:restored.codeString()};
   });
   check('save cancellation preserves project',saved.cancelPreserved);
   check('saved UTF-8 project round-trips unchanged',saved.exact&&saved.description.includes('中文 español')&&saved.script.includes('-12'));
   // Real export menu action produces PNG bytes with embedded program text.
   await page.evaluate(()=>{window.qaDownload=null;MB_editor.saveDataAsFile=(data,name,mime)=>window.qaDownload={data:Array.from(data),name,mime}});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:width-40,y:height-120}]});
   await page.waitForTimeout(450);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await page.waitForFunction(()=>!!Menus.current());
   const imageAction=page.locator('.menu__button').filter({hasText:/save a picture of all visible scripts/i});
   await imageAction.tap();
   const png=await page.evaluate(async()=>{
    const bytes=new Uint8Array(qaDownload.data),url=URL.createObjectURL(new Blob([bytes],{type:'image/png'})),image=new Image();
    try{image.src=url;await image.decode();const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
     const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;let colored=0;
     for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]>0&&Math.max(...pixels.slice(i,i+3))-Math.min(...pixels.slice(i,i+3))>40)colored++;
     return {name:qaDownload.name,header:qaDownload.data.slice(0,8),size:bytes.length,text:MB_ScriptPicture.getScriptText(bytes),colored};
    }finally{URL.revokeObjectURL(url)}
   });
   check('real menu exports PNG containing script',png.size>100&&png.header.join(',')==='137,80,78,71,13,10,26,10'&&png.text.includes('-12')&&png.colored>100);
   await page.screenshot({path:`${out}/editor-${width}.png`});
   assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
   await context.close();
   console.log('PASS release regression '+width+'x'+height);
  }
 } finally {
  fs.writeFileSync(`${out}/release-regression.json`,JSON.stringify({base,results,scope:'browser touch/editing/file/locale; no native keyboard or physical board'},null,2));
  await browser.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
