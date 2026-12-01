import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
const root=new URL('../src/mb3-alpha/',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('firmware/20261201/manifest.json',root),'utf8'));
const image=new Uint8Array(await readFile(new URL('precompiled/vm_cocube.bin',root)));
const code=await readFile(new URL('engine/mb-esptool.js',root),'utf8');
function tool(){
 const context=vm.createContext({Uint8Array,console,MB_ESPToolStubs:{ESP32:{}},TextEncoder,TextDecoder});
 vm.runInContext(code+'\nthis.Tool=MB_ESPTool;',context);return new context.Tool({});
}
test('published Alpha binary is VM427 and matches its verified application/data partitions',async()=>{
 assert.equal(manifest.vmVersion,427);assert.equal(manifest.assetsVersion,'1.0.9');assert.equal(manifest.sensorVersion,'1.2.1');
 assert.equal(image.length,0x3F0000);assert.equal(createHash('sha256').update(image).digest('hex'),manifest.allInOneSHA256);
 for(const c of manifest.components)assert.equal(createHash('sha256').update(image.slice(c.offset,c.offset+c.size)).digest('hex'),c.sha256,c.source);
 const app=await readFile(new URL('firmware/20261201/vm_cocube_app0.bin',root));
 assert(app.includes(Buffer.from('v427\0')));assert.equal(createHash('sha256').update(app).digest('hex'),manifest.applicationSHA256);
 const dated=await readFile(new URL('firmware/20261201/vm_cocube_all.bin',root));assert.equal(Buffer.compare(dated,image),0);
});
test('real ESP flasher identifies CoCube image and writes full image at offset zero without whole-chip erase',async()=>{
 const esp=tool(),writes=[];let erase=0;
 esp.connect=async()=>true;esp.checkChip=async()=>true;esp.uploadStub=async()=>true;
 esp.setFlashParameters=async n=>{assert.equal(n,4);return true};esp.eraseFlash=async()=>erase++;
 esp.uploadCompressed=async(offset,data)=>{writes.push({offset,data});return true};
 assert.equal(esp.constructor.imageChip(image),'ESP32');
 assert.equal(await esp.uploadESP32VM(image,false,'CoCube'),true);
 assert.equal(erase,0);assert.equal(writes.length,1);assert.equal(writes[0].offset,0);assert.equal(writes[0].data,image);
});
test('refused chip detection prevents any Flash write',async()=>{
 const esp=tool();let writes=0;
 esp.connect=async()=>true;esp.checkChip=async()=>false;
 esp.uploadStub=async()=>{throw new Error('must not upload a stub to refused chip')};esp.uploadCompressed=async()=>writes++;
 assert.equal(await esp.uploadESP32VM(image,false,'CoCube'),false);assert.equal(writes,0);
});
