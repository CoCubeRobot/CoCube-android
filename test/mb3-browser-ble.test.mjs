import test from 'node:test';
import assert from 'node:assert/strict';
import {BrowserBLESerial} from '../src/browserSerial.js';

function setup(failAt){
    const device=new EventTarget(),tx=new EventTarget(),sent=[];let phase=0;
    const step=async value=>{
        if(++phase===failAt){device.gatt.connected=false;device.dispatchEvent(new Event('gattserverdisconnected'));}
        return value;
    };
    const rx={writeValueWithoutResponse:async bytes=>{sent.push([...bytes]);}};
    tx.startNotifications=()=>step();
    const service={getCharacteristic:uuid=>step(uuid.includes('a002')?rx:tx)};
    device.gatt={connected:false,connect:async()=>{device.gatt.connected=true;return step({getPrimaryService:()=>step(service)});},
        disconnect:()=>{device.gatt.connected=false;device.dispatchEvent(new Event('gattserverdisconnected'));}};
    Object.defineProperty(globalThis,'navigator',{configurable:true,value:{bluetooth:{requestDevice:async()=>device}}});
    return {device,tx,sent};
}
for(const stage of [1,2,3,4,5])test(`BLE disconnect at setup stage ${stage} cannot leave a connected session`,async()=>{
    setup(stage);const serial=new BrowserBLESerial();
    await assert.rejects(serial.connect(),/disconnected/);
    assert.equal(serial.isConnected(),false);assert.equal(serial.device,null);assert.equal(serial.tx,null);
    assert.equal(serial.write_data(Uint8Array.of(1)),0);await serial.disconnect();
});
test('BLE normal traffic is ordered, disconnect rejects queued traffic, and reconnect succeeds',async()=>{
    let {device,tx,sent}=setup();const serial=new BrowserBLESerial();await serial.connect();
    const received=[];serial.onData(bytes=>received.push([...bytes]));
    const value=new Uint8Array([9,8]);const event=new Event('characteristicvaluechanged');event.targetValue=value;
    Object.defineProperty(event,'target',{value:{value:new DataView(value.buffer)}});tx.dispatchEvent(event);
    assert.deepEqual(received,[[9,8]]);
    assert.equal(serial.write_data(new Uint8Array(130)),130);await serial.drain();
    assert.deepEqual(sent.map(b=>b.length),[63,63,4]);
    serial.write_data(Uint8Array.of(7));device.gatt.connected=false;device.dispatchEvent(new Event('gattserverdisconnected'));
    await assert.rejects(serial.drain(),/disconnected/);assert.equal(serial.isConnected(),false);
    assert.equal(serial.write_data(Uint8Array.of(8)),0);assert.equal(sent.length,3);
    await serial.disconnect();tx.dispatchEvent(event);assert.equal(received.length,1);
    setup();await serial.connect();assert.equal(serial.isConnected(),true);await serial.disconnect();
});
