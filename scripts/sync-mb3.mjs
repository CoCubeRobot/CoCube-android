import {cp, readFile, writeFile, access, rm} from 'node:fs/promises';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const appRoot=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const source=resolve(process.env.COCUBE_MB3_SOURCE || resolve(appRoot,'../../mb_official/smallvm_mobile-mb3-experiment/chromeApp/mb3-alpha'));
const target=resolve(appRoot,'src/mb3-alpha');
try { await access(resolve(source,'SOURCE-INFO.json')); }
catch(error) {
    if(process.env.COCUBE_MB3_SOURCE) throw error;
    await access(resolve(target,'SOURCE-INFO.json'));
    console.log('Using checked-in MicroBlocks 3 Alpha snapshot');
    process.exit(0);
}
if(source===target)throw new Error('Sync source must differ from app snapshot');
await rm(target,{recursive:true,force:true});
await cp(source,target,{recursive:true});
const path=resolve(target,'purejs.html');
let html=await readFile(path,'utf8');
html=html.replace('<!-- Start IDE when page is loaded -->',
    '<script type="module" src="../mb3Platform.js"></script>\n\t\t<!-- Start IDE when page is loaded -->');
await writeFile(path,html);
console.log('Synced pinned MicroBlocks 3 Alpha from '+source);
