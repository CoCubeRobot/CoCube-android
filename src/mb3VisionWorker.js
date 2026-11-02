let model,mode;
self.onmessage=async event=>{
    const message=event.data;
    try{
        if(message.type==='init'){
            const {FilesetResolver,GestureRecognizer,PoseLandmarker,FaceDetector,ObjectDetector}=await import(/* @vite-ignore */message.base+'vision_bundle.mjs');
            const files=await FilesetResolver.forVisionTasks(message.base+'wasm');mode=message.mode;
            const configurations={
                hands:[GestureRecognizer,'gesture_recognizer.task',{numHands:1,minHandDetectionConfidence:0.6}],
                body:[PoseLandmarker,'pose_landmarker_lite.task',{numPoses:1,minPoseDetectionConfidence:0.6}],
                face:[FaceDetector,'face_detector.tflite',{minDetectionConfidence:0.6}],
                objects:[ObjectDetector,'object_detector.tflite',{scoreThreshold:0.55,maxResults:12,categoryAllowlist:['person','cat','dog','bottle','cup','sports ball','book','chair','car','bicycle','apple','banana']}]
            };
            const [Type,file,settings]=configurations[mode];
            const options={baseOptions:{modelAssetPath:message.base+file,delegate:mode==='objects'?'CPU':'GPU'},runningMode:'IMAGE',...settings};
            let backend=options.baseOptions.delegate;
            try{model=await Type.createFromOptions(files,options);}
            catch(error){if(backend==='CPU')throw error;backend='CPU';options.baseOptions.delegate='CPU';model=await Type.createFromOptions(files,options);}
            self.postMessage({type:'ready',backend});
        }else if(message.type==='frame'){
            try{
                const raw=mode==='hands'?model.recognize(message.image):model.detect(message.image);
                const result={...raw,imageWidth:message.image.width,imageHeight:message.image.height};
                self.postMessage({type:'result',result});
            }finally{message.image.close();}
        }
    }catch(error){self.postMessage({type:'error',message:error.message});}
};
