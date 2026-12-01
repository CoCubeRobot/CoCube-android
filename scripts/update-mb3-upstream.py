"""Refresh the isolated JS snapshot without importing GP or firmware binaries."""
import argparse, hashlib, json, re, subprocess
from pathlib import Path

APP = Path(__file__).resolve().parents[1]
SOURCE = APP.parents[1] / 'mb_official/smallvm_mobile-mb3-experiment'

def update(repo, revision):
    def git(*args):
        return subprocess.check_output(['git', '-C', str(repo), *args])
    commit = git('rev-parse', revision).decode().strip()
    target = repo / 'chromeApp/mb3-alpha'
    previous = json.loads((target / 'SOURCE-INFO.json').read_text())
    changed = []
    engine_files = {}
    def write(name, data):
        path = target / name
        if path.is_file() and path.read_bytes() == data:
            return
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        changed.append(name)
    for row in git('ls-tree', '-r', commit, 'chromeApp/webapp', 'translations', 'img').decode().splitlines():
        metadata, path = row.split('\t', 1)
        if not metadata.startswith(('100644 ', '100755 ')):
            continue  # preserve dereferenced runtime/firmware directories
        if path.startswith('chromeApp/webapp/'):
            name = path.removeprefix('chromeApp/webapp/')
            if name in ['microblocks.html', 'gp_mb.html', 'purejs.html']:
                continue
        else:
            name = path
        data = git('show', commit + ':' + path)
        write(name, data)
        if name.startswith(('engine/', 'ui/')):
            engine_files[name] = hashlib.sha256(data).hexdigest()
    html = git('show', commit + ':chromeApp/webapp/microblocks.html').decode()
    # The existing self-hosted experiment did not send upstream startup usage
    # requests. Preserve that behavior rather than adding one during a refresh.
    html = re.sub(r'^\s*MB_editor\.logUsage\(\);\n', '', html, flags=re.MULTILINE)
    html = html.replace("if (location.protocol === 'http:')", "if (location.protocol === 'http:' && !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname))")
    marker = '<!-- Start IDE when page is loaded -->'
    assert marker in html
    html = html.replace(marker, '<script src="cocube-mb3.js"></script>\n\t\t' + marker)
    old = "console.error('Could not open this link:', error);\n\t\t\t\t\t}"
    assert old in html
    html = html.replace(old, old + " finally {\n\t\t\t\t\t\tawait initializeCoCubeMB3();\n\t\t\t\t\t}")
    write('purejs.html', html.encode())
    # Keep old experiment URLs pointing to the integrated editor, not a second IDE.
    write('microblocks.html', b'<!doctype html><meta charset="utf-8"><script>const u=new URL("purejs.html",location.href);u.search=location.search;u.hash=location.hash;location.replace(u.href);</script>\n')
    write('versions', git('show', commit + ':gp/runtime/versions'))
    # Retain custom Module/Sengo2 and all embedded firmware. Update the robot
    # library and matching examples, plus its LED Display dependency.
    for path in ['Libraries/Robots/CoCube.ubl', 'Libraries/LED Display.ubl'] + git('ls-tree', '-r', '--name-only', commit, 'Examples/ by board/CoCube').decode().splitlines():
        write(path, git('show', commit + ':' + path))
    files = sorted(str(p.relative_to(target)) for p in target.rglob('*') if p.is_file() and not p.is_symlink() and p.name != 'files.txt')
    write('files.txt', ('\n'.join(files) + '\n').encode())
    info = {'upstream': previous['upstream'], 'commit': commit, 'branch': 'dev',
            'product': 'MicroBlocks 3.0 Pilot', 'versionFile': git('show', commit + ':gp/runtime/versions').decode(),
            'previousCommit': previous['previousCommit'] if previous['commit'] == commit else previous['commit'], 'syncedAt': '2026-12-01',
            'localChanges': ['localhost HTTP allowed', 'CoCube integration and old purejs URL retained', 'CoCube Module and Sengo2 retained'],
            'engineFiles': engine_files,
            'scope': 'JS editor, UI, images, translations, CoCube 2.24 and six examples; GP/VM binaries unchanged'}
    if previous.get('firmware'):
        info['firmware'] = previous['firmware']
        info['scope'] = 'JS editor and CoCube 2.24; CoCube and Boardie VM 427; GP runtime unchanged'
    write('SOURCE-INFO.json', (json.dumps(info, indent=2) + '\n').encode())
    print(json.dumps({'commit': commit, 'changed': changed}, indent=2))

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--repo', type=Path, default=SOURCE)
    parser.add_argument('--revision', default='c8e7fb88b2c8d1760fa862e93a59427d71bb7404')
    args = parser.parse_args()
    update(args.repo, args.revision)
