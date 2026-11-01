export const GESTURES=['None','Open_Palm','Closed_Fist','Thumb_Up','Thumb_Down','Victory','Pointing_Up','ILoveYou'];
export const GESTURE_TEXT=['No hand detected','Open palm','Fist','Thumb up','Thumb down','Victory','Pointing up','I love you'];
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
    return {mode,hand:!!hand&&!!palm,body:!!body&&pose[1].x>=0&&pose[2].x>=0,gestureID,angle,
        leftRaised:raise(15,11),rightRaised:raise(16,12),handX:fingers.map(p=>p.x).join(','),handY:fingers.map(p=>p.y).join(','),
        bodyX:pose.map(p=>p.x).join(','),bodyY:pose.map(p=>p.y).join(','),points:mode==='hands'?hand||[]:body||[],mirrored};
}
export class VisionStabilizer {
    constructor(delay=200){this.delay=delay;this.pending=null;this.since=0;this.value=null;}
    update(snapshot,now=Date.now()) {
        // Position stays responsive; only gestures and raised-hand events are debounced.
        const key=[snapshot.gestureID,snapshot.leftRaised,snapshot.rightRaised].join(',');
        if(key!==this.pending){this.pending=key;this.since=now;}
        if(!this.value||now-this.since>=this.delay)this.value={gestureID:snapshot.gestureID,leftRaised:snapshot.leftRaised,rightRaised:snapshot.rightRaised};
        return {...snapshot,...this.value,gestureID:snapshot.hand?this.value.gestureID:0,
            leftRaised:snapshot.body&&this.value.leftRaised,rightRaised:snapshot.body&&this.value.rightRaised};
    }
}
