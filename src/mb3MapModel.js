const MARKER = '\n[cocube-map-v1]';
export const DEFAULT_MAP = Object.freeze({width:300,height:200,image:'',name:''});

export function validMap(value) {
    if (!value || !Number.isFinite(value.width) || !Number.isFinite(value.height) ||
        value.width <= 0 || value.height <= 0 || value.width > 10000 || value.height > 10000) return {...DEFAULT_MAP};
    const image = typeof value.image === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value.image) && value.image.length <= 6000000 ? value.image : '';
    return {width:value.width,height:value.height,image,name:typeof value.name==='string'?value.name.slice(0,120):''};
}
export function readMap(description = '') {
    const index = description.lastIndexOf(MARKER);
    if (index < 0) return {...DEFAULT_MAP};
    try { return validMap(JSON.parse(description.slice(index+MARKER.length))); }
    catch { return {...DEFAULT_MAP}; }
}
export function writeMap(description = '', map) {
    const index = description.lastIndexOf(MARKER);
    return (index < 0 ? description : description.slice(0,index)) + MARKER + JSON.stringify(validMap(map));
}
export function fitMap(width,height,areaWidth,areaHeight) {
    const scale = Math.min(areaWidth/width,areaHeight/height);
    return {x:(areaWidth-width*scale)/2,y:(areaHeight-height*scale)/2,width:width*scale,height:height*scale,scale};
}
// CoCube's physical map has its origin at the upper left, Y downwards.
// Snap's sample uses stageHeading=180-robotHeading: yaw 0 points down.
export function mapPose(pose,map,areaWidth,areaHeight) {
    const frame=fitMap(map.width,map.height,areaWidth,areaHeight);
    return {...frame,robotX:frame.x+pose.x*frame.scale,robotY:frame.y+pose.y*frame.scale,rotation:((180-pose.heading)%360+360)%360,
        inBounds:pose.x>=0&&pose.y>=0&&pose.x<=map.width&&pose.y<=map.height};
}
export function parseMapPacket(message) {
    if (!message.startsWith('cocube-map-v1,')) return null;
    const values=message.slice(14).split(',');
    if(values.length!==4||values.slice(0,3).some(v=>v.trim()===''||!Number.isFinite(Number(v))))return null;
    const [rawX,rawY,heading]=values.slice(0,3).map(Number);
    const status=values[3]==='true'?1:values[3]==='false'?0:Number(values[3]);
    if(values[3].trim()===''||!Number.isFinite(status))return null;
    if(Math.abs(rawX)>6400000||Math.abs(rawY)>6400000||Math.abs(heading)>36000)return null;
    return {x:rawX/64,y:rawY/64,heading,onMat:status!==0,received:Date.now()};
}
