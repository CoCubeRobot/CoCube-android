import { cp, mkdir, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const wasmFiles = ['gp_wasm.data', 'gp_wasm.js', 'gp_wasm.wasm'];

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(scriptDirectory, '..');
export const defaultSourceWebapp = resolve(
    process.env.SMALLVM_WEBAPP_DIR ?? resolve(appRoot, '../../mb_official/smallvm_mobile/chromeApp/webapp')
);
export const defaultTargetDirectory = resolve(appRoot, 'src');

export async function syncSmallVmAssets({
    sourceWebapp = defaultSourceWebapp,
    targetDirectory = defaultTargetDirectory
} = {}) {
    await mkdir(targetDirectory, { recursive: true });

    for (const fileName of wasmFiles) {
        await cp(resolve(sourceWebapp, fileName), resolve(targetDirectory, fileName));
    }

    const targetBoardie = resolve(targetDirectory, 'boardie');
    await rm(targetBoardie, { recursive: true, force: true });
    await cp(resolve(sourceWebapp, 'boardie'), targetBoardie, { recursive: true });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    await syncSmallVmAssets();
}
