import mapLibrary from './learning/CoCube Map.ubl?raw';
import {parseMapPacket} from './mb3MapModel.js';
import aiLibrary from './learning/CoCube AI.ubl?raw';
import {GESTURE_TEXT} from './mb3VisionModel.js';
import {learningText} from './mb3LearningPanel.js';

export class LearningRobotBridge {
    constructor(panel) {
        this.panel=panel;this.services=new Map();this.epoch=0;this.writing=false;this.serviceQueue=Promise.resolve();
        // Language/undo rebuilds create a new project. Its first sync must keep
        // these background compilation roots, which are never saved as scripts.
        const scan=MB_Project.prototype.scriptsToScan;
        const bridge=this,load=MB_Project.prototype.loadFromString;
        MB_Project.prototype.loadFromString=function(...args){
            const result=load.apply(this,args),indices=bridge.languageIndices;
            // The board still holds the same named variables. A new project's
            // allocation order must not change their addresses during translation.
            if(MB_editor.coCubeLearningRelocalizing&&indices){
                const names=new Set(this.allVariableNames());
                this.varIndices=new Map([...indices.map].filter(([name])=>names.has(name)));
                this.nextVarIndex=indices.next;
            }
            return result;
        };
        MB_Project.prototype.scriptsToScan=function(...args){
            const roots=['_CoCube AI receive','CoCube map sync'].filter(op=>this.functionNamed(op));
            return [...scan.apply(this,args),...roots.map(op=>[0,0,MB_Parser.blockFor([[op]])])];
        };
        const handle=MB_connection.handleMessage;
        MB_connection.handleMessage=function(message){
            handle.call(this,message);
            if(message[1]===this.msgNameToID('broadcastMsg')){
                const pose=parseMapPacket(this.bytesToString(message.slice(5)));
                if(pose&&panel.syncing){panel.pose=pose;panel.updateMapStatus();panel.drawMap();}
            }
            if(!MB_editor.coCubeLearningRelocalizing&&[this.msgNameToID('taskDoneMsg'),this.msgNameToID('taskErrorMsg')].includes(message[1])){
                for(const [key,service]of bridge.services){
                    if(service.id===message[2]){
                        if(service.project===MB_editor.project&&service.manager===MB_editor.codeManager&&this.connectedToBoard()&&!this.busy()){
                            service.manager.setVar(service.project.indexForVar(service.lease),0);
                        }
                        bridge.stopService(key,false);if(key==='map'){panel.syncing=false;panel.updateMapStatus();panel.drawMap();}bridge.onServiceStopped?.(key);
                    }
                }
            }
        };
        const disconnect=MB_connection.disconnect;
        MB_connection.disconnect=function(...args){bridge.reset(false);return disconnect.apply(this,args);};
        this.timer=setInterval(()=>this.tick(),150);this.aiEpoch=0;
    }
    async addLibrary(name,text,select=false) {
        // A ping precedes the initial code download. Importing here while that
        // download is active starts two stores sharing one CRC slot.
        if(MB_connection.coCubeLearningConnection)await MB_connection.coCubeLearningConnection;
        const editor=MB_editor,project=editor.project;
        const existing=project.libraryNamed(name);
        const version=(text.match(/^version (.+)$/m)?.[1]||'1 0').split(/\s+/).map(Number);
        const older=existing&&(existing.version[0]<version[0]||(existing.version[0]===version[0]&&existing.version[1]<version[1]));
        if(!existing||older){
            const declared=(text.match(/^variables (.+)$/m)?.[1]||'').split(/\s+/).filter(Boolean);
            const added=declared.filter(v=>!project.allVariableNames().includes(v));
            if(project.nextVarIndex+added.length>=128)throw new Error('Too many variables for this feature.');
            editor.updateProject();editor.storeUndoState();
            project.addLibraryFromString(text,name);
            if(existing){
                for(const f of project.libraryNamed(name).functions){const entry=editor.codeManager.chunkIDs.get(f.functionName);if(entry){entry[3]='';entry[4]=true;}}
                // Remove only obsolete automatically inserted watchdog wrappers;
                // keep the user's other blocks, including their own calls.
                for(const b of editor.scriptsPane().children.slice())if(b instanceof BlockMorph&&b.selector===(name==='CoCube AI'?'_CoCube AI receive':'CoCube map sync')&&b.allBlocks().length===1)b.destroy();
                editor.updateProject();
            }
            // Unlike upstream's library replacement path, adding these new,
            // uniquely named libraries must preserve existing board variables.
            project.updateCategories();editor.updateLibraryList();editor.scriptChanged();
        }
        if(select)editor.selectLibrary(name);
        return project;
    }
    startService(...args) {
        const epoch=this.epoch,project=MB_editor.project;
        // Map and camera may be enabled together; their code stores share one
        // CRC reply slot, so prepare one background service at a time.
        const task=this.serviceQueue.then(()=>epoch===this.epoch&&project===MB_editor.project?this.prepareService(...args):false);
        this.serviceQueue=task.catch(()=>{});return task;
    }
    async prepareService(key,name,text,op,lease,values={}) {
        const epoch=this.epoch,aiEpoch=this.aiEpoch,editor=MB_editor,project=editor.project;
        const canceled=()=>epoch!==this.epoch||(key==='ai'&&aiEpoch!==this.aiEpoch)||editor.project!==project;
        if(!MB_connection.connectedToBoard()||MB_connection.busy())throw new Error('Connect a CoCube first.');
        await this.addLibrary(name,text);
        if(canceled())return false;
        editor.updateProject();
        // Keep the service as a background function, as MicroBlocks' microphone
        // sampler does. Reachability roots are transient and never serialized as
        // user scripts or inserted into the canvas.
        editor.scriptChanged();
        if(!(await editor.saveBeforeRun()))throw new Error('Could not prepare blocks. Try again.');
        if(canceled()||!MB_connection.connectedToBoard())return false;
        const manager=editor.codeManager,entry=manager.chunkIDs.get(op);
        if(!entry?.[1]||manager.codeStoreFull)throw new Error('Could not prepare blocks. Try again.');
        const service={project,manager,op,lease,id:entry[0],running:true,lastValues:new Map(Object.entries(values))};
        this.services.set(key,service);
        for(const [name,value]of Object.entries(values))manager.setVar(project.indexForVar(name),value);
        manager.setVar(project.indexForVar(lease),15);
        await MB_connection.sendQueue;await MB_connection.port?.drain?.();
        if(canceled()){this.stopService(key);return false;}
        manager.runChunk(entry[0]);return true;
    }
    async toggleMap() {
        this.panel.mapError=null;
        if(this.panel.syncing){this.stopService('map');this.panel.syncing=false;this.panel.updateMapStatus();this.panel.drawMap();return;}
        this.panel.syncButton.disabled=true;
        try{this.panel.syncing=await this.startService('map','CoCube Map',mapLibrary,'CoCube map sync','_cocube_map_lease');this.panel.pose=null;this.panel.updateMapStatus();}
        catch(error){this.panel.error(error.message);}
        finally{this.panel.syncButton.disabled=false;}
    }
    stopService(key,send=true) {
        const service=this.services.get(key);this.services.delete(key);
        if(!service||!send||!MB_connection.connectedToBoard()||MB_connection.busy())return;
        if(MB_editor.project===service.project&&MB_editor.codeManager===service.manager){
            service.manager.setVar(service.project.indexForVar(service.lease),0);
            service.manager.stopRunningChunk(service.id);
        }
    }
    reset(send=true) {
        this.epoch++;
        for(const key of [...this.services.keys()])this.stopService(key,send);
        this.panel.syncing=false;this.panel.pose=null;this.panel.updateMapStatus();this.panel.drawMap();
        this.onReset?.();
    }
    async addAIBlocks(select=true) {
        await this.addLibrary('CoCube AI',aiLibrary,select);
        this.panel.aiBlocksButton.dataset.learningText='Show blocks';this.panel.aiBlocksButton.textContent=learningText('Show blocks');
    }
    updateAI(snapshot) {
        this.latestAI=snapshot?{...snapshot,received:Date.now()}:null;
        if(MB_editor.coCubeLearningRelocalizing)return;
        if(!snapshot||!MB_connection.connectedToBoard()||this.services.has('ai')||this.startingAI||Date.now()<(this.nextAIStart||0))return;
        const epoch=this.aiEpoch;
        this.startingAI=this.startService('ai','CoCube AI',aiLibrary,'_CoCube AI receive','_cocube_ai_lease',this.aiValues(snapshot))
            .then(()=>{if(epoch!==this.aiEpoch)this.stopService('ai');})
            .catch(error=>{this.nextAIStart=Date.now()+2000;this.onAIError?.(error);}).finally(()=>{this.startingAI=null;});
    }
    stopAI() {this.aiEpoch++;this.latestAI=null;this.stopService('ai');}
    async pauseForLanguageChange() {
        this.epoch++;this.aiEpoch++;
        while(this.writing)await new Promise(resolve=>setTimeout(resolve,5));
        await this.serviceQueue;
        for(const key of [...this.services.keys()])this.stopService(key);
        await MB_connection.sendQueue;await MB_connection.port?.drain?.();
        if(MB_connection.connectedToBoard())await MB_connection.sendMsgSync('pingMsg');
        this.languageIndices={map:new Map(MB_editor.project.varIndices),next:MB_editor.project.nextVarIndex};
    }
    aiValues(snapshot) {
        return {_cocube_ai_mode:'ai;'+snapshot.mode,_cocube_ai_hand:!!snapshot.hand,_cocube_ai_body:!!snapshot.body,_cocube_ai_gesture:snapshot.gestureID,
            _cocube_ai_gesture_name:learningText(GESTURE_TEXT[snapshot.gestureID]),_cocube_ai_angle:snapshot.angle,
            _cocube_ai_left_raised:!!snapshot.leftRaised,_cocube_ai_right_raised:!!snapshot.rightRaised,
            _cocube_ai_hand_x:snapshot.handX,_cocube_ai_hand_y:snapshot.handY,_cocube_ai_body_x:snapshot.bodyX,_cocube_ai_body_y:snapshot.bodyY,
            _cocube_ai_face_count:snapshot.faceCount||0,_cocube_ai_face_x:snapshot.faceX??-1,_cocube_ai_face_y:snapshot.faceY??-1,
            _cocube_ai_face_width:snapshot.faceWidth??-1,_cocube_ai_face_height:snapshot.faceHeight??-1,
            _cocube_ai_object_labels:(snapshot.objects||[]).map(o=>'ai;'+o.label).join(','),
            _cocube_ai_object_x:(snapshot.objects||[]).map(o=>o.x).join(','),_cocube_ai_object_y:(snapshot.objects||[]).map(o=>o.y).join(','),
            _cocube_ai_object_width:(snapshot.objects||[]).map(o=>o.width).join(','),_cocube_ai_object_height:(snapshot.objects||[]).map(o=>o.height).join(',')};
    }
    async tick() {
        if(this.writing||!this.services.size||MB_editor.coCubeLearningRelocalizing)return;
        if(!MB_connection.connectedToBoard()||MB_connection.platformPaused){this.reset(false);return;}
        const manager=MB_editor.codeManager;
        if(MB_connection.busy()||manager.savesInProgress>0||MB_editor.saveNeeded)return;
        this.writing=true;
        try{
            for(const [key,service]of this.services){
                if(service.project!==MB_editor.project||service.manager!==manager||!service.project.functionNamed(service.op)){
                    this.stopService(key,false);if(key==='map')this.panel.syncing=false;continue;
                }
                if(key==='ai'){
                    if(!this.latestAI||Date.now()-this.latestAI.received>1000){manager.setVar(service.project.indexForVar(service.lease),0);continue;}
                    for(const [name,value]of Object.entries(this.aiValues(this.latestAI))){
                        if(service.lastValues.get(name)===value)continue;
                        manager.setVar(service.project.indexForVar(name),value);service.lastValues.set(name,value);
                    }
                }
                manager.setVar(service.project.indexForVar(service.lease),15);
            }
            await MB_connection.sendQueue;
        }catch{this.reset(false);}
        finally{this.writing=false;}
    }
}
