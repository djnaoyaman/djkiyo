"""Attach downloaded, source-verified artwork without altering image files."""
from pathlib import Path
import json
import re
import shutil
import argparse

ROOT = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--official', type=Path, required=True, help='Official artwork enrichment JSON with localImagePath')
parser.add_argument('--classic', type=Path, required=True, help='Classic artwork JSON with localImagePath')
args = parser.parse_args()
MIX_PATH = ROOT / 'content/mixes.json'
mixes = json.loads(MIX_PATH.read_text())
by_source = {m.get('sourceAlbumLabel'): m for m in mixes if m.get('sourceAlbumLabel')}
items = json.loads(args.official.read_text())['items']
classic = json.loads(args.classic.read_text())
classic_editions = {
    'physical cassette': 'カセット版の実物写真',
    'original cassette front cover': 'カセット版のジャケット',
    'original cassette photo shown on official digital edition page': '公式DL版ページに掲載されたKIYO担当カセットB面の実物写真',
    '2010 CD reissue cover': '2010年のCD復刻版',
    '4 CD reissue cover': '4CD復刻版',
    'CD reissue cover; catalog RYTFP-005': 'CD復刻版（RYTFP-005）',
    '2 CD reissue cover, artwork by TEEBS; differs from original cassette cover': '2CD復刻版。TEEBSによる、原カセットとは異なるアートワーク',
}
for item in classic:
    items.append({
        'sourceAlbumLabel': item['originalAlbum'],
        'productTitle': item['title'],
        'sourceUrl': item['sourceUrl'],
        'imageUrl': item['imageUrl'],
        'sourceName': item['sourceName'].replace(' official store', '').replace(' record shop', ''),
        'artworkEdition': classic_editions.get(item['edition'], item['edition']),
        'localImagePath': item['localImagePath'],
        'confirmationEvidence': item['verification'],
        'classicEdition': item['edition'],
    })
assert len({i['sourceAlbumLabel'] for i in items}) == len(items)
records = []
for item in items:
    m = by_source[item['sourceAlbumLabel']]
    source_image = Path(item['localImagePath'])
    target = ROOT / 'docs/assets/catalog' / (m['id'] + source_image.suffix)
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(source_image, target)
    cover = '/' + str(target.relative_to(ROOT / 'docs'))
    m.update(cover=cover, imageAlt=m['title'] + 'の掲載版画像', imageSourceUrl=item['sourceUrl'],
             imageSourceName=item['sourceName'], artworkEdition=item['artworkEdition'])
    if item.get('yearNote'):
        m['artworkYearNote'] = '所蔵リストは2011年、公式商品説明は2012年の表記です。発売年は版の違いを含めて照合中です。'
    if not m['formats']:
        edition = item.get('classicEdition', '')
        match = re.search(r'\b(\d\s*)?CD\b', item.get('productTitle', ''), re.I)
        if match:
            m['formats'] = [match.group(0).replace(' ', '').upper()]
        elif 'cassette' in edition and '2 CD' not in edition:
            m['formats'] = ['Cassette']
        elif '4 CD' in edition:
            m['formats'] = ['4CD']
        elif '2 CD' in edition:
            m['formats'] = ['2CD']
        elif 'CD' in edition:
            m['formats'] = ['CD']
        if m['formats']:
            m['formatSourceUrl'] = item['sourceUrl']
            m['releaseNote'] = 'フォーマットは画像出典の掲載版で確認しています。所蔵音源と同じ版かどうか、初出の発売日・レーベル・品番は照合中です。'
    if not any(s.get('url') == item['sourceUrl'] for s in m['sources']):
        m['sources'].append({'label': item['sourceName'] + ' — ' + item['productTitle'] + '（掲載版・画像）', 'url': item['sourceUrl']})
    records.append({k: v for k, v in item.items() if k not in ('localImagePath', 'pageReference')})
    records[-1]['cover'] = cover

# The original release descriptions remain distinct from the personal track inventories.
for m in mixes:
    if m['editorialKind'] == 'release_info' and m.get('sourceAlbumLabel'):
        m['tracklistEditionNote'] = '基本情報・画像は出典に記載された発売版、曲目は所蔵リストを出典としています。両者が同じ版の収録内容かどうかは照合中です。'
        for note in m['editorNotes']:
            note['text'] = note['text'].replace('曲順や使われたバージョンは、確認できた範囲から追加していきます。', '下のトラックリストは所蔵音源の記録に基づくものです。公式掲載版との対応と使用バージョンは照合中です。')

MIX_PATH.write_text(json.dumps(mixes, ensure_ascii=False, indent=2) + '\n')
(ROOT / 'content/expanded-artwork-sources.json').write_text(json.dumps({'checkedAt': '2026-12-12', 'count': len(records), 'items': records}, ensure_ascii=False, indent=2) + '\n')
print(json.dumps({'newArtworkRecords': len(records), 'artworkPages': sum(bool(m['cover']) for m in mixes), 'totalPages': len(mixes)}, ensure_ascii=False))
