// Runtime initialization and canvas sizing precede the first editor paint.
export function hasMicroBlocksPaint(canvas, status) {
    if (!canvas || canvas.width <= 100 || canvas.height <= 100 || status?.textContent.trim()) return false;
    try {
        const context = canvas.getContext('2d');
        if (!context) return false;
        const toolbar = context.getImageData(Math.min(20, canvas.width - 1), 25, 1, 1).data;
        const workspace = context.getImageData(Math.floor(canvas.width * .75), Math.floor(canvas.height * .5), 1, 1).data;
        return toolbar[3] === 255 && workspace[3] === 255 && toolbar[0] < 100 && workspace[0] > 150;
    } catch { return false; }
}
