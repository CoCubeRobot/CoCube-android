// Boardie's native iframe port has no serial pacing. A correlated ping gives
// an actual drain barrier: earlier variable-name packets must be processed
// before a large chunk enters the VM's fixed receive buffer.
export function installBoardieDrain(Connection,CodeManager){
    const handle=Connection.prototype.handleMessage;
    Connection.prototype.handleMessage=function(message){
        handle.call(this,message);
        if(message[1]===this.msgNameToID('pingMsg'))this.coCubeBoardieReplies?.get(message[2])?.();
    };
    const barrier=async connection=>{
        if(!connection.isConnected())return false;
        connection.coCubeBoardieReplies??=new Map();
        // Variable-name acknowledgments use ids 0-127. Keep marker ids outside
        // that range so an earlier variable acknowledgment cannot satisfy a drain.
        connection.coCubeBoardieSequence=((connection.coCubeBoardieSequence??127)-127)%128+128;
        const marker=connection.coCubeBoardieSequence;let done=false;
        connection.coCubeBoardieReplies.set(marker,()=>done=true);
        try{
            await connection.sendMsg('pingMsg',marker);
            const deadline=Date.now()+3000;
            while(connection.isConnected()&&!done&&Date.now()<deadline){
                connection.processMessages();await new Promise(resolve=>setTimeout(resolve,5));
            }
            return done;
        }finally{connection.coCubeBoardieReplies.delete(marker);}
    };
    const sync=Connection.prototype.sendMsgSync;
    Connection.prototype.sendMsgSync=async function(...args){
        if(this.portName!=='boardie')return sync.apply(this,args);
        await this.sendMsg(...args);return barrier(this);
    };
    const store=CodeManager.prototype.storeChunkOnBoard;
    CodeManager.prototype.storeChunkOnBoard=async function(...args){
        if(MB_connection.portName==='boardie'&&!(await barrier(MB_connection)))return false;
        return store.apply(this,args);
    };
}

export function installBoardiePresentation(panel){
    const arrange=()=>{
        const element=GP.boardie?.element;if(!element)return;
        element.classList.add('cocube-boardie-panel');
        if(!panel.opened||innerWidth<900)return;
        const board=element.getBoundingClientRect(),aside=panel.root.getBoundingClientRect();
        if(board.right>aside.left&&board.left<aside.right){
            const canvas=document.querySelector('#canvas').getBoundingClientRect();
            const canvasLeft=canvas.left+MB_editor.scriptsFrame.left()*ZOOM;
            element.style.right='auto';element.style.left=Math.max(8,Math.min(canvasLeft+12,aside.left-284))+'px';
            element.style.top='80px';
        }
    };
    const resize=panel.onResize;panel.onResize=(...args)=>{resize?.(...args);arrange();};
    new MutationObserver(arrange).observe(document.body,{childList:true});
    window.addEventListener('resize',arrange);arrange();
}
