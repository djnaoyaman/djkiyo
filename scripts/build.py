"""Build the source-attributed static collection. No network or dependencies required."""
from pathlib import Path
from collections import Counter
import json
import html
import hashlib
import re
from datetime import date, datetime, timezone
from email.utils import format_datetime
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / 'docs'
CONFIG = json.loads((ROOT / 'launch-config.json').read_text())
# The collection edition merges catalog patches and per-edition metadata at runtime.
# Publish that same catalog, leaving the source-only importer available for archival builds.
if CONFIG.get('renderer') == 'catalog':
    import runpy
    runpy.run_path(str(ROOT / 'scripts/publish.py'), run_name='__main__')
    raise SystemExit(0)

from image_metadata import image_record, add_verified_metadata
RIGHTS = json.loads((ROOT / 'image-rights.json').read_text())
COLLECTION = RIGHTS['collection']['name']
ORIGIN = CONFIG['site_url'].rstrip('/')
BASE = urlsplit(CONFIG['site_url']).path.rstrip('/') + '/'
UPDATED = CONFIG['updated_date']
base_mixes = json.loads((ROOT / 'content/mixes.json').read_text())
mixes = list(base_mixes)
artwork_hires_raw = (DIST / 'artwork-hires.js').read_text().strip()
assert artwork_hires_raw.startswith('window.KIYO_ARTWORK=') and artwork_hires_raw.endswith(';')
artwork_hires = json.loads(artwork_hires_raw[len('window.KIYO_ARTWORK='):-1])
mix_by_id = {m['id']: m for m in mixes}
# Source-photo corners to frontal geometry. This changes rendering, not jacket pixels or type.
artwork_fronts = json.loads((ROOT / 'content/artwork-fronts.json').read_text())
def front_matrix(corners):
    rows = []
    for (x, y), (u, v) in zip(corners, [(0,0),(1000,0),(1000,1000),(0,1000)]):
        rows.extend([[x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v]])
    for i in range(8):
        k = max(range(i,8),key=lambda j:abs(rows[j][i]))
        rows[i],rows[k] = rows[k],rows[i]
        factor=rows[i][i]
        assert abs(factor)>1e-10, 'Invalid artwork quadrilateral'
        rows[i]=[v/factor for v in rows[i]]
        for j in range(8):
            if j!=i:
                factor=rows[j][i]
                rows[j]=[a-factor*b for a,b in zip(rows[j],rows[i])]
    a,b,c,d,e,f,g,h=[r[-1] for r in rows]
    for (x,y),(u,v) in zip(corners,[(0,0),(1000,0),(1000,1000),(0,1000)]):
        denom=g*x+h*y+1
        assert denom>0 and abs((a*x+b*y+c)/denom-u)<1e-6 and abs((d*x+e*y+f)/denom-v)<1e-6
    return ','.join(f'{v:.12f}' for v in (a,d,0,g,b,e,0,h,0,0,1,0,c,f,0,1))
for mix_id, front in artwork_fronts.items():
    assert front['asset'] == artwork_hires.get(mix_id,{}).get('cover',mix_by_id[mix_id].get('cover')), mix_id
    w,h=front['sourceSize']
    assert len(front['corners'])==4 and all(0<=x<w and 0<=y<h for x,y in front['corners']),mix_id
    front['transform']=front_matrix(front['corners'])

for name, image in artwork_hires.items():
    mix = mix_by_id[name]
    assert image['kind'] in {'original','detail','reconstruction'}
    assert image['previous'] == mix['cover']
    for key in ['cover','previous','referencePhoto','preview']:
        if image.get(key):
            assert image[key].startswith('/assets/') and '..' not in image[key]
            assert (DIST / image[key].lstrip('/')).is_file(), image[key]
    assert image['width'] > 0 and image['height'] > 0
    assert image['sourceUrl'].startswith('https://') and image['sourceName'] and image.get('edition')
    assert image['kind'] != 'reconstruction' or image.get('referencePhoto')
editions = json.loads((DIST / 'cassette-editions.json').read_text())
for mix_id, edition in editions.items():
    work = edition.get('work')
    if work:
        assert work['id'] == mix_id and work['recordType'] == 'mix', mix_id
        assert work.get('catalogVariantOf') in {m['id'] for m in base_mixes}, mix_id
        assert not any(m['id'] == mix_id for m in mixes), mix_id
        assert work.get('sourceAlbumLabel') is None and work['sourceRowCount'] == 0, mix_id
        mixes.append(work)
    assert any(m['id'] == mix_id and m['recordType'] == 'mix' for m in mixes), mix_id
    assert edition['format'] == 'Cassette' and re.fullmatch(r'https://www\.discogs\.com/release/\d+(?:-[^/]+)?',edition['source']), mix_id
    assert set(edition['sideCounts']) == {'A', 'B'} and all(n > 0 for n in edition['sideCounts'].values()), mix_id
    assert Counter(t['side'] for t in edition['tracks']) == edition['sideCounts'], mix_id
    for side,n in edition['sideCounts'].items():
        assert [t['number'] for t in edition['tracks'] if t['side'] == side] == list(range(1,n+1)), mix_id
    assert all(t['artist'].strip() and t['title'].strip() for t in edition['tracks']), mix_id
collection_editions = json.loads((DIST / 'collection-editions.json').read_text())
for mix_id, edition in collection_editions.items():
    work = edition.get('work')
    if work:
        assert work['id'] == mix_id and work['recordType'] == 'mix', mix_id
        assert not any(m['id'] == mix_id for m in mixes), mix_id
        assert work['sourceAlbumLabel'] is None and work['sourceRowCount'] == 0, mix_id
        mixes.append(work)
    assert any(m['id'] == mix_id and m['recordType'] == 'mix' for m in mixes), mix_id
    assert mix_id not in editions, mix_id
    ts = edition['tracks']
    assert [t['number'] for t in ts] == list(range(1, edition['entryCount'] + 1)), mix_id
    assert all(t['artist'].strip() and t['title'].strip() and (t.get('duration') is None if edition.get('orderBasis') == 'label_cd' else bool(re.fullmatch(r'\d+:[0-5]\d',t['duration']))) for t in ts), mix_id
    public_track_keys = {'number','title','artist','duration','entryNote','providedArtist','providedTitle','comparisonUrl','creditUrl'}
    if edition.get('orderBasis') == 'label_cd':
        public_track_keys.add('disc')
        assert all(type(t['disc']) is int and t['disc'] >= 1 for t in ts), mix_id
        discs = [t['disc'] for t in ts]
        assert discs == sorted(discs) and list(dict.fromkeys(discs)) == list(range(1, max(discs) + 1)), mix_id

    assert all(set(t) <= public_track_keys for t in ts), 'Only public editorial metadata may appear in the published tracks'
static_release = {
    mix_id: edition['release'] for mix_id, edition in collection_editions.items()
    if edition.get('release', {}).get('synopsis')
}
def static_mix(mix):
    release = static_release.get(mix['id'])
    if not release:
        return mix
    return {**mix, **release, 'sources': [*mix['sources'], *release.get('sources', [])]}

shell = (ROOT / 'src/shell.html').read_text().replace('{{APP_BASE}}', BASE)
security_meta = '\n'.join(line.strip() for line in shell.splitlines()
                          if 'http-equiv="Content-Security-Policy"' in line or 'name="referrer"' in line)
esc = lambda value: html.escape(str(value or ''), quote=True)

release_dates = json.loads((ROOT / 'content/release-dates.json').read_text())
assert set(release_dates) <= {m['id'] for m in mixes}, 'Unknown ID in release dates'
for record in release_dates.values():
    value = record.get('date')
    if value is None:
        assert isinstance(record.get('year'), int) and 1900 <= record['year'] <= 2100, record
    else:
        assert re.fullmatch(r'\d{4}-\d{2}(?:-\d{2})?', value), value
        date.fromisoformat(value if len(value) == 10 else value + '-01')
    assert urlsplit(record['source']).scheme == 'https' and record['edition']

release_date_notes = json.loads((ROOT / 'content/release-date-notes.json').read_text())
assert set(release_date_notes) <= {m['id'] for m in mixes}, 'Unknown ID in unresolved release dates'

def release_date(mix):
    return release_dates.get(mix['id'], {}).get('date', '')

def release_key(mix):
    year = release_dates.get(mix['id'], {}).get('year', mix.get('releaseYear'))
    return release_date(mix) or (str(year) if isinstance(year, int) else '')

def release_time(mix):
    value = release_key(mix)
    return '<time datetime="' + esc(value) + '">' + esc(value.replace('-', '.')) + '</time>' if value else '<span>発売時期未確認</span>'

by_release = sorted(mixes, key=release_key, reverse=True)


ids = [m['id'] for m in mixes]
assert len(ids) == len(set(ids)), 'Duplicate page identifiers'
source_mixes = [m for m in mixes if m.get('sourceAlbumLabel')]
source_rows = [r for m in source_mixes for r in m['sourceRows']]
if source_mixes:
    assert len(source_mixes) == 192, 'Source album coverage must remain 192/192'
    assert len(set(m['sourceAlbumLabel'] for m in source_mixes)) == 192
    assert sorted(source_rows) == list(range(1, 3863)), 'Every source row must appear exactly once'
    for m in source_mixes:
        mapped = [t['sourceRow'] for t in m['tracks'] + m.get('recordings', [])]
        assert sorted(mapped) == sorted(m['sourceRows']), f"Unmapped source rows: {m['id']}"
for m in mixes:
    anchors = [str(t.get('side') or 'list') + '-' + str(t['number']) for t in m['tracks']]
    assert len(anchors) == len(set(anchors)), f"Duplicate track anchor: {m['id']}"
    if m.get('cover'):
        assert (DIST / m['cover'].lstrip('/')).is_file(), f"Missing artwork: {m['cover']}"

stats = {
    'catalogPages': len(base_mixes),
    'sourceAlbums': len(source_mixes),
    'sourceRows': len(source_rows),
    'relatedWorks': sum(m.get('recordType') == 'related' for m in base_mixes),
    'trackEntries': sum(len(m['tracks']) for m in base_mixes),
    'recordingFiles': sum(len(m.get('recordings', [])) for m in base_mixes),
    'artworkPages': sum(bool(m.get('cover')) for m in base_mixes),
}
json_options = {'ensure_ascii': False, 'separators': (',', ':')}
# Acquisition paths stay in the source catalog, outside the public data bundle.
public_mixes = [{key: value for key, value in mix.items() if key != 'localImagePath'} for mix in base_mixes]
(DIST / 'data.js').write_text('window.KIYO_DATA=' + json.dumps(public_mixes, **json_options) + ';\nwindow.KIYO_STATS=' + json.dumps(stats, **json_options) + ';\n')
(DIST / 'artwork-fronts.js').write_text('window.KIYO_ARTWORK_FRONTS=' + json.dumps(artwork_fronts, **json_options) + ';\n')
shell = shell.replace('<script src="/app.js" defer></script>', '<script src="/artwork-fronts.js" defer></script>\n<script src="/app.js" defer></script>')
(DIST / 'release-dates.js').write_text('window.KIYO_RELEASE_DATES=' + json.dumps(release_dates, **json_options) + ';\nwindow.KIYO_RELEASE_DATE_NOTES=' + json.dumps(release_date_notes, **json_options) + ';\n')
shell = shell.replace('<script src="/app.js" defer></script>', '<script src="/release-dates.js" defer></script>\n<script src="/app.js" defer></script>')
assert '/release-dates.js' in shell

# Revision-specific asset URLs prevent an old stylesheet/script from mixing with a new page.
for asset in ('data.js', 'artwork-hires.js', 'artwork-fronts.js', 'release-dates.js', 'app.js', 'gallery.js', 'styles.css', 'gallery.css', 'analytics.js'):
    revision = hashlib.sha256((DIST / asset).read_bytes()).hexdigest()[:12]
    shell = shell.replace('/' + asset + '"', '/' + asset + '?v=' + revision + '"')

routes = {
    '': ('DJ KIYO MIXTAPE ARCHIVE — DJ Naoyaman', '選曲の向こう側まで、聴く。DJ NaoyamanによるDJ KIYOのミックス専門アーカイブ。'),
    'archive': ('作品一覧 — DJ KIYO MIXTAPE ARCHIVE', f"DJ Naoyamanの所蔵リストに基づく{len(mixes)}件の作品情報、トラックリスト、音源記録。"),
    'series': ('シリーズ一覧 — DJ KIYO MIXTAPE ARCHIVE', 'NEO COMFORT、MADNESS、TRADEMARKSOUNDほか、シリーズからDJ KIYOのミックスを探す。'),
    'tracks': ('収録曲索引 — DJ KIYO MIXTAPE ARCHIVE', 'アーティスト名と曲名から、その曲を収録した作品とWhoSampledへ。'),
    'about': ('このアーカイブについて — DJ KIYO MIXTAPE ARCHIVE', 'DJ Naoyamanによる非公式DJ KIYOミックス専門アーカイブ。所蔵リスト、編集方針と出典。'),
}
lookup = {}
for mix in map(static_mix, mixes):
    path = 'mixes/' + mix['id']
    edition_suffix = '（カセット版）' if mix.get('catalogVariantOf') else ''
    routes[path] = (mix['title'] + edition_suffix + ' — DJ KIYO MIXTAPE ARCHIVE', mix['synopsis'])
    lookup[path] = mix

for path, (title, description) in routes.items():
    page = shell.replace('<title>DJ KIYO MIXTAPE ARCHIVE — DJ Naoyaman</title>', '<title>' + esc(title) + '</title>')
    start = page.index('<meta name="description"')
    end = page.index('>', start) + 1
    page = page[:start] + '<meta name="description" content="' + esc(description) + '">' + page[end:]
    canonical = ORIGIN + '/' + (path + '/' if path else '')
    mix = lookup.get(path)
    og_key = mix['slug'] if mix else path or 'home'
    og_image = ORIGIN + '/assets/og/' + og_key + '.jpg'
    assert (DIST / 'assets/og' / (og_key + '.jpg')).is_file(), 'Missing social card: ' + og_key
    meta = {
        'og:type': 'website', 'og:title': title, 'og:description': description,
        'og:url': canonical, 'og:locale': 'ja_JP', 'og:image': og_image,
        'og:image:secure_url': og_image, 'og:image:type': 'image/jpeg',
        'og:image:width': '1200', 'og:image:height': '630',
        'og:image:alt': (mix['title'] + ' — 作品アーカイブ') if mix else 'DJ KIYO MIXTAPE ARCHIVE — DJ Naoyaman',
    }
    head = '<link rel="canonical" href="' + canonical + '">\n'
    head += ''.join('<meta property="' + key + '" content="' + esc(value) + '">\n' for key, value in meta.items())
    head += ''.join('<meta name="twitter:' + key + '" content="' + esc(value) + '">\n' for key, value in {
        'card':'summary_large_image', 'title':title, 'description':description,
        'image':og_image, 'image:alt':meta['og:image:alt'],
    }.items())
    webpage = {'@type': 'WebPage' if mix else 'CollectionPage', '@id': canonical + '#webpage',
        'url': canonical, 'name': title, 'description': description, 'inLanguage': 'ja',
        'dateModified': UPDATED, 'isPartOf': {'@id': ORIGIN + '/#website'},
        'primaryImageOfPage': {'@type':'ImageObject','url':og_image,'width':1200,'height':630}}
    add_verified_metadata(webpage['primaryImageOfPage'], image_record('/assets/og/'+og_key+'.jpg','self_made_ogp',overrides=RIGHTS['images']))
    graph = [
        {'@type':'WebSite','@id':ORIGIN+'/#website','url':ORIGIN+'/',
         'name':'DJ KIYO MIXTAPE ARCHIVE','inLanguage':'ja',
         'description':'DJ Naoyamanによる非公式DJ KIYOミックス専門アーカイブ。',
         'creator':{'@type':'Person','name':'DJ Naoyaman','url':CONFIG['parent_url']}},
        webpage,
    ]
    if mix:
        work = {'@type':'CreativeWork' if mix.get('recordType') == 'related' else 'MusicPlaylist',
            '@id':canonical+'#work','name':mix['title'],'url':canonical,'description':mix['synopsis']+'　所蔵　'+COLLECTION}
        if mix.get('cover') and not mix.get('artworkReferenceOnly'):
            render_image = artwork_hires.get(mix['id'])
            # A reconstruction is not an archival image in structured discovery.
            work['image'] = ORIGIN + (render_image['cover'] if render_image and render_image['kind'] != 'reconstruction' else mix['cover'])
        # Catalog dates and source rows are not asserted as release dates or track counts.
        if release_date(mix):
            work['datePublished'] = release_date(mix)
        graph.append(work)
        webpage['mainEntity'] = {'@id':canonical+'#work'}
    elif path in ('', 'archive'):
        visible_mixes = by_release
        webpage['mainEntity'] = {'@type':'ItemList','numberOfItems':len(visible_mixes),'itemListElement':[
            {'@type':'ListItem','position':i+1,'name':m['title'],'url':ORIGIN+'/mixes/'+m['id']+'/'}
            for i,m in enumerate(visible_mixes)]}
    head += '<script type="application/ld+json">' + json.dumps({'@context':'https://schema.org','@graph':graph}, **json_options).replace('</','<\\/') + '</script>\n'
    if mix:
        breadcrumbs = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'ホーム', 'item': ORIGIN + '/'},
            {'@type': 'ListItem', 'position': 2, 'name': '作品一覧', 'item': ORIGIN + '/archive/'},
            {'@type': 'ListItem', 'position': 3, 'name': mix['title'], 'item': canonical},
        ]}
        head += '<script type="application/ld+json">' + json.dumps(breadcrumbs, **json_options).replace('</', '<\\/') + '</script>\n'
        fallback = '<main class="wrap static-fallback"><nav><a href="/archive/">作品一覧</a> › ' + esc(mix['title']) + '</nav><h1>' + esc(mix['title']) + '</h1><p>' + esc(mix['synopsis']) + '</p>'
        fallback += '<p>' + release_time(mix)
        if mix['id'] in release_dates:
            info = release_dates[mix['id']]
            fallback += ' ' + esc(info['edition']) + ' <a href="' + esc(info['source']) + '">出典</a>'
        if mix['id'] in release_date_notes:
            note = release_date_notes[mix['id']]
            fallback += ' ' + esc(note['text']) + ''.join(' <a href="' + esc(url) + '">' + esc(label) + '</a>' for label, url in note['sources'].items())
        fallback += '</p>'
        variant = next((m for m in mixes if m['id'] == mix.get('catalogVariantOf') or m.get('catalogVariantOf') == mix['id']), None)
        if variant:
            kind = 'テープ版' if 'Cassette' in variant.get('formats', []) else 'CD版'
            fallback += '<p><a href="/mixes/' + esc(variant['id']) + '/">' + kind + 'のページを見る</a></p>'
        fallback += '<h2>基本情報</h2><p>所蔵　'+esc(COLLECTION)+'</p><p>' + esc(mix['yearDisplay']) + ('（所蔵リストの登録年）' if mix.get('yearBasis') == 'catalog' else '') + ' ／ ' + esc(' / '.join(mix.get('formats', [])) or 'フォーマット未確認') + '</p>'
        hi = artwork_hires.get(mix['id'])
        cover = hi['cover'] if hi else mix.get('cover')
        if cover:
            status = {'detail':'実物写真のジャケット部分','original':'高解像度の掲載画像'}.get(hi['kind'],'') if hi else ''
            alt=esc(mix['title'] + ('の' + hi['edition'] if hi and hi.get('showEdition') else 'のジャケット参考画像' if hi and hi['kind'] == 'reconstruction' else 'のジャケット'))
            fr=artwork_fronts.get(mix['id'])
            if fr:
                w,h=fr['sourceSize']
                picture=f'<svg class="front-on" role="img" aria-label="{alt}（正面補正）" width="1000" height="1000" viewBox="0 0 1000 1000"><foreignObject width="1000" height="1000"><img src="{esc(cover)}" alt="" width="{w}" height="{h}" style="width:{w}px;height:{h}px;transform:matrix3d({fr["transform"]})"></foreignObject></svg>'
            else:
                tape_attr = ' data-tape-jacket' if (hi and hi.get('artworkFormat') == 'Cassette') or ('Cassette' in mix.get('formats', []) and 'CD' not in mix.get('formats', [])) else ''
                picture=f'<img{tape_attr} src="{esc(cover)}" alt="{alt}" loading="lazy">'
            fallback += '<figure class="artwork-fallback"><div class="artwork-photo">'+picture+'</div><figcaption>'
            if hi and hi.get('showEdition'):
                fallback += '<strong>' + esc(hi['edition']) + '</strong>　'
            if status:
                fallback += '<strong>' + esc(status) + '</strong>　'
            fallback += '<a href="' + esc(cover) + '">画像を原寸で開く</a>'
            if mix.get('artworkReferenceOnly'):
                fallback += '　<a href="' + esc(mix['imageSourceUrl']) + '">版の資料（Discogs）</a>'
            if hi:
                original = hi.get('referencePhoto') or hi['previous']
                fallback += '　<a href="' + esc(original) + '">' + ('元の写真を見る' if hi.get('referencePhoto') else '従来の画像を見る') + '</a>　<a href="' + esc(hi['sourceUrl']) + '">' + ('版の資料' if hi.get('showEdition') else '画像出典') + '</a>'
            fallback += '</figcaption></figure>'
        edition = editions.get(mix['id'])
        owned = collection_editions.get(mix['id'])
        if owned and owned.get('orderBasis') == 'label_cd':
            fallback += '<h2>トラックリスト</h2><p><a href="' + esc(owned['formatSource']) + '">' + esc(owned['formatLabel']) + '</a> ／ ' + esc(owned['tracklistNote']) + '</p>'
            for disc in dict.fromkeys(t['disc'] for t in owned['tracks']):
                fallback += '<h3>CD ' + str(disc) + '</h3><ol>' + ''.join('<li>' + esc(t['artist']) + ' — ' + esc(t['title']) + '</li>' for t in owned['tracks'] if t['disc'] == disc) + '</ol>'
        elif owned:
            fallback += '<h2>トラックリスト</h2><p>所蔵データの' + str(owned['entryCount']) + '項目を掲載。' + ('提供表の上からの掲載順です。' if owned.get('orderBasis') == 'listed' else 'DJ Naoyamanのライブラリ曲順です。') + '盤面の公式トラック番号・曲順と同一とは確認していません。</p>'
            if mix['id'] in static_release and owned.get('tracklistNote'):
                fallback += '<p>' + esc(owned['tracklistNote']) + '</p>'
            if owned.get('formatLabel'):
                fallback += '<p>製品情報：<a href="' + esc(owned['formatSource']) + '">' + esc(owned['formatLabel']) + '</a></p>'
            fallback += '<ol>' + ''.join('<li>' + esc(t['artist']) + ' — ' + esc(t['title']) + ' (' + esc(t['duration']) + ')</li>' for t in owned['tracks']) + '</ol>'
        elif edition:
            fallback += '<h2>トラックリスト' + (' ★' if edition.get('verificationStatus') != 'source-disagreement' else '') + '</h2><p><a href="' + esc(edition['source']) + '">Discogs — 掲載カセット版の収録曲</a></p>'
            if edition.get('comparisonNote'):
                fallback += '<p>' + esc(edition['comparisonNote']) + ' <a href="' + esc(edition['comparisonSource']) + '">Royal Collectiveの掲載曲</a></p>'
            for side in edition['sideCounts']:
                fallback += '<h3>SIDE ' + esc(side) + '</h3><ol>' + ''.join('<li>' + esc(t['artist']) + ' — ' + esc(t['title']) + '</li>' for t in edition['tracks'] if t['side'] == side) + '</ol>'
            back = edition.get('backArtwork')
            if back:
                assert back['src'].startswith('/assets/catalog/') and (DIST / back['src'].lstrip('/')).is_file()
                display_back = back.get('largeSrc', back['src'])
                if display_back != back['src']:
                    assert display_back.startswith('/assets/artwork-hires/') and (DIST / display_back.lstrip('/')).is_file()
                fallback += '<figure class="cassette-back"><a href="' + esc(display_back) + '"><img src="' + esc(display_back) + '" width="' + str(back.get('largeWidth', back['width'])) + '" height="' + str(back.get('largeHeight', back['height'])) + '" alt="' + esc(back['alt']) + '" loading="lazy"></a><figcaption>' + esc(back['caption']) + (('　<a href="' + esc(back['src']) + '">元写真を見る</a>') if display_back != back['src'] else '') + '</figcaption></figure>'
        elif mix['tracks']:
            fallback += '<h2>トラックリスト' + (' ★' if mix.get('tracklistComplete') is True else '') + '</h2><ol>' + ''.join('<li>' + esc(t['artist']) + ' — ' + esc(t['title']) + '</li>' for t in mix['tracks']) + '</ol>'
        if mix.get('recordings'):
            fallback += '<h2>音源記録</h2><ul>' + ''.join('<li>' + esc(t['title']) + '</li>' for t in mix['recordings']) + '</ul>'
        if mix.get('sourceAlbumLabel'):
            fallback += '<h2>出典</h2><p>所蔵リスト ／ 元のアルバム名 ' + esc(mix['sourceAlbumLabel']) + '</p>'
        fallback += '<p><a href="/archive/">作品一覧へ戻る</a></p></main>'
    else:
        fallback = '<main class="wrap static-fallback"><h1>' + esc(title.split(' — ')[0]) + '</h1><p>' + esc(description) + '</p><ul>' + ''.join('<li><a href="/mixes/' + m['id'] + '/">' + esc(m['title']) + '</a>' + (' ' + release_time(m)) + '</li>' for m in (visible_mixes if path in ('', 'archive') else mixes)) + '</ul></main>'
        if path == 'about':
            fallback = fallback.replace('</main>', '<section id="keep-this-archive"><h2>このアーカイブを手元に</h2><p>ブラウザのブックマークに保存すると、気になった作品へいつでも戻れます。スマートフォンでは、共有メニューやブラウザのメニューに「ホーム画面に追加」が表示される場合、その項目からアイコンを追加できます。</p></section></main>')
    fallback = fallback.replace('</main>', '<p><a href="' + esc(CONFIG['parent_url']) + '">DJ Naoyaman / MINA</a></p></main>')
    page = page.replace('</head>', head + '</head>')
    page = page.replace('<noscript>作品一覧の表示にはJavaScriptを有効にしてください。</noscript>', '<noscript><style>#app{display:none}</style>' + fallback + '</noscript>')
    page = re.sub(r'((?:href|src)=")/(?!/)', lambda m: m.group(1) + BASE, page)
    target = DIST / path
    target.mkdir(parents=True, exist_ok=True)
    (target / 'index.html').write_text(page)

(DIST / '404.html').write_text('''<!doctype html><html lang="ja"><head><meta charset="utf-8">''' + security_meta + '''<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,follow"><title>ページが見つかりません — DJ KIYO MIXTAPE ARCHIVE</title><meta name="description" content="作品一覧やMINAへお戻りいただけます。"><link rel="icon" href="''' + BASE + '''assets/brand/favicon.svg" type="image/svg+xml"><link rel="mask-icon" href="''' + BASE + '''assets/brand/safari-pinned-tab.svg" color="#080808"><link rel="apple-touch-icon" href="''' + BASE + '''assets/brand/apple-touch-icon.png"><link rel="stylesheet" href="''' + BASE + '''styles.css"><link rel="canonical" href="''' + ORIGIN + '''/404.html"><script async src="https://www.googletagmanager.com/gtag/js?id=G-PT03XG7KQR" data-mina-ga></script><script src="''' + BASE + '''analytics.js" data-mina-not-found defer></script></head><body><main id="main" class="wrap error-page"><a href="''' + BASE + '''"><img src="''' + BASE + '''assets/brand/kiyo-horizontal-black-transparent.svg" width="280" height="66" alt="DJ KIYO MIXTAPE ARCHIVE"></a><h1>PAGE NOT FOUND</h1><p>お探しのページは見つかりませんでした。作品一覧からもう一度お探しください。</p><p><a class="button" href="''' + BASE + '''archive/">作品一覧へ</a> <a class="button secondary" href="''' + CONFIG['parent_url'] + '''">MINAへ</a></p></main></body></html>''')
(DIST / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ''.join('<url><loc>' + ORIGIN + '/' + (path + '/' if path else '') + '</loc><lastmod>' + UPDATED + '</lastmod></url>' for path in routes) + '</urlset>\n')
(DIST / '.nojekyll').write_text('')
(DIST / 'robots.txt').write_text('User-agent: *\nAllow: ' + BASE + '\n\nSitemap: ' + ORIGIN + '/sitemap.xml\n')
rss = ET.Element('rss', {'version':'2.0'})
channel = ET.SubElement(rss,'channel')
for key,value in {'title':'DJ KIYO MIXTAPE ARCHIVE','link':ORIGIN+'/',
        'description':'DJ NaoyamanによるDJ KIYOの作品アーカイブ。作品の発売速報ではなく、掲載ページの一覧です。',
        'language':'ja','lastBuildDate':format_datetime(datetime.now(timezone.utc))}.items():
    ET.SubElement(channel,key).text = value
for m in mixes:
    item = ET.SubElement(channel,'item')
    for key,value in {'title':m['title'],'link':ORIGIN+'/mixes/'+m['id']+'/',
            'guid':ORIGIN+'/mixes/'+m['id']+'/', 'description':m['synopsis']}.items():
        ET.SubElement(item,key).text = value
ET.indent(rss)
(DIST / 'feed.xml').write_bytes(ET.tostring(rss,encoding='utf-8',xml_declaration=True))
llms = '# DJ KIYO MIXTAPE ARCHIVE\n\n> DJ Naoyamanによる非公式DJ KIYOミックス専門アーカイブ。\n\n'
llms += f"{len(mixes)}件の掲載記録。ミックス{len(mixes)-stats['relatedWorks']}件、関連作品{stats['relatedWorks']}件。所蔵リストの全{stats['sourceRows']:,}行を記録として扱い、楽曲数とは区別しています。\n\n"
llms += '## 主なページ\n\n' + '\n'.join('- ['+title.split(' — ')[0]+']('+ORIGIN+'/'+(path+'/' if path else '')+')' for path,(title,_) in routes.items() if path not in lookup) + '\n\n'
llms += '## 編集上の注意\n\n- 所蔵記録の年と、確認された発売年は区別します。\n- トラックリスト、全編音源の記録、関連作品は区別します。\n- WhoSampledの検索リンクはサンプリング関係を証明するものではありません。\n- ジャケットの出典と確認した版を各作品ページに掲載しています。\n- このサイトは音源の配信・ダウンロードを提供しません。\n- 記述の出典は各作品ページとAboutを確認してください。\n\n'
llms += '## 機械可読情報\n\n- [全作品案内]('+ORIGIN+'/llms-full.txt)\n- [サイトマップ]('+ORIGIN+'/sitemap.xml)\n- [RSS]('+ORIGIN+'/feed.xml)\n'
(DIST / 'llms.txt').write_text(llms)
(DIST / 'llms-full.txt').write_text(llms+'\n## 全作品\n\n'+'\n\n'.join('### '+m['title']+'\n\n'+ORIGIN+'/mixes/'+m['id']+'/\n\n'+static_mix(m)['synopsis'] for m in mixes)+'\n')
print(json.dumps({'pagesBuilt': len(routes), **stats}, ensure_ascii=False))
