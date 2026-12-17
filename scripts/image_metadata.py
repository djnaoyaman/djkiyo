"""Shared evidence-gated ImageObject metadata; no rights inferred from possession."""
from urllib.parse import urlsplit

FIELDS = ('copyrightNotice', 'license', 'creator', 'acquireLicensePage')
KINDS = {'original_artwork', 'source_photo', 'collection_photo', 'reference_reconstruction',
         'self_made_ogp', 'unverified'}

def url_ok(value):
    return isinstance(value, str) and urlsplit(value).scheme == 'https' and bool(urlsplit(value).netloc)

def verified_fields(record):
    result = {}
    for field, entry in record.get('rights', {}).items():
        if field not in FIELDS:
            raise ValueError('Unknown rights field: ' + field)
        if not isinstance(entry, dict) or entry.get('status') != 'verified' or not str(entry.get('evidence','')).strip():
            raise ValueError('Rights require explicit verified evidence: ' + field)
        value = entry.get('value')
        if field in ('license','acquireLicensePage'):
            valid = url_ok(value)
        elif field == 'creator':
            valid = isinstance(value,dict) and value.get('@type') in ('Person','Organization') and isinstance(value.get('name'),str) and bool(value['name'].strip())
        else:
            valid = isinstance(value,str) and bool(value.strip())
        if not valid:
            raise ValueError('Invalid rights value: ' + field)
        result[field] = value
    return result

def image_record(path, kind, *, source_name=None, source_url=None, overrides=None):
    if kind not in KINDS:
        raise ValueError('Unknown image kind: ' + kind)
    record = {'path':path, 'kind':kind, 'rights':{}}
    if source_name: record['sourceName'] = source_name
    if source_url: record['sourceUrl'] = source_url
    override = (overrides or {}).get(path, {})
    if override:
        if override.get('kind') and override['kind'] not in KINDS:
            raise ValueError('Unknown verified image kind')
        if override.get('kind') and not override.get('kindEvidence'):
            raise ValueError('Image classification override needs evidence')
        record.update(override)
    verified_fields(record)
    return record

def add_verified_metadata(image, record):
    # Strip any inherited rights first: all four fields must originate from evidence.
    for field in FIELDS:
        image.pop(field, None)
    image.update(verified_fields(record))
    return image
