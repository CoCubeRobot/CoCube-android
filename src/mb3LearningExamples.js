// Native condition hats + wait-until: outputs change on edges, not every VM tick.
// Quoted strings are required by MB_Parser (unquoted strings are variable names).
export function learningExample(kind,mode,object='cup'){
    const literal=value=>"'"+value+"'";
    const available=['CoCube AI mode available',literal('ai;'+mode)];
    const condition=mode==='hands'?['CoCube AI gesture is',"'ai;thumb up'"]:mode==='body'?['CoCube AI left raised']:
        mode==='face'?['CoCube AI face detected']:['CoCube AI object detected',literal('ai;'+object)];
    const position=mode==='hands'?['CoCube AI hand X',"'ai;palm center'"]:mode==='body'?['CoCube AI body X',"'ai;left wrist'"]:
        mode==='face'?['CoCube AI face property',"'X'"]:['CoCube AI object property',literal('ai;'+object),"'X'"];
    const inactive=['not',available],off=['[display:mbDisplayOff]'];
    if(kind==='once')return [[['whenCondition',['and',available,condition]],['led_displayImage',"'happy'"],
        ['waitMillis',350],['if',['or',available,['not',['CoCube AI available']]],[off]],
        ['waitUntil',['or',inactive,['not',condition]]]]];
    if(kind==='state')return [[['whenCondition',available],['repeatUntil',inactive,[
        ['if',condition,[['led_displayImage',"'happy'"],['waitUntil',['or',inactive,['not',condition]]]],true,
            [['led_displayImage',"'sad'"],['waitUntil',['or',inactive,condition]]]]]],
        ['if',['not',['CoCube AI available']],[off]]]];
    // '--' becomes a missing point in the native graph, never an invalid -1 coordinate.
    return [[['whenStarted'],['forever',[['if',['and',available,['>=',position,0]],
        [['graphIt',position]],true,[['graphIt',"'--'"]]],['waitMillis',100]]]]];
}
