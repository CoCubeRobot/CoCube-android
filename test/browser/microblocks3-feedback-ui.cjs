const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright');
const base=process.env.COCUBE_TEST_URL||'http://127.0.0.1:4247',dir='artifacts/feedback-20261104/qa';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));fs.mkdirSync(dir,{recursive:true});
  await page.goto(base);await page.waitForFunction(()=>window.CoCubeLearning);
  assert(await page.evaluate(()=>['CoCube','CoCube Module','LED Display','8 Bit Graphics'].every(name=>MB_editor.project.libraryNamed(name))),'Bundled robot/display dependencies');
  await page.evaluate(()=>CoCubeLearning.bridge.addAIBlocks());
  for(const [width,height,locale]of [[1280,800,'en'],[740,360,'zh-chs'],[394,852,'es'],[360,780,'zh-chs']]){
   await page.setViewportSize({width,height});
   await page.evaluate(locale=>GetText.setLocale(locale),locale);
   await page.waitForFunction(locale=>GetText.currentLocale===locale,locale);
   await page.evaluate(async()=>{await MB_editor.coCubeLearningLanguageChange;CoCubeLearning.panel.show('map');});
   await page.waitForTimeout(250);
   await page.evaluate(()=>CoCubeLearning.panel.standardMapsButton.click());
   const choices=page.locator('.learning-map-choice');assert.equal(await choices.count(),3);
   await page.screenshot({path:`${dir}/maps-picker-${width}-${locale}.png`});
   const bounds=await page.locator('.learning-maps-window').boundingBox();assert(bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=width+1&&bounds.y+bounds.height<=height+1,'Map chooser fits viewport');
   await choices.nth(0).tap();await page.waitForFunction(()=>!CoCubeLearning.panel.mapsWindow&&CoCubeLearning.panel.image);
   assert(await page.evaluate(()=>CoCubeLearning.panel.map.width===300&&CoCubeLearning.panel.map.height===200&&MB_editor.project.main.description.includes('[cocube-map-v1]')),'Preset is embedded in project');
   await page.screenshot({path:`${dir}/maze-${width}-${locale}.png`});
   for(const i of [1,2]){
    await page.evaluate(()=>CoCubeLearning.panel.standardMapsButton.click());await choices.nth(i).tap();await page.waitForFunction(()=>!CoCubeLearning.panel.mapsWindow&&CoCubeLearning.panel.image);
   }
   await page.evaluate(()=>CoCubeLearning.panel.standardMapsButton.click());await page.touchscreen.tap(2,2);
   assert.equal(await page.locator('.learning-maps-window').count(),0,'Outside tap closes map chooser');
   await page.evaluate(()=>{CoCubeLearning.panel.hideForCoding();MB_editor.selectLibrary('CoCube AI');});await page.waitForTimeout(250);
   assert.equal(await page.evaluate(()=>MB_editor.palette.contents.children.filter(b=>b instanceof HatBlockMorph).length),6);
   await page.screenshot({path:`${dir}/ai-palette-${width}-${locale}.png`});
  }
  // An initial compatible CoCube connection must not fetch version.json or
  // open an upgrade prompt. Older/incompatible boards retain the stock path.
  assert.equal(await page.evaluate(async()=>{
   const c=new MB_Connection();c.boardType='CoCube';c.vmVersion=392;
   c.readVersionFile=()=>{throw new Error('Automatic version request');};return c.checkVmVersion();
  }),false);
  for(const boardType of ['ESP32','micro:bit','QMP','CoCube']){
   const vmVersion=boardType==='CoCube'?299:392;
   const result=await page.evaluate(async({boardType,vmVersion})=>{
    const c=new MB_Connection();c.boardType=boardType;c.vmVersion=vmVersion;
    let checks=0;c.readVersionFile=async()=>{checks++;c.latestVmVersion=vmVersion;};
    return {updating:await c.checkVmVersion(),checks};
   },{boardType,vmVersion});
   assert.deepEqual(result,{updating:false,checks:1},`${boardType} retains upstream firmware check`);
  }
  await page.setViewportSize({width:1280,height:800});
  await page.evaluate(()=>CoCubeAndroid.showIcon());
  await page.waitForFunction(()=>CoCubeAndroid.iconActive());
  assert.equal(await page.evaluate(()=>CoCubeLearning.vision.phase),'off');
  assert.equal(await page.evaluate(()=>MB_editor.resultBubbles.size),0);
  await page.screenshot({path:`${dir}/icon-after-switch.png`});
  await page.evaluate(()=>CoCubeAndroid.hideIcon());
  assert(await page.locator('[data-editor-switch="icon"]').isVisible());
  assert.deepEqual(errors,[]);
  console.log('PASS standard maps/persistence, translated six-hat palette, four viewports, outside dismissal, robot display dependencies, compatible firmware prompt and ICON handoff');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
