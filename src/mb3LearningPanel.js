import {OBJECTS} from './mb3VisionModel.js';
import {DEFAULT_MAP,readMap,writeMap,fitMap,mapPose} from './mb3MapModel.js';
import './css/mb3LearningPanel.css';
import {STANDARD_MAPS,embeddedStandardMap} from './mb3StandardMaps.js';

const words={
    'Bluetooth disconnected. Please connect again.':['蓝牙连接已断开，请重新连接。','Bluetooth desconectado. Vuelve a conectar.'],
    'Connection lost. Please connect again.':['连接已断开，请重新连接。','Conexión perdida. Vuelve a conectar.'],
    'when hand detected':['当识别到手','al detectar una mano'],
    'when gesture is _':['当手势是 _','cuando el gesto es _'],
    'when body detected':['当识别到身体','al detectar un cuerpo'],
    'when _ hand raised':['当 _ 手举起','al levantar la mano _'],
    'when face detected':['当识别到人脸','al detectar una cara'],
    'when object _ detected':['当识别到 _','al detectar _'],
    'ai;left':['左','izquierda','left'],'ai;right':['右','derecha','right'],
    'Standard maps':['标准地图','Mapas estándar'],Maze:['迷宫','Laberinto'],Racing:['赛道','Circuito'],Football:['足球','Fútbol'],
    '_ recognition available?':[' _ 识别可用？','¿reconocimiento de _ disponible?'],
    'ai;hands':['手势','Manos','Hands'],'ai;body':['身体姿态','Postura corporal','Body'],
    'ai;face':['人脸','Cara','Face'],'ai;objects':['物体','Objetos','Objects'],
    'Target object':['识别对象','Objeto a detectar'],
    'Detects faces, not expressions or identity.':['只检测有没有人脸，不判断表情或身份。','Detecta caras, no expresiones ni identidades.'],
    'Run one screen example at a time. Press Start to run; keep the camera on.':['屏幕示例一次运行一个。按开始运行，并保持摄像头开启。','Ejecuta un solo ejemplo de pantalla a la vez. Pulsa iniciar y mantén la cámara activa.'],
    'Shows a smile briefly, clears it, then stops. Run the blocks again to repeat.':['短暂显示笑脸后清屏并结束；重新运行积木可再执行一次。','Muestra una sonrisa brevemente, borra la pantalla y termina. Ejecuta los bloques de nuevo para repetir.'],
    'Changes happy/sad only when detection changes; clears when the camera stops.':['检测状态改变时切换笑脸／哭脸；关闭摄像头时清屏。','Cambia entre feliz y triste al cambiar la detección; borra la pantalla al apagar la cámara.'],
    'Missing positions leave gaps in the graph.':['位置没有识别到时，图表留空，不沿用旧坐标。','Las posiciones no detectadas dejan huecos en el gráfico.'],
    'Map & AI':['地图与 AI','Mapa e IA'],Map:['地图','Mapa'],'AI vision':['AI 识别','Visión IA'],
    Close:['关闭','Cerrar'],'Import map':['导入地图','Importar mapa'],'Map settings':['地图设置','Ajustes del mapa'],
    Width:['实际宽度','Ancho real'],Height:['实际高度','Alto real'],Apply:['应用','Aplicar'],
    'Use the same units as CoCube coordinates.':['使用与 CoCube 定位坐标相同的单位。','Usa las mismas unidades que las coordenadas de CoCube.'],
    'Choose your map image':['导入你的地图图片','Importa la imagen de tu mapa'],
    'Sync position':['同步小车','Sincronizar'],Stop:['停止','Detener'],
    'Connect a CoCube to show its position.':['连接 CoCube 后可以同步位置。','Conecta un CoCube para ver su posición.'],
    'Waiting for position…':['等待小车位置…','Esperando posición…'],'Position unavailable':['暂时没有定位','Posición no disponible'],
    'Outside this map':['位置超出当前地图','Fuera del mapa'],'Image could not be opened.':['无法打开这张图片。','No se pudo abrir la imagen.'],
    'Choose a PNG, JPEG or WebP image under 12 MB.':['请选择小于 12 MB 的 PNG、JPEG 或 WebP 图片。','Elige una imagen PNG, JPEG o WebP de menos de 12 MB.'],
    'Enter a size greater than 0 and no more than 10000.':['宽高应大于 0，且不超过 10000。','El tamaño debe ser mayor que 0 y no superar 10000.'],
    'Camera is off':['摄像头已关闭','Cámara apagada'],'Start camera':['开启摄像头','Activar cámara'],
    'Use your hand or body to control CoCube.':['用手势或身体动作控制 CoCube。','Controla CoCube con gestos o movimientos.'],
    'Face':['人脸','Cara'],'Objects':['物体','Objetos'],Examples:['示例','Ejemplos'],
    'Face detected':['识别到人脸','Cara detectada'],'No face detected':['没有识别到人脸','No se detecta una cara'],
    'No supported object detected':['没有识别到支持的物体','No se detecta un objeto compatible'],
    'Choose a mode, then start the camera.':['选择识别类型，再开启摄像头。','Elige un modo y activa la cámara.'],
    'Face position is for the first detected face.':['人脸位置取第一个检测结果。','La posición corresponde a la primera cara detectada.'],
    'Object position is for the highest-confidence match.':['同类物体取最有把握的一个；坐标范围 0–100。','Para cada clase se usa el resultado más seguro; las coordenadas van de 0 a 100.'],
    'Coordinates are 0–100; -1 means not detected.':['坐标范围 0–100；没有识别到时返回 -1。','Coordenadas de 0 a 100; -1 indica que no se detecta.'],
    'Preview works without a robot. Connect CoCube to use AI blocks.':['预览无需小车；连接 CoCube 或打开 Boardie 模拟器后可运行积木。','La vista previa no necesita robot; conecta CoCube o abre Boardie para ejecutar los bloques.','Preview needs no robot. Connect CoCube or open Boardie to run blocks.'],
    'Add an example to your canvas. Your existing blocks are kept.':['把示例添加到画布，已有积木会保留。','Añade un ejemplo al área de programación; se conservan tus bloques.'],
    'When a thumb-up gesture is detected':['识别到竖拇指手势时','Al detectar el pulgar arriba'],
    'When the left hand is raised':['左手举起时','Al levantar la mano izquierda'],
    'When a face is detected':['识别到人脸时','Al detectar una cara'],
    'When a cup is detected':['识别到杯子时','Al detectar una taza'],
    'Hands: thumb up and palm position':['竖拇指控制，读取手心位置','Pulgar arriba y posición de la palma'],
    'Body: raised left hand and wrist position':['左手举起控制，读取左手腕位置','Mano izquierda levantada y posición de la muñeca'],
    'Face detection and position':['检测人脸，读取位置','Detección y posición de la cara'],
    'Cup detection and position':['检测杯子，读取位置','Detección y posición de la taza'],
    'Plots palm X whenever a hand is detected.':['识别到手时，把手心 X 坐标画在图表里。','Grafica la coordenada X de la palma al detectar una mano.'],
    'Plots left wrist X whenever a body is detected.':['识别到身体时，把左手腕 X 坐标画在图表里。','Grafica la coordenada X de la muñeca izquierda al detectar una persona.'],
    'Plots face X whenever a face is detected.':['识别到人脸时，把人脸 X 坐标画在图表里。','Grafica la coordenada X al detectar una cara.'],
    'Plots cup X whenever a cup is detected.':['识别到杯子时，把杯子 X 坐标画在图表里。','Grafica la coordenada X al detectar una taza.'],
    'Respond once':['执行一次','Responder una vez'],'Show while detected':['持续判断','Comprobar continuamente'],'Plot position':['查看位置变化','Graficar la posición'],
    'Plots the X coordinate while recognition is available.':['识别可用时，把 X 坐标画在图表里。','Grafica la coordenada X mientras la detección está disponible.'],
    'face detected?':['识别到人脸？','¿cara detectada?'],'face count':['人脸数量','número de caras'],'face _':['人脸 _','cara _'],
    'object _ detected?':['识别到 _ ？','¿se detecta _ ?'],'object _ _':['物体 _ _','objeto _ _'],
    width:['宽度','ancho'],height:['高度','alto'],
    'ai;person':['人','Persona','Person'],'ai;cat':['猫','Gato','Cat'],'ai;dog':['狗','Perro','Dog'],
    'ai;bottle':['瓶子','Botella','Bottle'],'ai;cup':['杯子','Taza','Cup'],'ai;sports ball':['球','Pelota','Ball'],
    'ai;book':['书','Libro','Book'],'ai;chair':['椅子','Silla','Chair'],'ai;car':['汽车','Coche','Car'],
    'ai;bicycle':['自行车','Bicicleta','Bicycle'],'ai;apple':['苹果','Manzana','Apple'],'ai;banana':['香蕉','Plátano','Banana'],
    'Hands':['手势','Manos'],'Body':['身体姿态','Postura corporal'],'Switch camera':['切换摄像头','Cambiar cámara'],
    'Add AI blocks':['添加 AI 积木','Añadir bloques de IA'],'Loading model…':['正在加载模型…','Cargando modelo…'],
    'Show blocks':['查看积木','Ver bloques'],'AI blocks added':['已添加 AI 积木','Bloques de IA añadidos'],
    'No gesture detected':['没有识别到支持的手势','No se detecta un gesto compatible'],
    'No hand detected':['没有识别到手','No se detecta una mano'],'No body detected':['没有识别到人','No se detecta una persona'],
    'Camera permission was denied.':['未允许使用摄像头，请在权限设置中开启。','Permite el acceso a la cámara en los ajustes.'],
    'No camera is available.':['没有找到可用摄像头。','No se encontró una cámara.'],
    'Could not start the camera. Try again.':['摄像头暂时无法开启，请重试。','No se pudo activar la cámara. Inténtalo de nuevo.'],
    'Could not load the model. Try again.':['模型加载失败，请重试。','No se pudo cargar el modelo. Inténtalo de nuevo.'],
    'Raise your hand':['举手','Levanta la mano'],'Left hand raised':['左手举起','Mano izquierda levantada'],
    'Right hand raised':['右手举起','Mano derecha levantada'],'Both hands raised':['双手举起','Ambas manos levantadas'],
    'Body detected':['识别到身体','Persona detectada'],'Hand detected':['识别到手','Mano detectada'],
    'Open palm':['张开手','Palma abierta'],Fist:['握拳','Puño'],'Thumb up':['竖拇指','Pulgar arriba'],
    'Thumb down':['拇指向下','Pulgar abajo'],Victory:['剪刀手','Victoria'],'Pointing up':['指向上方','Señalando arriba'],
    'I love you':['我爱你手势','Te quiero'],
    'Connect a CoCube first.':['请先连接 CoCube。','Conecta primero un CoCube.'],
    'Could not prepare blocks. Try again.':['积木暂时无法加载到小车，请重试。','No se pudieron cargar los bloques. Inténtalo de nuevo.'],
    'Starting camera…':['正在开启摄像头…','Activando cámara…'],
    'Too many variables for this feature.':['这个项目的变量已满，请先精简项目。','El proyecto tiene demasiadas variables. Simplifícalo primero.'],
    'CoCube Map':['CoCube 地图','Mapa CoCube'],'CoCube AI':['CoCube AI','CoCube IA'],
    'show CoCube on map':['在地图上显示 CoCube','mostrar CoCube en el mapa'],
    'receive AI recognition':['接收 AI 识别结果','recibir resultados de IA'],
    'AI recognition available?':['AI 识别可用？','¿IA disponible?'],
    'hand detected?':['识别到手？','¿mano detectada?'],'body detected?':['识别到身体？','¿persona detectada?'],
    'gesture is _':['手势是 _','gesto es _'],'current gesture':['当前手势','gesto actual'],
    'hand direction':['手的方向','dirección de la mano'],
    'hand _ X':['手部 _ X','mano _ X'],'hand _ Y':['手部 _ Y','mano _ Y'],
    'left hand raised?':['左手举起？','¿mano izquierda levantada?'],'right hand raised?':['右手举起？','¿mano derecha levantada?'],
    'body _ X':['身体 _ X','cuerpo _ X'],'body _ Y':['身体 _ Y','cuerpo _ Y'],
    'ai;palm':['张开手','Palma abierta','Open palm'],'ai;fist':['握拳','Puño','Fist'],
    'ai;thumb up':['竖拇指','Pulgar arriba','Thumb up'],'ai;thumb down':['拇指向下','Pulgar abajo','Thumb down'],
    'ai;victory':['剪刀手','Victoria','Victory'],'ai;pointing up':['指向上方','Señalando arriba','Pointing up'],
    'ai;I love you':['我爱你手势','Te quiero','I love you'],
    'ai;palm center':['手心','Palma','Palm center'],'ai;wrist':['手腕','Muñeca','Wrist'],'ai;thumb':['拇指尖','Pulgar','Thumb tip'],
    'ai;index finger':['食指尖','Índice','Index tip'],'ai;middle finger':['中指尖','Dedo medio','Middle tip'],
    'ai;ring finger':['无名指尖','Anular','Ring tip'],'ai;little finger':['小指尖','Meñique','Little tip'],
    'ai;nose':['鼻子','Nariz','Nose'],'ai;left shoulder':['左肩','Hombro izquierdo','Left shoulder'],
    'ai;right shoulder':['右肩','Hombro derecho','Right shoulder'],'ai;left wrist':['左手腕','Muñeca izquierda','Left wrist'],
    'ai;right wrist':['右手腕','Muñeca derecha','Right wrist'],'ai;left hip':['左髋','Cadera izquierda','Left hip'],
    'ai;right hip':['右髋','Cadera derecha','Right hip'],
};
export function learningText(key) {
    const locale=GetText.currentLocale||'en';
    return words[key]?.[locale.startsWith('zh')?0:locale.startsWith('es')?1:2]||key;
}
export function installLearningTranslations() {
    const localize=GetText.localize;
    GetText.localize=function(key,...args){
        const text=words[key]?learningText(key):localize.call(this,key,...args);
        return text===key&&typeof key==='string'&&key.startsWith('cat;')?key.slice(4):text;
    };
    GetText.localizable.filter(e=>e.isConnected).forEach(e=>e.localize());
    const parseLocale=GetText.parseLocale;
    GetText.parseLocale=function(...args){
        const result=parseLocale.apply(this,args);
        GetText.localizable.filter(e=>e.isConnected).forEach(e=>e.localize());
        return result;
    };
}
function button(key,action,className='') {
    const b=document.createElement('button');b.type='button';b.className='learning-button '+className;
    b.dataset.learningText=key;b.textContent=learningText(key);b.onclick=action;return b;
}
export class LearningPanel {
    constructor() {
        this.map={...DEFAULT_MAP};this.pose=null;this.tab='map';this.opened=false;this.busy=false;
        this.root=document.createElement('aside');this.root.className='learning-panel';this.root.hidden=true;
        this.root.setAttribute('aria-label',learningText('Map & AI'));
        this.root.innerHTML='<header class="learning-header"><h2></h2></header><nav class="learning-tabs" aria-label="Map and AI"></nav><div class="learning-content"></div>';
        this.root.querySelector('h2').dataset.learningText='Map & AI';
        this.closeButton=button('Close',()=>this.close(),'learning-close');this.closeButton.setAttribute('aria-label',learningText('Close'));
        this.root.querySelector('header').append(this.closeButton);
        this.mapTab=button('Map',()=>this.show('map'));this.aiTab=button('AI vision',()=>this.show('ai'));
        this.root.querySelector('nav').append(this.mapTab,this.aiTab);
        this.root.querySelector('nav').setAttribute('role','tablist');
        for(const b of [this.mapTab,this.aiTab])b.setAttribute('role','tab');
        this.buildMap();this.buildAI();
        document.querySelector('.workspace').append(this.root);
        this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();this.close();}});
        const resize=IDE.resize;
        IDE.resize=function(...args){const result=resize.apply(this,args);const canvas=document.querySelector('#canvas'),slot=canvas.parentElement;
            if(!this.element?.classList.contains('learning-open'))return result;
            const rect=slot.getBoundingClientRect();if(rect.width<1)return result;
            canvas.style.width=rect.width+'px';canvas.style.height=rect.height+'px';canvas.width=2*rect.width;canvas.height=2*rect.height;
            GP.apiCall('ide.resize',[rect.width,rect.height]);return result;};
        const observer=new ResizeObserver(()=>{IDE.resize();this.drawMap();this.onResize?.();});observer.observe(this.root);
        this.observer=observer;
        const setLocale=GetText.setLocale;GetText.setLocale=(...args)=>{const result=setLocale.apply(GetText,args);this.localize();return result;};
        this.localize();
    }
    localize() {
        this.root.querySelectorAll('[data-learning-text]').forEach(e=>e.textContent=learningText(e.dataset.learningText));
        this.root.setAttribute('aria-label',learningText('Map & AI'));this.closeButton.setAttribute('aria-label',learningText('Close'));
        this.root.querySelector('nav').setAttribute('aria-label',learningText('Map & AI'));
        this.mapCanvas.setAttribute('aria-label',learningText('Map'));
        this.aiMode.setAttribute('aria-label',learningText('AI vision'));
        this.examplesWindow?.remove();this.mapsWindow?.remove();this.updateMapStatus();this.onLocale?.();
    }
    show(tab='map') {
        const changed=this.tab!==tab;this.tab=tab;this.opened=true;
        if(changed)this.settingsWindow?.remove();
        this.root.hidden=false;document.querySelector('.ide').classList.add('learning-open');
        this.mapView.hidden=tab!=='map';this.aiView.hidden=tab!=='ai';
        this.mapTab.setAttribute('aria-selected',String(tab==='map'));this.aiTab.setAttribute('aria-selected',String(tab==='ai'));
        this.refreshMap();IDE.resize();this.drawMap();if(changed)this.onTab?.(tab);this.onViewChange?.();
    }
    close() {
        this.mapsWindow?.remove();
        this.settingsWindow?.remove();this.examplesWindow?.remove();
        this.opened=false;this.root.hidden=true;document.querySelector('.ide').classList.remove('learning-open');
        this.onClose?.();this.onViewChange?.();IDE.resize();this.trigger?.focus({preventScroll:true});
    }
    hideForCoding() {
        this.mapsWindow?.remove();
        this.settingsWindow?.remove();this.examplesWindow?.remove();
        this.opened=false;this.root.hidden=true;document.querySelector('.ide').classList.remove('learning-open');this.onViewChange?.();IDE.resize();
    }
    buildMap() {
        this.mapView=document.createElement('section');this.mapView.className='learning-map';
        const toolbar=document.createElement('div');toolbar.className='learning-toolbar';
        this.importButton=button('Import map',()=>this.importMap());
        this.standardMapsButton=button('Standard maps',()=>this.showStandardMaps());
        this.settingsButton=button('Map settings',()=>this.showMapSettings());
        this.settingsButton.setAttribute('aria-expanded','false');toolbar.append(this.standardMapsButton,this.importButton,this.settingsButton);
        this.settings=document.createElement('form');this.settings.hidden=true;this.settings.className='learning-map-settings';
        for(const [key,name]of [['Width','width'],['Height','height']]){
            const label=document.createElement('label'),text=document.createElement('span');text.dataset.learningText=key;
            const input=document.createElement('input');input.name=name;input.type='number';input.inputMode='decimal';input.min='0.01';input.max='10000';input.step='any';input.value=this.map[name];input.required=true;
            label.append(text,input);this.settings.append(label);
        }
        const apply=button('Apply',()=>{});apply.type='submit';this.settings.append(apply);
        const hint=document.createElement('p');hint.dataset.learningText='Use the same units as CoCube coordinates.';this.settings.append(hint);
        this.settings.onsubmit=e=>{e.preventDefault();const width=Number(this.settings.elements.width.value),height=Number(this.settings.elements.height.value);
            if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0||width>10000||height>10000){this.error('Enter a size greater than 0 and no more than 10000.');return;}
            this.saveMap({...this.map,width,height});this.settings.hidden=true;this.settingsWindow?.remove();this.settingsButton.setAttribute('aria-expanded','false');};
        this.stage=document.createElement('div');this.stage.className='learning-map-stage';
        this.mapCanvas=document.createElement('canvas');this.mapCanvas.setAttribute('aria-label',learningText('Map'));
        this.empty=document.createElement('p');this.empty.dataset.learningText='Choose your map image';this.stage.append(this.mapCanvas,this.empty);
        const footer=document.createElement('div');footer.className='learning-footer';
        this.syncButton=button('Sync position',()=>this.onSync?.(),'learning-primary');this.mapStatus=document.createElement('p');this.mapStatus.setAttribute('role','status');
        footer.append(this.syncButton,this.mapStatus);
        this.mapView.append(toolbar,this.settings,this.stage,footer);this.root.querySelector('.learning-content').append(this.mapView);
    }
    buildAI() {
        this.aiView=document.createElement('section');this.aiView.className='learning-ai';this.aiView.hidden=true;
        const toolbar=document.createElement('div');toolbar.className='learning-toolbar';
        this.aiMode=document.createElement('select');this.aiMode.setAttribute('aria-label',learningText('AI vision'));
        for(const [value,key] of [['hands','Hands'],['body','Body'],['face','Face'],['objects','Objects']]){const option=document.createElement('option');option.value=value;option.dataset.learningText=key;this.aiMode.append(option);}
        this.aiMode.onchange=()=>{this.examplesWindow?.remove();this.onAIMode?.(this.aiMode.value);};
        this.cameraSwitch=button('Switch camera',()=>this.onCameraSwitch?.());toolbar.append(this.aiMode,this.cameraSwitch);
        this.cameraStage=document.createElement('div');this.cameraStage.className='learning-camera-stage';
        this.video=document.createElement('video');this.video.muted=true;this.video.playsInline=true;this.video.autoplay=true;
        this.cameraCanvas=document.createElement('canvas');this.cameraEmpty=document.createElement('p');this.cameraEmpty.dataset.learningText='Camera is off';
        this.cameraStage.append(this.video,this.cameraCanvas,this.cameraEmpty);
        const footer=document.createElement('div');footer.className='learning-footer';
        const actions=document.createElement('div');actions.className='learning-toolbar';
        this.cameraButton=button('Start camera',()=>this.onCamera?.(),'learning-primary');this.aiBlocksButton=button('Add AI blocks',()=>this.onAIBlocks?.());
        this.examplesButton=button('Examples',()=>this.showExamples(),'learning-examples');
        actions.append(this.cameraButton,this.aiBlocksButton,this.examplesButton);this.aiStatus=document.createElement('p');this.aiStatus.setAttribute('role','status');
        this.aiStatus.dataset.learningText='Choose a mode, then start the camera.';
        this.aiHint=document.createElement('p');this.aiHint.className='learning-ai-hint';
        footer.append(actions,this.aiStatus,this.aiHint);
        this.aiView.append(toolbar,this.cameraStage,footer);this.root.querySelector('.learning-content').append(this.aiView);
    }
    showExamples() {
        if(this.examplesWindow?.isConnected)return;
        const body=document.createElement('div');body.className='learning-example-list';
        const intro=document.createElement('p');intro.textContent=learningText('Add an example to your canvas. Your existing blocks are kept.');body.append(intro);
        const context=document.createElement('p');context.className='learning-example-context';context.textContent=learningText({hands:'Hands: thumb up and palm position',body:'Body: raised left hand and wrist position',face:'Face detection and position',objects:'Objects'}[this.aiMode.value]);body.append(context);
        let target;
        if(this.aiMode.value==='objects'){
            const label=document.createElement('label');label.className='learning-example-target';label.textContent=learningText('Target object');
            target=document.createElement('select');target.setAttribute('aria-label',learningText('Target object'));
            for(const value of OBJECTS){const option=document.createElement('option');option.value=value;option.textContent=learningText('ai;'+value);target.append(option);}
            target.value=this.exampleObject||'cup';target.onchange=()=>this.exampleObject=target.value;label.append(target);body.append(label);
        }
        const note=document.createElement('p');note.textContent=learningText('Run one screen example at a time. Press Start to run; keep the camera on.');body.append(note);
        if(this.aiMode.value==='face'){const p=document.createElement('p');p.textContent=learningText('Detects faces, not expressions or identity.');body.append(p);}
        for(const [kind,title,hint]of [
            ['once','Respond once','Shows a smile briefly, clears it, then stops. Run the blocks again to repeat.'],
            ['state','Show while detected','Changes happy/sad only when detection changes; clears when the camera stops.'],
            ['position','Plot position','Missing positions leave gaps in the graph.']]){
            const item=button(title,async()=>{
                item.disabled=true;
                try{const first=await this.onExample?.(kind,this.aiMode.value,target?.value);this.examplesWindow?.remove();if(innerWidth<900)this.hideForCoding();requestAnimationFrame(()=>first?.scrollIntoView());}
                catch(error){item.disabled=false;this.aiStatus.textContent=learningText(error.message);this.aiStatus.classList.add('learning-error');}
            },'learning-example');
            const help=document.createElement('span');help.textContent=learningText(hint);item.append(help);body.append(item);
        }
        const win=new FloatingWindow({title:learningText('Examples'),width:420,height:520,minWidth:280,minHeight:240,body,onClose:()=>{document.removeEventListener('pointerdown',outside,true);this.examplesWindow=null;this.examplesButton.focus({preventScroll:true});}});
        const outside=event=>{if(!win.contains(event.target)&&event.target!==this.examplesButton)win.remove();};
        document.addEventListener('pointerdown',outside,true);
        win.setAttribute('role','dialog');win.setAttribute('aria-label',learningText('Examples'));win.addEventListener('keydown',event=>{if(event.key==='Escape'){event.stopPropagation();win.remove();}});
        win.classList.add('learning-examples-window');this.examplesWindow=win;win.popUp();win.querySelector('.window__close').setAttribute('aria-label',learningText('Close'));win.querySelector('.learning-example').focus({preventScroll:true});
    }
    error(key) { this.mapError=key;this.mapStatus.textContent=learningText(key);this.mapStatus.classList.add('learning-error'); }
    showMapSettings() {
        if(innerWidth<900&&innerHeight<500){
            if(this.settingsWindow?.isConnected)return;
            this.settings.hidden=false;
            const win=new FloatingWindow({title:learningText('Map settings'),width:360,height:280,minWidth:280,minHeight:250,
                body:this.settings,onClose:()=>{this.settings.hidden=true;this.mapView.insertBefore(this.settings,this.stage);this.settingsButton.setAttribute('aria-expanded','false');this.settingsWindow=null;}});
            win.classList.add('learning-settings-window');this.settingsWindow=win;win.popUp();
            win.querySelector('.window__close').setAttribute('aria-label',learningText('Close'));
        }else this.settings.hidden=!this.settings.hidden;
        this.settingsButton.setAttribute('aria-expanded',String(!this.settings.hidden));
    }
    showStandardMaps() {
        if(this.mapsWindow?.isConnected){this.mapsWindow.remove();return;}
        const body=document.createElement('div');body.className='learning-map-choices';
        for(const map of STANDARD_MAPS){
            const item=button(map.name,async()=>{
                const project=MB_editor.project,win=this.mapsWindow;item.disabled=true;
                try{const embedded=await embeddedStandardMap(map);if(project!==MB_editor.project||this.mapsWindow!==win)return;
                    this.saveMap(embedded);win.remove();}
                catch{this.error('Image could not be opened.');item.disabled=false;}
            },'learning-map-choice');
            const img=document.createElement('img');img.src=map.image;img.alt='';item.prepend(img);body.append(item);
        }
        const win=new FloatingWindow({title:learningText('Standard maps'),width:400,height:390,minWidth:280,minHeight:240,body,
            onClose:()=>{document.removeEventListener('pointerdown',outside,true);this.mapsWindow=null;this.standardMapsButton.focus({preventScroll:true});}});
        const outside=event=>{if(!win.contains(event.target)&&event.target!==this.standardMapsButton)win.remove();};
        document.addEventListener('pointerdown',outside,true);
        win.classList.add('learning-maps-window');win.setAttribute('role','dialog');win.setAttribute('aria-label',learningText('Standard maps'));
        win.addEventListener('keydown',event=>{if(event.key==='Escape'){event.stopPropagation();win.remove();}});
        this.mapsWindow=win;win.popUp();win.querySelector('.window__close').setAttribute('aria-label',learningText('Close'));
    }
    refreshMap() {
        const description=MB_editor.project.main.description||'';
        if(this.description===description)return;
        this.description=description;this.mapError=null;this.map=readMap(description);
        this.settings.elements.width.value=this.map.width;this.settings.elements.height.value=this.map.height;
        this.image=null;this.empty.hidden=!!this.map.image;
        if(this.map.image){const image=new Image();image.onload=()=>{if(this.map.image===image.src){this.image=image;this.drawMap();}};image.src=this.map.image;}
        this.drawMap();
    }
    saveMap(map) {
        this.mapError=null;
        MB_editor.updateProject();MB_editor.storeUndoState();
        MB_editor.project.main.description=writeMap(MB_editor.project.main.description||'',map);
        MB_editor.scriptChanged();this.refreshMap();this.updateMapStatus();
    }
    async importMap() {
        if(this.busy)return;this.mapError=null;this.busy=true;this.importButton.disabled=true;const project=MB_editor.project;
        try{
            let file;
            if(window.Capacitor?.isNativePlatform?.()&&window.CoCubeFilePicker?.hasNativeFilePicker()){
                const picked=await window.CoCubeFilePicker.openNativeFile('.png,.jpg,.jpeg,.webp');
                if(picked)file=new File([picked.contents],picked.name,{type:/\.png$/i.test(picked.name)?'image/png':/\.webp$/i.test(picked.name)?'image/webp':'image/jpeg'});
            }else file=await pickImage();
            if(!file||project!==MB_editor.project)return;
            if(!/\.(png|jpe?g|webp)$/i.test(file.name)||file.size>12*1024*1024){this.error('Choose a PNG, JPEG or WebP image under 12 MB.');return;}
            const image=await createImageBitmap(file);const canvas=document.createElement('canvas');
            const scale=Math.min(1,1600/Math.max(image.width,image.height));canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);
            const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);image.close();
            if(project===MB_editor.project)this.saveMap({...this.map,image:canvas.toDataURL('image/jpeg',0.9),name:file.name});
        }catch{this.error('Image could not be opened.');}
        finally{this.busy=false;this.importButton.disabled=false;}
    }
    updateMapStatus() {
        if(this.mapError){this.error(this.mapError);return;}
        this.mapStatus.classList.remove('learning-error');this.syncButton.dataset.learningText=this.syncing?'Stop':'Sync position';this.syncButton.textContent=learningText(this.syncButton.dataset.learningText);
        const connected=MB_connection.isConnected();
        let text=!connected?'Connect a CoCube to show its position.':!this.syncing?'Sync position':!this.pose||Date.now()-this.pose.received>1500?'Waiting for position…':!this.pose.onMat?'Position unavailable':
            this.pose.x<0||this.pose.y<0||this.pose.x>this.map.width||this.pose.y>this.map.height?'Outside this map':null;
        this.mapStatus.textContent=text?learningText(text):`X ${Math.round(this.pose.x*10)/10}   Y ${Math.round(this.pose.y*10)/10}   ${Math.round(this.pose.heading)}°`;
    }
    drawMap() {
        if(!this.opened||this.tab!=='map')return;
        const width=this.stage.clientWidth,height=this.stage.clientHeight;if(width<1||height<1)return;
        const ratio=window.devicePixelRatio||1;this.mapCanvas.width=width*ratio;this.mapCanvas.height=height*ratio;
        const ctx=this.mapCanvas.getContext('2d');ctx.scale(ratio,ratio);ctx.clearRect(0,0,width,height);
        const frame=fitMap(this.map.width,this.map.height,width-24,height-24);frame.x+=12;frame.y+=12;
        ctx.fillStyle='#fff';ctx.fillRect(frame.x,frame.y,frame.width,frame.height);
        if(this.image)ctx.drawImage(this.image,frame.x,frame.y,frame.width,frame.height);
        ctx.strokeStyle='#cfd1dc';ctx.lineWidth=1;ctx.strokeRect(frame.x,frame.y,frame.width,frame.height);
        if(!this.syncing||!MB_connection.isConnected()||!this.pose?.onMat||Date.now()-this.pose.received>1500)return;
        const p=mapPose(this.pose,this.map,width-24,height-24);if(!p.inBounds)return;
        ctx.save();ctx.translate(p.robotX+12,p.robotY+12);ctx.rotate(p.rotation*Math.PI/180);
        ctx.shadowColor='#2d314344';ctx.shadowBlur=4;ctx.fillStyle='#1e997a';ctx.strokeStyle='#fff';ctx.lineWidth=2;
        ctx.beginPath();ctx.roundRect(-12,-12,24,24,5);ctx.fill();ctx.stroke();ctx.shadowBlur=0;
        ctx.beginPath();ctx.moveTo(0,-20);ctx.lineTo(-6,-12);ctx.lineTo(6,-12);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
    }
}
function pickImage() {
    return new Promise(resolve=>{
        const input=document.createElement('input');input.type='file';input.accept='image/png,image/jpeg,image/webp';input.hidden=true;document.body.append(input);
        let done=false;const finish=file=>{if(done)return;done=true;input.remove();window.removeEventListener('focus',focused);resolve(file);};
        const focused=()=>setTimeout(()=>finish(input.files[0]||null),500);
        input.onchange=()=>finish(input.files[0]||null);input.oncancel=()=>finish(null);window.addEventListener('focus',focused,{once:true});input.click();
    });
}
