const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const base = process.env.COCUBE_TEST_URL || 'http://127.0.0.1:4242';
(async () => {
 const browser = await chromium.launch({channel:'chrome',headless:true});
 try {
  const page = await browser.newPage({viewport:{width:853,height:394},hasTouch:true,locale:'en'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('user-prefs',JSON.stringify({locale:'en'})));
  await page.goto(base+'/');await page.waitForFunction(()=>window.CoCubeMB3Ready);
  await page.locator('.app-preloader').waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>MB.clipboard.tabIndex),-1);
  const resources = await page.evaluate(async()=>{
   const paths=['Libraries/Other/Pseudorandomness.ubl','Libraries/Robots/ED1 Fantastic.ubl',
    'Libraries/Sound/Scales & Chords.ubl','Libraries/WorkInProgress/Nezha/PlanetX/Planet X Display.ubl'];
   const result=[];
   for(const path of paths){const response=await fetch(path);result.push({path,ok:response.ok,indexed:MB_Files.fileNames.includes(path)});}
   return result;
  });
  for(const item of resources)assert(item.ok&&item.indexed,item.path);
  assert.equal(await page.evaluate(()=>MB_Files.fileNames.includes('Libraries/Robots/ED1 Fantàstic.ubl')),false);
  // Rebuilding a custom call must keep a real colour slot and the chosen colour.
  const colour=await page.evaluate(()=>{
   const hat=MB_editor.createFunction('upstream colour %shade',false),op=hat.definedFunctionName();
   MB_editor.project.recordBlockSpec(op,{blockType:' ',opName:op,specString:'colour _',slotTypes:'color',defaults:[]});
   const call=MB_Parser.blockForDecompiled({selector:op,args:[null],isReporter:false,next:null});
   MB_editor.addBlockToScriptsAt(call,100,75);MB_editor.updateCallsOf(op);
   let fresh=MB_editor.scripts.children.find(b=>b instanceof BlockMorph&&b.selector===op);
   const initial=fresh.inputs()[0] instanceof ColorSlotMorph;
   fresh.inputs()[0].setContents(new Color(17,42,220));MB_editor.updateCallsOf(op);
   fresh=MB_editor.scripts.children.find(b=>b instanceof BlockMorph&&b.selector===op);
   const value=fresh.inputs()[0].evaluate();
   const node=fresh.expression();const reloaded=MB_Parser.blockForDecompiled(node);
   return {initial,rebuilt:fresh.inputs()[0] instanceof ColorSlotMorph,
    reloaded:reloaded.inputs()[0] instanceof ColorSlotMorph,rgb:[value.r,value.g,value.b]};
  });
  assert(colour.initial&&colour.rebuilt&&colour.reloaded);assert.deepEqual(colour.rgb,[17,42,220]);
  // Move a definition with real touch events from the canvas onto a library row.
  const entry=page.locator('[data-ide="libraries-list"] .category-button').filter({hasText:'CoCube Module'});
  await entry.scrollIntoViewIfNeeded();const row=await entry.boundingBox();assert(row);
  const point=await page.evaluate(()=>{
   window.dropHat=MB_editor.createFunction('upstream touch library',false);
   dropHat.setPosition(new Point(MB_editor.scripts.left()+70,MB_editor.scripts.top()+60));
   const r=world.worldCanvas.getBoundingClientRect();return{x:r.left+(dropHat.left()+20)*ZOOM,y:r.top+(dropHat.top()+10)*ZOOM};
  });
  const cdp=await page.context().newCDPSession(page);
  const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
  await touch('touchStart',point.x,point.y);
  for(let i=1;i<=16;i++){await touch('touchMove',point.x+(row.x+row.width/2-point.x)*i/16,point.y+(row.y+row.height/2-point.y)*i/16);await page.waitForTimeout(20);}
  await touch('touchEnd');
  await page.waitForFunction(()=>MB_editor.project.libraryNamed('CoCube Module').functions.some(f=>f.functionName==='upstream touch library'));
  assert.equal(await page.evaluate(()=>MB_editor.project.main.functions.some(f=>f.functionName==='upstream touch library')),false);
  // Replacing a saved-in-progress project must remove its old recovery record.
  await page.evaluate(async()=>{MB_editor.addBlockToScriptsAt(MB_Parser.blockFor(['waitMillis',111]),100,100);MB_editor.updateProject();MB_editor.unsavedEdits=true;await MB_editor.autosave.writeNow();});
  assert(await page.evaluate(()=>MB_editor.autosave.writes>0));
  await page.evaluate(()=>{void MB_editor.newProject();});
  await page.locator('win-:is(.confirm,.--confirm) .window__buttons button').filter({hasText:/^Yes$/}).tap();
  await page.waitForFunction(()=>MB_editor.project.main.scripts.length===0&&!!MB_editor.project.libraryNamed('CoCube Module'));
  await page.reload();await page.waitForFunction(()=>window.CoCubeMB3Ready);
  assert.equal(await page.locator('win-:is(.confirm,.--confirm)').count(),0);
  assert.equal(await page.evaluate(()=>MB_editor.project.main.scripts.length),0);
  await page.evaluate(async()=>{
   MB_editor.addBlockToScriptsAt(MB_Parser.blockFor(['waitMillis',111]),100,100);
   MB_editor.updateProject();MB_editor.unsavedEdits=true;await MB_editor.autosave.writeNow();
   void MB_editor.openProjectFromString('GP Scripts\nscript 100 100 {waitMillis 222}\n','upstream-open.ubp');
  });
  await page.locator('win-:is(.confirm,.--confirm) .window__buttons button').filter({hasText:/^Yes$/}).tap();
  await page.waitForFunction(()=>MB_editor.projectName==='upstream-open.ubp');
  assert.equal(await page.evaluate(()=>MB_editor.scripts.children.find(b=>b instanceof BlockMorph&&b.selector==='waitMillis').inputs()[0].evaluate()),222);
  await page.reload();await page.waitForFunction(()=>window.CoCubeMB3Ready);
  assert.equal(await page.locator('win-:is(.confirm,.--confirm)').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS updated library resources/index, clipboard tab order, custom colour rebuild/roundtrip, touch definition-to-library drop and no stale autosave after New/Open');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
