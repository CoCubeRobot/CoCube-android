const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright');
const base=process.env.COCUBE_TEST_URL||'http://127.0.0.1:4247';
const expected=JSON.parse(fs.readFileSync('src/mb3-alpha/SOURCE-INFO.json','utf8'));
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const context=await browser.newContext(),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('user-prefs',JSON.stringify({locale:'en'})));
  for(const phase of ['cold','warm']){
   if(phase==='cold')await page.goto(base);else await page.reload();
   await page.waitForFunction(()=>window.CoCubeMB3Ready||document.querySelector('win-.--confirm'));
   const recovery=page.locator('win-.--confirm');
   if(await recovery.count())await recovery.getByRole('button',{name:'Yes',exact:true}).click();
   await page.waitForFunction(()=>window.CoCubeMB3Ready);
   await page.locator('.app-preloader').waitFor({state:'hidden'});
   const snapshot=await page.evaluate(async()=>{
    const info=await (await fetch('/mb3-alpha/SOURCE-INFO.json')).json(),files={};
    for(const name of Object.keys(info.engineFiles)){
     const response=await fetch('/mb3-alpha/'+name);if(!response.ok)throw new Error(name+' '+response.status);
     files[name]=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await response.arrayBuffer()))).map(n=>n.toString(16).padStart(2,'0')).join('');
    }
    return {commit:info.commit,files,serviceWorkers:(await navigator.serviceWorker.getRegistrations()).length,
     libraries:['CoCube','CoCube Module','LED Display'].every(n=>MB_editor.project.libraryNamed(n)),
     unsafeIds:Object.keys(MB_editor.codeManager.chunkEntries||{}).some(n=>Number(n)>254)};
   });
   assert.equal(snapshot.commit,expected.commit,phase+' metadata');
   assert.deepEqual(snapshot.files,expected.engineFiles,phase+' must not mix script revisions');
   assert.equal(snapshot.serviceWorkers,0,'Alpha must not be controlled by a stale offline worker');
   assert(snapshot.libraries,'Robot libraries survive reload');assert.equal(snapshot.unsafeIds,false);
   console.log('PASS '+phase+' cache reload: pinned metadata and '+Object.keys(snapshot.files).length+' engine/UI hashes');
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
