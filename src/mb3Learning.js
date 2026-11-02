import {LearningPanel,learningText,installLearningTranslations} from './mb3LearningPanel.js';
import {LearningRobotBridge} from './mb3RobotBridge.js';
import {learningExample} from './mb3LearningExamples.js';
import {installBoardieDrain,installBoardiePresentation} from './mb3Boardie.js';
import {CoCubeVision} from './mb3Vision.js';

function initializeLearning() {
    if(window.CoCubeLearning)return;
    installLearningTranslations();
    // The pinned integration hid this entry because its snapshot omits generated
    // VM assets. Our Web build supplies the existing bundled Boardie runtime.
    if(!window.CoCubeMB3Platform?.native&&!Menus.connection.items.some(i=>i.label==='open Boardie'))
        Menus.connection.items.push({label:'open Boardie',action:()=>GP.apiCall('board.connect',['Boardie'])});
    installLearningGraphGaps();
    installBoardieDrain(MB_Connection,MB_CodeManager);
    const connected=MB_Connection.prototype.justConnected;
    MB_Connection.prototype.justConnected=function(...args){
        const preparing=connected.apply(this,args);this.coCubeLearningConnection=preparing;
        return preparing.finally(()=>{if(this.coCubeLearningConnection===preparing)this.coCubeLearningConnection=null;});
    };
    const checkVersion=MB_Connection.prototype.checkVmVersion;
    MB_Connection.prototype.checkVmVersion=function(...args){
        // Boardie is supplied by this build; firmware-install prompts cannot update
        // it. Retain the native version check for every physical connection.
        if(this.portName==='boardie'){console.info('Bundled Boardie VM '+this.vmVersion);return false;}
        return checkVersion.apply(this,args);
    };
    const panel=new LearningPanel(),bridge=new LearningRobotBridge(panel),vision=new CoCubeVision(panel);window.CoCubeLearning={panel,bridge,vision};
    installBoardiePresentation(panel);
    vision.onResult=snapshot=>bridge.updateAI(snapshot);vision.onStop=()=>bridge.stopAI();
    bridge.onReset=()=>vision.stop();
    // A board helper ending invalidates its data; the local camera preview
    // remains usable and the next result can re-establish the helper.
    bridge.onServiceStopped=key=>{if(key==='ai')bridge.nextAIStart=Date.now()+1000;};
    bridge.onAIError=error=>{panel.aiStatus.textContent=learningText(error.message);};
    panel.onAIBlocks=async()=>{
        try{await bridge.addAIBlocks();if(innerWidth<900)panel.hideForCoding();}
        catch(error){panel.aiStatus.textContent=learningText(error.message);panel.aiStatus.classList.add('learning-error');}
    };
    panel.onExample=async(kind,mode,object)=>{
        await bridge.addAIBlocks();const editor=MB_editor;editor.updateProject();editor.storeUndoState();
        let first;let bottom=Math.max(40,...editor.scriptsPane().children.filter(b=>b instanceof BlockMorph).map(b=>b.fullBounds().bottom()-editor.scriptsPane().top()+40));
        for(const code of learningExample(kind,mode,object)){const b=MB_Parser.blockFor(code);editor.addBlockToScriptsAt(b,40,bottom);first??=b;bottom=b.fullBounds().bottom()-editor.scriptsPane().top()+40;}
        editor.scriptChanged();if(kind==='position')panel.openGraphOnSample=true;return first;
    };
    document.addEventListener('graph.data',()=>{if(panel.openGraphOnSample){panel.openGraphOnSample=false;if(!Graph.isOpen())FloatingWindow.graph();}});
    panel.onSync=()=>bridge.toggleMap();
    panel.onClose=()=>bridge.reset();panel.onSuspend=()=>bridge.reset();panel.onProject=()=>bridge.reset();
    const stopAll=MB_Editor.prototype.stopAll;
    MB_Editor.prototype.stopAll=function(...args){bridge.reset();return stopAll.apply(this,args);};
    const entry={label:()=>learningText('Map & AI'),action:()=>panel.show('map')};
    Menus.project.items.splice(2,0,entry,{label:'-'});
    let main=MB_editor.project.main;
    const changeLanguage=MB_Editor.prototype.updateAfterLanguageChange;
    MB_Editor.prototype.updateAfterLanguageChange=async function(...args){
        this.coCubeLearningRelocalizing=true;const mapWasActive=panel.syncing;
        try{return await changeLanguage.apply(this,args);}
        finally{
            main=this.project.main;this.coCubeLearningRelocalizing=false;
            bridge.services.clear();panel.syncing=false;
            if(mapWasActive&&MB_connection.connectedToBoard())void bridge.toggleMap();
            if(vision.phase==='running'&&vision.snapshot)bridge.updateAI(vision.snapshot);
        }
    };
    setInterval(()=>{
        if(MB_editor.project.main!==main){main=MB_editor.project.main;if(!MB_editor.coCubeLearningRelocalizing){panel.pose=null;panel.syncing=false;panel.onProject?.();}}
        if(panel.opened){panel.refreshMap();panel.updateMapStatus();panel.drawMap();}
    },250);
    document.addEventListener('pointerdown',event=>{
        if(panel.opened&&(panel.root.contains(event.target)||panel.examplesWindow?.contains(event.target)))GP.delegateKeyboardEvents=true;
        else GP.delegateKeyboardEvents=false;
    },true);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)panel.onSuspend?.();});
    window.addEventListener('pagehide',()=>panel.onSuspend?.());
}
window.addEventListener('cocube-mb3-ready',initializeLearning,{once:true});
if(window.CoCubeMB3Ready)initializeLearning();

// Native graph values already represent missing samples as NaN. Canvas lineTo
// ignores NaN, so start a new segment after a gap instead of joining stale data.
function installLearningGraphGaps(){
    Graph.drawData=function(){
        this.dataTracks.forEach((points,track)=>{
            const start=Math.max(0,points.length-(Math.floor(this.width)-50));
            this.ctx.beginPath();this.ctx.strokeStyle=this.trackColors[track];let segment=false;
            for(let i=start;i<points.length;i++){
                const value=points[i],x=45+i-start;
                if(!Number.isFinite(value)){segment=false;continue;}
                const y=this.scaleValue(value);
                if(segment)this.ctx.lineTo(x,y);else this.ctx.moveTo(x,y);segment=true;
            }
            this.ctx.stroke();
        });
    };
}
