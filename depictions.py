"""Build Yu. native and web depictions from metadata only."""
import hashlib, json, os, re, subprocess
from datetime import datetime, timezone, timedelta
from html import escape as esc
from pathlib import Path
from string import Template
from urllib.parse import quote

BASE = 'https://x1y52.github.io/repo/'
GIT = 'https://github.com/x1y52/repo/'
TEMPLATE = Template(Path('detail.html').read_text())


def content(path):
    if path.is_file() and not path.is_symlink():
        return path.read_text(encoding='utf-8-sig').strip()
    return ''


def info(control):
    fields = {}
    for line in control.splitlines():
        if line.startswith((' ', '\t')):
            fields[key] += '\n' + ('' if line.strip() == '.' else line.strip())
        else:
            key, _, value = line.partition(':')
            key = key.lower()
            fields[key] = value.strip()
    return fields


def media(keys, out):
    images = []
    root = Path('screenshots')
    for key in keys:
        folder = root / key
        if folder.is_dir() and not folder.is_symlink():
            images = [(p.stem, p) for p in folder.iterdir()]
        images += [(p.stem[len(key)+1:], p) for p in root.glob('*')
                   if p.stem.startswith(key+'-') and re.fullmatch(r'banner|\d+', p.stem[len(key)+1:], re.I)]
        images = [(label.lower(), p) for label, p in images if p.is_file() and not p.is_symlink()
                  and p.suffix.lower() in ('.png', '.jpg', '.jpeg', '.webp')]
        if images:
            break
    banner, shots = '', []
    paths = {}
    for label, p in sorted(images, key=lambda x: (int(x[0]) if x[0].isdigit() else 999999, x[0])):
        data = p.read_bytes()
        rel = 'media/' + hashlib.sha256(data).hexdigest()[:24] + p.suffix.lower()
        (out / 'media').mkdir(exist_ok=True)
        (out / rel).write_bytes(data)
        paths[BASE + rel] = str(p)
        if label == 'banner':
            banner = BASE + rel
        else:
            shots.append(BASE + rel)
    return banner, shots, paths


def markup(text):
    result = []
    for raw in text.splitlines():
        line = re.sub(r'\*\*([^*]+)\*\*', r'<strong>\1</strong>', esc(raw.strip()))
        if re.match('^#{1,6} ', line):
            result.append('<h3>'+line.lstrip('# ')+'</h3>')
        elif line:
            result.append('<p>'+re.sub(r'^[-*] ', '• ', line)+'</p>')
    return ''.join(result)


def updated(p):
    stamp = subprocess.run(['git','log','-1','--format=%ct','--',str(p)], capture_output=True,text=True).stdout.strip()
    return datetime.fromtimestamp(int(stamp or p.stat().st_mtime),timezone(timedelta(hours=8))).date().isoformat()


def view(kind, **opts):
    return {'class':'Depiction'+kind+'View', **opts}


def depict(p, control, sha, out, catalog):
    f = info(control)
    ident, version, arch = f['package'], f['version'], f['architecture']
    name = f.get('name') or ident
    keys = list(dict.fromkeys(x for x in [ident, p.stem, re.sub(r'\s+', '', name), p.stem.split('_')[0]]
                if re.fullmatch(r'[\w.+-]+', x) and not x.startswith('.')))
    if not keys:
        raise ValueError('Invalid package ID: '+ident)
    custom_name = content(Path('descriptions', ident + '.name.txt')) if ident in keys else ''
    if custom_name:
        name = ' '.join(custom_name.split())
        control = re.sub(r'(?im)^Name:[^\n]*(?:\n[ \t][^\n]*)*\n?', '', control).strip()
        control += '\nName: ' + name
    md = next((t for key in keys if (t := content(Path('descriptions',key+'.md')))), '')
    match = re.search(r'(?im)^(?:兼容系统|支持系统|iOS)[:：][ \t]*(.+)$',md)
    if match:
        md = (md[:match.start()]+md[match.end():]).strip()
    body, _, changes = re.split(r'(?m)^##\s*(更新日志|更新记录|Changelog)[ \t]*$', md, maxsplit=1, flags=re.I) if re.search(r'(?im)^##\s*(更新日志|更新记录|Changelog)[ \t]*$',md) else (md,'','')
    summary = content(Path('descriptions', ident + '.summary.txt')) if ident in keys else ''
    if summary:
        summary = ' '.join(summary.split())
        control = re.sub(r'(?im)^Description:[^\n]*(?:\n[ \t][^\n]*)*\n?', '', control).strip()
        control += '\nDescription: ' + summary
    body = body.strip() or f.get('description') or '暂无详细介绍。'
    changes = changes.strip() or next((t for k in keys if (t := content(Path('changelogs',k+'.md')))), '')
    banner, shots, paths = media(keys, out)
    size = p.stat().st_size
    date = updated(p)
    rows = [('版本', version),
            ('大小',f'{size/1048576:.2f} MB' if size>=1048576 else f'{size/1024:.1f} KB')]
    views = []
    if shots:
        views.append(view('Screenshots',itemSize='{156, 338}',itemCornerRadius=13,
            screenshots=[{'url':u,'accessibilityText':f'{name} 截图 {n}'} for n,u in enumerate(shots,1)]))
    views += [view('Header',title='插件介绍'),view('Markdown',markdown=body),view('Header',title='插件信息')]
    views += [view('TableText',title=k,text=v) for k,v in rows]
    tabs = [view('Stack',tabname='详情',views=views)]
    if changes:
        tabs.append(view('Stack',tabname='更新日志',views=[view('Markdown',markdown=changes)]))
    native = view('Tab',tabs=tabs,minVersion='0.1')
    if banner:
        native['headerImage'] = banner
    payload = json.dumps(native,ensure_ascii=False,indent=2)
    base = 'depictions/'+sha[:18]+'-'+hashlib.sha256(payload.encode()).hexdigest()[:12]
    folder = out / base
    folder.mkdir(parents=True,exist_ok=True)
    (folder/'sileo.json').write_text(payload)
    gallery = ''.join(f'<a href="{url}"><img alt="截图 {n}" src="{url}"></a>' for n,url in enumerate(shots,1))
    page = TEMPLATE.substitute(name=esc(name),
        banner=f'<img class="banner" src="{banner}" alt="">' if banner else '',
        gallery=f'<section class="photos" aria-label="插件截图">{gallery}</section>' if shots else '',
        body=markup(body),rows=''.join(f'<div><dt>{k}</dt><dd>{esc(v)}</dd></div>' for k,v in rows),
        changes='<h2>更新日志</h2>'+markup(changes) if changes else '')
    (folder/'index.html').write_text(page)
    catalog.append(dict(id=ident, name=name, version=version, arch=arch, size=size, path=str(p),
        summary=(summary or f.get('description','')).split('\n')[0], body=body, changes=changes,
        shots=[dict(url=u, path=paths[u]) for u in shots],
        banner=dict(url=banner, path=paths[banner]) if banner else None))
    control = re.sub(r'(?im)^(?:SileoDepiction|Depiction):[^\n]*(?:\n[ \t][^\n]*)*\n?', '', control).strip()
    return f'{control}\nSileoDepiction: {BASE}{base}/sileo.json\nDepiction: {BASE}{base}/index.html'


def listing(catalog):
    links = []
    for date,name,version,arch,base,ident in sorted(catalog, reverse=True):
        links.append(f'<a href="{base}/index.html"><span>{esc(name)}<br><small>{esc(version)}</small></span><span aria-hidden="true">›</span></a>')
    return '<section class="catalog"><h2>插件列表</h2>'+(''.join(links) or '<small>暂未发布插件</small>')+'</section>'
