// Touch and screenshot checks for the actual learning dialogs; no OS capture.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright');
const base=process.env.COCUBE_TEST_URL||'http://127.0.0.1:4247',dir='artifacts/map-ai-qa';
(async()=>{fs.mkdirSync(dir,{recursive:true});const browser=await chromium.launch({channel:'chrome',headless:true});
try{const page=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto(base);await page.waitForFunction(()=>window.CoCubeLearning);
for(const [width,height,locale]of [[1280,800,'en'],[1024,768,'es'],[740,360,'zh-chs'],[394,852,'es'],[360,800,'es']]){
 console.log('UI viewport',width,locale);await page.setViewportSize({width,height});await page.evaluate(async locale=>{if(!GetText.locales[locale])await new Promise(resolve=>GetText.readLocale(locale,resolve));GetText.setLocale(locale);await MB_editor.updateAfterLanguageChange();CoCubeLearning.panel.localize();CoCubeLearning.panel.hideForCoding();},locale);
 const mapTool=page.locator('[data-learning-tab=map]'),aiTool=page.locator('[data-learning-tab=ai]');
 assert.equal(await mapTool.innerText(),locale==='en'?'Map':locale.startsWith('zh')?'地图':'Mapa');
 assert.equal(await aiTool.innerText(),locale==='en'?'AI vision':locale.startsWith('zh')?'AI 识别':'Visión IA');
 assert(await page.evaluate(()=>!Menus.project.items.some(i=>typeof i.label==='function'&&/Map & AI|地图与 AI|Mapa e IA/.test(i.label()))),'Project menu no longer hides learning entry');
 await mapTool.tap();assert.equal(await mapTool.getAttribute('aria-expanded'),'true');
 assert.equal(await page.locator('.learning-map').isVisible(),true);
 await mapTool.tap();assert.equal(await page.locator('.learning-panel').isVisible(),false);assert.equal(await mapTool.getAttribute('aria-pressed'),'false');
 await mapTool.tap();await aiTool.tap();assert.equal(await mapTool.getAttribute('aria-pressed'),'false');assert.equal(await aiTool.getAttribute('aria-pressed'),'true');
 await page.locator('.learning-close').tap();assert.equal(await aiTool.getAttribute('aria-expanded'),'false');
 // A real project filename must remain visible and separate from every toolbar button.
 await page.evaluate(()=>{const title=document.querySelector('.top-bar__title');title.textContent='CoCube classroom project with a long file name';title.classList.add('--has-title');IDE.resize();});
 await page.waitForTimeout(100);
 assert(await page.evaluate(()=>{
  const buttons=[...document.querySelectorAll('.top-bar__main-menu>button,.top-bar__controls>button,.learning-topbar-button')];
  const rs=buttons.map(b=>b.getBoundingClientRect());const title=document.querySelector('.top-bar__title').getBoundingClientRect();
  const intersects=(a,b)=>a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1;
  return title.width>20&&rs.every((r,i)=>r.left>=0&&r.right<=innerWidth+1&&!intersects(r,title)&&rs.slice(i+1).every(s=>!intersects(r,s)));
 }),'Toolbar and filename stay in view without overlap');
 await page.screenshot({path:`${dir}/toolbar-closed-${width}-${locale}.png`});
 await mapTool.tap();await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-learning-tab=map]')).backgroundColor===getComputedStyle(document.querySelector('.--run')).color);await page.screenshot({path:`${dir}/toolbar-map-${width}-${locale}.png`});
 await aiTool.tap();await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-learning-tab=ai]')).backgroundColor===getComputedStyle(document.querySelector('.--run')).color);assert.equal(await mapTool.getAttribute('aria-pressed'),'false');await page.screenshot({path:`${dir}/toolbar-ai-${width}-${locale}.png`});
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
 await page.locator('.learning-examples').tap();await page.touchscreen.tap(3,3);assert.equal(await page.locator('.learning-examples-window').count(),0);
}
// At the narrow viewport, the simulator yields to the learning panel but keeps its VM alive.
await page.evaluate(()=>GP_openBoardie());await page.waitForFunction(()=>MB_connection.connectedToBoard()&&GP.boardie.iframe?.contentWindow.document.querySelector('#screen'),null,{timeout:60000});
assert.equal(await page.evaluate(()=>getComputedStyle(GP.boardie.element).visibility),'hidden');
assert(await page.evaluate(async()=>{if(MB_connection.coCubeLearningConnection)await MB_connection.coCubeLearningConnection;return MB_connection.sendMsgSync('pingMsg');}),'Hidden simulator still processes the real VM protocol');
await page.evaluate(()=>CoCubeLearning.panel.hideForCoding());assert.equal(await page.evaluate(()=>getComputedStyle(GP.boardie.element).visibility),'visible','Returning to code restores simulator');
await page.evaluate(()=>{CoCubeLearning.panel.show('ai');GP_closeBoardie();});
await page.evaluate(()=>IDE.element.classList.add('--dark-mode'));await page.locator('.learning-examples').tap();await page.screenshot({path:`${dir}/fixed-examples-dark.png`});
assert.deepEqual(errors,[]);console.log('PASS learning toolbar toggles, 4 modes × 5 viewport/locales, long filename layout, touch closing/scrolling and localized arguments');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
