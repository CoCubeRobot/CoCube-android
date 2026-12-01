// Chromium's media-device pipeline + real MicroBlocks WASM VM. No getUserMedia
// replacement and no synthetic CRC/task responses. Camera footage is local QA data.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const base=process.env.COCUBE_TEST_URL||'http://127.0.0.1:4247',dir='artifacts/map-ai-qa';
fs.mkdirSync(dir,{recursive:true});
const video=path.resolve(dir,'camera-hand-blank-hand.y4m'),still=path.resolve(dir,'camera-hand-still.y4m');
execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-loop','1','-i',`${dir}/thumb_up.jpg`,'-vf','scale=640:480:force_original_aspect_ratio=decrease,pad=640:480:(ow-iw)/2:(oh-ih)/2','-t','0.1','-r','15','-pix_fmt','yuv420p',still]);
const input=fs.readFileSync(still),headerEnd=input.indexOf(10)+1,frameStart=input.indexOf(Buffer.from('FRAME\n'),headerEnd)+6;
const frame=input.subarray(frameStart,frameStart+640*480*3/2),blank=Buffer.alloc(frame.length,128);blank.fill(16,0,640*480);
const fd=fs.openSync(video,'w');fs.writeSync(fd,input.subarray(0,headerEnd));
for(const [image,count]of [[frame,90],[blank,45],[frame,90]])for(let i=0;i<count;i++){fs.writeSync(fd,'FRAME\n');fs.writeSync(fd,image);}fs.closeSync(fd);
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-fake-device-for-media-stream',`--use-file-for-fake-video-capture=${video}`,'--use-fake-ui-for-media-stream']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true,locale:'en'}),errors=[],unknown=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Skipping unknown op|Unknown variable|uncaught|Aborted\(/i.test(m.text()))unknown.push(m.text());});
  await page.addInitScript(()=>{
   localStorage.setItem('user-prefs',JSON.stringify({locale:'en'}));window.qaSamples=[];window.qaTaskEvents=[];window.qaReturned=[];window.qaSends=[];
   const readable=new ReadableStream({start(controller){window.qaSerialRead=controller;}});
   const writable=new WritableStream({write(bytes){window.qaVM.contentWindow.postMessage(new Uint8Array(bytes),'*');}});
   const port={readable,writable,open:async()=>{},close:async()=>{},setSignals:async()=>{},getInfo:()=>({usbVendorId:0x1234})};
   Object.defineProperty(navigator,'serial',{value:{requestPort:async()=>port}});
  });
  await page.goto(base);await page.waitForFunction(()=>window.CoCubeLearning&&getComputedStyle(document.querySelector('.app-preloader')).opacity==='0');
  await page.evaluate(()=>{
   window.qaVM=document.createElement('iframe');qaVM.src='/boardie/vm.html';qaVM.style.cssText='position:fixed;width:240px;height:240px;right:0;bottom:0;pointer-events:none;opacity:0.01';document.body.append(qaVM);
   window.addEventListener('message',event=>{if(event.source===qaVM.contentWindow&&ArrayBuffer.isView(event.data))qaSerialRead.enqueue(new Uint8Array(event.data));});
  });
  await page.waitForFunction(()=>qaVM.contentWindow.keys&&qaVM.contentWindow.Module._getScripts);
  // A serial board services input continuously. Boardie's display frame loop
  // processes only one message per frame; run that same WASM loop at 1ms
  // for this serial adapter so camera updates do not pile up behind 60Hz.
  await page.evaluate(()=>qaVM.contentWindow.Module._emscripten_set_main_loop_timing(0,1));
  await page.evaluate(()=>{const fn=MB_connection.justConnected;MB_connection.justConnected=async function(){await fn.call(this);window.qaConnected=true;};return MB_connection.connect('serial');});
  await page.waitForFunction(()=>window.qaConnected,null,{timeout:60000});
  console.log('Real WASM VM version',await page.evaluate(()=>MB_connection.vmVersion));
  const firmwareNotice=page.locator('win-:is(.inform,.--inform)').filter({hasText:'Firmware version'});
  if(await firmwareNotice.count())await firmwareNotice.getByRole('button',{name:/^ok$/i}).tap();
  await page.evaluate(()=>{
   const send=MB_connection.sendMsg;MB_connection.sendMsg=function(...args){if(['stopAllMsg','stopChunkMsg','startChunkMsg','deleteChunkMsg','storeChunkMsg'].includes(args[0]))qaSends.push({op:args[0],id:args[1],time:Date.now()});return send.apply(this,args)};
   const handle=MB_connection.handleMessage;MB_connection.handleMessage=function(msg){if([17,19].includes(msg[1]))qaTaskEvents.push({op:msg[1],chunk:msg[2],error:msg[1]===19?this.errorString(msg[5]):null,time:Date.now()});if(msg[1]===18)qaReturned.push({chunk:msg[2],value:this.returnedValue(msg)});return handle.call(this,msg);};
   const vision=CoCubeLearning.vision,result=vision.onResult;vision.onResult=function(s){qaSamples.push({hand:!!s?.hand,gesture:s?.gestureID,time:Date.now()});return result.call(this,s);};
   CoCubeLearning.panel.show('ai');
  });
  await page.locator('.learning-ai .learning-primary').tap();
  await page.waitForFunction(()=>CoCubeLearning.vision.snapshot?.hand&&CoCubeLearning.bridge.services.has('ai'),null,{timeout:60000});
  const compiled=await page.evaluate(()=>{
   const f=MB_editor.project.libraryNamed('CoCube AI').functions.find(f=>f.functionName==='_CoCube AI receive');
   return new MB_Compiler(MB_editor.project,MB_editor.codeManager).instructionsFor(f);
  });
  assert(compiled.some(i=>i[0]==='incrementGlobal'),'Watchdog must decrement its lease');
  assert(compiled.some(i=>i[0]==='waitMillis'),'Watchdog must yield with a real delay');
  assert(compiled.some(i=>['jmp','longJmp','jmpFalse','jmpTrue'].includes(i[0])&&i[1]<0),'Watchdog must contain a backward loop');
  await page.waitForTimeout(18000);
  assert.equal(await page.evaluate(()=>CoCubeLearning.vision.phase),'running','Continuous detection must not close camera');
  assert(await page.evaluate(()=>qaSamples.length>60),'Continuous browser camera frames');
  assert(await page.evaluate(()=>{let seen=false,lost=false;return qaSamples.some(s=>{if(s.hand){if(lost)return true;seen=true;}else if(seen)lost=true;return false;});}),'Hand disappearance and return must recover');
  const helper=await page.evaluate(()=>CoCubeLearning.bridge.services.get('ai').id);
  console.log('Watchdog evidence',await page.evaluate(id=>({id,events:qaTaskEvents.filter(e=>e.chunk===id),sends:qaSends,firstSample:qaSamples[0]?.time,samples:qaSamples.length,maxFrameGap:Math.max(0,...qaSamples.slice(1).map((s,i)=>s.time-qaSamples[i].time))}),helper));
  // Uploading a reused chunk emits taskDone before the first start in upstream.
  // Only an end after the actual start is an unexpected watchdog termination.
  assert.equal(await page.evaluate(id=>{const start=qaSends.find(e=>e.op==='startChunkMsg'&&e.id===id);return qaTaskEvents.filter(e=>e.chunk===id&&e.time>=start.time).length},helper),0,'Real VM watchdog must remain alive after starting while heartbeats arrive');
  await page.waitForFunction(()=>CoCubeLearning.vision.snapshot?.gestureID===3);
  for(const [selector,expected]of [['CoCube AI available',true],['CoCube AI hand detected',true],['CoCube AI gesture','Thumb up']]){
   const id=await page.evaluate(async selector=>{
    const b=MB_Parser.blockFor([selector],true);MB_editor.addBlockToScriptsAt(b,100,80+qaReturned.length*65);MB_editor.scriptChanged();
    await MB_editor.codeManager.evalOnBoard(b);
    const entry=MB_editor.codeManager.chunkEntryForBlock(b);if(selector==='CoCube AI available')window.qaAvailableID=entry[0];return entry[0];
   },selector);
   await page.waitForFunction(id=>qaReturned.some(r=>r.chunk===id)||qaTaskEvents.some(e=>e.chunk===id),id);
   assert.equal(await page.evaluate(id=>qaTaskEvents.find(e=>e.chunk===id)?.error??null,id),null,'Reporter must not fail on the VM');
   assert.equal(await page.evaluate(id=>qaReturned.find(r=>r.chunk===id)?.value,id),expected,'Reporter value executed on the real VM: '+selector);
   console.log('VM reporter',selector,expected);
  }
  // End the actual running helper on the VM. This must not end the camera.
  const stopTime=await page.evaluate(id=>{const time=Date.now();MB_editor.codeManager.stopRunningChunk(id);return time},helper);
  await page.waitForFunction(({id,time})=>qaTaskEvents.some(e=>e.chunk===id&&e.time>=time),{id:helper,time:stopTime});
  assert.equal(await page.evaluate(()=>CoCubeLearning.vision.phase),'running');
  const returnsBefore=await page.evaluate(()=>{const count=qaReturned.length;MB_editor.codeManager.runChunk(qaAvailableID);return count;});
  await page.waitForFunction(count=>qaReturned.length>count,returnsBefore);
  assert.equal(await page.evaluate(count=>qaReturned.slice(count).find(r=>r.chunk===qaAvailableID).value,returnsBefore),false,'Ended helper immediately invalidates AI values on the VM');
  await page.waitForFunction(()=>CoCubeLearning.bridge.services.has('ai'),null,{timeout:10000});
  await page.waitForFunction(()=>CoCubeLearning.vision.snapshot?.hand);
  await page.screenshot({path:`${dir}/camera-real-vm.png`});
  await page.locator('.learning-close').tap();
  assert.equal(await page.evaluate(()=>CoCubeLearning.vision.phase),'off');
  assert.equal(await page.evaluate(()=>CoCubeLearning.vision.stream),null);
  assert.deepEqual(unknown,[]);assert.deepEqual(errors,[]);
  console.log('PASS browser getUserMedia pipeline, real VM watchdog execution, sustained detection and disappearance/recovery, helper restart without closing preview, explicit close releases camera');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
