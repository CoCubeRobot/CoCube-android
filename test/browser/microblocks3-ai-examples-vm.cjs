// Execute the product's generated examples on the real Boardie WASM VM.
// Input samples are explicit sensor fixtures, sent through real VM setVar
// messages. No fake acknowledgments, task completion, or screen output.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright');
const base=process.env.COCUBE_TEST_URL||'http://127.0.0.1:4247',dir='artifacts/map-ai-qa';
(async()=>{
 fs.mkdirSync(dir,{recursive:true});
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 const page=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true}),errors=[],bad=[],external=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.text().startsWith('STORE DEBUG'))console.log(m.text());if(/Skipping unknown op|Unknown variable|Failed to save chunk|Unknown chunk index|Aborted\(/i.test(m.text()))bad.push(m.text());});
 await page.route('**/*',r=>{const u=r.request().url();if(!u.startsWith(base)&&!u.startsWith('blob:')){external.push(u);return r.abort();}return r.continue();});
 await page.addInitScript(()=>localStorage.setItem('user-prefs',JSON.stringify({locale:'en'})));
 await page.goto(base);await page.waitForFunction(()=>window.CoCubeLearning);
 assert(await page.evaluate(()=>Menus.connection.items.some(i=>i.label==='open Boardie')),'Native simulator menu entry');
 await page.evaluate(()=>GP.apiCall('board.connect',['Boardie']));
 await page.waitForFunction(()=>MB_connection.connectedToBoard()&&GP.boardie.iframe?.contentWindow.document.querySelector('#screen'),null,{timeout:60000});
 const notice=page.locator('win-:is(.inform,.--inform)').filter({hasText:'Firmware version'});if(await notice.count())await notice.getByRole('button',{name:/^ok$/i}).tap();
 await page.evaluate(()=>{
  const store=MB_CodeManager.prototype.storeChunkOnBoard;MB_CodeManager.prototype.storeChunkOnBoard=async function(id,data,crc){const ok=await store.call(this,id,data,crc);if(!ok)console.log('STORE DEBUG',JSON.stringify({id,size:data.length,expected:crc,actual:this.lastCRC,full:this.codeStoreFull,running:this.savesInProgress}));return ok;};
  window.qaVM=GP.boardie.iframe;window.qaDisplayFrames=[];window.qaErrors=[];window.qaGraphs=[];window.qaClears=0;
  const w=qaVM.contentWindow,proto=w.CanvasRenderingContext2D.prototype,fill=proto.fillRect;let cells=0;
  proto.fillRect=function(x,y,width,height){fill.call(this,x,y,width,height);if(this.canvas.width===240&&this.canvas.height===240){if(width===height&&width>30&&width<60){w.qaProgramCanvas=this.canvas;if(++cells%25===0)qaDisplayFrames.push(this.canvas.toDataURL());}if(width===240&&height===240)qaClears++;}};
  const handle=MB_connection.handleMessage;MB_connection.handleMessage=function(msg){if(msg[1]===19)qaErrors.push(this.errorString(msg[5]));if(msg[1]===20&&msg[2]===254)qaGraphs.push(this.returnedValue(msg));return handle.call(this,msg);};
 });
 async function add(kind,mode,object='cat'){
  return page.evaluate(async({kind,mode,object})=>{
   const before=MB_editor.scriptsPane().children.filter(b=>b instanceof BlockMorph).length;
   await CoCubeLearning.panel.onExample(kind,mode,object);MB_editor.updateProject();
   await MB_editor.saveBeforeRun();const blocks=MB_editor.scriptsPane().children.filter(b=>b instanceof BlockMorph).slice(before);
   return blocks.map(b=>MB_editor.codeManager.lookupChunkID(b));
  },{kind,mode,object});
 }
 async function sample(mode,detected,{unavailable=false,invalidPosition=false}={}){
  await page.evaluate(async({mode,detected,unavailable,invalidPosition})=>{
   const values={_cocube_ai_lease:unavailable?0:10000,_cocube_ai_mode:'ai;'+mode,
    _cocube_ai_hand:mode==='hands'&&detected,_cocube_ai_gesture:detected?3:0,
    _cocube_ai_body:mode==='body'&&detected,_cocube_ai_left_raised:detected,
    _cocube_ai_face_count:mode==='face'&&detected?1:0,_cocube_ai_face_x:detected?42:-1,
    _cocube_ai_hand_x:detected?'42,42,42,42,42,42,42':'-1,-1,-1,-1,-1,-1,-1',
    _cocube_ai_body_x:detected&&!invalidPosition?'42,42,42,42,42,42,42':'-1,-1,-1,-1,-1,-1,-1',
    _cocube_ai_object_labels:mode==='objects'&&detected?'ai;cat':'',_cocube_ai_object_x:detected?'42':''};
   // Mode changes invalidate the old sample; ordinary updates keep their lease.
   if(window.qaInputMode!==mode)MB_editor.codeManager.setVar(MB_editor.project.indexForVar('_cocube_ai_lease'),0);
   window.qaInputMode=mode;
   for(const [name,value]of Object.entries(values).filter(([n])=>n!=='_cocube_ai_lease'))MB_editor.codeManager.setVar(MB_editor.project.indexForVar(name),value);
   MB_editor.codeManager.setVar(MB_editor.project.indexForVar('_cocube_ai_lease'),values._cocube_ai_lease);
   await MB_connection.sendQueue;await MB_connection.sendMsgSync('pingMsg');
  },{mode,detected,unavailable,invalidPosition});await page.waitForTimeout(450);
 }
 async function run(ids){await page.evaluate(ids=>{qaDisplayFrames.length=0;qaGraphs.length=0;for(const id of ids)MB_editor.codeManager.runChunk(id);},ids);}
 async function stop(ids){await page.evaluate(ids=>{for(const id of ids)MB_editor.codeManager.stopRunningChunk(id);},ids);await page.waitForTimeout(100);}
 async function waitStopped(ids){await page.waitForFunction(ids=>ids.every(id=>{const b=MB_editor.codeManager.blockForChunkID(id);return !MB_editor.runningChunks.has(b)&&!b.getHighlight();}),ids);}
 async function screen(){return page.evaluate(()=>(qaVM.contentWindow.qaProgramCanvas||qaVM.contentWindow.document.querySelector('#screen')).toDataURL());}
 // The two actual display patterns and cleared screen are captured from VM output.
 for(const mode of ['hands','body','face','objects']){
  console.log('Executing examples',mode);
  const once=await add('once',mode);await sample(mode,true);await run(once);
  await page.waitForFunction(()=>qaDisplayFrames.length===1);const happy=await page.evaluate(()=>qaDisplayFrames[0]);
  await page.waitForTimeout(500);const blank=await screen();assert.notEqual(blank,happy,mode+' pulse clears');
  await page.waitForTimeout(500);assert.equal(await page.evaluate(()=>qaDisplayFrames.length),1,mode+' holding trigger runs once');
  await waitStopped(once);
  await page.screenshot({path:`${dir}/once-${mode}-finished.png`});
  await sample(mode,false);await sample(mode,true);
  assert.equal(await page.evaluate(()=>qaDisplayFrames.length),1,mode+' finished task does not re-trigger');
  // Clicking the real stack restarts a finished one-shot, including while detection is held.
  await page.evaluate(ids=>{for(const id of ids)MB_editor.toggleRunning(MB_editor.codeManager.blockForChunkID(id));},once);
  await page.waitForFunction(()=>qaDisplayFrames.length===2);await waitStopped(once);
  // A waiting one-shot stays available for detection; user cancellation really stops it.
  await sample(mode,false);await run(once);await page.waitForTimeout(150);
  assert(await page.evaluate(ids=>ids.every(id=>MB_editor.runningChunks.has(MB_editor.codeManager.blockForChunkID(id))),once));
  await stop(once);await waitStopped(once);await sample(mode,true);
  assert.equal(await page.evaluate(()=>qaDisplayFrames.length),0,mode+' canceled waiting task stays stopped');
  const state=await add('state',mode);await sample(mode,true);await run(state);await page.waitForFunction(()=>qaDisplayFrames.length===1);
  assert.equal(await screen(),happy,mode+' detected happy');await page.waitForTimeout(700);
  assert.equal(await page.evaluate(()=>qaDisplayFrames.length),1,mode+' unchanged state no redraw');
  await sample(mode,false);await page.waitForFunction(()=>qaDisplayFrames.length===2);const sad=await screen();assert.notEqual(sad,happy);assert.notEqual(sad,blank);
  await sample(mode,true);await page.waitForFunction(()=>qaDisplayFrames.length===3);assert.equal(await screen(),happy);
  await sample(mode,true,{unavailable:true});assert.equal(await screen(),blank,mode+' unavailable clears instead of sad');
  await sample(mode,true);await page.waitForFunction(()=>qaDisplayFrames.length===4);
  await page.screenshot({path:`${dir}/fixed-${mode}-boardie.png`});await stop(state);
  const position=await add('position',mode);assert.equal(await page.evaluate(()=>Graph.isOpen()),false,'Adding an example does not open an unused graph');
  await sample(mode,true);await run(position);await page.waitForFunction(()=>qaGraphs.some(v=>Number(v)===42));assert(await page.evaluate(()=>Graph.isOpen()),'Running position opens native graph');
  await sample(mode,false);await page.waitForFunction(()=>qaGraphs.includes('--'));
  await sample(mode,true,{unavailable:true});const from=await page.evaluate(()=>qaGraphs.length);await page.waitForTimeout(300);
  assert(await page.evaluate(from=>qaGraphs.slice(from).every(v=>v==='--'),from),'Unavailable emits missing samples');
  if(mode==='body'){await sample(mode,true,{invalidPosition:true});const start=await page.evaluate(()=>qaGraphs.length);await page.waitForTimeout(300);assert(await page.evaluate(start=>qaGraphs.slice(start).every(v=>v==='--'),start),'Missing wrist not graphed as -1');}
  await sample(mode,true);await page.waitForFunction(from=>qaGraphs.slice(from).some(v=>Number(v)===42),from);
  assert(await page.evaluate(()=>Graph.dataTracks[0].some(v=>Number.isNaN(v))),'Graph records real missing points');
  await stop(position);await page.evaluate(()=>Graph.window?.remove());
 }
 // Different mode state examples must coexist without negative writes from the inactive mode.
 const face=await add('state','face'),hands=await add('state','hands');await sample('face',true);await run([...face,...hands]);
 await page.waitForFunction(()=>qaDisplayFrames.length===1);await page.waitForTimeout(800);assert.equal(await page.evaluate(()=>qaDisplayFrames.length),1);
 await sample('hands',false);await page.waitForFunction(()=>qaDisplayFrames.length===2);await page.waitForTimeout(700);assert.equal(await page.evaluate(()=>qaDisplayFrames.length),2,'Only active mode draws');
 await stop([...face,...hands]);
 assert(await page.evaluate(()=>{const bs=MB_editor.scriptsPane().children.filter(b=>b instanceof BlockMorph);return bs.slice(1).every((b,i)=>b.fullBounds().top()>=bs[i].fullBounds().bottom()+30);}), 'Full stack bounds prevent example overlap');
 // Native graph must start a fresh stroke after missing samples, verified via draw commands.
 const paths=await page.evaluate(()=>{const calls=[],ctx=Graph.ctx,old={moveTo:ctx.moveTo,lineTo:ctx.lineTo};ctx.moveTo=(...a)=>calls.push(['move',...a]);ctx.lineTo=(...a)=>calls.push(['line',...a]);const tracks=Graph.dataTracks;Graph.dataTracks=[[10,20,NaN,30,40]];try{Graph.drawData();}finally{Graph.dataTracks=tracks;ctx.moveTo=old.moveTo;ctx.lineTo=old.lineTo;}return calls.map(c=>c[0]);});
 assert.deepEqual(paths,['move','line','move','line'],'No line bridges missing target');
 assert.deepEqual(await page.evaluate(()=>qaErrors),[]);assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);assert.deepEqual(external,[]);
 await page.evaluate(()=>GP_closeBoardie());assert.equal(await page.evaluate(()=>MB_connection.connectedToBoard()),false,'Closing simulator disconnects');
 await page.evaluate(()=>GP_openBoardie());await page.waitForFunction(()=>MB_connection.connectedToBoard(),null,{timeout:60000});
 console.log('PASS: 4 modes × 3 generated examples, native simulator open/close/reopen, real screen states, mode isolation, graph loss/recovery and stack placement');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
