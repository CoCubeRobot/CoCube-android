import {visionSnapshot,VisionStabilizer,GESTURE_TEXT} from './mb3VisionModel.js';
import {fitMap} from './mb3MapModel.js';
import {learningText} from './mb3LearningPanel.js';

const HAND_LINES=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[0,17]];
const BODY_LINES=[[11,12,24,23,11],[11,13,15],[12,14,16],[23,25,27,29,31],[24,26,28,30,32],[0,7],[0,8]];
export class CoCubeVision {
    constructor(panel) {
        this.panel=panel;this.phase='off';this.generation=0;this.facing='user';this.stabilizer=new VisionStabilizer();
        panel.onCamera=()=>this.phase==='off'?this.start():this.stop();
        panel.onAIMode=()=>{const active=this.phase!=='off';this.stop();if(active)this.start();};
        panel.onCameraSwitch=()=>{const active=this.phase!=='off';this.facing=this.facing==='user'?'environment':'user';this.stop();if(active)this.start();};
        panel.onLocale=()=>this.renderStatus();panel.onResize=()=>this.draw();
        this.indicator=document.createElement('button');this.indicator.type='button';this.indicator.className='cocube-mb3-mode learning-ai-indicator';this.indicator.textContent='AI';this.indicator.hidden=true;
        this.indicator.onclick=()=>panel.show('ai');document.querySelector('[data-ide="main-menu"]').append(this.indicator);
        this.renderStatus();
    }
    async start() {
        if(this.phase!=='off')return;
        const generation=++this.generation;this.phase='starting';this.errorKey=null;this.snapshot=null;this.stabilizer=new VisionStabilizer();this.renderStatus();
        try{
            if(!navigator.mediaDevices?.getUserMedia)throw Object.assign(new Error('Camera unavailable'),{name:'NotFoundError'});
            const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:this.facing},width:{ideal:640},height:{ideal:480},frameRate:{ideal:24,max:30}}});
            if(generation!==this.generation){stream.getTracks().forEach(t=>t.stop());return;}
            this.stream=stream;this.panel.video.srcObject=stream;await this.panel.video.play();
            for(const track of stream.getVideoTracks())track.addEventListener('ended',()=>{if(this.stream===stream){this.stop();this.errorKey='No camera is available.';this.renderStatus();}});
            this.mirrored=(stream.getVideoTracks()[0]?.getSettings().facingMode||this.facing)==='user';
            this.panel.cameraStage.classList.toggle('--mirrored',this.mirrored);this.panel.cameraEmpty.hidden=true;
            this.phase='loading';this.renderStatus();
            await this.initializeModel(this.panel.aiMode.value,generation);
            if(generation!==this.generation)return;
            this.phase='running';this.renderStatus();this.onStart?.();this.capture(generation);
        }catch(error){
            if(generation!==this.generation)return;
            this.lastError=error.message;
            const phase=this.phase;this.stop();this.errorKey=phase==='loading'?'Could not load the model. Try again.':
                /NotAllowed|Security/.test(error.name)?'Camera permission was denied.':/NotFound|Overconstrained/.test(error.name)?'No camera is available.':'Could not start the camera. Try again.';
            this.renderStatus();
        }
    }
    initializeModel(mode,generation) {
        return new Promise((resolve,reject)=>{
            // MediaPipe 0.10.3's WASM loader uses importScripts. Keep a classic
            // worker; its dynamic import still loads the ESM API on demand.
            const worker=new Worker(new URL('./mb3VisionWorker.js',import.meta.url));this.worker=worker;
            const timer=setTimeout(()=>reject(new Error('Model initialization timed out')),45000);
            this.cancelModel=()=>{clearTimeout(timer);resolve();};
            worker.onmessage=event=>{
                if(generation!==this.generation)return;
                const message=event.data;
                if(message.type==='ready'){clearTimeout(timer);this.cancelModel=null;this.backend=message.backend;resolve();}
                else if(message.type==='result'){
                    this.snapshot=this.stabilizer.update(visionSnapshot(mode,message.result,this.mirrored));this.lastResult=Date.now();this.frames=(this.frames||0)+1;
                    this.renderStatus();this.draw();this.onResult?.(this.snapshot);this.scheduleCapture(generation);
                }else if(message.type==='error'){
                    if(this.phase==='loading'){clearTimeout(timer);reject(new Error(message.message));}
                    else{this.stop();this.errorKey='Could not start the camera. Try again.';this.renderStatus();}
                }
            };
            worker.onerror=()=>{clearTimeout(timer);if(this.phase==='loading')reject(new Error('Vision worker failed'));else{this.stop();this.errorKey='Could not start the camera. Try again.';this.renderStatus();}};
            worker.postMessage({type:'init',mode,base:new URL('../vision-assets/',location.href).href});
        });
    }
    async capture(generation) {
        if(generation!==this.generation||this.phase!=='running')return;
        try{
            this.frameStart=performance.now();const image=await createImageBitmap(this.panel.video);
            if(generation!==this.generation){image.close();return;}
            this.worker.postMessage({type:'frame',image},[image]);
            // A hung inference must not leave old gestures looking live.
            clearTimeout(this.staleTimer);this.staleTimer=setTimeout(()=>{this.snapshot=null;this.onResult?.(null);this.renderStatus();},1000);
        }catch{if(generation===this.generation){this.stop();this.errorKey='Could not start the camera. Try again.';this.renderStatus();}}
    }
    scheduleCapture(generation) {
        clearTimeout(this.staleTimer);clearTimeout(this.frameTimer);
        this.frameTimer=setTimeout(()=>this.capture(generation),Math.max(20,150-(performance.now()-this.frameStart)));
    }
    stop() {
        ++this.generation;clearTimeout(this.frameTimer);clearTimeout(this.staleTimer);this.cancelModel?.();this.cancelModel=null;
        this.worker?.terminate();this.worker=null;this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;
        this.panel.video.pause();this.panel.video.srcObject=null;this.phase='off';this.snapshot=null;this.errorKey=null;
        this.panel.cameraEmpty.hidden=false;this.panel.cameraCanvas.getContext('2d').clearRect(0,0,this.panel.cameraCanvas.width,this.panel.cameraCanvas.height);
        this.renderStatus();this.onStop?.();
    }
    renderStatus() {
        const active=this.phase!=='off';this.panel.cameraButton.dataset.learningText=active?'Stop':'Start camera';this.panel.cameraButton.textContent=learningText(this.panel.cameraButton.dataset.learningText);
        this.panel.cameraSwitch.disabled=this.phase==='starting'||this.phase==='loading';
        this.indicator.hidden=!active;this.indicator.setAttribute('aria-label',learningText('AI vision'));
        let key=this.errorKey||this.phase==='off'&&'Choose a mode, then start the camera.'||this.phase==='loading'&&'Loading model…'||this.phase==='starting'&&'Starting camera…';
        if(!key){const s=this.snapshot,mode=this.panel.aiMode.value;
            if(mode==='hands')key=s?.hand?GESTURE_TEXT[s.gestureID]||'Hand detected':'No hand detected';
            else if(mode==='body')key=!s?.body?'No body detected':s.leftRaised&&s.rightRaised?'Both hands raised':s.leftRaised?'Left hand raised':s.rightRaised?'Right hand raised':'Body detected';
            else if(mode==='face')key=s?.faceCount?'Face detected':'No face detected';
            else key=s?.objects?.length?null:'No supported object detected';
            if(!key)key=[...new Set(s.objects.map(o=>learningText('ai;'+o.label)))].join(' · ');
        }
        this.panel.aiHint.textContent=learningText(!MB_connection.connectedToBoard()?'Preview works without a robot. Connect CoCube to use AI blocks.':
            this.panel.aiMode.value==='objects'?'Object position is for the highest-confidence match.':this.panel.aiMode.value==='face'?'Face position is for the first detected face.':'Coordinates are 0–100; -1 means not detected.');
        this.panel.aiStatus.textContent=learningText(key);this.panel.aiStatus.classList.toggle('learning-error',!!this.errorKey);
    }
    draw() {
        if(!this.panel.opened||this.panel.tab!=='ai')return;
        const canvas=this.panel.cameraCanvas,width=this.panel.cameraStage.clientWidth,height=this.panel.cameraStage.clientHeight,ratio=devicePixelRatio||1;
        canvas.width=width*ratio;canvas.height=height*ratio;const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);
        const s=this.snapshot;if(!s)return;
        const frame=fitMap(this.panel.video.videoWidth||640,this.panel.video.videoHeight||480,width,height);
        if(s.boxes?.length){
            ctx.lineWidth=2.5;ctx.strokeStyle='#fed722';ctx.font='600 15px system-ui';
            for(const box of s.boxes){
                const x=frame.x+box.left*frame.width,y=frame.y+box.top*frame.height,w=box.boxWidth*frame.width,h=box.boxHeight*frame.height;
                ctx.strokeRect(x,y,w,h);
                const text=learningText(box.label?'ai;'+box.label:'Face'),tw=ctx.measureText(text).width+12,ty=Math.max(frame.y,y-24);
                ctx.fillStyle='#fed722';ctx.fillRect(x,ty,tw,24);ctx.fillStyle='#2d3143';ctx.fillText(text,x+6,ty+17);
            }
            return;
        }
        if(!s.points?.length)return;
        const points=s.points.map(p=>({x:frame.x+(s.mirrored?1-p.x:p.x)*frame.width,y:frame.y+p.y*frame.height,visible:(p.visibility??1)>=0.6}));
        ctx.strokeStyle='#fed722';ctx.lineWidth=2.5;ctx.lineCap='round';
        for(const line of s.mode==='hands'?HAND_LINES:BODY_LINES){ctx.beginPath();let down=false;for(const i of line){const p=points[i];if(!p?.visible){down=false;continue;}if(!down)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);down=true;}ctx.stroke();}
        ctx.fillStyle='#fed722';ctx.strokeStyle='#2d3143';ctx.lineWidth=1;
        for(const p of points){if(!p.visible)continue;ctx.beginPath();ctx.arc(p.x,p.y,3,0,Math.PI*2);ctx.fill();ctx.stroke();}
    }
}
