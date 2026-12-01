const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright');
const base=process.env.COCUBE_TEST_URL||'http://127.0.0.1:4247';
const manifest=JSON.parse(fs.readFileSync('src/mb3-alpha/firmware/20261201/manifest.json','utf8'));
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
   localStorage.setItem('user-prefs',JSON.stringify({locale:'en'}));window.qaSerialChoices=0;
   Object.defineProperty(navigator,'serial',{value:{getPorts:async()=>[],requestPort:async()=>{qaSerialChoices++;throw new DOMException('User cancelled','NotFoundError')}}});
  });
  await page.goto(base);await page.waitForFunction(()=>window.CoCubeMB3Ready);
  const actual=await page.evaluate(async()=>{
   const data=await MB_Firmware.fetchVM(MB_ESPTool.vmNameForBoard('CoCube'));
   if(!data)throw new Error('Default firmware URL missing');
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data))).map(n=>n.toString(16).padStart(2,'0')).join('');
   return {hash,chip:MB_ESPTool.imageChip(data),size:data.length};
  });
  assert.equal(actual.hash,manifest.allInOneSHA256);assert.equal(actual.chip,'ESP32');assert.equal(actual.size,0x3F0000);
  await page.locator('.top-bar__main-menu-button.--settings').tap();
  await page.locator('#menu-settings button').filter({hasText:/^update firmware on board$/}).tap();
  await page.locator('.menu__button').filter({hasText:/^CoCube$/}).tap();
  const prompt=page.locator('win-.--confirm');await prompt.waitFor();
  fs.mkdirSync(process.env.COCUBE_QA_OUT||'artifacts/alpha-firmware-20261201',{recursive:true});
  await page.screenshot({path:(process.env.COCUBE_QA_OUT||'artifacts/alpha-firmware-20261201')+'/firmware-open-port.png'});
  await prompt.getByRole('button',{name:'Yes',exact:true}).tap();
  await page.waitForFunction(()=>qaSerialChoices===1);
  await page.waitForTimeout(250);
  assert.equal(await page.locator('win-.--inform').count(),0,'Port chooser cancellation must not report an error');
  // Run the actual updated VM and ask its firmware version through the IDE protocol.
  await page.evaluate(()=>GP.apiCall('board.connect',['Boardie']));
  await page.waitForFunction(()=>MB_connection.connectedToBoard()&&MB_connection.vmVersion!=null);
  assert.equal(await page.evaluate(()=>MB_connection.vmVersion),427);
  await page.evaluate(async()=>{
   window.qaValues=[];const handle=MB_connection.handleMessage;
   MB_connection.handleMessage=function(msg){if(msg[1]===18)qaValues.push(this.returnedValue(msg));return handle.call(this,msg)};
   const block=MB_Parser.blockFor(['[misc:interpolate]',0,100,50],true);
   MB_editor.addBlockToScriptsAt(block,60,80);MB_editor.scriptChanged();await MB_editor.codeManager.evalOnBoard(block);
  });
  await page.waitForFunction(()=>qaValues.length>0);assert.equal(await page.evaluate(()=>qaValues[0]),50);
  assert.deepEqual(errors,[]);
  console.log('PASS default CoCube firmware bytes, actual menu/port cancellation, actual Boardie VM427 version and new primitive execution; no physical Flash writes');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
