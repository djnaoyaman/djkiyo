"""Render the only consent-gated analytics loader from the exact public routes."""
import json
import re
consent_markup = '<aside class="wrap mina-consent" data-mina-consent aria-label="アクセス解析の設定"></aside>'
def render_loader(root, config, paths):
    assert config['ga4_measurement_id'] == 'G-H8FLV1B8H1'
    assert config['gtm_container_id'] == 'GTM-5C8NB8QH'
    assert len(paths)==len(set(paths))
    assert all(re.fullmatch(r'/djkiyo/(?:(?:mixes/[a-zA-Z0-9_-]+|archive|series|tracks|about)/)?',p) for p in paths)
    template=(root/'src/mina-analytics.in.js').read_text()
    assert template.count('@@PATHS@@')==1
    (root/'docs/analytics.js').write_text(template.replace('@@PATHS@@',json.dumps(sorted(paths),separators=(',',':'))))
