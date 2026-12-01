const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs');
const base=process.env.COCUBE_TEST_URL||'http://127.0.0.1:4247';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/Unknown chunk|Could not prepare|Failed to save/.test(m.text()))console.log(m.text());});
  await page.addInitScript(()=>localStorage.setItem('user-prefs',JSON.stringify({locale:'zh-chs'})));
  await page.goto(base);await page.waitForFunction(()=>window.CoCubeLearning);
  await page.evaluate(()=>GP.apiCall('board.connect',['Boardie']));
  await page.waitForFunction(()=>MB_connection.connectedToBoard()&&GP.boardie.iframe?.contentWindow.document.querySelector('#screen'),null,{timeout:60000});
  await page.evaluate(async()=>{
   await MB_connection.coCubeLearningConnection;window.qaReturns=[];window.qaErrors=[];window.qaBroadcasts=[];
   const handle=MB_connection.handleMessage;MB_connection.handleMessage=function(msg){
    if(msg[1]===18)qaReturns.push({id:msg[2],value:this.returnedValue(msg)});
    if(msg[1]===19)qaErrors.push(this.errorString(msg[5]));return handle.call(this,msg);
   };
   // Synthetic camera samples, real host bridge and real Boardie bytecode.
   // The actual model/camera pipeline is covered by the camera tests.
   const snapshot={mode:'hands',hand:true,body:false,gestureID:1,angle:90,handX:'50,50,50,50,50,50,50',handY:'50,50,50,50,50,50,50',bodyX:'-1,-1,-1,-1,-1,-1,-1',bodyY:'-1,-1,-1,-1,-1,-1,-1'};
   CoCubeLearning.vision.phase='running';CoCubeLearning.vision.snapshot=snapshot;
   const messages=MB_connection.handleMessage;MB_connection.handleMessage=function(msg){
    if(msg[1]===27)qaBroadcasts.push(this.bytesToString(msg.slice(5)).replace(/\0/g,''));return messages.call(this,msg);
   };
   window.qaSnapshot=snapshot;window.qaSamples=setInterval(()=>CoCubeLearning.bridge.updateAI(qaSnapshot),150);
   CoCubeLearning.bridge.updateAI(snapshot);await CoCubeLearning.bridge.startingAI;
  });
  async function read(){
   await page.waitForFunction(()=>CoCubeLearning.bridge.services.has('ai')&&!CoCubeLearning.bridge.startingAI);
   await page.evaluate(async()=>{await CoCubeLearning.bridge.tick();await MB_connection.sendQueue;});
   const id=await page.evaluate(async()=>{
    qaReturns.length=0;const b=MB_Parser.blockFor(['CoCube AI available'],true);
    MB_editor.addBlockToScriptsAt(b,40,40);MB_editor.scriptChanged();await MB_editor.codeManager.evalOnBoard(b);return MB_editor.codeManager.lookupChunkID(b);
   });
   await page.waitForFunction(id=>qaReturns.some(r=>r.id===id),id);
   return page.evaluate(id=>qaReturns.find(r=>r.id===id).value,id);
  }
  assert.equal(await read(),true,'Initial AI lease');
  for(const locale of ['en','zh-chs','es','en']){
   await page.evaluate(async locale=>{GetText.setLocale(locale);await MB_editor.updateAfterLanguageChange();},locale);
   await page.waitForTimeout(450);
   const value=await read();if(!value)console.log('DEBUG',await page.evaluate(()=>({services:[...CoCubeLearning.bridge.services].map(([k,s])=>({k,id:s.id,project:s.project===MB_editor.project})),starting:!!CoCubeLearning.bridge.startingAI,vars:[...MB_editor.project.varIndices],errors:qaErrors,saveNeeded:MB_editor.saveNeeded,phase:CoCubeLearning.vision.phase})));assert.equal(value,true,'AI must recover after language '+locale);
  }
  const hats=[
   ['CoCube AI when hand',null,'hands'],['CoCube AI when gesture','ai;palm','hands'],
   ['CoCube AI when body',null,'body'],['CoCube AI when raised','ai;right','body'],
   ['CoCube AI when face',null,'face'],['CoCube AI when object','ai;cat','objects']
  ];
  for(const [selector,arg,mode]of hats){
   const id=await page.evaluate(async({selector,arg})=>{
    const b=MB_Parser.blockFor([[selector,...(arg?["'"+arg+"'"]:[])],['sendBroadcastSimple',"'ai-edge'"]]);
    if(!(b instanceof HatBlockMorph))throw new Error('Expected event hat');
    MB_editor.addBlockToScriptsAt(b,240,40);MB_editor.scriptChanged();await MB_editor.saveBeforeRun();
    qaBroadcasts.length=0;const id=MB_editor.codeManager.lookupChunkID(b);MB_editor.codeManager.runChunk(id);return id;
   },{selector,arg});
   const sample=async detected=>{
    await page.evaluate(({mode,detected})=>{
     Object.assign(qaSnapshot,{mode,hand:mode==='hands'&&detected,body:mode==='body'&&detected,gestureID:detected?1:0,
      leftRaised:false,rightRaised:detected,faceCount:mode==='face'&&detected?1:0,
      objects:mode==='objects'&&detected?[{label:'cat',x:50,y:50,width:20,height:20}]:[]});
     CoCubeLearning.bridge.updateAI(qaSnapshot);
    },{mode,detected});await page.waitForTimeout(400);
   };
   await sample(false);const before=await page.evaluate(()=>qaBroadcasts.length);
   await sample(true);try{await page.waitForFunction(before=>qaBroadcasts.length===before+1,before,{timeout:5000});}catch(e){console.log('HAT DEBUG',selector,await page.evaluate(id=>({errors:qaErrors,broadcasts:qaBroadcasts,service:[...CoCubeLearning.bridge.services.keys()],id,code:MB_editor.project.allScripts().at(-1).expression(),instructions:new MB_Compiler(MB_editor.project,MB_editor.codeManager).instructionsFor(MB_editor.project.allScripts().at(-1))}),id));throw e;}
   await page.waitForTimeout(600);assert.equal(await page.evaluate(()=>qaBroadcasts.length),before+1,selector+' must not repeat while held');
   await sample(false);await sample(true);assert.equal(await page.evaluate(()=>qaBroadcasts.length),before+2,selector+' rearms after loss');
   await page.evaluate(id=>MB_editor.codeManager.stopRunningChunk(id),id);
  }
  const loop=await page.evaluate(async()=>{
   qaSnapshot.mode='hands';qaSnapshot.hand=true;qaSnapshot.gestureID=1;
   const b=MB_Parser.blockFor([['whenStarted'],['forever',[
    ['if',['CoCube AI gesture is',"'ai;palm'"],[['led_displayImage',"'happy'"]],true,[['led_displayImage',"'sad'"]]]]]]);
   MB_editor.addBlockToScriptsAt(b,440,40);MB_editor.scriptChanged();await MB_editor.saveBeforeRun();
   const c=new MB_Compiler(MB_editor.project,MB_editor.codeManager);if(!c.instructionsFor(b).some(i=>i[0]==='waitMillis'))throw new Error('AI loop must yield');
   const plain=MB_Parser.blockFor([['whenStarted'],['forever',[['digitalWriteOp',1,true]]]]);
   if(c.instructionsFor(plain).some(i=>i[0]==='waitMillis'))throw new Error('Ordinary loop timing changed');
   const id=MB_editor.codeManager.lookupChunkID(b);MB_editor.codeManager.runChunk(id);return id;
  });
  for(let i=0;i<20;i++){
   await page.waitForTimeout(300);
   assert(await page.evaluate(()=>MB_connection.sendMsgSync('pingMsg')),'No-wait AI loop must remain responsive');
  }
  await page.evaluate(id=>MB_editor.codeManager.stopRunningChunk(id),loop);
  fs.mkdirSync('artifacts/feedback-20261104/qa',{recursive:true});
  await page.evaluate(()=>{CoCubeLearning.panel.show('ai');MB_editor.selectLibrary('CoCube AI');});
  await page.screenshot({path:'artifacts/feedback-20261104/qa/ai-groups-en.png'});
  assert.deepEqual(await page.evaluate(()=>qaErrors),[]);assert.deepEqual(errors,[]);
  console.log('PASS real VM AI lease across languages, six edge event hats, held/lost/reacquired detection, no-wait display loop responsiveness and ordinary loop timing');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
