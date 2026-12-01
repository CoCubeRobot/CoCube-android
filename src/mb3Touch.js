// Use upstream's 8px slop, 44px slot targets, long press and palette scrolling.
// A browser-cancelled drag from the palette must not insert a new block.
export function installMB3Touch() {
    const start = HandMorph.prototype.processTouchStart;
    HandMorph.prototype.processTouchStart = function (event) {
        const touch = event.touches[0], canvas = this.world.worldCanvas.getBoundingClientRect();
        const point = touch && new Point((touch.clientX - canvas.left) / ZOOM, (touch.clientY - canvas.top) / ZOOM);
        this.coCubePaletteTouch = !!(point && MB_editor.palette.bounds.containsPoint(point));
        return start.call(this, event);
    };
    const cancel = HandMorph.prototype.processTouchCancel;
    HandMorph.prototype.processTouchCancel = function () {
        if (this.coCubePaletteTouch && this.children.length) {
            this.children.slice().forEach(morph => morph.destroy());
            this.cachedFullImage = this.cachedFullBounds = null;
            this.changed();
            fireIDEEvent('dragend');
        }
        this.coCubePaletteTouch = false;
        return cancel.call(this);
    };
}
