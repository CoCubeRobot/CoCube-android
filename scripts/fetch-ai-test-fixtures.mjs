// MediaPipe official sample images, downloaded only for developer tests.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const fixtures=[["thumb_up", "thumb_up", "5d673c081ab13b8a1812269ff57047066f9c33c07db5f4178089e8cb3fdc0291"], ["pose", "pose", "c8a830ed683c0276d713dd5aeda28f415f10cd6291972084a40d0d8b934ed62b"], ["face", "portrait", "a6f11efaa834706db23f275b6115058fa87fc7f14362681e6abe14e82749de3e"], ["objects", "cats_and_dogs", "a2eaa7ad3a1aae4e623dd362a5f737e8a88d122597ecd1a02b3e1444db56df9c"]];
const dir=new URL('../artifacts/map-ai-qa/',import.meta.url);await mkdir(dir,{recursive:true});
for(const [name,source,hash]of fixtures){
 const path=new URL(name+'.jpg',dir),digest=bytes=>createHash('sha256').update(bytes).digest('hex');
 try{if(digest(await readFile(path))===hash){console.log('Verified '+name);continue;}}catch{}
 const response=await fetch('https://storage.googleapis.com/mediapipe-assets/'+source+'.jpg',{signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw new Error('Fixture download failed: '+response.status);
 const bytes=Buffer.from(await response.arrayBuffer());if(digest(bytes)!==hash)throw new Error('Fixture checksum changed: '+name);
 await writeFile(path,bytes);console.log('Downloaded and verified '+name);
}
