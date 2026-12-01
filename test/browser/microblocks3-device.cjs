// Real MicroBlocks 3 compiler and native adapter against an emulated board protocol.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try {
  const page=await browser.newPage({viewport:{width:900,height:420},locale:'en',hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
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
  if(Number(process.env.COCUBE_MOCK_VM||421)>=300)assert.equal(await page.locator('win-:is(.confirm,.--confirm)').count(),0,'Compatible CoCube firmware must not prompt for an automatic update');
  await page.waitForFunction(()=>window.mockReady,null,{timeout:60000});
  assert.equal(await page.evaluate(()=>MB_connection.vmVersion),Number(process.env.COCUBE_MOCK_VM||421));
  assert(await page.locator('[data-ide="ide"]').evaluate(e=>e.classList.contains('--is-connected')));
  await page.evaluate(async()=>{
   const block=MB_Parser.blockFor([['whenStarted'],['CoCube move to',100,100]]);
   MB_editor.addBlockToScriptsAt(block,100,100);MB_editor.scriptChanged();
   await MB_editor.codeManager.evalOnBoard(block);
   await MB_connection.sendQueue;await MB_connection.port.drain();
  });
  assert.equal(await page.evaluate(()=>mockRuns.length),1);
  assert(await page.evaluate(()=>mockChunks.size>10));
  // Adding a variable must preserve board memory and all existing variable IDs.
  const added = await page.evaluate(async()=>{
   const manager=MB_editor.codeManager;
   await manager.saveVariableNamesIfNeeded();await MB_connection.sendQueue;
   const oldIndices=[...MB_editor.project.varIndices];
   const start=mockWire.length;
   const name=MB_editor.createVariable('upstream_added_variable');
   await manager.saveVariableNamesIfNeeded();await MB_connection.sendQueue;await MB_connection.port.drain();
   return {oldIndices,indices:[...MB_editor.project.varIndices],name,wire:mockWire.slice(start)};
  });
  assert(!added.wire.some(p=>p.op===10),'Add variable must not send clearVarsMsg');
  assert(added.wire.some(p=>p.op===29&&new TextDecoder().decode(Uint8Array.from(p.body))===added.name));
  for(const [name,id] of added.oldIndices)assert.equal(new Map(added.indices).get(name),id);
  const removed=await page.evaluate(async()=>{
   const start=mockWire.length;MB_editor.deleteVariable('upstream_added_variable');
   await MB_editor.codeManager.saveVariableNamesIfNeeded();await MB_connection.sendQueue;
   return mockWire.slice(start);
  });
  assert(removed.some(p=>p.op===10),'Deleting a variable retains full name resynchronization');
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
  console.log('PASS MB3 native USB handshake/status, chunk upload before run, variable addition without clearing memory, variable deletion resync, editor handoff, USB/BLE selection and cancellation');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
