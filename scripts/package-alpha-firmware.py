"""Package only reviewed Alpha firmware, preserving the validated data partitions."""
import argparse
import hashlib
import json
import shutil
import subprocess
from pathlib import Path

APP = Path(__file__).resolve().parents[1]
SENSOR = '1.2.1'
ASSETS = '1.0.9'
ASSET_HASHES = {
    'mbcode.bin': 'ac12f978d41cf640226ae4534ac3fbd1916e4c994ae59320fcf0eb31ac4c828e',
    'littlefs.bin': 'e30bc4373c5925788d40d1a41d202879255d408a0a5b643546f2276084fd0477',
}

def digest(data):
    return hashlib.sha256(data).hexdigest()

def package(repo, snapshot, date):
    commit = subprocess.check_output(['git', '-C', str(repo), 'rev-parse', 'HEAD']).decode().strip()
    version = (repo / 'vm/version.h').read_text().split('"')[1]
    assert version == 'v427'
    sensor = repo / '.pio/libdeps/cocube/CoCubeSensor'
    assets = repo / '.pio/libdeps/cocube/CoCube-Assets'
    assert json.loads((sensor / 'library.json').read_text())['version'] == SENSOR
    assert json.loads((assets / 'library.json').read_text())['version'] == ASSETS
    assert not list(sensor.rglob('*.cpp')), 'Private sensor source must not replace the Registry archive'
    image = (repo / 'precompiled/vm_cocube.bin').read_bytes()
    app = (repo / '.pio/build/cocube/firmware.bin').read_bytes()
    assert b'v427\0' in app and app[0] == 0xE9
    assert len(app) <= 0x1D8000, 'Application overlaps mbcode partition'
    assert len(image) == 0x3F0000
    components = []
    for offset, name in [
        (0x1000, 'esp32/bootloader_dio_40m.bin'),
        (0x8000, 'esp32/partitionsMicroBlocks.bin'),
        (0xE000, 'esp32/boot_app0.bin'),
        (0x10000, '.pio/build/cocube/firmware.bin'),
        (0x1E8000, '.pio/libdeps/cocube/CoCube-Assets/firmware/mbcode.bin'),
        (0x210000, '.pio/libdeps/cocube/CoCube-Assets/firmware/littlefs.bin'),
    ]:
        data = (repo / name).read_bytes()
        assert image[offset:offset + len(data)] == data, 'Merged bytes differ: ' + name
        if Path(name).name in ASSET_HASHES:
            assert digest(data) == ASSET_HASHES[Path(name).name], 'Existing Assets must remain unchanged'
        components.append({'offset': offset, 'size': len(data), 'sha256': digest(data), 'source': name})
    for left, right in zip(components, components[1:]):
        assert left['offset'] + left['size'] <= right['offset'], 'Overlapping Flash regions'
    destination = snapshot / 'firmware' / date
    destination.mkdir(parents=True, exist_ok=True)
    (snapshot / 'precompiled').mkdir(exist_ok=True)
    (snapshot / 'precompiled/vm_cocube.bin').write_bytes(image)
    (destination / 'vm_cocube_all.bin').write_bytes(image)
    (destination / 'vm_cocube_app0.bin').write_bytes(app)
    manifest = {
        'date': date, 'vmVersion': 427, 'sourceCommit': commit,
        'upstreamCommit': 'c8e7fb88b2c8d1760fa862e93a59427d71bb7404',
        'platform': 'espressif32@7.1.3', 'arduinoESP32': '2.0.17',
        'sensorVersion': SENSOR, 'assetsVersion': ASSETS,
        'flashOffset': 0, 'allInOneSHA256': digest(image), 'applicationSHA256': digest(app),
        'components': components,
        'validation': 'Official pio cocube build, ESP image validation and byte-for-byte merge/partition checks. No physical Flash validation.',
    }
    for name in ['run_boardie.js', 'run_boardie.wasm']:
        source = repo / 'chromeApp/webapp/boardie' / name
        for target in [snapshot / 'boardie' / name, APP / 'src/boardie' / name]:
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, target)
    manifest['boardie'] = {name: digest((snapshot / 'boardie' / name).read_bytes()) for name in ['run_boardie.js', 'run_boardie.wasm']}
    (destination / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
    info_path = snapshot / 'SOURCE-INFO.json'
    info = json.loads(info_path.read_text())
    info['firmware'] = {'vmVersion': 427, 'sourceCommit': commit, 'manifest': f'firmware/{date}/manifest.json',
                        'allInOneSHA256': digest(image), 'boardieSHA256': manifest['boardie']}
    info['scope'] = 'JS editor and CoCube 2.24; CoCube and Boardie VM 427; GP runtime unchanged'
    info_path.write_text(json.dumps(info, indent=2) + '\n')
    baseline_path = APP / 'test/fixtures/mb3-runtime-baseline.json'
    baseline = json.loads(baseline_path.read_text())
    baseline['boardieSourceCommit'] = commit
    baseline['boardieVersion'] = 'v427'
    for name in manifest['boardie']:
        baseline['files']['boardie/' + name] = manifest['boardie'][name]
    baseline_path.write_text(json.dumps(baseline, indent=2) + '\n')
    files = sorted(str(p.relative_to(snapshot)) for p in snapshot.rglob('*') if p.is_file() and p.name != 'files.txt')
    (snapshot / 'files.txt').write_text('\n'.join(files) + '\n')
    print(json.dumps(manifest, indent=2))

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--build-source', type=Path, required=True)
    parser.add_argument('--snapshot', type=Path, default=APP.parents[1] / 'mb_official/smallvm_mobile-mb3-experiment/chromeApp/mb3-alpha')
    parser.add_argument('--date', default='20261201')
    args = parser.parse_args()
    package(args.build_source, args.snapshot, args.date)
