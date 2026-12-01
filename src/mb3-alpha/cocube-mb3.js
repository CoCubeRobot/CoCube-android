// CoCube integration over the pinned upstream MicroBlocks 3.0 Alpha.
// Keep selectors and device function bodies from the existing CoCube libraries.
const coCubeOpenESPPort = MB_Firmware.openESPPort;
MB_Firmware.openESPPort = async function (port) {
    const opened = await coCubeOpenESPPort.call(this, port);
    // A declined confirmation or empty chooser is cancellation. serialConnect
    // already reports genuine open failures and marks openFailed itself. This
    // flag also suppresses flashVM's redundant generic error on cancellation.
    if (!opened && !port.openFailed) port.openFailed = true;
    return opened;
};
window.initializeCoCubeMB3 = async function () {
    await MB_Files.initialize();
    installCoCubeMB3Windows();
    // Boardie's generated WASM runner is not part of this pinned source snapshot.
    Menus.connection.items = Menus.connection.items.filter(item => item.label !== 'open Boardie' && item.label !== '-');
    const unread = [];
    await MB_editor.importEmbeddedLibrary('CoCube', unread);
    await MB_editor.importEmbeddedLibrary('LED Display', unread);
    if (unread.length) throw new Error('Could not load CoCube libraries: ' + unread.join(', '));
    if (!MB_editor.project.libraryNamed('CoCube') || !MB_editor.project.libraryNamed('CoCube Module')) throw new Error('CoCube libraries are missing');
    MB_editor.librariesChanged();
    MB_editor.updateLibraryList();
    // The initial undo state includes the automatically loaded robot libraries.
    MB_editor.updateProject();
    MB_editor.undoStack = [MB_editor.project.codeString()];
    MB_editor.saveNeeded = false;
    MB_editor.redoStack = [];
    MB_editor.undoStateChanged();
    window.CoCubeMB3Ready = true;
    window.dispatchEvent(new Event('cocube-mb3-ready'));
};

const coCubeStoreUndo = MB_Editor.prototype.storeUndoState;
MB_Editor.prototype.storeUndoState = function () {
    if (this.coCubeRestoringHistory || this.undoStack.at(-1) === this.project.codeString()) return;
    return coCubeStoreUndo.call(this);
};
MB_Editor.prototype.undoAvailable = function () { return this.undoStack.length > 1; };
const coCubeUndo = MB_Editor.prototype.undo;
MB_Editor.prototype.undo = function () { if (this.undoAvailable() && !this.coCubeRestoringHistory) return coCubeUndo.call(this); };
const coCubeRedo = MB_Editor.prototype.redo;
MB_Editor.prototype.redo = function () { if (!this.coCubeRestoringHistory) return coCubeRedo.call(this); };
// Rebuilding the view destroys blocks, which otherwise registers a new edit
// during undo and clears the redo stack on the next editor step.
const coCubeScriptChanged = MB_Editor.prototype.scriptChanged;
MB_Editor.prototype.scriptChanged = function () { if (!this.coCubeRestoringHistory) return coCubeScriptChanged.call(this); };
const coCubeRestoreUndo = MB_Editor.prototype.restoreUndoState;
MB_Editor.prototype.restoreUndoState = async function (source) {
    this.coCubeRestoringHistory = true;
    try { return await coCubeRestoreUndo.call(this, source); }
    finally {
        this.coCubeRestoringHistory = false;
        this.saveNeeded = false;
        this.unsavedEdits = true;
        this.autosave?.edited();
    }
};

const coCubePopulateTopBar = IDE.populateTopBar;
IDE.populateTopBar = function (container) {
    coCubePopulateTopBar.call(this, container);
    if (!window.CoCubeAndroid) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'top-bar__main-menu-button cocube-mb3-mode';
    button.dataset.editorSwitch = 'icon';
    const refresh = () => {
        const locale = GetText.currentLocale || 'en';
        button.textContent = locale.startsWith('zh') ? '图标编程' : locale.startsWith('es') ? 'Iconos' : 'Icon coding';
    };
    refresh();
    const setLocale = GetText.setLocale;
    GetText.setLocale = function (...args) { const result = setLocale.apply(this,args); refresh(); return result; };
    button.onclick = () => window.CoCubeAndroid.showIcon().catch(error => MB_editor.reportError(error));
    container.querySelector('[data-ide="main-menu"]').append(button);
};

// Morphic consumes touchstart, so a canvas tap does not dispatch the click
// event used by upstream's DOM menu dismissal. Close before that handler runs.
document.addEventListener('pointerdown', event => {
    const menu = Menus.current();
    if (menu && !menu.contains(event.target) && !menu.trigger?.contains(event.target)) Menus.close();
}, true);

const coCubeNewProject = MB_Editor.prototype.newProject;
MB_Editor.prototype.newProject = async function () {
    const previous = this.project;
    await coCubeNewProject.call(this);
    if (this.project === previous) return; // canceled the discard question
    const unread = [];
    await this.importEmbeddedLibrary('CoCube', unread);
    await this.importEmbeddedLibrary('LED Display', unread);
    this.informCouldNotRead(unread);
    this.updateLibraryList();
    this.selectCategory('cat;Control');
    this.updateProject();
    // Replace New's empty snapshot with the default robot libraries.
    this.undoStack[this.undoStack.length - 1] = this.project.codeString();
    this.saveNeeded = false;
    this.unsavedEdits = false;
    this.undoStateChanged();
};

// Stock file/library windows require 400px height. Fit every floating window
// to the visible mobile viewport so its title, close and action buttons remain reachable.
window.fitCoCubeMB3Window = function (win) {
    const view = window.visualViewport;
    const width = view?.width || innerWidth, height = view?.height || innerHeight;
    const maxWidth = Math.max(120, width - 16), maxHeight = Math.max(100, height - 16);
    win.style.minWidth = Math.min(win.minWidth, maxWidth) + 'px';
    win.style.minHeight = Math.min(win.minHeight, maxHeight) + 'px';
    win.style.maxWidth = maxWidth + 'px';
    win.style.maxHeight = maxHeight + 'px';
    if (parseFloat(win.style.width) > maxWidth) win.style.width = maxWidth + 'px';
    if (parseFloat(win.style.height) > maxHeight) win.style.height = maxHeight + 'px';
    if (win.isConnected) {
        const rect = win.getBoundingClientRect();
        win.x = Math.max(8, Math.min(rect.left, width - rect.width - 8));
        win.y = Math.max(8, Math.min(rect.top, height - rect.height - 8));
        win.style.left = win.x + 'px'; win.style.top = win.y + 'px';
    }
};
window.installCoCubeMB3Windows = function () {
if (window.coCubeMB3WindowsInstalled) return;
window.coCubeMB3WindowsInstalled = true;
const coCubeWindowPopUp = FloatingWindow.prototype.popUp;
FloatingWindow.prototype.popUp = function () {
    fitCoCubeMB3Window(this);
    const result = coCubeWindowPopUp.call(this);
    // The stock drag handler consumes presses anywhere in the window,
    // including inputs and scrollable lists. Only drag the title bar.
    const drag = this.onpointerdown;
    this.onpointerdown = event => {
        if (event.target.closest('.window__top') && !event.target.closest('button')) drag?.call(this, event);
    };
    fitCoCubeMB3Window(this);
    return result;
};
const coCubeWindowSize = FloatingWindow.prototype.setSize;
FloatingWindow.prototype.setSize = function (width, height, endResize) {
    coCubeWindowSize.call(this, width, height, endResize);
    fitCoCubeMB3Window(this);
};

};

document.addEventListener('DOMContentLoaded', installCoCubeMB3Windows);
const fitOpenCoCubeWindows = () => document.querySelectorAll('.window').forEach(fitCoCubeMB3Window);
window.addEventListener('resize', fitOpenCoCubeWindows);
window.visualViewport?.addEventListener('resize', fitOpenCoCubeWindows);
document.addEventListener('pointermove', fitOpenCoCubeWindows);
document.addEventListener('pointerup', fitOpenCoCubeWindows);
