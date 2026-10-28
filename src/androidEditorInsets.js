import { Capacitor, registerPlugin } from '@capacitor/core';

export function installAndroidEditorInsets(editor) {
    if (Capacitor.getPlatform() !== 'android') return;
    const root = document.documentElement;
    document.body.classList.add('cocube-android-editor');
    const apply = ({ detail }) => {
        for (const side of ['left', 'top', 'right', 'bottom', 'barLeft', 'barRight']) {
            const value = Number(detail[side]);
            root.style.setProperty(`--android-safe-${side}`, `${Number.isFinite(value) ? Math.max(0, value) : 0}px`);
        }
        if (editor.palette) {
            editor.fixLayout();
            editor.palette.adjustScrollBars();
            editor.palette.fullChanged();
        }
    };
    window.addEventListener('cocube-window-insets', apply);
    const insets = registerPlugin('CoCubeWindowInsets');
    const refresh = () => insets.getInsets().then(detail => apply({ detail })).catch(console.error);
    refresh();
    window.addEventListener('resize', refresh);
}
