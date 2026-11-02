import test from 'node:test';
import assert from 'node:assert/strict';
import {visionSnapshot,VisionStabilizer} from '../src/mb3VisionModel.js';

test('hand coordinates and direction agree with the mirrored preview, and missing results are invalid',()=>{
    const hand=Array.from({length:21},()=>({x:.2,y:.6}));hand[9]={x:.2,y:.2};
    const result={landmarks:[hand],gestures:[[{categoryName:'Thumb_Up',score:.9}]]};
    const normal=visionSnapshot('hands',result,false),mirror=visionSnapshot('hands',result,true);
    assert.equal(normal.gestureID,3);assert.equal(normal.angle,0);
    assert.equal(normal.handX.split(',')[1],'20');assert.equal(mirror.handX.split(',')[1],'80');
    assert.equal(visionSnapshot('hands',{}).hand,false);
    assert.equal(visionSnapshot('hands',{...result,gestures:[[{categoryName:'Thumb_Up',score:.2}]]}).gestureID,0);
});
test('raised hands require reliable wrists above corresponding shoulders with a margin',()=>{
    const pose=Array.from({length:33},()=>({x:.5,y:.6,visibility:.95}));pose[15].y=.3;pose[16].y=.55;
    const a=visionSnapshot('body',{landmarks:[pose]});assert(a.body);assert(a.leftRaised);assert(!a.rightRaised);
    pose[15].visibility=.2;assert(!visionSnapshot('body',{landmarks:[pose]}).leftRaised);
    assert.equal(visionSnapshot('body',{landmarks:[pose]}).bodyY.split(',')[3],'-1');
});
test('gesture and raised-hand events debounce while position remains responsive',()=>{
    const stable=new VisionStabilizer(200);
    const base={hand:true,body:true,gestureID:1,leftRaised:false,rightRaised:false,handX:'20'};
    stable.update(base,0);
    const changed={...base,gestureID:2,leftRaised:true,handX:'80'};
    const pending=stable.update(changed,20);assert.equal(pending.gestureID,1);assert.equal(pending.handX,'80');
    assert.equal(stable.update(changed,230).gestureID,2);
    assert.equal(stable.update({...changed,hand:false,body:false},250).gestureID,0);
    assert.equal(stable.update({...changed,hand:false,body:false},250).leftRaised,false);
});

test('face boxes use pixel dimensions, clip bounds and follow the mirrored preview',()=>{
    const result={imageWidth:640,imageHeight:480,detections:[{boundingBox:{originX:64,originY:48,width:128,height:144},categories:[{score:.95}]}]};
    const normal=visionSnapshot('face',result),mirror=visionSnapshot('face',result,true);
    assert.equal(normal.faceCount,1);assert.equal(normal.faceX,20);assert.equal(normal.faceY,25);assert.equal(normal.faceWidth,20);assert.equal(normal.faceHeight,30);assert.equal(mirror.faceX,80);
    assert.equal(visionSnapshot('face',{...result,detections:[]}).faceX,-1);
    assert.equal(visionSnapshot('face',{...result,imageWidth:0}).faceCount,0);
    assert.equal(visionSnapshot('face',{...result,detections:[{...result.detections[0],categories:[{score:.2}]}]}).faceCount,0);
});
test('object results keep stable class keys, confidence order and reject unsupported or invalid boxes',()=>{
    const box={originX:20,originY:30,width:40,height:50};
    const result={imageWidth:100,imageHeight:100,detections:[
        {boundingBox:box,categories:[{categoryName:'cat',score:.7}]},
        {boundingBox:box,categories:[{categoryName:'cat',score:.95}]},
        {boundingBox:box,categories:[{categoryName:'dog',score:.1}]},
        {boundingBox:box,categories:[{categoryName:'unknown',score:.99}]},
        {boundingBox:{...box,width:-1},categories:[{categoryName:'cup',score:.9}]}
    ]};
    const s=visionSnapshot('objects',result,true);
    assert.equal(s.objects.length,2);assert.equal(s.objects[0].score,.95);assert.equal(s.objects[0].x,60);
    assert.equal(s.objects[0].label,'cat');assert.equal(s.faceCount,0);assert.equal(s.hand,false);assert.equal(s.body,false);
});

test('a hand returning after loss does not briefly reuse the previous gesture',()=>{
    const stable=new VisionStabilizer(200);
    stable.update({hand:true,body:false,gestureID:3,leftRaised:false,rightRaised:false},0);
    stable.update({hand:false,body:false,gestureID:0,leftRaised:false,rightRaised:false},100);
    const returning={hand:true,body:false,gestureID:2,leftRaised:false,rightRaised:false};
    assert.equal(stable.update(returning,150).gestureID,0);
    assert.equal(stable.update(returning,360).gestureID,2);
});

test('face acquisition rejects a single frame and loss immediately invalidates position',()=>{
    const stable=new VisionStabilizer(200),face={mode:'face',faceCount:1,faceX:20,faceY:30,faceWidth:10,faceHeight:10,boxes:[{}]};
    assert.equal(stable.update(face,0).faceCount,0);
    assert.equal(stable.update({...face,faceX:40},150).faceX,-1);
    assert.equal(stable.update({...face,faceX:60},210).faceX,60,'Use current coordinates after acquisition');
    const missing={...face,faceCount:0,faceX:-1,boxes:[]};assert.equal(stable.update(missing,220).faceCount,0);
    assert.equal(stable.update(face,230).faceCount,0,'Reacquisition has a fresh timer');
    assert.equal(stable.update(face,440).faceCount,1);
});
test('object acquisition is per class and mode switching discards old stabilization',()=>{
    const stable=new VisionStabilizer(200),cat={label:'cat',x:20},dog={label:'dog',x:40};
    const sample=objects=>({mode:'objects',objects,boxes:objects});
    assert.deepEqual(stable.update(sample([cat]),0).objects,[]);
    assert.deepEqual(stable.update(sample([cat,dog]),210).objects,[cat]);
    assert.deepEqual(stable.update(sample([dog]),220).objects,[],'Lost cat cannot retain an old result');
    assert.deepEqual(stable.update(sample([dog]),420).objects,[dog]);
    stable.update({mode:'face',faceCount:0},430);
    assert.deepEqual(stable.update(sample([dog]),440).objects,[],'Switching mode requires fresh acquisition');
});
