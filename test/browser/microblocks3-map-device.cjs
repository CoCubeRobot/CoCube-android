// Real MicroBlocks 3 compiler and native adapter against an emulated board protocol.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try {
  const page=await browser.newPage({viewport:{width:900,height:420},locale:'en',hasTouch:true});
  const errors=[],unknown=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/Skipping unknown op|Unknown variable/i.test(m.text()))unknown.push(m.text());});
  await page.addInitScript(vm=>{
   window.androidBridge={};window.mockListeners=new Map();window.mockChunks=new Map();window.mockWire=[];window.mockRuns=[];window.mockFailUploads=false;let id=0,buffer=[];
   const headers={UsbSerial:['listDevices','requestPermission','open','close','write','setDTR','setRTS'],CoCubeFilePicker:['openFile','saveFile'],App:['exitApp'],StatusBar:['hide'],SplashScreen:['hide'],BluetoothLe:['initialize','requestLEScan','stopLEScan']};
   window.mockEmit=(bytes)=>{for(const listener of mockListeners.values())if(listener.plugin==='UsbSerial'&&listener.event==='usbSerialData')listener.callback({data:bytes});};
   const long=(op,id,body)=>[251,op,id,body.length&255,body.length>>8,...body];
   const respond=(op,chunk,body)=>{
    mockWire.push({op,chunk,body});
    if(op===26)mockEmit([250,26,chunk]);
    if(op===12)mockEmit(long(22,chunk,[2,...new TextEncoder().encode('v'+vm+' CoCube')]));
    if(op===14)mockChunks.clear();
    if(op===32&&!mockFailUploads){
     const crc=MB_editor.codeManager.computeCRC(body.slice(1));mockChunks.set(chunk,{body,crc});mockEmit(long(23,chunk,crc));
    }
    if(op===38)mockEmit(long(39,chunk,[...mockChunks].flatMap(([id,item])=>[id,...item.crc])));
    if(op===3){if(!mockChunks.has(chunk))throw new Error('start before upload');mockRuns.push(chunk);}
   };
   window.Capacitor={PluginHeaders:Object.entries(headers).map(([name,methods])=>({name,methods:[...methods.map(name=>({name,rtype:'promise'})),{name:'addListener',rtype:'callback'},{name:'removeListener',rtype:'promise'}]})),
    nativeCallback(plugin,method,args,callback){const key=String(++id);mockListeners.set(key,{plugin,event:args.eventName,callback});return key;},
    async nativePromise(plugin,method,args){
     if(plugin==='BluetoothLe'&&method==='requestLEScan') {
      for(const listener of mockListeners.values())if(listener.plugin==='BluetoothLe'&&listener.event==='onScanResult'){
       listener.callback({device:{deviceId:'ble-a',name:'CoCube A'},rssi:-55});
       listener.callback({device:{deviceId:'ble-b',name:'CoCube B'},rssi:-70});
      }
     }
     if(method==='removeListener')mockListeners.delete(args.callbackId);
     if(method==='listDevices')return{devices:[{deviceId:'mock',productName:'Protocol emulator'}]};
     if(method==='write'){
      buffer.push(...args.data);
      while(buffer.length>=3){let count=buffer[0]===250?3:buffer[0]===251&&buffer.length>=5?5+buffer[3]+(buffer[4]<<8):Infinity;
       if(buffer.length<count)break;const packet=buffer.splice(0,count);respond(packet[1],packet[2],packet[0]===251?packet.slice(5,-1):[]);}
     }
     return{};
    }};
   // Catch wrong receivers that permissive desktop Chrome otherwise accepts.
   for(const name of ['requestAnimationFrame','cancelAnimationFrame','setInterval','clearInterval']){
    const fn=window[name];window[name]=function(...args){if(this!==window)throw new TypeError('Illegal invocation: '+name);return fn.apply(window,args);};
   }
  }, Number(process.env.COCUBE_MOCK_VM||421));

  await page.goto((process.env.COCUBE_TEST_URL||'http://127.0.0.1:4220')+'/');
  await page.waitForFunction(()=>window.CoCubeMB3Ready);
  await page.evaluate(()=>{const original=MB_connection.justConnected;MB_connection.justConnected=async function(){await original.call(this);window.mockReady=true;};return MB_connection.connect('serial');});
  if(Number(process.env.COCUBE_MOCK_VM||421)<300){await page.locator('win-:is(.confirm,.--confirm) .window__buttons button').filter({hasText:/^No$/}).tap();}
  await page.waitForFunction(()=>window.mockReady,null,{timeout:60000});
  assert.equal(await page.evaluate(()=>MB_connection.vmVersion),Number(process.env.COCUBE_MOCK_VM||421));
  assert(await page.locator('[data-ide="ide"]').evaluate(e=>e.classList.contains('--is-connected')));
  await page.evaluate(()=>CoCubeLearning.panel.show());
  const before=await page.evaluate(()=>({indices:[...MB_editor.project.varIndices],runs:mockRuns.length,wire:mockWire.length,scripts:MB_editor.project.allScripts().length}));
  await page.locator('.learning-map .learning-primary').tap();
  await page.waitForFunction(()=>CoCubeLearning.panel.syncing);
  const mapInstructions=await page.evaluate(()=>{
   const f=MB_editor.project.libraryNamed('CoCube Map').functions.find(f=>f.functionName==='CoCube map sync');
   return new MB_Compiler(MB_editor.project,MB_editor.codeManager).instructionsFor(f);
  });
  assert(mapInstructions.some(i=>i[0]==='incrementGlobal'),'Map service decrements lease');
  assert(mapInstructions.some(i=>i[0]==='waitMillis'),'Map service yields between updates');
  assert(mapInstructions.some(i=>i[0]==='jmpFalse'&&i[1]<0),'Map service contains the actual polling loop');
  const started=await page.evaluate(before=>({indices:[...MB_editor.project.varIndices],wire:mockWire.slice(before.wire),runs:mockRuns.slice(before.runs),service:CoCubeLearning.bridge.services.get('map').id}),before);
  assert.equal(await page.evaluate(()=>MB_editor.project.allScripts().length),before.scripts,'Map must not insert an internal script into the canvas');
  assert.equal(started.runs.length,1,'Only the telemetry service starts');
  assert.equal(started.runs[0],started.service);
  assert(!started.wire.some(p=>p.op===6||p.op===10||p.op===14),'Adding telemetry must not stop all, clear variables or erase code');
  for(const [name,id]of before.indices)assert.equal(new Map(started.indices).get(name),id);
  await page.evaluate(()=>{
    const bytes=[...new TextEncoder().encode('cocube-map-v1,9600,6400,90,true')];mockEmit([251,27,0,bytes.length&255,bytes.length>>8,...bytes]);
  });
  await page.waitForFunction(()=>CoCubeLearning.panel.pose?.x===150);
  assert.equal(await page.evaluate(()=>CoCubeLearning.panel.pose.y),100);
  await page.screenshot({path:'artifacts/map-ai-qa/map-position.png'});
  await page.locator('.learning-map .learning-primary').tap();
  await page.waitForFunction(()=>!CoCubeLearning.panel.syncing);
  await page.evaluate(async()=>{await MB_connection.sendQueue;await MB_connection.port.drain();});
  const stop=await page.evaluate(()=>mockWire.slice(-8));
  assert(stop.some(p=>p.op===4));
  const capacity=await page.evaluate(async()=>{
    const project=MB_editor.project,index=project.nextVarIndex,wire=mockWire.length;project.nextVarIndex=127;
    let rejected=false;try{await CoCubeLearning.bridge.addAIBlocks();}catch{rejected=true;}finally{project.nextVarIndex=index;}
    return{rejected,library:!!project.libraryNamed('CoCube AI'),cleared:mockWire.slice(wire).some(p=>[6,10,14].includes(p.op))};
  });
  assert.deepEqual(capacity,{rejected:true,library:false,cleared:false},'Capacity failure leaves project and board unchanged');
  const aiBefore=await page.evaluate(()=>({indices:[...MB_editor.project.varIndices],wire:mockWire.length,runs:mockRuns.length}));
  await page.evaluate(()=>{
    CoCubeLearning.bridge.updateAI({hand:true,body:false,gestureID:3,angle:0,leftRaised:false,rightRaised:false,handX:'50,50,50,50,50,50,50',handY:'50,50,50,50,50,50,50',bodyX:'-1,-1,-1,-1,-1,-1,-1',bodyY:'-1,-1,-1,-1,-1,-1,-1'});
  });
  await page.waitForFunction(()=>CoCubeLearning.bridge.services.has('ai'));
  await page.evaluate(async()=>{await CoCubeLearning.bridge.startingAI;});
  await page.evaluate(async()=>{await MB_connection.sendQueue;await MB_connection.port.drain();});
  const ai=await page.evaluate(before=>({wire:mockWire.slice(before.wire),indices:[...MB_editor.project.varIndices],runs:mockRuns.slice(before.runs)}),aiBefore);
  assert(!ai.wire.some(p=>[6,10,14].includes(p.op)),'AI must preserve existing scripts and variables');
  for(const [name,id]of aiBefore.indices)assert.equal(new Map(ai.indices).get(name),id);
  const gestureID=new Map(ai.indices).get('_cocube_ai_gesture');
  assert(ai.wire.some(p=>p.op===8&&p.chunk===gestureID&&p.body[0]===1&&p.body[1]===3),'Gesture is sent to the declared integer variable');
  assert.equal(ai.runs.length,1,'Only the AI freshness watchdog starts');
  const paused=await page.evaluate(async()=>{MB_connection.fileTransferProgress=10;await MB_connection.sendQueue;await MB_connection.port.drain();return mockWire.length;});
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(start=>mockWire.slice(start).filter(p=>p.op===8).length,paused),0,'File transfer pauses host sensor writes');
  await page.evaluate(()=>{MB_connection.fileTransferProgress=null;CoCubeLearning.bridge.stopAI();});
  const migrated=await page.evaluate(async oldAI=>{
    const editor=MB_editor,project=editor.project;
    project.addLibraryFromString(oldAI,'CoCube AI');
    const oldHelper=MB_Parser.blockFor([['_CoCube AI receive']]);editor.addBlockToScriptsAt(oldHelper,10,10);
    const user=MB_Parser.blockFor([['led_displayImage',"'happy'"]]);editor.addBlockToScriptsAt(user,200,80);editor.updateProject();
    const indices=[...project.varIndices];await CoCubeLearning.bridge.addAIBlocks(false);await editor.saveBeforeRun();
    return {version:project.libraryNamed('CoCube AI').version,indicesPreserved:indices.every(([name,id])=>project.varIndices.get(name)===id),
      helperVisible:editor.scriptsPane().children.includes(oldHelper),userPreserved:editor.scriptsPane().children.includes(user),
      newBlock:project.libraryNamed('CoCube AI').blockList.includes('CoCube AI object detected')&&project.libraryNamed('CoCube AI').blockList.includes('CoCube AI mode available')};
  },fs.readFileSync('test/fixtures/CoCube-AI-v1.ubl','utf8'));
  assert.deepEqual(migrated,{version:[1,3],indicesPreserved:true,helperVisible:false,userPreserved:true,newBlock:true},'Old AI project upgrades without replacing user scripts or variable slots');
  await page.evaluate(()=>CoCubeLearning.panel.close());
  await page.locator('[data-editor-switch="icon"]').click();
  await page.waitForFunction(()=>CoCubeAndroid.iconActive()&&!document.querySelector('.cocube-mb3-transition'));
  assert.equal(await page.evaluate(()=>MB_connection.isConnected()),false);
  assert.equal(await page.evaluate(()=>MB_connection.processingFrame===null&&MB_connection.processingTimer===null),true);
  await page.evaluate(()=>CoCubeAndroid.hideIcon());
  // A user canceling the real USB picker must not become a board error.
  await page.evaluate(()=>{const fn=Capacitor.nativePromise;Capacitor.nativePromise=async function(plugin,method,args){if(method==='listDevices')return{devices:[{deviceId:'a',productName:'A'},{deviceId:'b',productName:'B'}]};return fn.call(this,plugin,method,args);};void MB_connection.connect('serial');});
  await page.waitForSelector('.ble-device-dialog');
  await page.locator('.ble-device-dialog .cancel-btn').tap();
  await page.waitForSelector('.ble-device-dialog',{state:'detached'});
  await page.evaluate(()=>MB_connection.disconnect());
  // Bluetooth scan rows and close controls are exercised with touch events too.
  await page.evaluate(async()=>{window.testBLE=new CapacitorBLESerial();await testBLE.initialize();void testBLE.scanAndSelectDevice().then(d=>window.mockBLESelected=d.deviceId);});
  await page.waitForFunction(()=>document.querySelectorAll('.ble-device-dialog .device-item').length===2);
  await page.locator('.ble-device-dialog .device-item').filter({hasText:'CoCube B'}).tap();
  await page.waitForFunction(()=>window.mockBLESelected==='ble-b');
  await page.evaluate(async()=>{void testBLE.scanAndSelectDevice().catch(e=>window.mockBLECanceled=e);});
  await page.waitForFunction(()=>document.querySelectorAll('.ble-device-dialog .device-item').length===2);
  await page.locator('.ble-device-dialog .cancel-btn').tap();
  await page.waitForFunction(()=>!!window.mockBLECanceled);
  assert.equal(await page.locator('.ble-device-dialog').count(),0);
  assert.deepEqual(errors,[]);
  assert.deepEqual(unknown,[],'Compiler must not skip unsupported library commands');
  console.log('PASS map service upload-before-start, independent execution, variable preservation, actual wire telemetry, stop, disconnect and ICON handoff');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
