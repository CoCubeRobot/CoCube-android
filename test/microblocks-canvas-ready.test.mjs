import test from 'node:test';
import assert from 'node:assert/strict';
import {hasMicroBlocksPaint} from '../src/microblocksCanvasReady.js';
const canvas=(toolbar,workspace)=>({width:1000,height:500,getContext:()=>({getImageData:(x,y)=>({data:y===25?toolbar:workspace})})});
test('canvas dimensions and cleared load status alone do not show toolbar',()=>{
 assert.equal(hasMicroBlocksPaint(canvas([0,0,0,0],[0,0,0,0])),false);
 assert.equal(hasMicroBlocksPaint(canvas([45,50,70,255],[45,50,70,255])),false);
});
test('requires painted toolbar and workspace, with loading status cleared',()=>{
 const painted=canvas([45,50,70,255],[242,244,248,255]);
 assert.equal(hasMicroBlocksPaint(painted,{textContent:'Preparing...'}),false);
 assert.equal(hasMicroBlocksPaint(painted,{textContent:''}),true);
});
