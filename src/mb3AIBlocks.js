import {learningText} from './mb3LearningPanel.js';

export const AI_HATS={
    'CoCube AI when gesture':['hands','CoCube AI gesture is'],
    'CoCube AI when hand':['hands','CoCube AI hand detected'],
    'CoCube AI when raised':['body',null],
    'CoCube AI when body':['body','CoCube AI body detected'],
    'CoCube AI when face':['face','CoCube AI face detected'],
    'CoCube AI when object':['objects','CoCube AI object detected']
};
export function installAIBlocks(){
    const nativeFor=block=>{
        const hat=AI_HATS[block.selector],literal=value=>"'"+value+"'",arg=block.inputs()[0]?.evaluate();
        const detector=block.selector==='CoCube AI when raised'?
            [arg==='ai;right'?'CoCube AI right raised':'CoCube AI left raised']:
            [hat[1],...(['CoCube AI when gesture','CoCube AI when object'].includes(block.selector)?[literal(arg)]:[])];
        const condition=['and',['CoCube AI mode available',literal('ai;'+hat[0])],detector];
        const native=MB_Parser.blockFor([['whenCondition',condition]]);
        native.nextBlock=()=>block.nextBlock();native.coCubeAIEdge=true;return native;
    };
    const scan=MB_Project.prototype.scriptsToScan;
    MB_Project.prototype.scriptsToScan=function(...args){
        return scan.apply(this,args).map(([x,y,block])=>[x,y,block instanceof HatBlockMorph&&AI_HATS[block.selector]?nativeFor(block):block]);
    };
    const types=MB_CodeManager.prototype.chunkTypeFor;
    MB_CodeManager.prototype.chunkTypeFor=function(block){
        return block instanceof HatBlockMorph&&AI_HATS[block.selector]?5:types.call(this,block);
    };
    const instructions=MB_Compiler.prototype.instructionsFor;
    MB_Compiler.prototype.instructionsFor=function(block){
        const hat=block instanceof HatBlockMorph&&AI_HATS[block.selector];
        if(!hat)return instructions.call(this,block);
        return instructions.call(this,nativeFor(block));
    };
    const when=MB_Compiler.prototype.instructionsForWhenCondition;
    MB_Compiler.prototype.instructionsForWhenCondition=function(block){
        if(!block.coCubeAIEdge)return when.call(this,block);
        const condition=this.instructionsForExpression(this.exprArg(block.inputs(),0));
        const poll=[...this.instructionsForExpression(10),['waitMillis',1],...condition];
        // Literal fixup mutates instructions in place. Each poll needs its own
        // instruction arrays even though both evaluate the same condition.
        const result=[...poll.map(i=>i.slice()),...this.instructionsForJump('jmpFalse',-(condition.length+3)),
            ...this.instructionsForCmdList(block.nextBlock()),...poll.map(i=>i.slice()),
            ...this.instructionsForJump('jmpTrue',-(condition.length+3))];
        result.push(...this.instructionsForJump('jmp',-(result.length+1)));return result;
    };
    // Only AI-dependent forever loops get a 10 ms polling interval. Ordinary
    // MicroBlocks loops, motor timing, and library implementation loops retain
    // upstream semantics. This matches the condition hat's existing interval.
    const forever=MB_Compiler.prototype.instructionsForForever;
    MB_Compiler.prototype.instructionsForForever=function(inputs){
        const body=this.cmdListArg(inputs,0);
        if(!body?.allBlocks().some(b=>b.selector?.startsWith('CoCube AI ')))return forever.call(this,inputs);
        for(let command=body;command;command=command.nextBlock())
            if(['waitMillis','waitMicros','waitUntil'].includes(command.selector))return forever.call(this,inputs);
        const result=this.instructionsForCmdList(body);
        result.push(...this.instructionsForExpression(10),['waitMillis',1]);
        result.push(...this.instructionsForJump('jmp',-(result.length+1)));
        this.fixLoopExits(result);return result;
    };
    const palette=MB_Editor.prototype.addBlocksForLibrary;
    MB_Editor.prototype.addBlocksForLibrary=function(name){
        if(name!=='CoCube AI')return palette.call(this,name);
        const lib=this.project.libraryNamed(name);if(!lib)return;
        const sections={'CoCube AI when hand':'ai;hands','CoCube AI when body':'ai;body',
            'CoCube AI when face':'ai;face','CoCube AI when object':'ai;objects'};
        for(const op of lib.blockList){
            if(op==='-'){this.paletteY+=20/ZOOM;continue;}
            if(sections[op])this.addPaletteLabel(learningText(sections[op]));
            if(this.showHiddenBlocks()||!op.startsWith('_'))this.addPaletteBlockForSpec(
                MB_Specs.specArrayForProjectSpec(this.project.blockSpecs.get(op))||MB_Specs.specArrayForSelector(op),lib.moduleCategory);
        }
    };
}
