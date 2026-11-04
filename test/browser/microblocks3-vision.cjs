const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const base=process.env.COCUBE_TEST_URL||'http://127.0.0.1:4247';
const dir='artifacts/map-ai-qa';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1024,height:768},hasTouch:true,locale:'en'});
  const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')console.log('browser',m.text().slice(0,180));});
  await page.route('**/*',async r=>{
   const url=r.request().url();
   if(url.endsWith('/translations/en.po'))await new Promise(resolve=>setTimeout(resolve,2500));
   if(url===base+'/qa/hand.jpg')return r.fulfill({body:fs.readFileSync(`${dir}/thumb_up.jpg`),contentType:'image/jpeg'});
   if(url===base+'/qa/body.jpg')return r.fulfill({body:fs.readFileSync(`${dir}/pose.jpg`),contentType:'image/jpeg'});
   if(!url.startsWith(base)&&!url.startsWith('blob:')){external.push(url);return r.abort();}return r.continue();
  });
  await page.addInitScript(base=>{
   localStorage.setItem('user-prefs',JSON.stringify({locale:'en'}));window.qaStreams=[];
   navigator.mediaDevices.getUserMedia=async constraints=>{
    if(window.qaDenyCamera)throw Object.assign(new Error('denied'),{name:'NotAllowedError'});
    window.qaConstraints=constraints;
    const image=new Image();image.src=base+'/qa/'+(CoCubeLearning.panel.aiMode.value==='body'?'body':'hand')+'.jpg';await image.decode();
    const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;canvas.getContext('2d').drawImage(image,0,0);
    const stream=canvas.captureStream(10);const draw=setInterval(()=>canvas.getContext('2d').drawImage(image,0,0),80);
    stream.getVideoTracks()[0].addEventListener('ended',()=>clearInterval(draw));qaStreams.push(stream);return stream;
   };
  },base);
  await page.goto(base);await page.waitForFunction(()=>window.CoCubeLearning&&getComputedStyle(document.querySelector('.app-preloader')).opacity==='0');
  assert(!(await page.locator('[data-ide=categories-list]').innerText()).includes('cat;'),'Slow English translation must not expose internal category keys');
  await page.evaluate(()=>CoCubeLearning.panel.show('ai'));
  await page.locator('.learning-ai .learning-primary').tap();
  console.log('camera clicked',await page.evaluate(()=>({phase:CoCubeLearning.vision.phase,video:[CoCubeLearning.panel.video.readyState,CoCubeLearning.panel.video.videoWidth]})));
  await page.waitForTimeout(2000);
  console.log('camera progress',await page.evaluate(()=>({phase:CoCubeLearning.vision.phase,error:CoCubeLearning.vision.errorKey,video:[CoCubeLearning.panel.video.readyState,CoCubeLearning.panel.video.videoWidth],constraints:qaConstraints,streams:qaStreams.length})));
  await page.waitForFunction(()=>CoCubeLearning.vision.snapshot?.hand&&CoCubeLearning.vision.snapshot.gestureID===3,null,{timeout:60000});
  assert.equal(await page.evaluate(()=>qaConstraints.audio),false);
  console.log('hand',await page.evaluate(()=>({snapshot:CoCubeLearning.vision.snapshot,backend:CoCubeLearning.vision.backend})));
  await page.screenshot({path:`${dir}/ai-hand-desktop.png`});
  const frames=await page.evaluate(()=>CoCubeLearning.vision.frames);
  await page.locator('.learning-tabs button').first().tap();await page.locator('.learning-tabs button').last().tap();
  await page.waitForFunction(frames=>CoCubeLearning.vision.frames>frames+2,frames);
  // Actual body Lite model, not mocked inference.
  await page.locator('.learning-ai select').selectOption('body');
  await page.waitForFunction(()=>CoCubeLearning.vision.snapshot?.body,null,{timeout:60000});
  await page.screenshot({path:`${dir}/ai-body-desktop.png`});
  assert.equal(await page.evaluate(()=>qaStreams[0].getTracks().every(t=>t.readyState==='ended')),true);
  await page.locator('.learning-ai button[data-learning-text="Add AI blocks"],.learning-ai button[data-learning-text="Show blocks"]').tap();
  await page.waitForFunction(()=>!!MB_editor.project.libraryNamed('CoCube AI'));
  const compilation=await page.evaluate(()=>{
   const library=MB_editor.project.libraryNamed('CoCube AI');
   return library.functions.map(f=>({name:f.functionName,instructions:new MB_Compiler(MB_editor.project,MB_editor.codeManager).instructionsFor(f.cmdList).length}));
  });
  assert(compilation.length>=15);assert(compilation.every(f=>f.instructions>0));
  await page.screenshot({path:`${dir}/ai-blocks-desktop.png`});
  const hat=await page.evaluate(()=>{
   const block=MB_Parser.blockFor([['whenCondition',['CoCube AI gesture is','ai;palm']],['CoCube wheels stop']]);
   return new MB_Compiler(MB_editor.project,MB_editor.codeManager).instructionsFor(block).length;
  });assert(hat>0);
  await page.setViewportSize({width:740,height:360});await page.evaluate(()=>{GetText.setLocale('zh-chs');CoCubeLearning.panel.show('ai');});
  await page.waitForFunction(()=>GetText.currentLocale==='zh-chs');await page.waitForTimeout(200);
  await page.screenshot({path:`${dir}/ai-body-phone.png`});
  await page.locator('.learning-ai button[data-learning-text="Add AI blocks"],.learning-ai button[data-learning-text="Show blocks"]').tap();
  assert.equal(await page.evaluate(()=>CoCubeLearning.panel.opened),false);
  assert.equal(await page.evaluate(()=>CoCubeLearning.vision.phase),'running','Returning to code keeps recognition active');
  await page.locator('[data-learning-tab=ai]').tap();
  await page.locator('.learning-close').tap();
  assert.equal(await page.evaluate(()=>CoCubeLearning.vision.phase),'off');
  assert.equal(await page.evaluate(()=>qaStreams.every(s=>s.getTracks().every(t=>t.readyState==='ended'))),true);
  // Switch editors with actual inference active, not just an idle camera UI.
  await page.evaluate(()=>CoCubeLearning.panel.show('ai'));
  await page.locator('.learning-ai .learning-primary').tap();
  await page.waitForFunction(()=>CoCubeLearning.vision.snapshot?.body,null,{timeout:60000});
  await page.evaluate(()=>{
   const b=MB_Parser.blockFor(['CoCube AI available'],true);MB_editor.addBlockToScriptsAt(b,40,40);
   MB_editor.showResultOn(b,'1.00',false);
  });
  assert.equal(await page.evaluate(()=>MB_editor.resultBubbles.size),1);
  await page.evaluate(()=>CoCubeAndroid.showIcon());
  assert.equal(await page.evaluate(()=>CoCubeLearning.vision.phase),'off');
  assert.equal(await page.evaluate(()=>CoCubeLearning.vision.worker),null);
  assert.equal(await page.evaluate(()=>MB_editor.resultBubbles.size),0);
  assert.equal(await page.evaluate(()=>qaStreams.every(s=>s.getTracks().every(t=>t.readyState==='ended'))),true);
  await page.screenshot({path:`${dir}/ai-camera-icon-handoff.png`});
  await page.evaluate(()=>CoCubeAndroid.hideIcon());
  await page.evaluate(()=>{qaDenyCamera=true;CoCubeLearning.panel.show('ai');});
  await page.locator('.learning-ai .learning-primary').tap();await page.waitForFunction(()=>CoCubeLearning.vision.phase==='off'&&!!CoCubeLearning.vision.errorKey);
  assert.match(await page.locator('.learning-ai [role=status]').innerText(),/摄像头/);
  await page.screenshot({path:`${dir}/ai-permission-denied.png`});
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('PASS real local MediaPipe hand and body inference, camera stream lifetime, UI/touch during inference, library and condition-hat compilation, mobile return-to-code and permission recovery');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
