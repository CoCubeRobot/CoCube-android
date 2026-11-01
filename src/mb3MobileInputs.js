export function installMB3MobileInputs() {
    let keyboardHeight = 0, fullHeight, nativeVisibleHeight;
    const viewport = () => {
        const vv = window.visualViewport;
        const left = vv?.offsetLeft || 0, top = vv?.offsetTop || 0;
        return {left, top, width: vv?.width || innerWidth,
            height: Math.max(80, Math.min(top + (vv?.height || innerHeight), nativeVisibleHeight ?? Infinity,
                (fullHeight || innerHeight) - keyboardHeight) - top)};
    };
    const fitWindows = () => {
        if (!matchMedia('(pointer: coarse)').matches) return;
        const view = viewport();
        for (const win of document.querySelectorAll('win-, browser-')) {
            if (!win.isConnected) continue;
            win.style.minWidth = `${Math.min(win.minWidth || 240, view.width - 24)}px`;
            win.style.minHeight = `${Math.min(win.minHeight || 150, view.height - 24)}px`;
            win.style.maxWidth = `${view.width - 24}px`;
            win.style.maxHeight = `${view.height - 24}px`;
            const r = win.getBoundingClientRect();
            win.x = Math.max(view.left + 12, Math.min(r.left, view.left + view.width - r.width - 12));
            win.y = Math.max(view.top + 12, Math.min(r.top, view.top + view.height - r.height - 12));
            win.style.left = `${win.x}px`; win.style.top = `${win.y}px`;
            const field = win.querySelector('input:focus, textarea:focus');
            field?.scrollIntoView({block: 'nearest', inline: 'nearest'});
        }
        Menus.keepInsideBounds();
    };
    // The existing mobile adapter also fits windows on every pointer move/up.
    // Use the same keyboard-aware bounds there so a tap cannot expand a window
    // back underneath the native keyboard.
    const fitCoCubeWindow = window.fitCoCubeMB3Window;
    window.fitCoCubeMB3Window = function (win) {
        if (matchMedia('(pointer: coarse)').matches) fitWindows();
        else fitCoCubeWindow(win);
    };
    const popup = FloatingWindow.prototype.popUp;
    FloatingWindow.prototype.popUp = function (...args) {
        this.querySelector('.window__body')?.setAttribute('data-undraggable', 'true');
        const result = popup.apply(this, args);
        fitWindows();
        return result;
    };
    const menuBounds = Menus.keepInsideBounds;
    Menus.keepInsideBounds = function () {
        // Autosave recovery can show a window before IDE.init() creates chrome.
        if (!IDE.element || !this.current()) return;
        menuBounds.call(this);
        if (!matchMedia('(pointer: coarse)').matches) return;
        const menu = this.current();
        if (!menu) return;
        const view = viewport(), container = menu.parentElement;
        menu.style.maxHeight = `${view.height - 32}px`;
        menu.style.maxWidth = `${view.width - 24}px`;
        const r = container.getBoundingClientRect();
        container.style.left = `${Math.max(view.left + 12, Math.min(r.left, view.left + view.width - r.width - 12))}px`;
        container.style.top = `${Math.max(view.top + 12, Math.min(r.top, view.top + view.height - r.height - 12))}px`;
    };
    for (const name of ['resize', 'orientationchange']) window.addEventListener(name, fitWindows);
    window.visualViewport?.addEventListener('resize', fitWindows);
    window.addEventListener('cocube-keyboard-insets', event => {
        keyboardHeight = event.detail.height || 0;
        fullHeight = event.detail.viewportHeight;
        nativeVisibleHeight = event.detail.visibleHeight;
        fitWindows();
    });
    // Keep upstream's inline editing and selection. Only choose the initial
    // keyboard layout; inputmode does not restrict valid MicroBlocks literals.
    const edit = WorldMorph.prototype.edit;
    WorldMorph.prototype.edit = function (target, ...args) {
        const slot = target?.parent;
        this.keyboardInputMode = slot instanceof InputSlotMorph && slot.isNumeric &&
            !slot.isAlphanumeric && !slot.isReadOnly ? 'decimal' : 'text';
        return edit.call(this, target, ...args);
    };
}
