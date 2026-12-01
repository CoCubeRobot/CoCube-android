import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import test from 'node:test';
import { createHash } from 'node:crypto';

import { base64ToArrayBuffer } from '../src/capacitorFilePicker.js';
import { CapacitorCoCubeSerial } from '../src/cocubeSerial.js';

import {
    defaultSourceWebapp,
    defaultTargetDirectory,
    syncSmallVmAssets,
    wasmFiles
} from '../scripts/sync-smallvm-assets.mjs';

async function relativeFiles(root, directory = root) {
    const entries = await readdir(directory, { withFileTypes: true });
    const files = [];

    for (const entry of entries) {
        const path = resolve(directory, entry.name);
        if (entry.isDirectory()) {
            files.push(...await relativeFiles(root, path));
        } else {
            files.push(path.slice(root.length + 1));
        }
    }

    return files.sort();
}

test('sync copies generated assets without replacing gpSupport.js', async () => {
    const root = await mkdtemp(resolve(tmpdir(), 'cocube-assets-'));
    const sourceWebapp = resolve(root, 'webapp');
    const targetDirectory = resolve(root, 'src');

    try {
        await mkdir(resolve(sourceWebapp, 'boardie'), { recursive: true });
        await mkdir(targetDirectory, { recursive: true });

        for (const fileName of wasmFiles) {
            await writeFile(resolve(sourceWebapp, fileName), `new-${fileName}`);
        }
        await writeFile(resolve(sourceWebapp, 'boardie', 'run_boardie.wasm'), 'new-boardie');
        await writeFile(resolve(targetDirectory, 'gpSupport.js'), 'native-bridge');
        await writeFile(resolve(targetDirectory, 'boardie', 'stale.txt'), 'stale').catch(async () => {
            await mkdir(resolve(targetDirectory, 'boardie'), { recursive: true });
            await writeFile(resolve(targetDirectory, 'boardie', 'stale.txt'), 'stale');
        });

        await syncSmallVmAssets({ sourceWebapp, targetDirectory });

        for (const fileName of wasmFiles) {
            assert.equal(await readFile(resolve(targetDirectory, fileName), 'utf8'), `new-${fileName}`);
        }
        assert.equal(await readFile(resolve(targetDirectory, 'gpSupport.js'), 'utf8'), 'native-bridge');
        assert.equal(await readFile(resolve(targetDirectory, 'boardie', 'run_boardie.wasm'), 'utf8'), 'new-boardie');
        await assert.rejects(readFile(resolve(targetDirectory, 'boardie', 'stale.txt')));
    } finally {
        await rm(root, { recursive: true, force: true });
    }
});

const runtimeBaseline = JSON.parse(await readFile(new URL('./fixtures/mb3-runtime-baseline.json', import.meta.url), 'utf8'));
const hash = data => createHash('sha256').update(data).digest('hex');

test('checked-in WASM assets match the frozen experiment runtime', async () => {
    for (const fileName of wasmFiles) {
        const target = await readFile(resolve(defaultTargetDirectory, fileName));
        assert.equal(hash(target), runtimeBaseline.files[fileName], `experiment runtime changed: ${fileName}`);
    }
});

test('checked-in Boardie assets match the frozen experiment runtime', async () => {
    const targetBoardie = resolve(defaultTargetDirectory, 'boardie');
    const sourceFiles = Object.keys(runtimeBaseline.files).filter(name => name.startsWith('boardie/')).map(name => name.slice(8)).sort();

    assert.deepEqual(await relativeFiles(targetBoardie), sourceFiles);
    for (const fileName of sourceFiles) {
        assert.deepEqual(
            hash(await readFile(resolve(targetBoardie, fileName))),
            runtimeBaseline.files['boardie/' + fileName],
            `experiment Boardie changed: ${fileName}`
        );
    }
});

test('Boardie WASM reports the frozen experiment VM version', async () => {
    const version = runtimeBaseline.boardieVersion;
    const boardieWasm = await readFile(resolve(defaultTargetDirectory, 'boardie/run_boardie.wasm'));

    assert.ok(version, 'VM version is missing from vm/version.h');
    assert.notEqual(boardieWasm.indexOf(Buffer.from(version)), -1, `Boardie does not contain ${version}`);
});

test('native file picker decodes binary project data without corruption', () => {
    const expected = Uint8Array.from([0, 1, 2, 127, 128, 254, 255]);
    const encoded = Buffer.from(expected).toString('base64');

    assert.deepEqual(new Uint8Array(base64ToArrayBuffer(encoded)), expected);
});

test('Android picker opens Documents/CoCube through the Storage Access Framework', async () => {
    const pluginSource = await readFile(resolve(
        defaultTargetDirectory,
        '../android/app/src/main/java/com/cocuberobot/mb/CoCubeFilePickerPlugin.java'
    ), 'utf8');
    const gpSupportSource = await readFile(resolve(defaultTargetDirectory, 'gpSupport.js'), 'utf8');

    assert.match(pluginSource, /Intent\.ACTION_OPEN_DOCUMENT/);
    assert.match(pluginSource, /primary:Documents\/CoCube/);
    assert.match(pluginSource, /DocumentsContract\.EXTRA_INITIAL_URI/);
    assert.match(gpSupportSource, /window\.CoCubeFilePicker\.openNativeFile\(ext\)/);
});

test('USB serial errors fully reset native and JavaScript connection state', async () => {
    const nativePluginSource = await readFile(resolve(
        defaultTargetDirectory,
        '../android/app/src/main/java/com/cocuberobot/mb/UsbSerialPlugin.java'
    ), 'utf8');
    const javascriptBridgeSource = await readFile(resolve(defaultTargetDirectory, 'capacitorUSBSerial.js'), 'utf8');

    assert.match(nativePluginSource, /onRunError\(Exception e\)[\s\S]*?closeInternal\(\);[\s\S]*?usbSerialDisconnected/);
    assert.match(nativePluginSource, /serialPort\.setDTR\(false\);[\s\S]*?serialPort\.setRTS\(false\);/);
    assert.match(javascriptBridgeSource, /usbSerialError[\s\S]*?this\.connected = false;[\s\S]*?this\.device = null;/);
});

test('USB reconnect waits for the previous transport to finish closing', async () => {
    const events = [];
    let finishDisconnect;
    const originalWindow = globalThis.window;

    class FakeUSBSerial {
        constructor() {
            this.connected = false;
            this.feature_SerialInputBuffers = [];
        }

        async connect() {
            events.push('connect');
            this.connected = true;
        }

        isConnected() {
            return this.connected;
        }
    }

    globalThis.window = { CapacitorUSBSerial: FakeUSBSerial };
    try {
        const serial = new CapacitorCoCubeSerial();
        serial.transport = {
            isConnected: () => true,
            disconnect: () => new Promise((resolve) => {
                events.push('disconnect-start');
                finishDisconnect = () => {
                    events.push('disconnect-finish');
                    resolve();
                };
            })
        };

        const disconnectPromise = serial.disconnect();
        const connectPromise = serial.connect({ transport: 'usb' });
        await new Promise((resolve) => setImmediate(resolve));
        assert.deepEqual(events, ['disconnect-start']);

        finishDisconnect();
        await Promise.all([disconnectPromise, connectPromise]);
        assert.deepEqual(events, ['disconnect-start', 'disconnect-finish', 'connect']);
        assert.equal(serial.isConnected(), true);
    } finally {
        globalThis.window = originalWindow;
    }
});
