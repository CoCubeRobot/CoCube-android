// Touch and screenshot checks for the actual learning dialogs; no OS capture.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright');
const base=process.env.COCUBE_TEST_URL||'http://127.0.0.1:4247',dir='artifacts/map-ai-qa';
(async()=>{fs.mkdirSync(dir,{recursive:true});const browser=await chromium.launch({channel:'chrome',headless:true});
try{const page=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto(base);await page.waitForFunction(()=>window.CoCubeLearning);
for(const [width,height,locale]of [[1280,800,'en'],[740,360,'zh-chs'],[394,852,'es']]){
 await page.setViewportSize({width,height});await page.evaluate(async locale=>{GetText.setLocale(locale);await MB_editor.updateAfterLanguageChange();CoCubeLearning.panel.localize();CoCubeLearning.panel.show('ai');},locale);
 for(const mode of ['hands','body','face','objects']){
  await page.locator('.learning-ai>.learning-toolbar select').selectOption(mode);await page.locator('.learning-examples').tap();
  const dialog=page.locator('.learning-examples-window');await dialog.waitFor();
  const r=await dialog.boundingBox();assert(r.x>=0&&r.y>=0&&r.x+r.width<=width+1&&r.y+r.height<=height+1,'Dialog within viewport');
  if(mode==='objects'){
   const picker=dialog.locator('.learning-example-target select');assert.equal(await picker.locator('option').count(),12);await picker.selectOption('cat');
   await page.screenshot({path:`${dir}/fixed-examples-${mode}-${width}-${locale}.png`});
   await dialog.locator('.learning-example').first().tap();await dialog.waitFor({state:'detached'});
   assert(await page.evaluate(()=>{const bs=MB_editor.scriptsPane().children.filter(b=>b instanceof BlockMorph);return bs.at(-1).allBlocks().some(b=>b.selector==='CoCube AI object detected'&&b.inputs()[0].evaluate()==='ai;cat');}),'Target choice inserted into real block');
   await page.evaluate(()=>CoCubeLearning.panel.show('ai'));await page.locator('.learning-examples').tap();assert.equal(await page.locator('.learning-example-target select').inputValue(),'cat','Target choice persists');
  }else await page.screenshot({path:`${dir}/fixed-examples-${mode}-${width}-${locale}.png`});
  // Scroll to the last card, then close via touch even on the smallest layout.
  const last=page.locator('.learning-examples-window .learning-example').last();await last.scrollIntoViewIfNeeded();const rect=await last.boundingBox();assert(rect.y>=0&&rect.y+rect.height<=height+1,'Last card reachable by scrolling');
  await page.locator('.learning-examples-window .window__close').tap();assert.equal(await dialog.count(),0);
 }
 await page.locator('.learning-examples').tap();await page.keyboard.press('Escape');assert.equal(await page.locator('.learning-examples-window').count(),0);
 await page.locator('.learning-examples').tap();await page.touchscreen.tap(3,Math.round(height/2));assert.equal(await page.locator('.learning-examples-window').count(),0);
}
// At the narrow viewport, the simulator yields to the learning panel but keeps its VM alive.
await page.evaluate(()=>GP_openBoardie());await page.waitForFunction(()=>MB_connection.connectedToBoard()&&GP.boardie.iframe?.contentWindow.O,null,{timeout:60000});
assert.equal(await page.evaluate(()=>getComputedStyle(GP.boardie.element).visibility),'hidden');
assert(await page.evaluate(async()=>{if(MB_connection.coCubeLearningConnection)await MB_connection.coCubeLearningConnection;return MB_connection.sendMsgSync('pingMsg');}),'Hidden simulator still processes the real VM protocol');
await page.evaluate(()=>CoCubeLearning.panel.hideForCoding());assert.equal(await page.evaluate(()=>getComputedStyle(GP.boardie.element).visibility),'visible','Returning to code restores simulator');
await page.evaluate(()=>{CoCubeLearning.panel.show('ai');GP_closeBoardie();});
await page.evaluate(()=>IDE.element.classList.add('--dark-mode'));await page.locator('.learning-examples').tap();await page.screenshot({path:`${dir}/fixed-examples-dark.png`});
assert.deepEqual(errors,[]);console.log('PASS 4 modes × 3 viewport/locales, touch closing/scrolling, selectable object target and localized generated arguments');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
