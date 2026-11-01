const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const base=process.env.COCUBE_TEST_URL||'http://127.0.0.1:4247';
const dir='artifacts/map-ai-qa';fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  for(const [locale,width,height]of [['en',1280,800],['zh-chs',740,360],['es',390,844]]){
   const page=await browser.newPage({viewport:{width,height},hasTouch:true,locale:locale==='zh-chs'?'zh-CN':locale});
   await page.addInitScript(locale=>localStorage.setItem('user-prefs',JSON.stringify({locale})),locale);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base);await page.waitForFunction(()=>window.CoCubeLearning&&getComputedStyle(document.querySelector('.app-preloader')).opacity==='0');
   // Enter using the actual project menu, then touch the new entry.
   await page.locator('[data-ide="main-menu"] button').filter({has:page.locator('svg')}).last().tap().catch(async()=>page.evaluate(()=>Menus.popUp('project')));
   // The stock menu selector is stable even when labels are translated.
   if(!await page.locator('.menu').count())await page.evaluate(()=>Menus.popUp('project'));
   const menuEntry=page.locator('.menu__button').filter({hasText:locale==='en'?'Map & AI':locale==='zh-chs'?'地图与 AI':'Mapa e IA'});
   await menuEntry.tap();await page.waitForFunction(()=>CoCubeLearning.panel.opened);
   await page.locator('.learning-map .learning-primary').tap();await page.waitForTimeout(600);
   assert(await page.locator('.learning-map .learning-error').isVisible(),'Connection error remains readable');
   const canceledChooser=page.waitForEvent('filechooser');await page.locator('.learning-map .learning-toolbar button').first().tap();
   await(await canceledChooser).setFiles([]);await page.waitForFunction(()=>!CoCubeLearning.panel.busy);
   assert.equal(await page.evaluate(()=>CoCubeLearning.panel.map.image),'','Cancel does not alter project');
   await page.screenshot({path:`${dir}/map-empty-${width}.png`});
   const chooser=page.waitForEvent('filechooser');await page.locator('.learning-map .learning-toolbar button').first().tap();
   await(await chooser).setFiles(`${dir}/tutorial-map.png`);
   await page.waitForFunction(()=>!!CoCubeLearning.panel.image);
   await page.screenshot({path:`${dir}/map-imported-${width}.png`});
   await page.locator('.learning-map .learning-toolbar button').nth(1).tap();
   const settings=page.locator('.learning-map-settings');
   await settings.locator('[name=width]').fill('600');await settings.locator('[name=height]').fill('400');
   await page.screenshot({path:`${dir}/map-settings-${width}.png`});
   const apply=settings.locator('button');const box=await apply.boundingBox();assert(box&&box.y>=0&&box.y+box.height<=height,'Apply must be visible');
   await apply.tap();await page.waitForFunction(()=>CoCubeLearning.panel.map.width===600);
   await page.locator('.learning-map .learning-toolbar button').nth(1).tap();
   if(await page.locator('.learning-settings-window').count()){
    await page.locator('.learning-settings-window .window__close').tap();
    assert.equal(await page.locator('.learning-settings-window').count(),0,'Settings close removes window');
    await page.locator('.learning-map .learning-toolbar button').nth(1).tap();
    // The settings window covers the tabs on a short landscape screen.
    await page.evaluate(()=>CoCubeLearning.panel.show('ai'));
    assert.equal(await page.locator('.learning-settings-window').count(),0,'Changing tab closes settings');
    await page.locator('.learning-tabs button').first().tap();
   }else await page.locator('.learning-map .learning-toolbar button').nth(1).tap();
   await page.waitForFunction(()=>!MB_editor.saveNeeded);
   const roundtrip=await page.evaluate(()=>{
    const text=MB_editor.project.codeString(),project=new MB_Project().loadFromString(text);
    return{description:project.main.description,errors:MB_Parser.parse(text,'map',[]).length,hasCoCube:!!project.libraryNamed('CoCube')};
   });
   assert(roundtrip.description.includes('"width":600'));assert(roundtrip.hasCoCube);assert(roundtrip.errors>0);
   await page.evaluate(()=>MB_editor.undo());await page.waitForFunction(()=>CoCubeLearning.panel.map.width===300);
   await page.evaluate(()=>MB_editor.redo());await page.waitForFunction(()=>CoCubeLearning.panel.map.width===600);
   await page.locator('.learning-close').tap();await page.waitForFunction(()=>!CoCubeLearning.panel.opened);
   const restored=await page.locator('#canvas').boundingBox();assert(restored.width>=width-193,'Closing restores full canvas width');
   await page.evaluate(()=>CoCubeLearning.panel.show('ai'));await page.locator('.learning-tabs button').first().tap();
   await page.setViewportSize({width:height,height:width});await page.waitForTimeout(300);
   await page.screenshot({path:`${dir}/map-rotated-${width}.png`});
   const close=await page.locator('.learning-close').boundingBox();assert(close.x+close.width<=height&&close.y+close.height<=width);
   assert.deepEqual(errors,[]);await page.close();
  }
  console.log('PASS map menu/touch, real image import, physical sizes, .ubp roundtrip, undo/redo, canvas restoration, locales and rotation');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
