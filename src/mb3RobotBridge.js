import mapLibrary from './learning/CoCube Map.ubl?raw';
import {parseMapPacket} from './mb3MapModel.js';
import aiLibrary from './learning/CoCube AI.ubl?raw';
import {GESTURE_TEXT} from './mb3VisionModel.js';
import {learningText} from './mb3LearningPanel.js';

export class LearningRobotBridge {
    constructor(panel) {
        this.panel=panel;this.services=new Map();this.epoch=0;this.writing=false;this.lastAI=0;
        const handle=MB_connection.handleMessage;const bridge=this;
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
        const editor=MB_editor,project=editor.project;
        if(!project.libraryNamed(name)){
            const declared=(text.match(/^variables (.+)$/m)?.[1]||'').split(/\s+/).filter(Boolean);
            const added=declared.filter(v=>!project.allVariableNames().includes(v));
            if(project.nextVarIndex+added.length>=128)throw new Error('Too many variables for this feature.');
            editor.updateProject();editor.storeUndoState();
            project.addLibraryFromString(text,name);
            // Unlike upstream's library replacement path, adding these new,
            // uniquely named libraries must preserve existing board variables.
            project.updateCategories();editor.updateLibraryList();editor.scriptChanged();
        }
        if(select)editor.selectLibrary(name);
        return project;
    }
    async startService(key,name,text,op,lease,values={}) {
        const epoch=this.epoch,aiEpoch=this.aiEpoch,editor=MB_editor,project=editor.project;
        const canceled=()=>epoch!==this.epoch||(key==='ai'&&aiEpoch!==this.aiEpoch)||editor.project!==project;
        if(!MB_connection.connectedToBoard()||MB_connection.busy())throw new Error('Connect a CoCube first.');
        await this.addLibrary(name,text);
        if(canceled())return false;
        editor.updateProject();
        let script=project.allScripts().find(b=>b.selector===op&&b.allBlocks().length===1);
        if(!script){
            script=MB_Parser.blockFor([[op]]);
            const bottom=Math.max(20,...editor.scriptsPane().children.filter(m=>m instanceof BlockMorph).map(m=>m.bottom()-editor.scriptsPane().top()+20));
            editor.addBlockToScriptsAt(script,40,bottom);editor.scriptChanged();
        }
        if(!(await editor.saveBeforeRun()))throw new Error('Could not prepare blocks. Try again.');
        if(canceled()||!MB_connection.connectedToBoard())return false;
        const manager=editor.codeManager,entry=manager.chunkEntryForBlock(script);
        if(!entry?.[1]||manager.codeStoreFull)throw new Error('Could not prepare blocks. Try again.');
        const service={project,manager,script,lease,id:entry[0],running:true};
        this.services.set(key,service);
        for(const [name,value]of Object.entries(values))manager.setVar(project.indexForVar(name),value);
        manager.setVar(project.indexForVar(lease),15);
        await MB_connection.sendQueue;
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
    aiValues(snapshot) {
        return {_cocube_ai_hand:snapshot.hand,_cocube_ai_body:snapshot.body,_cocube_ai_gesture:snapshot.gestureID,
            _cocube_ai_gesture_name:learningText(GESTURE_TEXT[snapshot.gestureID]),_cocube_ai_angle:snapshot.angle,
            _cocube_ai_left_raised:snapshot.leftRaised,_cocube_ai_right_raised:snapshot.rightRaised,
            _cocube_ai_hand_x:snapshot.handX,_cocube_ai_hand_y:snapshot.handY,_cocube_ai_body_x:snapshot.bodyX,_cocube_ai_body_y:snapshot.bodyY};
    }
    async tick() {
        if(this.writing||!this.services.size||MB_editor.coCubeLearningRelocalizing)return;
        if(!MB_connection.connectedToBoard()||MB_connection.platformPaused){this.reset(false);return;}
        const manager=MB_editor.codeManager;
        if(MB_connection.busy()||manager.savesInProgress>0||MB_editor.saveNeeded)return;
        this.writing=true;
        try{
            for(const [key,service]of this.services){
                if(service.project!==MB_editor.project||service.manager!==manager||!service.project.allScripts().includes(service.script)){
                    this.stopService(key,false);if(key==='map')this.panel.syncing=false;continue;
                }
                if(key==='ai'){
                    if(!this.latestAI||Date.now()-this.latestAI.received>1000){manager.setVar(service.project.indexForVar(service.lease),0);continue;}
                    for(const [name,value]of Object.entries(this.aiValues(this.latestAI)))manager.setVar(service.project.indexForVar(name),value);
                }
                manager.setVar(service.project.indexForVar(service.lease),15);
            }
            await MB_connection.sendQueue;
        }catch{this.reset(false);}
        finally{this.writing=false;}
    }
}
