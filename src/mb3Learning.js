import {LearningPanel,learningText,installLearningTranslations} from './mb3LearningPanel.js';
import {LearningRobotBridge} from './mb3RobotBridge.js';
import {learningExample} from './mb3LearningExamples.js';
import {CoCubeVision} from './mb3Vision.js';

function initializeLearning() {
    if(window.CoCubeLearning)return;
    installLearningTranslations();
    const panel=new LearningPanel(),bridge=new LearningRobotBridge(panel),vision=new CoCubeVision(panel);window.CoCubeLearning={panel,bridge,vision};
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
    panel.onExample=async(kind,mode)=>{
        await bridge.addAIBlocks();const editor=MB_editor;editor.updateProject();editor.storeUndoState();
        let first;let bottom=Math.max(40,...editor.scriptsPane().children.filter(b=>b instanceof BlockMorph).map(b=>b.bottom()-editor.scriptsPane().top()+40));
        for(const code of learningExample(kind,mode)){const b=MB_Parser.blockFor(code);editor.addBlockToScriptsAt(b,40,bottom);first??=b;bottom+=b.height()+40;}
        editor.scriptChanged();return first;
    };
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
