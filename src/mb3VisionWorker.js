let model,mode;
self.onmessage=async event=>{
    const message=event.data;
    try{
        if(message.type==='init'){
            const {FilesetResolver,GestureRecognizer,PoseLandmarker}=await import(/* @vite-ignore */message.base+'vision_bundle.mjs');
            const files=await FilesetResolver.forVisionTasks(message.base+'wasm');mode=message.mode;
            const Type=mode==='hands'?GestureRecognizer:PoseLandmarker;
            const options={baseOptions:{modelAssetPath:message.base+(mode==='hands'?'gesture_recognizer.task':'pose_landmarker_lite.task'),delegate:'GPU'},
                runningMode:'IMAGE',numHands:1,numPoses:1,minHandDetectionConfidence:0.6,minPoseDetectionConfidence:0.6};
            let backend='GPU';
            try{model=await Type.createFromOptions(files,options);}
            catch{backend='CPU';options.baseOptions.delegate='CPU';model=await Type.createFromOptions(files,options);}
            self.postMessage({type:'ready',backend});
        }else if(message.type==='frame'){
            try{const result=mode==='hands'?model.recognize(message.image):model.detect(message.image);self.postMessage({type:'result',result});}
            finally{message.image.close();}
        }
    }catch(error){self.postMessage({type:'error',message:error.message});}
};
