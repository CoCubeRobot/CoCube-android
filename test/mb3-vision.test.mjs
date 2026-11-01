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
