// Build once, serve the built site, and collect every result without hiding failures.
import {spawn} from 'node:child_process';
import {mkdirSync,createWriteStream,writeFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const out=resolve(root,process.env.COCUBE_QA_OUT||'artifacts/alpha-web-'+new Date().toISOString().replace(/[:.]/g,'-'));
mkdirSync(out,{recursive:true});
const base=process.env.COCUBE_TEST_URL||'http://127.0.0.1:4248';
const env={...process.env,COCUBE_TEST_URL:base,COCUBE_QA_OUT:out};
const results=[];let server;
async function run(name,args,extra={}){
 const started=Date.now(),log=createWriteStream(resolve(out,name+'.log'));
 const child=spawn(process.execPath,args,{cwd:root,env:{...env,...extra},stdio:['ignore','pipe','pipe']});
 child.stdout.pipe(log);child.stderr.pipe(log);
 const timer=setTimeout(()=>child.kill('SIGTERM'),240000);
 const code=await new Promise((done,reject)=>{child.once('error',reject);child.once('exit',(code,signal)=>done(code??signal));});
 clearTimeout(timer);await new Promise(done=>log.end(done));
 const result={name,code,passed:code===0,seconds:Math.round((Date.now()-started)/1000),log:resolve(out,name+'.log')};
 results.push(result);console.log(`${result.passed?'PASS':'FAIL'} ${name} (${result.seconds}s)`);return result.passed;
}
try{
 if(!await run('sync',['scripts/sync-mb3.mjs']))throw new Error('Snapshot sync failed');
 if(!await run('build',['node_modules/vite/bin/vite.js','build']))throw new Error('Build failed');
 if(!await run('fixtures',['scripts/fetch-ai-test-fixtures.mjs']))throw new Error('Test fixtures failed');
 if(!process.env.COCUBE_TEST_URL){
  server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4248','--strictPort'],{cwd:root,stdio:'ignore'});
  for(let i=0;i<80;i++){
   if(server.exitCode!==null)throw new Error('Preview process exited');
   try{if((await fetch(base)).ok)break;}catch{}
   if(i===79)throw new Error('Preview did not start');await new Promise(r=>setTimeout(r,100));
  }
 }
 const jobs=[
  ['node',['--test',...readdirSync(resolve(root,'test')).filter(n=>n.endsWith('.test.mjs')).map(n=>'test/'+n)]],
  ...['smoke','upstream','release-regression','mobile-gestures','touch','device','map-device','map','learning-ui','feedback-ui','cache','firmware','ai-examples-vm','ai-expanded','ai-feedback','camera-vm'].map(n=>[n,['test/browser/microblocks3-'+n+'.cjs']]),
  ['ai-native-boardie',['test/browser/microblocks3-ai-expanded.cjs'],{COCUBE_TEST_NATIVE_BOARDIE:'1'}]
 ];
 let next=0;
 const workers=await Promise.allSettled(Array.from({length:2},async()=>{
  while(next<jobs.length){const [name,args,extra]=jobs[next++];try{await run(name,args,extra)}catch(e){results.push({name,passed:false,error:e.message});console.error(name,e)}}
 }));
 for(const worker of workers)if(worker.status==='rejected')results.push({name:'worker',passed:false,error:worker.reason?.message||String(worker.reason)});
}catch(e){results.push({name:'setup',passed:false,error:e.message});console.error(e)}
finally{
 server?.kill('SIGTERM');
 const report={base,createdAt:new Date().toISOString(),results,limitations:'Browser gestures and mocked connection packets; AI uses real packaged Boardie WASM and local models. No physical robot, native keyboard or mobile app validation.'};
 writeFileSync(resolve(out,'results.json'),JSON.stringify(report,null,2));
 console.log('Report: '+resolve(out,'results.json'));
 if(results.some(r=>!r.passed))process.exitCode=1;
}
