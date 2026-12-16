"""Import the user's catalog without treating recording files as identified songs.

Usage:
    python scripts/import_catalog.py /absolute/path/to/kiyo-book1-catalog.json

The normalization file is an input only and is not copied into the repository.
The resulting mixes.json is sufficient for ordinary site builds. Compact source
coverage is written to catalog-provenance.json; uninterpreted G/H columns and
Excel durations are deliberately excluded from both outputs.
"""
from __future__ import annotations

import argparse
from collections import Counter
from copy import deepcopy
from hashlib import sha256
import json
from pathlib import Path
import re
import unicodedata


ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / 'content'
MIXES_PATH = CONTENT / 'mixes.json'
RESEARCHED_PATH = CONTENT / 'researched-mixes.json'
PROVENANCE_PATH = CONTENT / 'catalog-provenance.json'
CATALOG_SOURCE = {'label': '所蔵リスト', 'type': 'catalog', 'url': None}
ALIASES = {
    'Unbelievable': 'unbelievable',
    'Unstoppable': 'unstoppable',
    'Royalty 30th Anniv.': 'royalty-30th-anniv',
    'PETE ROCK TRADEMARKSOUND SERIES VOL.7': 'tms07-pete-rock',
    'NEO Comfort Vol.13.8 -Christmas Edition-': 'neo-comfort-13-8',
    'STEPS3': 'steps-3',
}
ORIGINAL_NOTES = {'unbelievable', 'unstoppable'}
RESEARCHED_ADDITIONS = {'neo-comfort-14', 'summer-madness-6'}
IMAGE_FIELDS = {
    'cover', 'imageAlt', 'imageSourceUrl', 'imageSourceName', 'imageUrl',
    'imageSourcePage', 'imageContentType', 'artworkCredit', 'coverStatus',
    'coverProvenance', 'imageVerification',
}


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def slug_for(album):
    text = unicodedata.normalize('NFKD', album['title']).encode('ascii', 'ignore').decode().lower()
    base = re.sub(r'[^a-z0-9]+', '-', text).strip('-')[:78].rstrip('-') or 'mix'
    suffix = album['sourceAlbumId'].rsplit('-', 1)[-1][:8]
    return f'{base}-{suffix}'


def source_value(entry, key):
    value = entry.get(key) or {}
    if value.get('type') == 'array_formula':
        return (entry.get('sourceTitleCachedValue') or {}).get('value')
    if value.get('type') == 'time' and key == 'sourceTitleValue':
        return entry['title']
    return value.get('value')


def track_from_entry(entry):
    cls = entry['classification']
    artist = entry.get('artist')
    if cls['artistStatus'] == 'unidentified' or artist is None:
        artist = 'アーティスト未確認'
    else:
        artist = str(artist)
    title = entry['title']
    if cls['titleStatus'] == 'source_formula_error':
        title = '曲名確認待ち'
    elif not title:
        title = '曲名未確認'
    if cls['titleStatus'] == 'source_formula_error':
        identification = '原本の曲名セルを確認中'
    elif cls['titleStatus'] != 'source_catalog_title':
        identification = '曲名未確認・所蔵リストの記載'
    elif cls['artistStatus'] == 'unidentified':
        identification = '曲名は所蔵リストに記載・アーティスト未確認'
    else:
        identification = '所蔵リストに記載'
    return {
        'side': None,
        'number': entry['sourceOrderInAlbum'],
        'artist': artist,
        'title': title,
        'sourceRow': entry['sourceRow'],
        'sourceTitle': source_value(entry, 'sourceTitleValue'),
        'sourceArtist': source_value(entry, 'sourceArtistValue'),
        'sourceYear': entry.get('sourceYear'),
        'titleStatus': cls['titleStatus'],
        'artistStatus': cls['artistStatus'],
        'searchEligible': bool(cls['songSearchEligible']),
        'identification': identification,
        'sourceUrl': None,
        'samples': [],
        'whoSampledUrl': None,
        'highlight': False,
        'startTime': None,
        'version': None,
        **({'sourceTitleCandidate': entry['titleCandidateFromFormula']} if entry.get('titleCandidateFromFormula') else {}),
        **({'artistCreditNote': '原本のDJ KIYO表記はミックス担当者を指す可能性があります。'} if cls.get('artistMayReferToMixer') else {}),
    }


def recording_from_entry(entry):
    cls = entry['classification']
    return {
        'number': entry['sourceOrderInAlbum'],
        'sourceRow': entry['sourceRow'],
        'sourceTitle': source_value(entry, 'sourceTitleValue'),
        'sourceArtist': source_value(entry, 'sourceArtistValue'),
        'sourceYear': entry.get('sourceYear'),
        'title': entry['title'] or '音源名未確認',
        'artist': str(entry['artist']) if entry.get('artist') else 'アーティスト未確認',
        'kind': cls['kind'],
        'side': cls.get('side'),
        'part': cls.get('part'),
        'creditedSideDJ': cls.get('creditedSideDJ'),
        'variantLabels': list(cls.get('variantLabelsFromSource', [])),
        'identification': '所蔵リストの音源ファイル名',
        'scopeNote': cls.get('classificationBasis'),
        'sourceUrl': None,
    }


def source_payload(album):
    return {
        'recordType': 'related' if album['workCategory'] == 'related_work' else 'mix',
        'sourceAlbumLabel': album['sourceAlbumLabel'],
        'sourceAlbumOrdinal': album['sourceAlbumOrdinal'],
        'sourceRows': list(album['sourceRows']),
        'sourceRowCount': album['sourceRowCount'],
        'sourceYears': list(album['catalogYears']),
        'sourceTracklist': True,
        'sourceScopeNote': album['scopeNote'],
        'sourceWorkSubcategory': album.get('workSubcategory'),
        'sourceClassificationProvisional': True,
        'sourceEntryCounts': dict(album['entryKindCounts']),
        'sourceTracklistScope': album['tracklistScope'],
        'sourceYearStatus': album['catalogYearStatus'],
        'sourceArtistUnknownCount': album['artistUnknownEntries'],
        'sourceUnidentifiedTrackCount': album['unidentifiedTrackEntries'],
    }


def series_for(title, related):
    if related:
        return 'RELATED WORKS'
    t = title.upper()
    patterns = [
        ('CLUTTER PACK', r'^CLUTTER\s+PACK\b'),
        ('NEO COMFORT', r'NEO\s+COMFORT'),
        ('HEALING BASICS', r'HEALING\s+BASICS'),
        ('MADNESS', r'\bMADNESS\b'),
        ('TRADEMARKSOUND', r'TRADEMARK\s*SOUND'),
        ('MIGHTY 90’S BEATLOGY', r'MIGHTY\s+90'),
        ('STEPS', r'^STEPS\s*\d*$'),
        ('MELTING BODY MUSIC', r'MELTING\s+BODY\s+MUSIC'),
        ('BEATSTRUMENTAL CONTEMPORARY', r'BEATSTRUMENTAL\s+CONTEMPORARY'),
        ('TRUE SCHOOL UNDERGROUND', r'TRUE\s+SCHOOL\s+UNDERGROUND'),
        ('HIGHER LEVEL', r'HIGHER\s+LEVEL'),
        ('NEXT HERITAGE', r'NEXT\s+HERITAGE'),
        ('90S HERITAGE', r'90S\s+HERITAGE'),
        ('FRESH & DIRTY', r'FRESH\s*&\s*DIRTY'),
        ('BACK ON THE TRAIL', r'BACK\s+ON\s+THE\s+TRAIL'),
        ('STUDIO MIXES', r'(?:FOUR-MAT|OUTPUT)\s+STUDIO'),
        ('IMA', r'^IMA\s+#'),
        ('END OF SUMMER', r'END\s+OF\s+SUMMER'),
    ]
    for series, pattern in patterns:
        if re.search(pattern, t):
            return series
    return 'OTHER MIXES'


def catalog_copy(album, tracks, recordings, series):
    title = album['title']
    years = album['catalogYears']
    year_phrase = '・'.join(str(y) for y in years) + '年の記録' if years else '年未確認の記録'
    unknown = album['unidentifiedTrackEntries']
    if tracks and recordings:
        inventory = f'曲単位のエントリ{len(tracks)}件と、全編・面別などの音源ファイル{len(recordings)}件'
    elif tracks:
        inventory = f'曲単位のエントリ{len(tracks)}件'
    else:
        inventory = f'全編・面別などの音源ファイル{len(recordings)}件'
    synopsis = f'DJ Naoyamanの所蔵リストに残る「{title}」。{year_phrase}として、{inventory}を掲載しています。'
    if unknown:
        synopsis += f'うち{unknown}件は曲名の照合が必要です。'
    notes = [{
        'title': '所蔵リストに残る記録',
        'text': f'原本のアルバム名は「{album["sourceAlbumLabel"]}」。{inventory}が記録されています。ここでは原本の並びを保ち、曲目と音源ファイルを分けて紹介しています。',
        'sourceUrl': None,
    }]
    identified = [t for t in tracks if t['titleStatus'] == 'source_catalog_title' and t['artistStatus'] != 'unidentified']
    if identified:
        examples = identified[:3]
        names = '、'.join(f'{t["artist"]}「{t["title"]}」' for t in examples)
        text = f'原本には{names}などの記載があります。曲名とアーティスト名は所蔵リストを出典とし、使用バージョンやミックス内の開始時刻は確認後に補います。'
    elif tracks:
        text = f'原本には{len(tracks)}件の曲単位エントリがあります。汎用トラック名や未特定の表記も残し、今後の曲目照合につながる一覧として掲載しています。'
    else:
        variants = sorted({v for r in recordings for v in r['variantLabels']})
        text = '掲載しているのは原本に記録された音源ファイルです。個々の収録楽曲の曲順は、この記録だけでは確定できません。'
        if variants:
            text += ' ' + '・'.join(variants) + 'は原本ファイル名の表記として保持しています。'
    notes.append({'title': '曲目を辿るために', 'text': text, 'sourceUrl': None})
    if album['workCategory'] == 'related_work' or album.get('workSubcategory') == 'multi_dj_or_collaborative':
        notes.append({'title': 'この記録の位置づけ', 'text': album['scopeNote'], 'sourceUrl': None})
    return synopsis, notes


def new_record(album):
    ident = slug_for(album)
    tracks = [track_from_entry(e) for e in album['entries'] if not e['classification']['isRecordingFile']]
    recordings = [recording_from_entry(e) for e in album['entries'] if e['classification']['isRecordingFile']]
    related = album['workCategory'] == 'related_work'
    series = series_for(album['title'], related)
    years = album['catalogYears']
    synopsis, notes = catalog_copy(album, tracks, recordings, series)
    roster = list(dict.fromkeys(t['artist'] for t in tracks if t['artistStatus'] != 'unidentified'))
    artist = 'DJ KIYO'
    if related and len(roster) == 1:
        artist = roster[0]
    return {
        'id': ident,
        'slug': ident,
        'title': album['title'],
        'artist': artist,
        'yearDisplay': ' / '.join(str(y) for y in years) if years else '年未確認',
        'sortYear': years[0] if years else 0,
        'decade': f'{(years[0] // 10) * 10}s' if years else 'UNKNOWN',
        'yearBasis': 'catalog' if years else 'unknown',
        'releaseYear': None,
        'releaseDate': None,
        'releaseStatus': '公式発売情報は確認中',
        'releaseNote': '掲載年はDJ Naoyamanの所蔵リストに記された年です。正式な発売日・版・フォーマットは確認後に追加します。',
        'formats': [],
        'originalFormat': None,
        'label': None,
        'catalogNumber': None,
        'series': series,
        'seriesBasis': 'title_grouping' if series not in ('OTHER MIXES', 'RELATED WORKS') else 'archive_grouping',
        'duration': None,
        'durationApproxMinutes': None,
        'trackCount': len(tracks) if tracks else None,
        'tracklistStatus': '所蔵リストから掲載' if tracks else '音源ファイルの記録のみ',
        'tracklistEdition': '所蔵リストの記載順。音源の版と面構成は外部資料との照合前です。',
        'artistRoster': roster,
        'artistRosterStatus': '所蔵リストのアーティスト欄から作成。公式発表の一覧ではありません。',
        'tags': [],
        'cover': None,
        'imageAlt': None,
        'imageSourceUrl': None,
        'imageSourceName': None,
        'artworkCredit': None,
        'synopsis': synopsis,
        'editorialKind': 'catalog',
        'editorCredit': 'DJ Naoyamanの所蔵リストに基づく整理',
        'editorNotes': notes,
        'sources': [deepcopy(CATALOG_SOURCE)],
        'tracks': tracks,
        'recordings': recordings,
        **source_payload(album),
    }


def enrich_researched(baseline, album):
    record = deepcopy(baseline)
    record['editorialKind'] = 'original_notes' if record['id'] in ORIGINAL_NOTES else 'release_info'
    record['yearBasis'] = 'verified'
    record.setdefault('slug', record['id'])
    record.setdefault('releaseDate', None)
    record.setdefault('releaseYear', record.get('year'))
    if album is None:
        record.update({'recordType': 'mix', 'sourceAlbumLabel': None, 'sourceAlbumOrdinal': None,
                       'sourceRows': [], 'sourceRowCount': 0, 'sourceYears': [], 'sourceTracklist': False,
                       'sourceScopeNote': '公開資料に基づく追加掲載作品。所蔵リストの192アルバムには含まれていません。',
                       'recordings': []})
        return record
    record.update(source_payload(album))
    source_tracks = [e for e in album['entries'] if not e['classification']['isRecordingFile']]
    record['recordings'] = [recording_from_entry(e) for e in album['entries'] if e['classification']['isRecordingFile']]
    if record['id'] in ORIGINAL_NOTES:
        if len(source_tracks) != len(record['tracks']):
            raise ValueError(f'Existing track count differs for {record["id"]}; refusing positional merge')
        for track, entry in zip(record['tracks'], source_tracks):
            imported = track_from_entry(entry)
            for key in ('sourceRow', 'sourceTitle', 'sourceArtist', 'sourceYear', 'titleStatus', 'artistStatus', 'searchEligible'):
                track[key] = imported[key]
    else:
        record['tracks'] = [track_from_entry(e) for e in source_tracks]
        record['trackCount'] = len(record['tracks']) if record['tracks'] else None
        record['tracklistStatus'] = '所蔵リストから掲載'
        record['tracklistEdition'] = 'DJ Naoyamanの所蔵リストに記された曲順。公式アーティスト一覧とは別の資料です。'
    if CATALOG_SOURCE not in record.setdefault('sources', []):
        record['sources'].append(deepcopy(CATALOG_SOURCE))
    if record['id'] == 'neo-comfort-13-8':
        record['sourceScopeNote'] += ' 原本の年は2024年、既存の公式CD版情報は2025年として、それぞれの出典を分けて保持しています。'
    return record


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('normalized_catalog', type=Path)
    args = parser.parse_args()
    source = json.loads(args.normalized_catalog.read_text(encoding='utf-8'))
    albums = source['albums']
    if len(albums) != 192 or sum(a['sourceRowCount'] for a in albums) != 3862:
        raise ValueError('Expected the complete 192-album / 3862-row source catalog')
    current = json.loads(MIXES_PATH.read_text(encoding='utf-8'))
    if RESEARCHED_PATH.exists():
        researched = json.loads(RESEARCHED_PATH.read_text(encoding='utf-8'))
    else:
        if len(current) != 8:
            raise ValueError('Initial researched-mixes seed must contain exactly the existing eight records')
        researched = deepcopy(current)
        write_json(RESEARCHED_PATH, researched)
    if len(researched) != 8:
        raise ValueError('Expected eight preserved researched records')
    researched_by_id = {r['id']: r for r in researched}
    if set(researched_by_id) != set(ALIASES.values()) | RESEARCHED_ADDITIONS:
        raise ValueError('The researched seed does not match the six aliases and two extra records')
    by_label = {a['sourceAlbumLabel']: a for a in albums}
    if len(by_label) != 192 or not set(ALIASES).issubset(by_label):
        raise ValueError('Missing or duplicate raw album labels')
    matched = {record_id: by_label[label] for label, record_id in ALIASES.items()}
    records = [enrich_researched(r, matched.get(r['id'])) for r in researched]
    records.extend(new_record(a) for a in albums if a['sourceAlbumLabel'] not in ALIASES)
    # Retain real-image enrichment if an intentional later re-import is needed.
    current_by_id = {r['id']: r for r in current}
    for record in records:
        old = current_by_id.get(record['id'])
        if old and old.get('cover'):
            for key in IMAGE_FIELDS:
                if key in old:
                    record[key] = deepcopy(old[key])
    ids = [r['id'] for r in records]
    captured = [e['sourceRow'] for r in records for e in r['tracks'] + r['recordings'] if e.get('sourceRow') is not None]
    row_counts = Counter(captured)
    missing = sorted(set(range(1, 3863)) - set(captured))
    duplicate_rows = sorted(row for row,count in row_counts.items() if count != 1)
    if len(records) != 194 or len(set(ids)) != 194 or len(captured) != 3862 or missing or duplicate_rows:
        raise ValueError('Import coverage failed')
    if sum(r['sourceAlbumLabel'] is not None for r in records) != 192:
        raise ValueError('Raw labels did not map one-to-one to pages')
    if any(not r.get('synopsis') or not r.get('editorNotes') for r in records):
        raise ValueError('Every page requires a synopsis and editorial notes')
    for original in researched:
        final = next(r for r in records if r['id'] == original['id'])
        for key in ('title', 'yearDisplay', 'sortYear', 'formats', 'label', 'catalogNumber', 'synopsis', 'editorNotes', 'artistRoster'):
            if final.get(key) != original.get(key):
                raise ValueError(f'Researched field changed: {original["id"]}.{key}')
        if original['id'] in ORIGINAL_NOTES:
            for before, after in zip(original['tracks'], final['tracks']):
                for key,value in before.items():
                    if after.get(key) != value:
                        raise ValueError(f'Original track field changed: {original["id"]}.{key}')
    album_page_ids = {r['sourceAlbumLabel']: r['id'] for r in records if r['sourceAlbumLabel'] is not None}
    provenance = {
        'schemaVersion': 1,
        'source': {'label': '所蔵リスト', **{k: source['source'][k] for k in ('sheet', 'sha256', 'headerRow', 'rowCount', 'columnCount', 'albumLabelColumn')}},
        'coverage': {'sourceAlbums': 192, 'sourceRows': 3862, 'importedAlbumPages': 192,
                     'retainedResearchedAdditions': 2, 'totalPages': 194, 'capturedRows': len(captured),
                     'missingRows': missing, 'duplicateRows': duplicate_rows},
        'entryKindCounts': source['summary']['entryKindCounts'],
        'recordTypeCounts': dict(Counter(r['recordType'] for r in records)),
        'editorialKindCounts': dict(Counter(r['editorialKind'] for r in records)),
        'researchSeed': {'path': 'content/researched-mixes.json', 'count': len(researched), 'sha256': sha256(RESEARCHED_PATH.read_bytes()).hexdigest()},
        'preservedOriginalNoteTrackCounts': {r['id']: len(r['tracks']) for r in researched if r['id'] in ORIGINAL_NOTES},
        'retainedAdditions': sorted(RESEARCHED_ADDITIONS),
        'aliases': ALIASES,
        'handling': ['One page per exact raw album label; no cross-label merges.',
                     'Source year is catalog metadata, not an official release date.',
                     'Whole mixes, sides, parts and ambiguous long recordings are separated from track entries.',
                     'G/H values and raw Excel durations are excluded from the published catalog.',
                     'Numeric artist names are represented as strings without being treated as missing.',
                     'Existing researched metadata, notes, artwork and the original two tracklists are preserved.'],
        'sourceIssues': source.get('normalizationIssues', []),
        'albums': [{
            'label': a['sourceAlbumLabel'], 'recordId': album_page_ids[a['sourceAlbumLabel']],
            'ordinal': a['sourceAlbumOrdinal'], 'rowCount': a['sourceRowCount'], 'rows': a['sourceRows'],
            'sourceYears': a['catalogYears'], 'sourceYearStatus': a['catalogYearStatus'],
            'kindCounts': a['entryKindCounts'], 'workCategory': a['workCategory'],
            'workSubcategory': a.get('workSubcategory'), 'tracklistScope': a['tracklistScope'],
        } for a in albums],
    }
    write_json(MIXES_PATH, records)
    write_json(PROVENANCE_PATH, provenance)
    print(json.dumps({'pages': len(records), 'sourceAlbums': 192, 'sourceRowsCovered': len(captured),
                      'trackEntries': sum(len(r['tracks']) for r in records),
                      'recordingFiles': sum(len(r['recordings']) for r in records),
                      'missingRows': missing, 'duplicateRows': duplicate_rows,
                      'recordTypes': provenance['recordTypeCounts'],
                      'editorialKinds': provenance['editorialKindCounts'],
                      'outputBytes': MIXES_PATH.stat().st_size,
                      'provenanceBytes': PROVENANCE_PATH.stat().st_size}, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
