// Native MicroBlocks patterns: condition hats and wait-until, as TempoMeter
// does to avoid counting one clap twice. Examples add scripts; never run them.
export function learningExample(kind,mode){
    const condition=mode==='hands'?['CoCube AI gesture is',"'ai;thumb up'"]:mode==='body'?['CoCube AI left raised']:
        mode==='face'?['CoCube AI face detected']:['CoCube AI object detected',"'ai;cup'"];
    const position=mode==='hands'?['CoCube AI hand X',"'ai;palm center'"]:mode==='body'?['CoCube AI body X',"'ai;left wrist'"]:
        mode==='face'?['CoCube AI face property',"'X'"]:['CoCube AI object property',"'ai;cup'","'X'"];
    const positionCondition=mode==='hands'?['CoCube AI hand detected']:mode==='body'?['CoCube AI body detected']:condition;
    if(kind==='once')return [[['whenCondition',condition],['led_displayImage',"'happy'"],['waitUntil',['not',condition]]]];
    if(kind==='state')return [
        [['whenCondition',condition],['led_displayImage',"'happy'"]],
        [['whenCondition',['not',condition]],['led_displayImage',"'sad'"]]
    ];
    return [[['whenStarted'],['forever',[['if',positionCondition,[['graphIt',position]]],['waitMillis',100]]]]];
}
