"""Publish the public, edition-aware runtime catalog with Node and Python 3. No network."""
import base64, hashlib, html, json, re, subprocess
from collections import defaultdict
from datetime import datetime, timezone
from email.utils import format_datetime
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, quote
from xml.etree import ElementTree as ET

from image_metadata import image_record, add_verified_metadata
ROOT=Path(__file__).resolve().parents[1]
rights=json.loads((ROOT/'image-rights.json').read_text())
collection_name=rights['collection']['name']
inventory=[]
D=ROOT/'docs'
config=json.loads((ROOT/'launch-config.json').read_text())
site=config['site_url']
base=urlsplit(site).path
stamp=config['updated_date']
name=config['site_name']
editor=config['curator']
data=json.loads(subprocess.check_output(['node',str(ROOT/'scripts/render-catalog.cjs')]))
works={m['id']:m for m in data['all']}
assert len(works)==len(data['all']) and len(works)>0
mixes=sum(m['recordType']!='related' for m in works.values())
count=len(works)
def esc(s): return html.escape(str(s),quote=True)
def structured(value):
    safe=json.dumps({'@context':'https://schema.org',**value},ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
    return '<script type="application/ld+json">'+safe+'</script>'
def version(path):
    return hashlib.sha256((D/path).read_bytes()).hexdigest()[:12]
def shell_tag(match):
    a,key=match.groups()
    return a+'="'+base+key+('?v='+version(key) if key.endswith(('.css','.js','.webmanifest')) else '')+'"'
shell=(ROOT/'src/shell.html').read_text()
shell=re.sub(r'(href|src)="/([^"]+)"',shell_tag,shell)
boot=re.search('<script>(.*?)</script>',shell,re.S)[1]
digest='sha256-'+base64.b64encode(hashlib.sha256(boot.encode()).digest()).decode()
shell=shell.replace('{{BOOT_HASH}}',digest).replace('{{APP_BASE}}',base).replace('{{GA_ID}}',config['ga4_measurement_id'])
scripts='\n  '.join('<script src="'+base+p+'?v='+version(p)+'" defer></script>' for p in
    ('data.js','artwork-hires.js','gallery.js','artwork-fronts.js','release-dates.js','app.js'))
def path_for(m):return 'mixes/'+m['id']+'/'
def display(m):return m['title']+('（カセット版）' if m.get('variant') else '')
def describe(m):
    title=display(m)
    credits=m['artist']
    if credits!='DJ KIYO' and credits.lower() not in title.lower(): title+=' ／ '+credits
    if m['id'].startswith('five-blunt-burning-'):title+=' Vol.2 Side A'
    if m['id'].startswith('output-studio-03122008'):title+='（Various Situation 1）'
    items=[t for t in m['tracks'] if t['eligible'] and not t['estimated']]
    formats=m['formats']
    fmt=('Mix Tape' if any(f in ['カセット','Cassette'] for f in formats) else
        'Mix CD' if any('CD' in f for f in formats) and m['recordType']!='related' else '')
    if m.get('reissue') and 'CD' in m['reissue']['format']:fmt='Mix Tape・Mix CD'
    category=fmt or ('収録曲' if items else '作品情報')
    suffix=('DJ KIYO' if 'dj kiyo' not in title.lower() else 'Mixtape Archive')
    page_title=title+'｜'+suffix+(' '+category if len(title)<58 else '')
    prefix=credits+'『'+display(m)+'』'
    summary=m['summary'].strip()
    if summary.startswith('DJ Naoyamanの所蔵') and items:
        first=items[0]
        text=first['artist']+'「'+first['title']+'」'
        if len(items)>1:
            text+='、'+items[1]['artist']+'「'+items[1]['title']+'」'
        summary=prefix+'。'+text+'など、'+(str(len(items))+'曲の' if m['complete'] else '')+'収録情報をDJ Naoyamanの所蔵リストと掲載資料からたどれます。'
    elif m['title'].lower() not in summary.lower() and credits in summary:
        summary='『'+display(m)+'』。'+summary
    elif m['title'].lower() not in summary.lower():
        summary=prefix+'。'+summary
    elif credits not in summary:
        summary=credits+'の作品。'+summary
    if len(summary)>152:
        head=summary[:148]
        n=head.rfind('。')
        summary=head[:n+1] if n>=68 else head.rstrip('。、')+'…'
    return page_title,summary

landing={
'':(name+'｜DJ Naoyaman',f'DJ KIYOのMix Tape（ミックステープ）、Mix CD、配信作品をDJ Naoyamanが集めた非公式アーカイブ。全{count}作品のジャケット、曲順、発売時期、名義を調べられます。'),
'archive':('DJ KIYO 作品一覧｜Mix Tape・Mix CD・配信作品',f'DJ KIYOのミックス{mixes}作品、EPや参加作など{count-mixes}作品を収録。発売年代、シリーズ、カセット、CD、配信の形式から探せます。'),
'series':('DJ KIYO シリーズ・別名義一覧｜DULO・KILO・The Boot Conductor','NEO COMFORT、HEALING BASICS、SUMMER MADNESSなどのジャケットをシリーズ順に。DULO、KILO、DULO BEATS、The Boot Conductor名義の作品も掲載。'),
'tracks':('DJ KIYO 収録曲検索｜曲名・アーティスト別トラックリスト',f'どのミックスで、何曲目にかかった曲か。DJ KIYOの作品から曲名とアーティストのある{data["entries"]:,}件を索引化。曲名から収録盤やカセットのA面・B面に直接移動できます。'),
'about':('DJ Naoyamanについて｜DJ KIYO MIXTAPE ARCHIVE','DJ Naoyamanが編集するDJ KIYOの非公式アーカイブ。所蔵リストを起点に、カセットの曲順、再発盤、リリース時期をどう確認しているかを紹介します。')}
short={'':'ホーム','archive':'作品一覧','series':'シリーズ・別名義一覧','tracks':'収録曲索引','about':'このアーカイブについて'}
person={'@type':'Person','@id':site+'about/#dj-naoyaman','name':editor,'url':config['parent_url'],'sameAs':'https://note.com/djnaoyaman'}
kiyo={'@type':'Person','@id':site+'#dj-kiyo','name':'DJ KIYO','alternateName':['DULO','KILO','DULO BEATS','The Boot Conductor']}
website={'@type':'WebSite','@id':site+'#website','url':site,'name':name,'inLanguage':'ja','description':landing[''][1],'creator':person,'about':kiyo}

def track_directory():
    groups=defaultdict(list)
    for entry in data['index']:
        ch=entry['artist'].strip()[:1].upper()
        groups[ch if re.fullmatch('[A-Z]',ch) else '0'].append(entry)
    label=lambda k:k if k!='0' else '数字・その他'
    out=['<details class="artist-directory" id="artist-directory"><summary>アーティスト別に全曲を見る</summary><nav aria-label="アーティストの頭文字">']
    for k in sorted(groups):
        out.append(f'<a href="#artists-{k}">{label(k)}</a>')
    out.append('</nav>')
    for k in sorted(groups):
        out.append(f'<section id="artists-{k}"><h2>{label(k)}</h2>')
        previous=None
        for it in groups[k]:
            if previous!=it['artist']:
                if previous is not None:out.append('</ul>')
                out.append('<h3>'+esc(it['artist'])+('（推定）' if all(r[2] for r in it['matches']) else '')+'</h3><ul>')
                previous=it['artist']
            out.append('<li><span>'+esc(it['title'])+'</span><span>')
            links=[]
            for key,frag,estimated in it['matches']:
                m=works[key]
                links.append('<a href="'+base+path_for(m)+'#'+esc(frag)+'">'+esc(display(m))+'</a>')
            out.append(' ／ '.join(links)+'</span></li>')
        out.append('</ul><a href="#artist-directory">頭文字に戻る ↑</a></section>')
    return ''.join(out)+'</details>'

def static_page(route):
    body=data['pages'][route]
    if route=='archive':
        links=''.join('<li><a href="'+base+path_for(m)+'">'+esc(display(m))+'</a>　'+esc(m['label'])+'</li>' for m in works.values())
        body=body.replace('id="mix-grid"></div>','id="mix-grid"><ul class="plain-works">'+links+'</ul></div>')
    if route=='tracks':
        body=body.replace('<label class="search-field block-search">',track_directory()+'<label class="search-field block-search">')
    return body

# Use the server-rendered images as the source of truth. A work can have a rear
# sleeve below the tracklist, alternate photos, and direct links to original scans.
descriptions=json.loads((D/'image-descriptions.json').read_text())
class WorkImages(HTMLParser):
    def __init__(self,m):
        super().__init__()
        self.captions={}
        self.links={}
        self.subject=m['imageSubject']
        self.feed(m['body'].split('<section class="section" id="related">',1)[0])
        self.close()
        for path,caption in self.links.items():
            self.captions.setdefault(path,caption)
        if m['art'].get('cover')!=next(iter(self.captions),None):
            raise ValueError('Cover and rendered image disagree: '+m['id'])

    def handle_starttag(self,tag,attrs):
        if tag not in ('img','a'):return
        a=dict(attrs)
        path=a.get('src' if tag=='img' else 'href','')
        if not path.startswith(base+'assets/') or path.startswith(base+'assets/brand/'):return
        src=path[len(base)-1:]
        if tag=='img' and a.get('aria-hidden')!='true':
            if self.subject not in a.get('alt',''):raise ValueError('Missing credit or title for '+src)
            self.captions.setdefault(src,a['alt'])
        elif tag=='a' and src in descriptions['linked']:
            self.links[src]=self.subject+'　'+descriptions['linked'][src]

def classify(art,path):
    if path==art.get('cover'):
        return {'original':'original_artwork','photograph':'source_photo',
                'detail':'source_photo','reconstruction':'reference_reconstruction'}.get(art.get('kind'),'unverified'),art.get('sourceName'),art.get('sourceUrl')
    for v in art.get('boxSources',[]):
        if v['asset']==path:return 'source_photo','DJ Naoyaman 提供',v.get('url')
    for v in art.get('photoViews',[])+art.get('referenceViews',[]):
        if v['asset']==path:
            # A reference view is a source image, but not necessarily a photograph.
            label=v.get('label','')
            kind='source_photo' if v in art.get('photoViews',[]) or '写真' in label else 'unverified'
            return kind,v.get('name'),v.get('url')
    if path==art.get('additionalPhoto'):
        return 'source_photo',art.get('additionalPhotoCredit'),art.get('additionalPhotoSourceUrl')
    if path==art.get('referencePhoto'):
        return 'source_photo',art.get('sourceName'),art.get('referencePhotoSourceUrl') or art.get('sourceUrl')
    if path in (art.get('previous'),art.get('archivedPhoto')):
        return 'unverified',None,art.get('previousSourceUrl')
    return 'unverified',None,None

def record_image(pic,path,kind,source_name=None,source_url=None,work_id=None,page_url=None):
    record=image_record(path,kind,source_name=source_name,source_url=source_url,overrides=rights['images'])
    inventory.append({**record,'contentUrl':pic.get('contentUrl',pic.get('url')),
                      'workId':work_id,'pageUrl':page_url,
                      'collection':collection_name if work_id else None})
    return add_verified_metadata(pic,record)

def work_images(m):
    art=m['art']
    captions=WorkImages(m).captions
    credits={v['asset']:v.get('name') for v in (art.get('photoViews') or art.get('referenceViews') or [])}
    for v in art.get('boxSources',[]):credits[v['asset']]=editor
    if art.get('additionalPhoto'):credits[art['additionalPhoto']]=art.get('additionalPhotoCredit')
    credits[art.get('cover')]=art.get('sourceName')
    images=[]
    for path,caption in captions.items():
        src=site+path.lstrip('/')
        pic={'@type':'ImageObject','@id':src+'#image','url':src,'contentUrl':src,
             'name':m['imageSubject'],'caption':caption,'inLanguage':'ja'}
        if path==art.get('cover') and art.get('width') and art.get('height'):
            pic.update(width=art['width'],height=art['height'])
        if credits.get(path):pic['creditText']=credits[path]
        kind,source_name,source_url=classify(art,path)
        pic['description']='掲載作品の所蔵　'+collection_name
        if kind=='reference_reconstruction':pic['description']+='。ジャケットの参考復元（実物写真ではありません）。'
        if source_name:pic['description']+=' 掲載画像の出典　'+source_name
        images.append(record_image(pic,path,kind,source_name,source_url,m['id'],site+path_for(m)))
    return images

pictures={site+path_for(m):work_images(m) for m in works.values()}

def work_graph(m,url,desc,page):
    ident=m['id']
    # Keep individually researched attributes (e.g. label codes and edition-specific citations).
    extra=curation.get(ident,{})
    kind=extra.get('@type','MusicPlaylist' if m['recordType']!='related' else 'CreativeWork')
    o={**extra,'@type':kind,'@id':url+'#work','name':m['title'],'description':desc,'url':url,'mainEntityOfPage':{'@id':page['@id']}}
    page['mainEntity']={'@id':o['@id']}
    artist=m['artist']
    who=({'@id':kiyo['@id'],'name':'DJ KIYO','@type':'Person'} if artist=='DJ KIYO' else {'@type':'Person','name':artist} if artist in ('DULO a.k.a DJ KIYO','KILO a.k.a DJ KIYO','DULO BEATS','The Boot Conductor') else {'@type':'MusicGroup','name':artist})
    o['byArtist' if kind=='MusicAlbum' else 'creator']=who
    o['isPartOf']={'@id':site+'#collection'}
    o['description']+='　所蔵　'+collection_name
    if m['aliases']:o['alternateName']=m['aliases']
    if m['formats']:o['description']+='　掲載形式　'+' ／ '.join(m['formats'])
    if m.get('catalogNumber'):o['identifier']=m['catalogNumber']
    if m['date'] and not m.get('qualifier'):o['datePublished']=m['date']
    if m.get('reissue'):
        r=m['reissue']
        o['workExample']={'@type':'MusicRelease','name':m['title']+' ('+r['format']+')',
            'datePublished':str(r['year']),'catalogNumber':r['catalogNumber'],'musicReleaseFormat':'https://schema.org/CDFormat',
            'recordLabel':{'@type':'Organization','name':r['label']},'url':r['source']}
    if m.get('review'):
        page['hasPart']={'@type':'Article','@id':url+'#review','url':url+'#review','headline':m['review'],'author':person,'inLanguage':'ja','about':{'@id':o['@id']}}
    if pictures[url]:
        pic=pictures[url][0]
        page['primaryImageOfPage']=pic
        page['image']=[{'@id':pic['@id']},*pictures[url][1:]]
        if not m.get('artworkReferenceOnly') and m['art'].get('kind')!='reconstruction':
            o['image']=pic['contentUrl']
    citations=list(dict.fromkeys(html.unescape(a) for a in re.findall(r'href="(https?://[^"]+)"',m['body'].split('id="sources"')[-1].split('</section>')[0]) if not a.startswith(site) and 'whosampled.com/search' not in a and not a.startswith(config['parent_url'])))
    if citations:page['citation']=citations
    tracks=[]
    for t in m['tracks']:
        if not t['eligible']:continue
        at=url+'#'+quote(t['anchor'])
        item={'@type':'MusicRecording','@id':at,'url':at,'name':t['title'],'position':t['n']}
        if not t['estimated']:item['byArtist']={'@type':'MusicGroup','name':t['artist']}
        else:item['description']='アーティスト名は推定。作品の曲目欄に注記あり。'
        tracks.append(item)
    if tracks:
        o['hasPart' if kind=='CreativeWork' else 'track']=tracks
        if m['complete'] and len(tracks)==len(m['tracks']) and kind!='CreativeWork':o['numTracks']=len(tracks)
    return o


curation=json.loads((ROOT/'src/work-attributes.json').read_text())
cards=json.loads((ROOT/'src/social-revisions.json').read_text())
def metadata(route,url,title,desc,m):
    key=m['id'] if m else route or 'home'
    og=site+'assets/og/'+key+'.jpg'
    if key in cards:og+='?v='+cards[key]
    alt=title
    if m:
        alt=pictures[url][0]['caption'] if pictures[url] else m['imageSubject']+'　ジャケット未確認'
    ogs={'type':'website','title':title,'description':desc,'url':url,'locale':'ja_JP','image':og,
         'image:secure_url':og,'image:type':'image/jpeg','image:width':'1200','image:height':'630','image:alt':alt}
    x={'card':'summary_large_image','title':title,'description':desc,'image':og,'image:alt':alt}
    tags=['<meta property="og:'+a+'" content="'+esc(b)+'">' for a,b in ogs.items()]
    tags+=['<meta name="twitter:'+a+'" content="'+esc(b)+'">' for a,b in x.items()]
    p={'@type':'AboutPage' if route=='about' else 'CollectionPage' if route in ('archive','series','tracks') else 'WebPage',
       '@id':url+'#webpage','url':url,'name':title,'description':desc,'inLanguage':'ja','dateModified':stamp,
       'isPartOf':{'@id':site+'#website'},'author':{'@id':person['@id']},'about':{'@id':kiyo['@id']}}
    collection={'@type':'Collection','@id':site+'#collection','name':collection_name,
                'description':'宮崎直哉（DJ Naoyaman）所蔵の掲載作品。画像の著作権・利用許諾とは別。'}
    graph=[website,p,collection]
    if m:graph.append(work_graph(m,url,desc,p))
    elif route=='about':p['mainEntity']={'@id':person['@id']}
    elif route in ('archive','','series'):
        items=[{'@type':'ListItem','position':i,'name':display(a),'url':site+path_for(a)}
               for i,a in enumerate((a for a in works.values() if route or a['recordType']!='related'),1)]
        p['mainEntity']={'@type':'ItemList','numberOfItems':len(items),'itemListElement':items}
    social=record_image({'@type':'ImageObject','url':og,'contentUrl':og,'width':1200,'height':630,
                         'caption':alt,'description':'アーカイブ制作の共有用画像。第三者の原画を含む場合があります。'},
                        '/assets/og/'+key+'.jpg','self_made_ogp',work_id=m['id'] if m else None,page_url=url)
    if not m:p['primaryImageOfPage']=social
    else:p['thumbnailUrl']=og
    if route:p['breadcrumb']={'@id':url+'#breadcrumb'}
    tags.append(structured({'@graph':graph}))
    if route:
        bs=[('ホーム',site)]
        if m:bs.extend([('作品一覧',site+'archive/'),(display(m),url)])
        else:bs.append((short[route],url))
        tags.append(structured({'@type':'BreadcrumbList','@id':url+'#breadcrumb','itemListElement':[
            {'@type':'ListItem','position':i,'name':title,'item':target} for i,(title,target) in enumerate(bs,1)]}))
    return '\n  '.join(tags)

output={}
def write_page(route,m=None):
    missing=route=='404.html'
    canon=site+(route+'/' if route and not missing else route)
    if missing:
        title,desc='ページが見つかりません｜'+name,'DJ KIYOの作品一覧や曲名検索からお探しください。'
        body=(ROOT/'src/404-body.html').read_text().strip()
    elif m:
        title,desc=describe(m)
        body=m['body']
    else:
        title,desc=landing[route]
        body=static_page(route)
    parts={'CANONICAL':canon,'TITLE':esc(title),'DESCRIPTION':esc(desc),'SCRIPTS':'' if missing else scripts,
           'BODY_ATTRS':' class="gallery-mode"' if not route else '','BODY':body,
           'ROBOTS':'noindex,follow' if missing else 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1',
           'METADATA':'' if missing else metadata(route,canon,title,desc,m)}
    page=re.sub(r'\{\{([A-Z_]+)\}\}',lambda z:parts[z[1]],shell)
    output[route if missing else (route+'/' if route else '')+'index.html']=page
    return canon

urls=[write_page(r) for r in landing]
urls.extend(write_page(path_for(m).strip('/'),m) for m in works.values())
write_page('404.html')
sitemap=ET.Element('urlset',{'xmlns':'http://www.sitemaps.org/schemas/sitemap/0.9',
                             'xmlns:image':'http://www.google.com/schemas/sitemap-image/1.1'})
for url in urls:
    u=ET.SubElement(sitemap,'url')
    ET.SubElement(u,'loc').text=url
    ET.SubElement(u,'lastmod').text=stamp
    for pic in pictures.get(url,[]):
        ET.SubElement(ET.SubElement(u,'image:image'),'image:loc').text=pic['contentUrl']
rss=ET.Element('rss',version='2.0')
channel=ET.SubElement(rss,'channel')
for k,v in {'title':name,'link':site,'description':editor+'によるDJ KIYOの作品アーカイブ。掲載順は発売時期を目安にしています。',
            'language':'ja','lastBuildDate':format_datetime(datetime.fromisoformat(stamp).replace(tzinfo=timezone.utc),usegmt=True)}.items():
    ET.SubElement(channel,k).text=v
for m in works.values():
    item=ET.SubElement(channel,'item')
    for k,v in {'title':display(m),'link':site+path_for(m),'guid':site+path_for(m),'description':m['summary']}.items():
        ET.SubElement(item,k).text=v
for key,tree in [('sitemap.xml',sitemap),('feed.xml',rss)]:
    ET.indent(tree)
    output[key]=ET.tostring(tree,encoding='unicode',xml_declaration=True)+'\n'

guide=f"""# {name}

> {editor}が編集する非公式のDJ KIYO作品アーカイブです。ミックステープ（Mix Tape）、Mix CD、配信作品、関連作品を収録しています。

{stamp} 更新。掲載は{count}作品（ミックス{mixes}件、関連作品{count-mixes}件）。曲名・アーティスト索引は{data['entries']:,}件、同じ表記をまとめると{len(data['index']):,}項目です。所蔵リストの{data['rows']:,}行には面ごとの録音や曲名未確認の記録も含まれます。

## 主なページ

- [ホーム]({site})
- [作品一覧]({site}archive/)
- [シリーズと別名義]({site}series/)
- [アーティスト別・曲名索引]({site}tracks/#artist-directory)
- [編集者と資料の扱い]({site}about/)

## 関連名義

- [DULO/KILO a.k.a DJ KIYO]({site}archive/?series=DULO%2FKILO%20a.k.a%20DJ%20KIYO) にはDULO BEATSや共作も含みます。
- [The Boot Conductor]({site}archive/?series=The%20Boot%20Conductor) にはHEALING BASICSも含みます。

## 記録の読み方

- 作品名義と収録曲のアーティストを区別しています。各作品ページに掲載した版、出典、日付の根拠があります。
- 所蔵リストへの登録年、盤面に印刷された年、再発年、発売予定と初出は区別しています。「頃」「以降」は推定です。
- ★はその版の全曲掲載を確認できた作品です。録音ファイルや聴き取り候補は曲目索引から除いています。
- 音楽評には公開資料と曲順に基づく記事があります。WhoSampledの検索リンクはサンプリング関係を証明しません。
- 掲載作品はすべてDJ Naoyaman Collection（宮崎直哉所蔵）です。掲載画像の権利・出典は作品の所蔵とは別に管理します。
- ジャケットの参考復元と実物資料を区別しています。音源のダウンロードは提供していません。

## データ

- [全作品の名義・収録曲・出典]({site}llms-full.txt)
- [サイトマップ]({site}sitemap.xml)
- [RSS]({site}feed.xml)
"""
output['llms.txt']=guide
full=[guide,'## 全作品']
for m in works.values():
    url=site+path_for(m)
    lines=['### ['+display(m)+']('+url+')','',m['artist']+' ／ '+(m['label'] or '発売時期未確認')+' ／ '+('・'.join(m['formats']) or '形式未確認'),
           'シリーズ　'+' ／ '.join(m['series']),'',m['summary']]
    if m.get('edition') or m.get('timeInfo'):lines+=['',m.get('edition') or m.get('timeInfo')]
    if m.get('review'):lines+=['','[音楽評「'+m['review']+'」]('+url+'#review)']
    tracks=[t for t in m['tracks'] if t['eligible']]
    if tracks:
        lines+=['','収録曲'+('（全曲確認済み）' if m['complete'] and len(m['tracks'])==len(tracks) else '（曲名とアーティストの記録があるもの）'),'']
        for t in tracks:
            lines.append('- '+str(t.get('side') or '')+str(t['no'])+'　'+t['artist']+('（推定）' if t['estimated'] else '')+' — '+t['title'])
    else:lines+=['','曲別索引への掲載なし。']
    lines+=['','[掲載資料・出典]('+url+'#sources)' if 'id="sources"' in m['body'] else '[基本情報]('+url+'#information)']
    full.append('\n'.join(lines))
output['image-inventory.json']=json.dumps({'schemaVersion':1,'collection':rights['collection'],
    'works':[{'id':m['id'],'title':m['title'],'collection':collection_name} for m in works.values()],
    'images':inventory},ensure_ascii=False,indent=2)+'\n'
output['llms-full.txt']='\n\n'.join(full)+'\n'
for path,content in output.items():
    target=D/path
    target.parent.mkdir(exist_ok=True,parents=True)
    target.write_text(content,encoding='utf-8')
print(json.dumps({'pages':len(urls),'works':count,'images':sum(map(len,pictures.values())),'tracks':data['entries'],'index':len(data['index']),'boot':digest}))

