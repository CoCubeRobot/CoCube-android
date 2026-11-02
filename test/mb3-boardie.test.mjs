import test from 'node:test';
import assert from 'node:assert/strict';
import {installBoardieDrain} from '../src/mb3Boardie.js';

test('Boardie ignores stale pings and drains queued names before storing a chunk',async()=>{
 const events=[];
 class Connection{
  constructor(){this.portName='boardie';this.queue=[];this.connected=true;}
  isConnected(){return this.connected;}msgNameToID(){return 26;}
  handleMessage(msg){events.push(['reply',msg[2]]);}
  async sendMsg(name,id=0){events.push(['send',name,id]);this.queue.push([250,26,0],[250,26,18],[250,26,id]);}
  processMessages(){const msg=this.queue.shift();if(msg)this.handleMessage(msg);}
  async sendMsgSync(){throw new Error('physical sync must not run');}
 }
 class Manager{async storeChunkOnBoard(id){events.push(['store',id]);return true;}}
 installBoardieDrain(Connection,Manager);const c=new Connection();globalThis.MB_connection=c;
 try{
  assert(await c.sendMsgSync('varNameMsg',18));
  const manager=new Manager();assert(await manager.storeChunkOnBoard(151));
  const marker=events.filter(e=>e[0]==='send'&&e[1]==='pingMsg').at(-1)[2];
  assert(marker>=128);assert(events.findIndex(e=>e[0]==='reply'&&e[1]===marker)<events.findIndex(e=>e[0]==='store'));
  c.connected=false;assert.equal(await manager.storeChunkOnBoard(152),false);assert(!events.some(e=>e[0]==='store'&&e[1]===152),'Disconnected VM never stores');
 }finally{delete globalThis.MB_connection;}
});
test('physical USB and BLE retain their original sync and store behavior',async()=>{
 class Connection{isConnected(){return true;}async sendMsgSync(value){return value;}handleMessage(){}}
 class Manager{async storeChunkOnBoard(value){return value;}}
 installBoardieDrain(Connection,Manager);const c=new Connection();c.portName='serial';globalThis.MB_connection=c;
 try{assert.equal(await c.sendMsgSync('original-sync'),'original-sync');assert.equal(await new Manager().storeChunkOnBoard(15),15);}
 finally{delete globalThis.MB_connection;}
});
