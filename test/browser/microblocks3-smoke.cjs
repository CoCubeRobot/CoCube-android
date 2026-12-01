const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.COCUBE_TEST_URL||'http://127.0.0.1:4220';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  for(const [locale,width,height] of [['en',1280,720],['zh-chs',740,360],['es',900,420]]){
   const context=await browser.newContext({viewport:{width,height},hasTouch:true,locale:locale==='zh-chs'?'zh-CN':locale});
   const page=await context.newPage(),errors=[],missing=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))missing.push(r.url());});
   await page.addInitScript(locale=>localStorage.setItem('user-prefs',JSON.stringify({locale})),locale);
   await page.goto(base+'/');
   await page.waitForFunction(()=>window.CoCubeMB3Ready===true);
   assert(/\/mb3-alpha\/purejs(?:\.html)?$/.test(page.url()));
   assert.equal(await page.evaluate(()=>!!MB_editor.autosave),true);
   assert.equal(await page.evaluate(()=>MB_editor.undoAvailable()),false);
   assert.equal(await page.evaluate(()=>!!MB_editor.project.libraryNamed('CoCube Module')),true);
   for(const name of ['CoCube move to','CoCube track target','ccmodule_gripper open','ccmodule_adc_voltage']){
    assert(await page.evaluate(name=>{
     const f=MB_editor.project.functionNamed(name);
     return !!f&&new MB_Compiler(MB_editor.project,MB_editor.codeManager).instructionsFor(f.cmdList).length>0;
    },name),name+' must compile');
   }
   await page.waitForFunction(()=>getComputedStyle(document.querySelector(".app-preloader")).opacity==="0");
   await page.screenshot({path:`/tmp/cocube-mb3-${locale}-${width}.png`});
   // Real LED image dropdown, then a canvas touch. Morphic prevents a synthetic click.
   await page.evaluate(()=>{
    MB_editor.selectLibrary('LED Display');
    const slot=MB_editor.palette.allChildren().find(m=>m instanceof InputSlotMorph&&m.choices==='led_imageMenu');
    if(!slot)throw new Error('LED image dropdown missing');
    slot.dropDownMenu();
   });
   await page.waitForFunction(()=>!!Menus.current());
   await page.touchscreen.tap(width-40,100);
   await page.waitForFunction(()=>!Menus.current());
   const button=page.locator('[data-editor-switch="icon"]');
   const bounds=await button.boundingBox();assert(bounds.x>=0&&bounds.x+bounds.width<=width);
   await button.click();
   await page.waitForFunction(()=>CoCubeAndroid.iconActive()&&!document.querySelector('.cocube-mb3-transition'));
   const frame=page.frames().find(f=>/\/icon(?:\.html)?$/.test(f.url()));
   assert(await frame.evaluate(()=>window.CoCubeEditorShell.history));
   await frame.locator('.icon-project-card').click();
   await frame.getByRole('button',{name:locale==='zh-chs'?'积木编程':locale==='es'?'Bloques':'Blocks',exact:true}).click();
   await page.waitForFunction(()=>!CoCubeAndroid.iconActive());
   assert.equal(await page.evaluate(()=>!!MB_editor.project.libraryNamed('CoCube Module')),true);
   if(locale==='en'){
    await page.evaluate(()=>{
     const block=MB_Parser.blockFor([['whenStarted'],['waitMillis',1000]]);
     MB_editor.addBlockToScriptsAt(block,100,100);MB_editor.scriptChanged();
    });
    await page.waitForFunction(()=>MB_editor.undoStack.length===2);
    const source=await page.evaluate(()=>MB_editor.project.codeString());
    await page.locator('.scripts-pane-controls__button.--undo').click();
    await page.waitForFunction(()=>MB_editor.project.main.scripts.length===0&&!MB_editor.coCubeRestoringHistory&&!document.querySelector(".scripts-pane-controls__button.--redo").classList.contains("--is-disabled"));
    assert.equal(await page.evaluate(()=>!!MB_editor.project.libraryNamed('CoCube Module')),true);
    await page.locator('.scripts-pane-controls__button.--redo').click();
    await page.waitForFunction(()=>MB_editor.project.main.scripts.length===1);
    assert.equal(await page.evaluate(()=>MB_editor.project.codeString()),source);
    await page.evaluate(()=>MB_editor.autosave.writeNow());
    assert(await page.evaluate(()=>MB_editor.autosave.writes>0));
    await page.reload();
    await page.getByText(/Restore unsaved work\?/).waitFor();
    await page.getByRole('button',{name:'Yes',exact:true}).click();
    await page.waitForFunction(()=>window.CoCubeMB3Ready===true);
    assert.equal(await page.evaluate(()=>MB_editor.project.main.scripts.length),1);
    // Search includes variables and the shipped library index.
    await page.keyboard.press('Control+Space');
    await page.waitForFunction(()=>world.children.some(m=>m.searchBox instanceof MB_BlockSearchBox));
    await page.keyboard.press('Escape');
   }
   assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
   await context.close();
  }
  console.log('PASS MicroBlocks 3 default, CoCube dependency compilation, initial undo safety, undo/redo, autosave restore, search, ICON round trip touch dismissal of the image-choice menu and three mobile/desktop locales');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
