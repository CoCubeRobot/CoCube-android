import {LearningPanel,learningText,installLearningTranslations} from './mb3LearningPanel.js';
import {LearningRobotBridge} from './mb3RobotBridge.js';
import {learningExample} from './mb3LearningExamples.js';
import {installBoardieDrain,installBoardiePresentation} from './mb3Boardie.js';
import {CoCubeVision} from './mb3Vision.js';
import {installAIBlocks} from './mb3AIBlocks.js';

function initializeLearning() {
    if(window.CoCubeLearning)return;
    installLearningTranslations();
    installAIBlocks();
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
        // it. Only compatible CoCube firmware skips the automatic prompt;
        // every other physical board retains the upstream version check.
        if(this.portName==='boardie'){console.info('Bundled Boardie VM '+this.vmVersion);return false;}
        if(this.boardType==='CoCube'&&this.vmVersion>=300)return false;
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
    installLearningToolbar(panel,vision);
    let main=MB_editor.project.main;
    const changeLanguage=MB_Editor.prototype.updateAfterLanguageChange;
    let languageQueue=Promise.resolve();
    MB_Editor.prototype.updateAfterLanguageChange=function(...args){
        const task=languageQueue.then(async()=>{
            this.coCubeLearningRelocalizing=true;const mapWasActive=panel.syncing||panel.syncButton.disabled;
            try{await bridge.pauseForLanguageChange();return await changeLanguage.apply(this,args);}
            finally{
                main=this.project.main;this.coCubeLearningRelocalizing=false;
                bridge.languageIndices=null;
                bridge.services.clear();panel.syncing=false;
                if(mapWasActive&&MB_connection.connectedToBoard())void bridge.toggleMap();
                if(vision.phase==='running'&&vision.snapshot)bridge.updateAI(vision.snapshot);
            }
        });
        languageQueue=task.catch(()=>{});this.coCubeLearningLanguageChange=task;return task;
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
    window.addEventListener('cocube-mb3-suspend',()=>{bridge.reset();panel.hideForCoding();});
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

// Use the same control group as the native graph, without overlaying the canvas.
function installLearningToolbar(panel,vision){
    const icons={map:'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2Z"/><path d="M9 3v16M15 5v16"/>',
        ai:'<path d="M3 7h4l2-3h6l2 3h4v13H3Z"/><circle cx="12" cy="13" r="4"/>'};
    const group=document.createElement('div');group.className='learning-topbar-tools';
    const controls=IDE.controlsButtons,graph=controls.querySelector('.--graph');
    graph.after(group);
    panel.root.id='cocube-learning-panel';
    for(const [tab,key]of [['map','Map'],['ai','AI vision']]){
        const b=document.createElement('button');b.type='button';b.className='top-bar__button-rounded learning-topbar-button';
        b.dataset.learningTab=tab;b.setAttribute('aria-controls',panel.root.id);
        b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true">'+icons[tab]+'</svg><span></span>';
        b.onclick=()=>{Menus.close();panel.trigger=b;if(panel.opened&&panel.tab===tab)panel.close();else panel.show(tab);};
        if(tab==='ai'){
            // Keep the existing camera lifecycle indicator on this entry, rather
            // than adding a second AI button to the file/language controls.
            const status=document.createElement('span');status.className='learning-camera-active';status.hidden=vision.indicator.hidden;
            vision.indicator.remove();vision.indicator=status;b.append(status);
        }
        group.append(b);
    }
    const update=()=>{for(const b of group.children){const key=b.dataset.learningTab==='map'?'Map':'AI vision';
        const active=panel.opened&&panel.tab===b.dataset.learningTab;
        b.querySelector('span').textContent=learningText(key);b.setAttribute('aria-label',learningText(key));
        b.setAttribute('aria-expanded',String(active));b.setAttribute('aria-pressed',String(active));b.classList.toggle('--is-active',active);
    }};
    const locale=panel.onLocale;panel.onLocale=(...args)=>{locale?.(...args);update();};
    panel.onViewChange=update;update();
}
