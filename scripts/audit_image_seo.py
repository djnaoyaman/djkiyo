"""Standard-library audit for static sites. Missing optional rights are warnings.
Usage: python scripts/audit_image_seo.py --root docs --site-url https://example.org/ [--inventory docs/image-inventory.json]
"""
import argparse, json, sys
from collections import Counter
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit, unquote
from xml.etree import ElementTree as ET
from image_metadata import FIELDS, verified_fields, url_ok

def objects(value):
    if isinstance(value, dict):
        if 'ImageObject' in ([value.get('@type')] if isinstance(value.get('@type'),str) else value.get('@type') or []):
            yield value
        for v in value.values():yield from objects(v)
    elif isinstance(value,list):
        for v in value:yield from objects(v)

class Page(HTMLParser):
    def __init__(self, text):
        super().__init__(convert_charrefs=True)
        self.meta={};self.images=[];self.structured=[];self.errors=[];self.canonical=None
        self.ld=None
        self.feed(text);self.close()
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='meta':self.meta[a.get('property') or a.get('name')]=a.get('content')
        if tag=='link' and a.get('rel')=='canonical':self.canonical=a.get('href')
        if tag=='img':self.images.append(a)
        if tag=='script' and a.get('type')=='application/ld+json':self.ld=[]
    def handle_data(self,data):
        if self.ld is not None:self.ld.append(data)
    def handle_endtag(self,tag):
        if tag=='script' and self.ld is not None:
            try:self.structured.append(json.loads(''.join(self.ld)))
            except ValueError as e:self.errors.append('Invalid JSON-LD: '+str(e))
            self.ld=None

def audit(root,site,inventory=None,check_files=True):
    root=Path(root).resolve();site=site.rstrip('/')+'/'
    errors=[];warnings=Counter();counts=Counter();ledger={};used=set();sitemap={}
    def key(url):return urlsplit(url)._replace(query='',fragment='').geturl()
    def file_check(url,where):
        u=urlsplit(url);base=urlsplit(site)
        if not url_ok(url):errors.append(where+' invalid image URL '+str(url));return
        if check_files and u.netloc==base.netloc and u.path.startswith(base.path):
            path=(root/unquote(u.path[len(base.path):])).resolve()
            if not path.is_relative_to(root) or not path.is_file():errors.append(where+' missing local asset '+u.path)
    if inventory:
        data=json.loads(Path(inventory).read_text())
        for rec in data['images']:
            k=(rec['pageUrl'],key(rec['contentUrl']))
            if k in ledger and verified_fields(ledger[k])!=verified_fields(rec):errors.append('Conflicting rights '+str(k))
            ledger[k]=rec
            try:verified_fields(rec)
            except ValueError as e:errors.append(str(k)+' '+str(e))
            file_check(rec['contentUrl'],'inventory')
    sitemap_path=root/'sitemap.xml'
    if sitemap_path.is_file():
        try:
            ns={'s':'http://www.sitemaps.org/schemas/sitemap/0.9','i':'http://www.google.com/schemas/sitemap-image/1.1'}
            for item in ET.parse(sitemap_path).findall('s:url',ns):
                url=item.findtext('s:loc',namespaces=ns)
                sitemap[url]={key(x.text) for x in item.findall('i:image/i:loc',ns) if x.text}
        except ET.ParseError as e:errors.append('Invalid sitemap '+str(e))
    else:warnings['sitemap missing']+=1
    for f in sorted(root.rglob('*.html')):
        p=Page(f.read_text(encoding='utf-8'));where=str(f.relative_to(root))
        if 'noindex' in (p.meta.get('robots') or ''):continue
        counts['pages']+=1;errors.extend(where+' '+e for e in p.errors)
        url=p.canonical or urljoin(site,where.replace('index.html',''))
        og=p.meta.get('og:image')
        if og:
            counts['ogp']+=1;file_check(urljoin(url,og),where)
            if not p.meta.get('og:image:alt'):warnings['OGP alt missing']+=1
            if not url_ok(og):warnings['OGP URL not absolute HTTPS']+=1
        else:warnings['OGP missing']+=1
        for img in p.images:
            if img.get('aria-hidden')=='true':continue
            if 'alt' not in img:errors.append(where+' img without alt attribute')
            # Empty alt may be valid for decorative images.
            if img.get('src') and not img['src'].startswith(('data:','blob:')):
                file_check(urljoin(url,img['src']),where)
        for obj in objects(p.structured):
            counts['image_objects']+=1
            image=obj.get('contentUrl') or obj.get('url')
            if not isinstance(image,str) or not url_ok(image):
                errors.append(where+' ImageObject without absolute HTTPS URL');continue
            file_check(image,where);k=(url,key(image));rec=ledger.get(k);used.add(k)
            if inventory and rec is None:errors.append(where+' ImageObject absent from inventory '+image)
            if rec:
                try:expected=verified_fields(rec)
                except ValueError:expected={}
                actual={x:obj[x] for x in FIELDS if x in obj}
                if actual!=expected:errors.append(where+' rights differ from evidence '+image)
            elif any(x in obj for x in FIELDS):warnings['rights not independently verified']+=1
            for field in FIELDS:
                if field not in obj:warnings['optional '+field+' missing']+=1
        if inventory and url in sitemap:
            expected={key(r['contentUrl']) for (page,_),r in ledger.items() if page==url and r['kind']!='self_made_ogp'}
            if expected!=sitemap[url]:errors.append(where+' sitemap / image inventory mismatch')
    if inventory:
        for k,r in ledger.items():
            if r['kind']!='self_made_ogp' and k not in used:errors.append('Image inventory entry not in JSON-LD '+str(k))
    return {'counts':dict(counts),'warnings':dict(warnings),'errors':sorted(set(errors))}

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',required=True);p.add_argument('--site-url',required=True)
    p.add_argument('--inventory');p.add_argument('--skip-local-assets',action='store_true');a=p.parse_args()
    report=audit(a.root,a.site_url,a.inventory,not a.skip_local_assets)
    print(json.dumps(report,ensure_ascii=False,indent=2))
    return bool(report['errors'])
if __name__=='__main__':sys.exit(main())
