import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';

const root=new URL('../src/mb3-alpha/',import.meta.url);
const code=await readFile(new URL('engine/mb-code-manager.js',root),'utf8');
const connection=await readFile(new URL('engine/mb-connection.js',root),'utf8');
const baseline=JSON.parse(await readFile(new URL('SOURCE-INFO.json',root),'utf8'));
function runtime(){
 const logs=[];
 const context=vm.createContext({Uint8Array,Map,Set,TextEncoder,TextDecoder,console:{log:(...args)=>logs.push(args)},
  location:{href:'https://alpha.example.test/'},MB_Function:class{},BlockMorph:class{}});
 vm.runInContext(code+'\n'+connection,context);
 return {context,logs,Connection:vm.runInContext('MB_Connection',context),Manager:vm.runInContext('MB_CodeManager',context)};
}

test('all editor and UI files match the same pinned upstream commit',async()=>{
 assert.equal(baseline.commit,'c8e7fb88b2c8d1760fa862e93a59427d71bb7404');
 assert(Object.keys(baseline.engineFiles).length>30);
 for(const [name,expected] of Object.entries(baseline.engineFiles)){
  const data=await readFile(new URL(name,root));
  assert.equal(createHash('sha256').update(data).digest('hex'),expected,name);
 }
});

for(const count of [204,205,255])test('fragmented CRC reply for '+count+' chunks retains following ping',()=>{
 const {Connection,logs}=runtime(),c=new Connection();
 const body=new Uint8Array(count*5),seen=[];
 for(let i=0;i<count;i++)body[i*5]=i;
 const data=new Uint8Array([251,39,1,body.length&255,body.length>>8,...body,250,26,220]);
 const segments=[data.slice(0,3),data.slice(3,400),data.slice(400)];
 c.port={isConnected:()=>true,read:()=>segments.shift()||null};
 c.dispatchMessage=msg=>seen.push(msg);
 for(let i=0;i<10;i++)c.processNextMessage();
 assert.equal(seen.length,2);assert.equal(seen[0].length,5+count*5);
 assert.deepEqual(Array.from(seen[1]),[250,26,220]);
 assert.equal(logs.length,0);
});

test('chunk allocator exposes 255 valid IDs and never hands out 255',()=>{
 const {Manager}=runtime();const m=new Manager({unusedFunctions:()=>[]});
 for(let id=0;id<255;id++){
  assert.equal(m.unusedChunkID(),id);
  m.chunkIDs.set('f'+id,[id,null,3,'source',false,true]);
 }
 assert.throws(()=>m.unusedChunkID(),/Max is 255/);
});

test('unused library functions do not consume IDs and obsolete IDs can be reclaimed',()=>{
 const {Manager,context}=runtime();
 const F=context.MB_Function;
 const funcs=Array.from({length:1000},(_,i)=>Object.assign(new F(),{functionName:'f'+i}));
 const unused=funcs.slice(3).map(f=>f.functionName);
 const project={allFunctions:()=>funcs,unusedFunctions:()=>unused,functionNamed:name=>funcs.find(f=>f.functionName===name)};
 const m=new Manager(project);m.assignFunctionIDs();
 assert.equal(m.chunkIDs.size,3);
 assert.deepEqual(Array.from(m.functionChunkIDs.keys()),['f0','f1','f2']);
 for(let id=3;id<255;id++)m.chunkIDs.set('used'+id,[id,null,3,'source',false,true]);
 unused.push('f1');
 assert.equal(m.unusedChunkID(),1);
 assert.equal(m.functionChunkIDs.has('f1'),false);
 assert.equal(m.chunkIDs.get('f0')[4],true);
});
