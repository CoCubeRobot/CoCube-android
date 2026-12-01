// Real local MediaPipe models + actual WASM bytecode execution. Canvas footage
// makes detection/loss reproducible; the separate camera-vm test uses Chromium's
// native media-device pipeline. No manufactured task/CRC/value replies here.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright');
const nativeBoardie=process.env.COCUBE_TEST_NATIVE_BOARDIE==='1';
const base=process.env.COCUBE_TEST_URL||'http://127.0.0.1:4247',dir='artifacts/map-ai-qa';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true,locale:'en'}),errors=[],bad=[],external=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Skipping unknown op|Unknown variable|Failed to save chunk|Unknown chunk index|Aborted\(/i.test(m.text()))bad.push(m.text());});
  await page.route('**/*',r=>{
   const u=r.request().url(),match=u.match(/\/qa\/(hands|body|face|objects)\.jpg$/);
   if(match)return r.fulfill({body:fs.readFileSync(`${dir}/${{hands:'thumb_up',body:'pose',face:'face',objects:'objects'}[match[1]]}.jpg`),contentType:'image/jpeg'});
   if(!u.startsWith(base)&&!u.startsWith('blob:')){external.push(u);return r.abort();}return r.continue();
  });
  await page.addInitScript(base=>{
   localStorage.setItem('user-prefs',JSON.stringify({locale:'en'}));window.qaGraphs=[];window.qaTaskEvents=[];window.qaReturned=[];window.qaBroadcasts=[];window.qaStreams=[];window.qaBlank=false;
   const readable=new ReadableStream({start(controller){window.qaSerialRead=controller;}});
   const writable=new WritableStream({write(bytes){window.qaVM.contentWindow.postMessage(new Uint8Array(bytes),'*');}});
   Object.defineProperty(navigator,'serial',{value:{requestPort:async()=>({readable,writable,open:async()=>{},close:async()=>{},setSignals:async()=>{},getInfo:()=>({usbVendorId:0x1234})})}});
   navigator.mediaDevices.getUserMedia=async()=>{
    if(window.qaDenyCamera)throw Object.assign(new Error('denied'),{name:'NotAllowedError'});
    const image=new Image();image.src=base+'/qa/'+CoCubeLearning.panel.aiMode.value+'.jpg';await image.decode();
    const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const ctx=canvas.getContext('2d');
    const draw=()=>{if(qaBlank){ctx.fillStyle='#000';ctx.fillRect(0,0,canvas.width,canvas.height);}else ctx.drawImage(image,0,0);};draw();
    const stream=canvas.captureStream(15);const timer=setInterval(()=>{if(stream.getVideoTracks()[0].readyState==='ended')clearInterval(timer);else draw();},60);qaStreams.push(stream);return stream;
   };
  },base);
  await page.goto(base);await page.waitForFunction(()=>window.CoCubeLearning&&getComputedStyle(document.querySelector('.app-preloader')).opacity==='0');
  if(nativeBoardie){
   await page.evaluate(()=>{const fn=MB_connection.justConnected;MB_connection.justConnected=async function(){await fn.call(this);qaConnected=true;};GP.apiCall('board.connect',['Boardie']);});
   await page.waitForFunction(()=>GP.boardie.iframe?.contentWindow.document.querySelector('#screen'));
   await page.evaluate(()=>qaVM=GP.boardie.iframe);
  }else{
  await page.evaluate(()=>{
   window.qaVM=document.createElement('iframe');qaVM.src='/boardie/vm.html';qaVM.style.cssText='position:fixed;width:240px;height:240px;right:0;bottom:0;pointer-events:none;opacity:0.01';document.body.append(qaVM);
   window.addEventListener('message',e=>{if(e.source===qaVM.contentWindow&&ArrayBuffer.isView(e.data))qaSerialRead.enqueue(new Uint8Array(e.data));});
  });
  await page.waitForFunction(()=>qaVM.contentWindow.keys&&qaVM.contentWindow.Module._getScripts);await page.evaluate(()=>qaVM.contentWindow.Module._emscripten_set_main_loop_timing(0,1));
  await page.evaluate(()=>{const fn=MB_connection.justConnected;MB_connection.justConnected=async function(){await fn.call(this);qaConnected=true;};return MB_connection.connect('serial');});
  }
  await page.waitForFunction(()=>window.qaConnected,null,{timeout:60000});
  const notice=page.locator('win-:is(.inform,.--inform)').filter({hasText:'Firmware version'});if(await notice.count())await notice.getByRole('button',{name:/^ok$/i}).tap();
  await page.evaluate(()=>{
   const handle=MB_connection.handleMessage;MB_connection.handleMessage=function(msg){
    if([17,19].includes(msg[1]))qaTaskEvents.push({op:msg[1],chunk:msg[2],error:msg[1]===19?this.errorString(msg[5]):null});
    if(msg[1]===20&&msg[2]===254)qaGraphs.push(this.returnedValue(msg));
    if(msg[1]===18)qaReturned.push({chunk:msg[2],value:this.returnedValue(msg)});
    if(msg[1]===27)qaBroadcasts.push(this.bytesToString(msg.slice(5)).replace(/\0/g,''));return handle.call(this,msg);
   };CoCubeLearning.panel.show('ai');
  });
  if(nativeBoardie){await page.waitForTimeout(250);assert(await page.evaluate(()=>[CoCubeLearning.panel.closeButton,CoCubeLearning.panel.cameraSwitch].every(e=>{const r=e.getBoundingClientRect(),top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return e===top||e.contains(top);})), 'Boardie must not cover learning controls');assert(await page.evaluate(()=>{const r=document.querySelector('#canvas').getBoundingClientRect(),p=MB_editor.palette.center();return document.elementFromPoint(r.left+p.x*ZOOM,r.top+p.y*ZOOM)===document.querySelector('#canvas');}), 'Boardie must not cover the block palette');}
  const initialScripts=await page.evaluate(()=>MB_editor.project.allScripts().length);
  async function read(selector,args=[]){
   // Drain the latest host update before initiating a new code upload, which
   // deliberately pauses sensor writes. This tests a known camera sample.
   await page.evaluate(async()=>{while(CoCubeLearning.bridge.writing)await new Promise(r=>setTimeout(r,5));await CoCubeLearning.bridge.tick();await MB_connection.sendQueue;await MB_connection.port?.drain?.();});
   const id=await page.evaluate(async({selector,args})=>{
    const b=MB_Parser.blockFor([selector,...args.map(a=>typeof a==='string'?"'"+a+"'":a)],true);MB_editor.addBlockToScriptsAt(b,40,40+qaReturned.length*50);MB_editor.scriptChanged();
    await MB_editor.codeManager.evalOnBoard(b);return MB_editor.codeManager.lookupChunkID(b);
   },{selector,args});
   await page.waitForFunction(id=>qaReturned.some(r=>r.chunk===id)||qaTaskEvents.some(r=>r.chunk===id),id);
   const result=await page.evaluate(id=>({value:qaReturned.find(r=>r.chunk===id)?.value,error:qaTaskEvents.find(r=>r.chunk===id)?.error}),id);
   assert.equal(result.error,undefined,selector+' VM error');return result.value;
  }
  await page.locator('.learning-ai .learning-primary').tap();
  await page.waitForFunction(()=>CoCubeLearning.vision.snapshot?.gestureID===3&&CoCubeLearning.bridge.services.has('ai'),null,{timeout:60000});
  assert.equal(await page.evaluate(()=>MB_editor.project.allScripts().length),initialScripts,'Camera must not insert background blocks into user scripts');
  assert.equal(await page.evaluate(()=>MB_editor.project.main.scripts.some(e=>e[2].selector==='_CoCube AI receive')),false,'Helper must not be serialized into the canvas');
  assert.equal(await read('CoCube AI gesture'),'Thumb up');
  assert.equal(await read('CoCube AI gesture is',['ai;thumb up']),true);
  // Verify native condition-hat + wait-until behaves once per gesture on the VM.
  const once=await page.evaluate(async()=>{
   const b=MB_Parser.blockFor([['whenCondition',['CoCube AI gesture is',"'ai;thumb up'"]],['[misc:broadcastToIDE]',"'qa-once'"],['waitUntil',['not',['CoCube AI gesture is',"'ai;thumb up'"]]]]);
   MB_editor.addBlockToScriptsAt(b,300,40);MB_editor.scriptChanged();await MB_editor.saveBeforeRun();const id=MB_editor.codeManager.lookupChunkID(b);MB_editor.codeManager.runChunk(id);return id;
  });
  await page.waitForFunction(()=>qaBroadcasts.filter(s=>s==='qa-once').length===1);await page.waitForTimeout(800);
  assert.equal(await page.evaluate(()=>qaBroadcasts.filter(s=>s==='qa-once').length),1,'Holding one gesture must not repeatedly execute the once example');
  await page.evaluate(()=>qaBlank=true);await page.waitForFunction(()=>CoCubeLearning.vision.snapshot?.hand===false);
  await page.waitForTimeout(350);assert.equal(await read('CoCube AI hand detected'),false);
  await page.evaluate(()=>qaBlank=false);await page.waitForFunction(()=>qaBroadcasts.filter(s=>s==='qa-once').length===2);
  await page.evaluate(id=>MB_editor.codeManager.stopRunningChunk(id),once);
  for(const mode of ['body','face','objects']){
   console.log('Testing mode',mode);
   await page.locator('.learning-ai select').selectOption(mode);

   await page.waitForFunction(mode=>{const s=CoCubeLearning.vision.snapshot;return CoCubeLearning.vision.phase==='running'&&s?.mode===mode&&(mode==='body'?s.body:mode==='face'?s.faceCount>0:s.objects?.some(o=>o.label==='cat')&&s.objects?.some(o=>o.label==='dog'))&&CoCubeLearning.bridge.services.has('ai');},mode,{timeout:60000});
   await page.waitForTimeout(450);
   const snapshot=await page.evaluate(()=>CoCubeLearning.vision.snapshot);
   if(mode==='body'){
    assert.equal(await read('CoCube AI body detected'),true);
    assert.equal(snapshot.leftRaised,false,'Fixture must exercise position without raising the left wrist');
    const graph=await page.evaluate(async()=>{
     await CoCubeLearning.panel.onExample('position','body');MB_editor.updateProject();
     const b=MB_editor.project.allScripts().at(-1);await MB_editor.saveBeforeRun();
     qaGraphs.length=0;const id=MB_editor.codeManager.lookupChunkID(b);MB_editor.codeManager.runChunk(id);return id;
    });
    try{await page.waitForFunction(()=>qaGraphs.length>0);}catch(e){console.log('Graph debug',await page.evaluate(id=>({id,events:qaTaskEvents,returned:qaReturned,snapshot:CoCubeLearning.vision.snapshot,code:MB_editor.project.allScripts().at(-1).expression()}),graph));throw e;}
    assert.equal(await page.evaluate(()=>Number(qaGraphs[0])),Number(snapshot.bodyX.split(',')[3]),'Position example must graph the actual wrist X');
    await page.evaluate(id=>{MB_editor.codeManager.stopRunningChunk(id);Graph.window?.remove();},graph);
   }
   if(mode==='face'){
    assert.equal(await read('CoCube AI face detected'),true);assert.equal(await read('CoCube AI face count'),snapshot.faceCount);
    assert.equal(await read('CoCube AI face property',['X']),snapshot.faceX);assert.equal(await read('CoCube AI face property',['width']),snapshot.faceWidth);
   }
   if(mode==='objects'){
    console.log('Detected object labels',snapshot.objects.map(o=>o.label));
    assert.equal(await read('CoCube AI object detected',['ai;cat']),true);assert.equal(await read('CoCube AI object detected',['ai;dog']),true);assert.equal(await read('CoCube AI object detected',['ai;cup']),false);
    assert.equal(await read('CoCube AI object property',['ai;cat','X']),snapshot.objects.find(o=>o.label==='cat').x);
    assert.equal(await read('CoCube AI object property',['ai;cup','X']),-1);
   }
   await page.screenshot({path:`${dir}/expanded-${mode}-desktop.png`});
   await page.evaluate(()=>qaBlank=true);await page.waitForFunction(mode=>{const s=CoCubeLearning.vision.snapshot;return s?.mode===mode&&(mode==='body'?!s.body:mode==='face'?s.faceCount===0:s.objects.length===0);},mode);
   await page.waitForTimeout(300);
   if(mode==='face'){assert.equal(await read('CoCube AI face detected'),false);assert.equal(await read('CoCube AI face property',['X']),-1);}
   if(mode==='objects'){assert.equal(await read('CoCube AI object detected',['ai;cat']),false);assert.equal(await read('CoCube AI object property',['ai;cat','X']),-1);}
   await page.evaluate(()=>qaBlank=false);
  }
  // Real UI: examples, dismissal, addition, compilation and no surprise starts.
  await page.locator('.learning-examples').tap();await page.waitForSelector('.learning-examples-window');
  await page.keyboard.press('Escape');assert.equal(await page.locator('.learning-examples-window').count(),0);
  await page.locator('.learning-examples').tap();await page.locator('.learning-header h2').tap();assert.equal(await page.locator('.learning-examples-window').count(),0);
  await page.locator('.learning-examples').tap();
  await page.locator('.learning-examples-window .window__close').tap();assert.equal(await page.locator('.learning-examples-window').count(),0);
  await page.locator('.learning-examples').tap();const before=await page.evaluate(()=>({scripts:MB_editor.project.allScripts().length,events:qaTaskEvents.length}));
  await page.locator('.learning-example').first().tap();await page.waitForSelector('.learning-examples-window',{state:'detached'});
  await page.waitForTimeout(150);
  assert(await page.evaluate(()=>{const blocks=MB_editor.scriptsPane().children.filter(b=>b instanceof BlockMorph),b=blocks.at(-1),sf=b.parentThatIsA(ScrollFrameMorph);return b.top()>=sf.top()-1&&b.bottom()<=sf.bottom()+1;}),'Added example must be visible without searching below the canvas');
  await page.evaluate(()=>MB_editor.saveBeforeRun());
  assert.equal(await page.evaluate(()=>MB_editor.project.allScripts().length),before.scripts+1);
  await page.evaluate(async()=>{await MB_editor.saveBeforeRun();for(const f of MB_editor.project.libraryNamed('CoCube AI').functions)new MB_Compiler(MB_editor.project,MB_editor.codeManager).instructionsFor(f);});
  for(const mode of ['hands','body','face','objects'])for(const kind of ['once','state','position']){
   await page.evaluate(async({kind,mode})=>{await CoCubeLearning.panel.onExample(kind,mode);await MB_editor.saveBeforeRun();}, {kind,mode});
  }
  // Boardie is a draggable desktop panel; its transport/model checks are above.
  // Close it before testing the separate small-screen learning dialogs.
  if(nativeBoardie)await page.evaluate(()=>GP_closeBoardie());
  // Touch layout and every mode's localized menu/close controls.
  for(const [width,height,locale]of [[740,360,'zh-chs'],[394,852,'es'],[1280,800,'en']]){
   await page.setViewportSize({width,height});await page.evaluate(locale=>{GetText.setLocale(locale);CoCubeLearning.panel.show('ai');},locale);await page.waitForTimeout(350);
   await page.evaluate(()=>{
    const b=MB_Parser.blockFor(['CoCube AI object detected',"'ai;cup'"],true);
    if(b.inputs().length!==1||b.inputs()[0].evaluate()!=='ai;cup')throw new Error('Localized object predicate must retain its dropdown value');
    const c=MB_Parser.blockFor(['CoCube AI object property',"'ai;cat'","'X'"],true);
    if(c.inputs().length!==2||c.inputs()[0].evaluate()!=='ai;cat'||c.inputs()[1].evaluate()!=='X')throw new Error('Localized object coordinates must retain both dropdowns');
   });
   const overflow=await page.evaluate(()=>{const panel=CoCubeLearning.panel;return[panel.aiMode,panel.cameraButton,panel.aiBlocksButton,panel.examplesButton,panel.closeButton].filter(e=>{const r=e.getBoundingClientRect();return r.left<0||r.right>innerWidth+1||r.top<0||r.bottom>innerHeight+1;}).map(e=>e.textContent);});assert.deepEqual(overflow,[],'All AI controls must be within the viewport');
   await page.locator('.learning-examples').tap();await page.screenshot({path:`${dir}/expanded-examples-${width}-${locale}.png`});
   const dialog=page.locator('.learning-examples-window');const r=await dialog.boundingBox();assert(r.x>=0&&r.y>=0&&r.x+r.width<=width+1&&r.y+r.height<=height+1,'Examples dialog fits viewport');
   await page.locator('.learning-examples-window .window__close').tap();await page.screenshot({path:`${dir}/expanded-ui-${width}-${locale}.png`});
  }
  await page.evaluate(()=>IDE.element.classList.add('--dark-mode'));
  await page.locator('.learning-examples').tap();await page.screenshot({path:`${dir}/expanded-examples-dark.png`});
  await page.locator('.learning-examples-window .window__close').tap();await page.screenshot({path:`${dir}/expanded-ui-dark.png`});
  await page.evaluate(()=>IDE.element.classList.remove('--dark-mode'));
  await page.locator('.learning-close').tap();assert.equal(await page.evaluate(()=>CoCubeLearning.vision.phase),'off');assert(await page.evaluate(()=>qaStreams.every(s=>s.getTracks().every(t=>t.readyState==='ended'))));
  await page.evaluate(()=>{qaDenyCamera=true;CoCubeLearning.panel.show('ai');});await page.locator('.learning-ai .learning-primary').tap();await page.waitForFunction(()=>CoCubeLearning.vision.phase==='off'&&!!CoCubeLearning.vision.errorKey);
  assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);assert.deepEqual(external,[]);
  console.log('Transport:',nativeBoardie?'native Boardie, default VM scheduler':'virtual serial, continuous VM scheduler');
  console.log('PASS four real models, hidden background function, actual VM reporters, once-per-gesture condition pattern, detection loss, examples, localized touch layout, camera release and denied permission');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
