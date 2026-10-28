import './css/androidEditorSwitch.css';

// Retain each editor document so a round trip never replaces either canvas.
let frame, switching = false;
window.CoCubeAndroid = {
    iconActive() { return !!frame && !frame.hidden; },
    async showIcon() {
        if (switching) return;
        switching = true;
        try {
            window.queueGPMessage?.('stop');
            await new Promise(resolve => setTimeout(resolve,100));
            await window.bleSerial?.disconnect();
            window.GP_serialInputBuffers = [];
            if (!frame) {
                showTransition();
                frame = document.createElement('iframe');
                frame.className = 'cocube-android-icon-frame';
                frame.src = '/icon.html'; frame.title = 'CoCube ICON';
                frame.addEventListener('load', syncSafeArea);
                document.body.append(frame);
            }
            frame.hidden = false;
            document.body.classList.add('android-icon-active');
            frame.contentWindow?.dispatchEvent(new Event('cocube-editor-resume'));
            if (transition) await waitForIconPaint();
        } catch (error) {
            transition?.remove(); transition = null;
            if (frame) { frame.remove(); frame = null; }
            document.body.classList.remove('android-icon-active');
            throw error;
        } finally { switching = false; }
    },
    hideIcon() {
        if (!frame) return;
        frame.hidden = true;
        document.body.classList.remove('android-icon-active');
        document.querySelector('#canvas')?.focus({preventScroll:true});
    }
};
// The entry lives in the MicroBlocks toolbar, drawn and hit-tested by GP.
window.addEventListener('message', event => {
    if (event.source !== window || !Array.isArray(event.data) || event.data[0] !== 'cocube-show-icon') return;
    window.CoCubeAndroid.showIcon().catch(error => alert(error.message));
});
let transition;
function syncSafeArea() {
    frame?.contentWindow?.dispatchEvent(new Event('resize'));
}
for (const name of ['cocube-keyboard-insets','cocube-window-insets']) {
    window.addEventListener(name,event => {
        if (frame?.contentWindow) frame.contentWindow.dispatchEvent(new frame.contentWindow.CustomEvent(name,{detail:event.detail}));
    });
}
function showTransition() {
    transition = document.createElement('div');
    transition.className = 'cocube-android-transition';
    transition.setAttribute('role','status');
    transition.innerHTML = '<div><strong>CoCube ICON</strong><span class="cocube-android-transition-spinner" aria-hidden="true"></span></div>';
    document.body.append(transition);
}
async function waitForIconPaint() {
    const deadline = Date.now() + 60000;
    while (!frame?.contentWindow?.CoCubeEditorShell || !frame.contentDocument.querySelector('.app-preloader.--is-loaded')) {
        if (Date.now() > deadline) throw new Error('CoCube ICON loading timed out');
        await new Promise(resolve => setTimeout(resolve,50));
    }
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    frame.contentDocument.querySelector('.app-preloader').hidden = true;
    transition.remove(); transition = null;
}
window.addEventListener('resize',syncSafeArea);
function syncAfterRotation() {
    syncSafeArea();
    setTimeout(syncSafeArea,150);
}
window.addEventListener('orientationchange',syncAfterRotation);
screen.orientation?.addEventListener?.('change',syncAfterRotation);
