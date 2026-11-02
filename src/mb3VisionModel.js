export const GESTURES=['None','Open_Palm','Closed_Fist','Thumb_Up','Thumb_Down','Victory','Pointing_Up','ILoveYou'];
export const GESTURE_TEXT=['No gesture detected','Open palm','Fist','Thumb up','Thumb down','Victory','Pointing up','I love you'];
export const OBJECTS=['person','cat','dog','bottle','cup','sports ball','book','chair','car','bicycle','apple','banana'];
export const BODY_PARTS=[0,11,12,15,16,23,24];
const percent=n=>Math.round(Math.max(0,Math.min(1,n))*100);
export function visionSnapshot(mode,result,mirrored=false) {
    const hand=mode==='hands'?result.landmarks?.[0]:null,body=mode==='body'?result.landmarks?.[0]:null;
    const usable=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility??1)>=0.6&&(p.presence??1)>=0.6;
    const point=p=>usable(p)?{x:percent(mirrored?1-p.x:p.x),y:percent(p.y)}:{x:-1,y:-1};
    const palm=hand&&[0,5,9,13,17].every(i=>usable(hand[i]))?{
        x:[0,5,9,13,17].reduce((s,i)=>s+hand[i].x,0)/5,y:[0,5,9,13,17].reduce((s,i)=>s+hand[i].y,0)/5}:null;
    const fingers=[palm,...[0,4,8,12,16,20].map(i=>hand?.[i])].map(point);
    const pose=BODY_PARTS.map(i=>point(body?.[i]));
    const raise=(wrist,shoulder)=>!!body&&usable(body[wrist])&&usable(body[shoulder])&&body[wrist].y<body[shoulder].y-0.08;
    const gesture=result.gestures?.[0]?.find(c=>(c.score??0)>=0.6);
    const gestureID=hand?Math.max(0,GESTURES.indexOf(gesture?.categoryName)):0;
    const angle=hand&&usable(hand[0])&&usable(hand[9])?Math.round((Math.atan2((mirrored?-1:1)*(hand[9].x-hand[0].x),hand[0].y-hand[9].y)*180/Math.PI+360)%360):-1;
    const box=d=>{
        const b=d.boundingBox,w=result.imageWidth,h=result.imageHeight;
        if(!b||!(w>0&&h>0)||![b.originX,b.originY,b.width,b.height].every(Number.isFinite)||b.width<=0||b.height<=0)return null;
        const left=Math.max(0,b.originX/w),right=Math.min(1,(b.originX+b.width)/w),top=Math.max(0,b.originY/h),bottom=Math.min(1,(b.originY+b.height)/h);
        if(right<=left||bottom<=top)return null;
        return {x:percent(mirrored?1-(left+right)/2:(left+right)/2),y:percent((top+bottom)/2),width:percent(right-left),height:percent(bottom-top),
            left:mirrored?1-right:left,top,boxWidth:right-left,boxHeight:bottom-top};
    };
    const faces=mode==='face'?(result.detections||[]).filter(d=>(d.categories?.[0]?.score??0)>=0.6).map(d=>box(d)).filter(Boolean):[];
    const objects=mode==='objects'?(result.detections||[]).map(d=>{const c=d.categories?.find(c=>OBJECTS.includes(c.categoryName)&&(c.score??0)>=0.55),b=box(d);return c&&b?{...b,label:c.categoryName,score:c.score}:null;}).filter(Boolean).sort((a,b)=>b.score-a.score):[];
    const face=faces[0];
    return {mode,faceCount:faces.length,faceX:face?.x??-1,faceY:face?.y??-1,faceWidth:face?.width??-1,faceHeight:face?.height??-1,
        boxes:mode==='face'?faces:objects,objects,hand:!!hand&&!!palm,body:!!body&&pose[1].x>=0&&pose[2].x>=0,gestureID,angle,
        leftRaised:raise(15,11),rightRaised:raise(16,12),handX:fingers.map(p=>p.x).join(','),handY:fingers.map(p=>p.y).join(','),
        bodyX:pose.map(p=>p.x).join(','),bodyY:pose.map(p=>p.y).join(','),points:mode==='hands'?hand||[]:body||[],mirrored};
}
export class VisionStabilizer {
    constructor(delay=200){this.delay=delay;this.pending=null;this.since=0;this.value=null;this.mode=null;this.targets=new Map();}
    update(snapshot,now=Date.now()) {
        if(this.mode!==snapshot.mode){this.mode=snapshot.mode;this.pending=null;this.value=null;this.targets.clear();}
        if(snapshot.mode==='face'||snapshot.mode==='objects'){
            // Acquire a target after consecutive observations, drop it immediately
            // when missing. Coordinates always come from the current frame.
            const present=new Set(snapshot.mode==='face'?(snapshot.faceCount>0?['face']:[]):snapshot.objects.map(o=>o.label));
            for(const key of this.targets.keys())if(!present.has(key))this.targets.delete(key);
            for(const key of present)if(!this.targets.has(key))this.targets.set(key,now);
            const ready=key=>now-this.targets.get(key)>=this.delay;
            if(snapshot.mode==='objects'){
                const objects=snapshot.objects.filter(o=>ready(o.label));return {...snapshot,objects,boxes:objects};
            }
            if(present.has('face')&&ready('face'))return snapshot;
            return {...snapshot,faceCount:0,faceX:-1,faceY:-1,faceWidth:-1,faceHeight:-1,boxes:[]};
        }
        if(!snapshot.hand&&!snapshot.body){this.value={gestureID:0,leftRaised:false,rightRaised:false};this.pending=null;this.since=now;return {...snapshot,...this.value};}
        // Position stays responsive; only gestures and raised-hand events are debounced.
        const key=[snapshot.gestureID,snapshot.leftRaised,snapshot.rightRaised].join(',');
        if(key!==this.pending){this.pending=key;this.since=now;}
        if(!this.value||now-this.since>=this.delay)this.value={gestureID:snapshot.gestureID,leftRaised:snapshot.leftRaised,rightRaised:snapshot.rightRaised};
        return {...snapshot,...this.value,gestureID:snapshot.hand?this.value.gestureID:0,
            leftRaised:snapshot.body&&this.value.leftRaised,rightRaised:snapshot.body&&this.value.rightRaised};
    }
}
