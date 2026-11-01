// Screen-pixel thresholds stay consistent when block zoom changes.
export function paletteGesture(dx, dy) {
    if (Math.hypot(dx, dy) < 12) return 'pending';
    if (Math.abs(dy) >= 12 && Math.abs(dy) > Math.abs(dx) * 1.5) return 'scroll';
    if (dx >= 12 && dx >= Math.abs(dy) * 0.7) return 'drag';
    return 'pending';
}

export function installMB3Touch() {
    // Bigger menu rows provide finger clearance without moving the hit point.
    HandMorph.prototype.touchPoint = touch => ({pageX: touch.pageX, pageY: touch.pageY});
    let gesture;
    const worldPoint = touch => {
        const rect = world.worldCanvas.getBoundingClientRect();
        return new Point((touch.clientX - rect.left) / ZOOM, (touch.clientY - rect.top) / ZOOM);
    };
    const stop = event => { event.preventDefault(); event.stopImmediatePropagation(); };
    const release = () => {
        const hand = world.hand;
        clearInterval(hand.touchHoldTimeout);
        hand.mouseButton = null;
        hand.morphToGrab = hand.grabPosition = hand.clickTarget = hand.inputTarget = null;
    };
    const init = WorldMorph.prototype.initEventListeners;
    WorldMorph.prototype.initEventListeners = function (...args) {
        const canvas = this.worldCanvas;
        canvas.addEventListener('touchstart', event => {
            if (event.touches.length !== 1 || gesture || Menus.current() || world.activeMenu) return;
            const touch = event.touches[0];
            if (!MB_editor.palette.bounds.containsPoint(worldPoint(touch))) return;
            stop(event);
            gesture = {x: touch.clientX, y: touch.clientY, lastY: touch.clientY, kind: 'pending'};
            // Keep upstream's tap and 350 ms long-press behavior.
            world.hand.processTouchStart(event);
        }, {capture: true, passive: false});
        canvas.addEventListener('touchmove', event => {
            if (!gesture) return;
            stop(event);
            if (event.touches.length !== 1) { gesture.kind = 'cancelled'; release(); return; }
            if (Menus.current() || world.activeMenu) return;
            const touch = event.touches[0], dx = touch.clientX - gesture.x, dy = touch.clientY - gesture.y;
            if (gesture.kind === 'pending') {
                if (Math.hypot(dx, dy) > 8) clearInterval(world.hand.touchHoldTimeout);
                gesture.kind = paletteGesture(dx, dy);
            }
            if (gesture.kind === 'scroll') {
                MB_editor.palette.scrollY((touch.clientY - gesture.lastY) / ZOOM);
                MB_editor.palette.adjustScrollBars();
                gesture.lastY = touch.clientY;
            } else if (gesture.kind === 'drag') {
                clearInterval(world.hand.touchHoldTimeout);
                world.hand.processTouchMove(event);
            }
        }, {capture: true, passive: false});
        const end = event => {
            if (!gesture) return;
            stop(event);
            if (event.type === 'touchcancel') {
                // Only a copy from the palette can be in this hand.
                world.hand.children.slice().forEach(morph => morph.destroy());
                world.hand.cachedFullImage = world.hand.cachedFullBounds = null;
                world.hand.changed();
                fireIDEEvent('dragend');
                release();
            } else if (gesture.kind === 'scroll' || gesture.kind === 'cancelled') release();
            else world.hand.processTouchEnd(event);
            gesture = null;
        };
        canvas.addEventListener('touchend', end, {capture: true, passive: false});
        canvas.addEventListener('touchcancel', end, {capture: true, passive: false});
        return init.apply(this, args);
    };
}
