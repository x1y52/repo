import os, subprocess, shutil, gzip, bz2, hashlib, html, re
from email.utils import formatdate
from pathlib import Path

name = os.environ['REPO_NAME'].strip()
assert name and len(name.splitlines()) == 1
out = Path('_site')
(out / 'debs').mkdir(parents=True)
from depictions import depict
import json
catalog = []
records = []
arches = {'iphoneos-arm', 'iphoneos-arm64', 'iphoneos-arm64e'}
files = list(Path('.').glob('*.deb')) + list(Path('debs').glob('*.deb'))
for p in sorted(files):
    if p.is_symlink() or not p.is_file():
        raise ValueError(str(p))
    print('Indexing:', p)
    control = subprocess.check_output(['dpkg-deb', '-f', str(p.resolve())], text=True).strip()
    control = re.sub(r'(?im)^(Filename|Size|MD5sum|SHA1|SHA256|SHA512):[^\n]*\n?', '', control).strip()
    arch = re.search(r'(?im)^Architecture:\s*(\S+)', control).group(1)
    if arch != 'all':
        arches.add(arch)
    data = p.read_bytes()
    sha = hashlib.sha256(data).hexdigest()
    dst = 'debs/' + sha + '.deb'
    if (out / dst).exists():
        continue
    control = depict(p, control, sha, out, catalog)
    shutil.copyfile(p, out / dst)
    records.append(f'{control}\nFilename: {dst}\nSize: {len(data)}\nMD5sum: {hashlib.md5(data).hexdigest()}\nSHA256: {sha}\n\n')

raw = ''.join(records).encode()
indexes = {'Packages': raw, 'Packages.gz': gzip.compress(raw, mtime=0), 'Packages.bz2': bz2.compress(raw)}
release = [f'Origin: {name}', f'Label: {name}', 'Suite: stable', 'Codename: stable', 'Version: 1.0',
           'Architectures: ' + ' '.join(sorted(arches)), 'Components: main', f'Description: {name}',
           'Date: ' + formatdate(usegmt=True)]
for filename, contents in indexes.items():
    (out / filename).write_bytes(contents)
for label, digest in [('MD5Sum', hashlib.md5), ('SHA256', hashlib.sha256)]:
    release.append(label + ':')
    for filename, contents in indexes.items():
        release.append(f' {digest(contents).hexdigest()} {len(contents)} {filename}')
(out / 'Release').write_text('\n'.join(release) + '\n')
for icon in ['CydiaIcon.png', 'CydiaIcon@2x.png', 'CydiaIcon@3x.png']:
    if Path(icon).is_file() and not Path(icon).is_symlink():
        shutil.copyfile(icon, out / icon)
title = html.escape(name)
page = Path('home.html').read_text().replace('{{name}}', title).replace('{{count}}', str(len(records)))
(out / 'index.html').write_text(page)
shutil.copytree('ocean', out / 'ocean')
shutil.copytree('admin', out / 'admin')
head = subprocess.check_output(['git','rev-parse','HEAD'], text=True).strip()
(out / 'admin/catalog.json').write_text(json.dumps(dict(head=head, items=catalog), ensure_ascii=False))
print('Published package records:', len(records))
