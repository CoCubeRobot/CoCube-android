import test from 'node:test';
import assert from 'node:assert/strict';
import {readMap,writeMap,fitMap,mapPose,parseMapPacket,validMap} from '../src/mb3MapModel.js';

test('map metadata preserves project description, replaces itself and rejects unsafe images',()=>{
    const map={width:600,height:600,image:'data:image/jpeg;base64,AAAA',name:"child's map.jpg"};
    const saved=writeMap('My project',map);
    assert.deepEqual(readMap(saved),map);
    const next=writeMap(saved,{...map,width:300});
    assert.equal(next.match(/\[cocube-map-v1\]/g).length,1);
    assert(next.startsWith('My project\n'));
    assert.equal(readMap('broken\n[cocube-map-v1]{').width,300);
    assert.equal(validMap({...map,image:'https://example.com/track'}).image,'');
    assert.equal(validMap({...map,width:Infinity}).width,300);
});
test('map preserves proportions, physical corners and tutorial yaw convention',()=>{
    const map={width:300,height:200};
    assert.deepEqual(fitMap(300,200,600,600),{x:0,y:100,width:600,height:400,scale:2});
    const p=mapPose({x:150,y:100,heading:0},map,600,600);
    assert.equal(p.robotX,300);assert.equal(p.robotY,300);assert.equal(p.rotation,180);
    assert.equal(mapPose({x:0,y:0,heading:180},map,600,600).rotation,0);
    assert.equal(mapPose({x:301,y:0,heading:90},map,600,600).inBounds,false);
});
test('telemetry uses existing 1/64 coordinates and does not confuse malformed or ordinary broadcasts',()=>{
    const p=parseMapPacket('cocube-map-v1,9600,6400,90,1');
    assert.equal(p.x,150);assert.equal(p.y,100);assert.equal(p.heading,90);assert.equal(p.onMat,true);
    assert.equal(parseMapPacket('cocube-map-v1,1,2,90,0').onMat,false);
    assert.equal(parseMapPacket('cocube-map-v1,1,2,90,true').onMat,true);
    assert.equal(parseMapPacket('cocube-map-v1,1,2,90,false').onMat,false);
    for(const s of ['hello','cocube-map-v1,1,2,90','cocube-map-v1,NaN,2,90,1','cocube-map-v1,,2,90,1','cocube-map-v1,1,2,90,1,5'])assert.equal(parseMapPacket(s),null);
});
