import {Capacitor,registerPlugin} from '@capacitor/core';
import {App} from '@capacitor/app';
import {SplashScreen} from '@capacitor/splash-screen';
import {StatusBar} from '@capacitor/status-bar';
import './capacitorBLE.js';
import './capacitorUSBSerial.js';
import {openNativeFile,saveNativeFile} from './capacitorFilePicker.js';
import {BrowserUSBSerial,BrowserBLESerial} from './browserSerial.js';
import {installNativePort,installConnectionLifecycle} from './jsEditorNativePort.js';
import './css/mb3Platform.css';
import {installCanvasKeyboardGuard} from './jsEditorKeyboard.js';
import {installMB3Touch} from './mb3Touch.js';
import {installMB3MobileInputs} from './mb3MobileInputs.js';
import './mb3Learning.js';
installCanvasKeyboardGuard(WorldMorph, MB_Editor);
installMB3Touch();
installMB3MobileInputs();

const native=Capacitor.isNativePlatform();
if(native) Capacitor.Plugins.CoCubeFilePicker=registerPlugin('CoCubeFilePicker');
installNativePort({Port:MB_CommPort,Connection:MB_Connection,native:true,
    createUSB:native?()=>new window.CapacitorUSBSerial():navigator.serial?()=>new BrowserUSBSerial():null,
    createBLE:native?()=>new window.CapacitorBLESerial():navigator.bluetooth?()=>new BrowserBLESerial():null,
    reportError:error=>{
        console.warn('CoCube connection:',error);
        const message=(error.message||'')+' '+(error.name||'');
        const ble=/GATT|Bluetooth/i.test(message)||MB_connection.portName==='BLE';
        const text=/GATT|disconnected|not connected|NetworkError/i.test(message)?
            GetText.localize(ble?'Bluetooth disconnected. Please connect again.':'Connection lost. Please connect again.'):error;
        MB_editor.reportError(text);
    }});
installConnectionLifecycle(MB_Connection,{
    requestAnimationFrame:callback=>window.requestAnimationFrame(callback),
    cancelAnimationFrame:id=>window.cancelAnimationFrame(id),
    setInterval:(callback,ms)=>window.setInterval(callback,ms),
    clearInterval:id=>window.clearInterval(id),hidden:()=>document.hidden});

// Retain both documents across switches. Each editor keeps its own project.
let frame,switching=false;
window.CoCubeAndroid={
    iconActive:()=>!!frame&&!frame.hidden,
    async showIcon(){
        if(switching)return;switching=true;
        const overlay=document.createElement('div');overlay.className='cocube-mb3-transition';
        overlay.setAttribute('role','status');overlay.textContent='CoCube ICON';
        document.body.append(overlay);
        try{
            // Release camera/worker resources and transient results before ICON.
            window.dispatchEvent(new Event('cocube-mb3-suspend'));
            Menus.close();MB_editor.removeResultBubbles();
            window.GP_closeBoardie?.();
            // Stop and finish outstanding writes before the other editor owns the transport.
            if(MB_connection.isConnected()){
                await MB_editor.saveBeforeRun();
                await MB_connection.sendMsg('stopAllMsg');
                await MB_connection.sendQueue;
                await MB_connection.port?.drain?.();
            }
            await MB_connection.disconnect();
            MB_connection.platformPaused=true;
            const iconPrefs = JSON.parse(localStorage.getItem('cocube-js-icon-prefs') || '{}');
            iconPrefs.locale = GetText.currentLocale || 'en';
            localStorage.setItem('cocube-js-icon-prefs', JSON.stringify(iconPrefs));
            if(!frame){
                frame=document.createElement('iframe');frame.className='cocube-mb3-icon-frame';
                frame.src=new URL('../icon.html',location.href).href;frame.title='CoCube ICON';
                document.body.append(frame);
            }
            frame.hidden=false;
            const deadline=Date.now()+60000;
            while(!frame.contentWindow?.CoCubeEditorShell||!frame.contentWindow?.CoCubeEditorShell?.isReady?.()||!frame.contentDocument?.querySelector('.app-preloader.--is-loaded')){
                if(Date.now()>deadline)throw new Error('CoCube ICON loading timed out');
                await new Promise(resolve=>setTimeout(resolve,50));
            }
            frame.contentWindow.GetText.setLocale(GetText.currentLocale || 'en');
            frame.contentWindow.dispatchEvent(new Event('cocube-editor-resume'));
            await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
            frame.contentDocument.querySelector('.app-preloader').hidden=true;
        }catch(error){if(frame)frame.hidden=true;MB_connection.platformPaused=false;throw error;}
        finally{overlay.remove();switching=false;}
    },
    hideIcon(){if(frame)frame.hidden=true;MB_connection.platformPaused=false;IDE.resize();document.querySelector('#canvas')?.focus({preventScroll:true});}
};

for(const name of ['cocube-keyboard-insets','cocube-window-insets'])window.addEventListener(name,event=>{
    if(frame?.contentWindow)frame.contentWindow.dispatchEvent(new frame.contentWindow.CustomEvent(name,{detail:event.detail}));
});
window.addEventListener('resize',()=>frame?.contentWindow?.dispatchEvent(new Event('resize')));

if(native){
    MB_Editor.prototype.importLocalFile=async function(callback){
        try{const file=await openNativeFile('.ubp,.ubl');if(file)await callback(file.name,new TextDecoder().decode(file.contents));}
        catch(error){this.reportError(error);}
    };
    MB_Editor.prototype.saveFileWithDialog=async function(data,name){
        const result=await saveNativeFile(name,typeof data==='string'?data:new TextDecoder().decode(data));
        return !result||result.cancelled?null:{name:result.name||name,downloaded:false};
    };
    StatusBar.hide().catch(console.error);SplashScreen.hide().catch(console.error);
    App.addListener('backButton',()=>{
        if(window.CoCubeAndroid.iconActive())return; // ICON has its own back handler.
        if(Menus.current())Menus.close();else MB_editor.inform(localized('Use the project menu to save your work.'));
    });
}
window.CoCubeMB3Platform={native,upstream:'3.0 Alpha'};
