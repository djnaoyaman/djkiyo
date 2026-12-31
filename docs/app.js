(async () => {
  'use strict';
  const sourceMixes = window.KIYO_DATA || [];
  // Keep verified release facts separate from the source collection.
  const scriptURL = document.currentScript.src;
  const readEditions = async name => {
    try {
      const response = await fetch(new URL(name, scriptURL), {cache:'no-cache',signal:AbortSignal.timeout(8000)});
      return response.ok ? await response.json() : {};
    } catch { return {}; } // The original catalog remains available.
  };
  const [editions, collectionEditions, updates, imageDescriptions] = await Promise.all([
    readEditions('cassette-editions.json'), readEditions('collection-editions.json'), readEditions('catalog-updates.json'),
    readEditions('image-descriptions.json')
  ]);
  const catalogIds = new Set(sourceMixes.map(m=>m.id));
  const additionalMixes = [...Object.entries(editions), ...Object.entries(collectionEditions), ...Object.entries(updates.works||{})].flatMap(([id,edition]) =>
    edition?.work?.id===id && !catalogIds.has(id) ? [edition.work] : []);
  const MIXES = [...sourceMixes,...additionalMixes].map(m => {
    const collection = collectionEditions[m.id];
    const labelCD = collection?.orderBasis === 'label_cd';
    const catalogCD = collection?.orderBasis === 'catalog_cd';
    // A printed CD sequence can document every track without listing timings.
    const creditMatches = (t,i) => !t.sourceRow || (t.sourceRow===m.tracks[i]?.sourceRow &&
      t.sourceTitle===m.tracks[i].title && t.sourceArtist===m.tracks[i].artist);
    if (collection && Array.isArray(collection.tracks) &&
        Number.isInteger(collection.entryCount) && collection.tracks.length === collection.entryCount &&
        collection.tracks.length && collection.tracks.every((t,i)=>
          t.number===i+1 && t.artist && t.title && (!catalogCD || creditMatches(t,i)) &&
          (catalogCD && !collection.timeSource ? t.duration==null : labelCD ? Number.isInteger(t.disc) && t.disc>0 && t.duration==null : /^\d+:[0-5]\d$/.test(t.duration)))) {
      const release = collection.release;
      return {...m, ...(release?{...release,sources:[...m.sources,...release.sources]}:{}),
        collectionEdition:collection, sourceCollectionTracks:m.tracks,
        ...(m.id==='neo-comfort-14'?{editorNotes:m.editorNotes.map((n,i)=>i===0?
          {...n,text:'公式のアーティスト一覧とは別に、DJ Naoyamanのライブラリデータから27項目を掲載しました。製品版の曲順と同一とは確認していません。'}:
          {...n,text:'アートワークはYOHEI FROM MOCROCK。紙ジャケット仕様の作品です。製品版の情報はレーベルの公開資料によります。'})}:{}),
        tracks:collection.tracks.map((t,i)=>({...t, ...(catalogCD?{sourceUrl:collection.formatSource}:{}), ...(labelCD?{side:'CD '+t.disc,displayNumber:i-collection.tracks.findIndex(x=>x.disc===t.disc)+1,sourceUrl:collection.formatSource}:{}), identification:collection.source+'。'}))};
    }
    const edition = editions[m.id];
    if (!edition || !/^https:\/\/www\.discogs\.com\/release\/\d+(?:-[^/]+)?$/.test(edition.source) ||
        edition.format !== 'Cassette' || !Array.isArray(edition.tracks) || !edition.sideCounts ||
        !edition.tracks.length || !edition.tracks.every(t=>t.artist && t.title) ||
        Object.entries(edition.sideCounts).some(([side,n])=>edition.tracks.filter(t=>t.side===side).length!==n) ||
        Object.values(edition.sideCounts).reduce((a,b)=>a+b,0)!==edition.tracks.length) return m;
    return {...m, cassetteEdition:edition, sourceCollectionTracks:m.tracks, tracks:edition.tracks.map(t=>({
      ...t, sourceUrl:edition.source, identification:'Discogsのカセット版で確認した収録情報。'
    }))};
  }).map(decorateMix);
  function decorateMix(m) {
    const patch=updates.works?.[m.id];
    if(!patch) return m;
    const {corrections=[],officialList=patch.insertList,official,review,title,artistRoster,trackNote,provisional,synopsis}=patch;
    // The printed sequence is independent of the original collection's file order.
    const printedList=patch.printedList;
    let tracks=printedList ? printedList.tracks.map(t=>({...t,sourceUrl:printedList.source,
      identification:t.identification||(t.artist?'曲名と掲載順は提供原画像、名義は所蔵リストに基づきます。':'提供原画像に曲名のみ記載。名義は未確認です。')})) : officialList ? officialList.tracks.map(t=>({...t,sourceUrl:officialList.source,identification:officialList.orderType==='insert'?'カセットの付属曲目表と照合。':'Royal Collective掲載の曲順。'})) :
      m.tracks.map(t=>{
        const edit=corrections.find(c=>c.number===t.number && (c.side||'')===(t.side||'') && c.before[0]===t.artist && c.before[1]===t.title);
        if(!edit) return t;
        const artist=edit.artist||t.artist, name=edit.title||t.title;
        return {...t,artist,title:name,sourceTitle:t.sourceTitle||t.title,sourceArtist:t.sourceArtist||t.artist,
          duration:/^\d+:[0-5]\d$/.test(edit.duration)?edit.duration:t.duration,
          entryNote:edit.note||t.entryNote, creditSources:edit.sources,
          identification:'曲名・名義を資料と照合。', searchEligible:edit.searchEligible??Boolean(name && artist && artist!=='アーティスト未確認' && !/^トラック\d+$/.test(name)),
          titleStatus:'source_catalog_title',artistStatus:edit.estimated?'estimated':'checked'};
      });
    // A sequence identified on the collection recording is separate from label credits.
    if (patch.listeningList?.length && patch.listeningList.every((t,i)=>t.number===i+1 && t.artist && t.title)) {
      tracks=patch.listeningList.map(t=>({...t,identification:'所蔵音源をもとに当アーカイブで整理した曲目です。'}));
    }
    // Preserve the original anchors and printed numbers when a tape or CD has unlisted tracks.
    for(const extra of patch.recordingExtras||[]){
      const at=tracks.findIndex(t=>t.side===extra.side && (extra.after===0 || t.number===extra.after));
      if(at<0 || !/^[a-z-]+$/.test(extra.number) || tracks.some(t=>t.side===extra.side && t.number===extra.number))continue;
      tracks.splice(at+(extra.after===0?0:1),0,{...extra,unlisted:true});
    }
    // Album credits need not match the original collection's track artists.
    if(patch.trackCredit) tracks=tracks.map(t=>({...t,artist:patch.trackCredit,
      sourceArtist:t.sourceArtist||t.artist,sourceTitle:t.sourceTitle||t.title,
      identification:patch.trackCreditNote||t.identification}));
    const split=patch.sideSplit;
    const splitOK=split && tracks.length===split.length && tracks[split.after-1]?.title===split.last && tracks[split.after]?.title===split.first;
    if(splitOK)tracks=tracks.map((t,i)=>({...t,side:i<split.after?'A':'B',
      displayNumber:i<split.after?i+1:i+1-split.after,sourceUrl:split.source,
      identification:'面と曲順はepmdさんの写真に写るカセットの曲目カードで照合。'}));
    const renamed=title||m.title;
    const formats=patch.editionFormats || (m.formats?.length?m.formats:patch.formats||[...new Set((official||[]).map(s=>s.label))]);
    const cited=(official||[]).map(s=>({url:s.url,label:'Royal Collective · '+s.label}));
    const cleanedNotes=(m.editorNotes||[]).map(n=>{
      if(!corrections.length||n.title!=='曲目を辿るために'||!n.text.startsWith('原本には'))return n;
      const examples=tracks.filter(t=>t.searchEligible!==false && t.artist && t.title).slice(0,3);
      return {...n,text:examples.map(t=>t.artist+'「'+t.title+'」').join('、')+'などを収録。名義や曲名を訂正した箇所は、各曲を開くと元の記録と照合資料を確認できます。'};
    });
    const editorNotes=patch.editorNotes || (officialList ? [{title:'掲載した版について',text:officialList.note},...(m.editorNotes||[]).slice(0,1)] :
      cleanedNotes);
    const recordings=patch.recordingCredits ? (m.recordings||[]).map((r,i)=>({...r,...patch.recordingCredits[i]})) : m.recordings;
    return {...m,series:patch.series||m.series,otherSeries:patch.otherSeries,
      listedArtist:patch.displayCredit?patch.artist:null,confirmedType:patch.confirmedType,connections:patch.connections,
      subtitle:patch.subtitle??m.subtitle,editionLabel:patch.editionLabel,
      editorialKind:patch.editorialKind||m.editorialKind,artist:patch.artist||m.artist,label:patch.label||m.label,catalogNumber:patch.catalogNumber||m.catalogNumber,
      listenLog:patch.listenLog,sourceMemo:patch.sourceMemo,sideSplit:splitOK?split:null,
      recordingChecked:patch.recordingChecked,trackBasis:patch.trackBasis||m.trackBasis,listingHeading:patch.listingHeading||m.listingHeading,
      tracklistEditionNote:patch.tracklistEditionNote??m.tracklistEditionNote,listingNote:patch.listingNote,decade:patch.decade||m.decade,publishedDuration:patch.publishedDuration||m.publishedDuration,
      printedMinutes:patch.printedMinutes,printedList,trackComparison:patch.trackComparison,aliases:patch.aliases,searchTerms:patch.searchTerms,
      sourceCollectionTracks:printedList?m.tracks:m.sourceCollectionTracks,
      sourceScopeNote:patch.sourceScopeNote||m.sourceScopeNote,recordings,collectionNotes:patch.collectionNotes,photoView:patch.photoView,official,officialPhoto:patch.officialPhoto,officialList,review,provisional,trackNote,tracks,title:renamed,formats,editorNotes,
      artistRoster:artistRoster||m.artistRoster,originalTitle:m.title,
      synopsis:synopsis||(m.synopsis||'').replace(m.title,renamed),
      sources:[...cited,...(patch.sources||[]),...(m.sources||[]),...(review?.sources||[])]};
  }
  // Cross-list a release in artist and series views without duplicating the record.
  const seriesOf = m => [m.series,...(m.otherSeries||[])];
  const seriesNames = [...new Set(MIXES.flatMap(seriesOf))];
  const seriesLink = name => `<a href="${appUrl('/archive/')}?series=${encodeURIComponent(name)}">${e(name)}</a>`;
  const releaseDates = window.KIYO_RELEASE_DATES || {};
  const releaseDateNotes = window.KIYO_RELEASE_DATE_NOTES || {};
  const releaseDate = m => releaseDates[m.id]?.date || '';
  const releaseSortKey = m => {
    const year=releaseDates[m.id]?.year ?? m.releaseYear;
    return releaseDate(m) || (Number.isInteger(year) ? String(year) : '');
  };
  // Estimated dates and lower bounds guide sorting only. Never publish them as exact dates.
  const estimatedRelease = m => !releaseSortKey(m) && (releaseDateNotes[m.id]?.estimatedDate || releaseDateNotes[m.id]?.estimatedFrom);
  const releaseOrderKey = m => releaseSortKey(m) || estimatedRelease(m) || releaseDateNotes[m.id]?.sortReference || '';
  const compareReleaseDate = (a,b,direction=1) => {
    const aa=releaseOrderKey(a),bb=releaseOrderKey(b);
    if(!aa || !bb) return Number(Boolean(bb))-Number(Boolean(aa));
    const monthOrder=bb.slice(0,7).localeCompare(aa.slice(0,7));
    if(aa.slice(0,4)===bb.slice(0,4) && (aa.length===4 || bb.length===4)) return bb.length-aa.length;
    if(monthOrder) return direction * monthOrder;
    return aa.length===bb.length ? direction * bb.localeCompare(aa) : bb.length-aa.length;
  };
  // The original Royalty cassette series numbers establish sequence where dates have different precision.
  const royaltyVolume = {'freshmode-ed26ab1b':4,'give-me-a-break-7d1ad41b':5,'conception-460af379':8,'inspiration-box-cbff62eb':9};
  const compareRoyaltyDate = (a,b,direction=1) => {
    const aa=releaseOrderKey(a),bb=releaseOrderKey(b),av=royaltyVolume[a.id],bv=royaltyVolume[b.id];
    if(aa&&bb&&aa.slice(0,4)===bb.slice(0,4)&&av&&bv) return direction*(bv-av);
    return compareReleaseDate(a,b,direction);
  };
  const DEFAULT_SORT = 'newest';
  const GALLERY = MIXES.filter(m => m.recordType !== 'related').sort(compareReleaseDateNewest);
  function compareReleaseDateNewest(a,b) { return compareReleaseDate(a,b); }
  const firstTapeLabel = m => releaseDates[m.id]?.qualifier ? 'カセット（'+releaseDates[m.id].qualifier+'）' : 'カセット初出';
  const releaseLabel = m => {
    const original=releaseSortKey(m).replaceAll('-','.') || releaseDateNotes[m.id]?.displayLabel || '';
    const reissue=releaseDates[m.id]?.reissue;
    if(m.editionLabel)return original+' · '+(m.formats.includes('配信')?'配信版':'CD版');
    return reissue ? original+'年 '+firstTapeLabel(m)+' ／ '+reissue.year+'年 '+reissue.format+'再発' : original;
  };
  const releaseTime = (m,className='') => {
    const value=releaseSortKey(m);
    const cls=className?' class="'+className+'"':'';
    const reissue=releaseDates[m.id]?.reissue;
    if(value && reissue){
      const detail=className==='mix-release-month';
      const originalTime=`<time datetime="${e(value)}">${e(value)}${detail?'年 '+e(firstTapeLabel(m)):' Tape'}</time>`;
      const reissueTime=`<time datetime="${e(reissue.year)}">${e(reissue.year)}${detail?'年 ': ' '}${e(reissue.format)}${detail?'再発':''}</time>`;
      return `<span${cls}>${originalTime}${detail?' ／ ':' · '}${reissueTime}</span>`;
    }
    const qualifier=className==='mix-release-month' && releaseDates[m.id]?.qualifier;
    const reference=releaseDateNotes[m.id]?.displayDate;
    const label=releaseDateNotes[m.id]?.displayLabel;
    if(!value && label)return `<span${cls}>${e(label)}</span>`;
    return value ? `<time${cls} datetime="${e(value)}">${e(releaseLabel(m))}${qualifier?'（'+e(qualifier)+'）':''}</time>` : reference ? `<span${cls} title="発売日ではありません">${e(reference.replaceAll('-','.'))}（作品名）</span>` : `<span${cls}>発売時期未確認</span>`;
  };
  const STATS = window.KIYO_STATS || {};
  const declaredBase = document.querySelector('meta[name="app-base"]')?.content?.trim() || '/';
  const APP_BASE = declaredBase.startsWith('/') && !declaredBase.startsWith('//') && !/[?#\\]/.test(declaredBase)
    ? declaredBase.replace(/\/+$/, '') + '/' : '/';
  const appUrl = value => {
    const url = String(value ?? '');
    if (!url || /^(?:[a-z][a-z\d+.-]*:|\/\/|#|\?)/i.test(url)) return url;
    if (APP_BASE !== '/' && (url === APP_BASE.slice(0,-1) || url.startsWith(APP_BASE))) return url;
    return APP_BASE + url.replace(/^\/+/, '');
  };
  const localPath = location.pathname === APP_BASE.slice(0,-1) ? '/'
    : location.pathname.startsWith(APP_BASE) ? '/' + location.pathname.slice(APP_BASE.length) : location.pathname;
  const PATH = localPath.replace(/\/index\.html$/, '/').replace(/\/+$/, '') || '/';
  const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const normalize = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const searchKey = s => normalize(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').normalize('NFC');
  const matches = (haystack, query) => { const h=searchKey(haystack), q=searchKey(query), compact=h.replace(/ /g,''); return !q || q.split(' ').every(word=>h.includes(word)||compact.includes(word)); };
  const num = n => Number(n || 0).toLocaleString('ja-JP');
  const mixUrl = m => appUrl(`/mixes/${encodeURIComponent(m.id)}/`);
  const trackNumber = t => t.unlisted?'＋':String(t.displayNumber ?? t.number).padStart(2,'0');
  const trackId = t => `track-${String(t.side || 'list').replace(/\s+/g,'-')}-${t.number}`;
  const formatLabel = m => m.formats?.length ? m.formats.join(' / ') : '形式未確認';
  const completeTracklistLabel = m => (m.tracklistComplete === true || (m.cassetteEdition && m.cassetteEdition.verificationStatus !== 'source-disagreement')) ? 'トラックリスト全曲確認済み' : '';
  const completeTracklistMark = m => {
    const label=completeTracklistLabel(m);
    return label ? `<span class="tracklist-complete" title="${e(label)}"><span aria-hidden="true">★</span><span class="visually-hidden">${e(label)}</span></span>` : '';
  };
  const caption = m => m.trackBasis || (m.printedList ? 'PRINTED TRACKLIST' : m.collectionEdition?.orderBasis==='catalog_cd' ? 'CD TRACKLIST' : m.officialList ? (m.officialList.orderType==='insert'?'CASSETTE INSERT':'ROYAL COLLECTIVE TRACKLIST') : m.collectionEdition ? 'COLLECTION TRACKLIST' : m.cassetteEdition ? (completeTracklistLabel(m) ? 'COMPLETE CASSETTE TRACKLIST' : 'CASSETTE TRACKLIST') : m.editorialKind === 'original_notes' ? 'TRACKLIST & NAOYAMAN’S NOTES' : m.tracks.length ? 'TRACKLIST FROM THE COLLECTION' : m.recordings?.length ? 'RECORDING LOG' : 'RELEASE INFORMATION');
  const sourceCount = MIXES.filter(m=>m.sourceAlbumLabel).length;
  const sourceRows = MIXES.reduce((n,m)=>n+(m.sourceRowCount || 0),0);
  const relatedCount = MIXES.length - GALLERY.length;
  const eligibleTrack = t => t.searchEligible !== false && t.title && t.artist;
  const namedTracks = MIXES.flatMap(m=>m.tracks.filter(eligibleTrack).map(t=>({mix:m,track:t})));
  const trackMap = new Map();
  namedTracks.forEach(({mix,track})=>{const key=normalize(track.artist+' '+track.title);if(!trackMap.has(key))trackMap.set(key,[]);trackMap.get(key).push({mix,track});});
  const external = (url,label,cls='small-link') => url ? `<a class="${cls}" href="${e(url)}" target="_blank" rel="noopener noreferrer">${label}<span class="visually-hidden">（別のタブで開く）</span></a>` : `<span>${label}</span>`;
  const icon = name => ({search:'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>',grid:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><rect x="14" y="14" width="6" height="6"/></svg>',list:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1"/></svg>',menu:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>'})[name] || '';
  const highArtwork = m => window.KIYO_ARTWORK?.[m.id];
  // Keep the artist credit and title separate from the description of this particular scan.
  function imageSubject(m) {
    const title='『'+m.title+'』';
    if (/DJ KIYO/i.test(m.title)) return title;
    if (m.artist==='HIFANA') return 'HIFANA'+title+'（DJ KIYO参加）';
    if (m.id.startsWith('five-blunt-burning-')) return title+'（DJ KIYOは第2巻A面を担当）';
    if (m.artist==='The Boot Conductor' && m.title.startsWith(m.artist)) return title+'（DJ KIYO）';
    const credit=m.artist||'DJ KIYO';
    return credit+(/DJ KIYO/i.test(credit)?'':'（DJ KIYO）')+title;
  }
  function imageCaption(m,src,role='covers',fallback='ジャケット') {
    const art=highArtwork(m);
    const description=imageDescriptions[role]?.[src] || fallback;
    const restored=role==='covers' && art?.kind==='reconstruction';
    return imageSubject(m)+(restored?'（参考復元）':'')+'　'+description;
  }
  function imageLink(m,src,label) {
    const note=imageDescriptions.linked?.[src];
    const hint=note?'<span class="visually-hidden">　'+e(imageSubject(m)+'　'+note)+'</span>':'';
    return external(appUrl(src),e(label)+hint,'artwork-zoom');
  }
  function artwork(m,opts={}) {
    const hi = highArtwork(m);
    const caption=opts.caption || imageCaption(m,hi?.cover || m.cover);
    const alt=e(caption);
    if(hi?.studioPanel){
      return `<span class="studio-jacket studio-photo"><img src="${e(appUrl(hi.cover))}" style="clip-path:polygon(${e(hi.studioPanel)})" alt="${alt}" width="${hi.width}" height="${hi.height}" ${opts.priority?'fetchpriority="high"':'loading="lazy"'}></span>`;
    }
    if(hi?.studioRestoration){
      return `<span class="studio-jacket" data-studio-key="${e(m.id)}"><img src="${e(appUrl(hi.cover))}" alt="${alt}" width="${hi.width}" height="${hi.height}" ${opts.priority?'fetchpriority="high"':'loading="lazy"'}></span>`;
    }
    const tape = (hi?.artworkFormat === 'Cassette' || (m.formats?.includes('Cassette') && !m.formats.includes('CD'))) ? ' data-tape-jacket' : '';
    const front=window.KIYO_ARTWORK_FRONTS?.[m.id];
    if(front && !hi?.cdDesign){
      const [w,h]=front.sourceSize.map(Number);
      const [fw,fh]=front.frame||[1000,1000];
      return `<span class="front-on" data-art-key="${e(m.id)}" data-frame-width="${fw}" style="aspect-ratio:${fw}/${fh};--fit-width:${Math.min(100,100*fw/fh)}%"><img src="${e(appUrl(front.asset))}" alt="${alt}" width="${w}" height="${h}" style="width:${w}px;height:${h}px;transform:scale(var(--front-scale,0)) matrix3d(${e(front.transform)})" ${opts.priority?'fetchpriority="high"':opts.decorative?'decoding="async"':'loading="lazy" decoding="async"'}></span>`;
    }

    const widths=hi?.preview && !opts.priority
      ? ` srcset="${e(appUrl(hi.preview))} 640w, ${e(appUrl(hi.cover))} ${Number(hi.width)}w" sizes="${opts.decorative?'(max-width: 600px) 68vw, (min-width: 1390px) 500px, 36vw':'(max-width: 760px) 45vw, (max-width: 1100px) 30vw, 25vw'}"`
      : '';
    if(hi) return `<img${tape} src="${e(appUrl(hi.cover))}"${widths} alt="${alt}" width="${Number(hi.width)}" height="${Number(hi.height)}" ${opts.priority?'fetchpriority="high"':opts.decorative?'decoding="async"':'loading="lazy" decoding="async"'}>`;
    if(m.cover) return `<img${tape} src="${e(appUrl(m.cover))}" alt="${alt}" width="${m.imageWidth || 600}" height="${m.imageHeight || 600}" ${opts.priority?'fetchpriority="high"':opts.decorative?'decoding="async"':'loading="lazy" decoding="async"'}>`;
    const hue = [...m.id].reduce((n,c)=>n+c.charCodeAt(0),0) % 75 + 20;
    return `<div class="catalog-sleeve" style="--sleeve-hue:${hue}" ${opts.decorative?'aria-hidden="true"':'role="img" aria-label="'+e(m.title)+' — ジャケット未確認"'}><span class="sleeve-top">ジャケット未確認</span><strong>${e(m.title)}</strong><span class="sleeve-bottom"><span>NO. ${String(m.sourceAlbumOrdinal || MIXES.indexOf(m)+1).padStart(3,'0')}</span><span>DJ KIYO</span></span></div>`;
  }
  window.KIYO_GALLERY=GALLERY;
  // The measured photograph stays in an ordinary clipped HTML frame. A CSS
  // scale converts its original pixel coordinates to the card's actual width.
  function sizeJacket(frame,width) {
    if(width>0) frame.style.setProperty('--front-scale',String(width/Number(frame.dataset.frameWidth)));
  }
  const jacketObserver=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{
    for(const entry of entries) sizeJacket(entry.target,entry.contentRect.width);
  }):null;
  // WebKit can flatten the perspective terms of a CSS matrix when painting
  // an image. For oblique photos, sample only the measured paper quadrilateral
  // on a 2D display surface. The original image and credit link are retained.
  function paintFront(frame) {
    const info=window.KIYO_ARTWORK_FRONTS?.[frame.dataset.artKey];
    const img=frame.querySelector('img');
    if(!info || !img || frame.querySelector('canvas'))return;
    const [a,d,,g,b,e,,h,,,,,c,f]=info.transform.split(',').map(Number);
    if(!g&&!h)return; // Affine crops need no per-pixel projection.
    const render=()=>{
      if(!frame.isConnected||!img.naturalWidth||frame.querySelector('canvas'))return;
      const [fw,fh]=info.frame;
      const length=(i,j)=>Math.hypot(info.corners[i][0]-info.corners[j][0],info.corners[i][1]-info.corners[j][1]);
      const scale=Math.min((frame.closest('.detail-cover')?1440:640)/Math.max(fw,fh),Math.max(length(0,1)/fw,length(3,2)/fw,length(0,3)/fh,length(1,2)/fh));
      const W=Math.round(fw*scale), H=Math.round(fh*scale);
      const [sw,sh]=info.sourceSize;
      const raw=document.createElement('canvas'), canvas=document.createElement('canvas');
      raw.width=sw; raw.height=sh; canvas.width=W; canvas.height=H;
      const src=raw.getContext('2d',{willReadFrequently:true}), ctx=canvas.getContext('2d');
      if(!src || !ctx)return;
      src.drawImage(img,0,0,sw,sh);
      const pixels=src.getImageData(0,0,sw,sh).data;
      raw.width=raw.height=0;
      const output=ctx.createImageData(W,H), out=output.data;
      // Invert the source-to-frame homography at pixel centres.
      const A=e-f*h,B=c*h-b,C=b*f-c*e,D=f*g-d,E=a-c*g,F=c*d-a*f,G=d*h-e*g,J=b*g-a*h,K=a*e-b*d;
      let pos=0;
      for(let row=0;row<H;row++){
        const v=(row+.5)*fh/H;
        for(let col=0;col<W;col++){
          const u=(col+.5)*fw/W, q=1/(G*u+J*v+K);
          const x=Math.max(0,Math.min(sw-1,(A*u+B*v+C)*q-.5));
          const y=Math.max(0,Math.min(sh-1,(D*u+E*v+F)*q-.5));
          const ix=Math.min(sw-2,Math.floor(x)), iy=Math.min(sh-2,Math.floor(y));
          const tx=x-ix,ty=y-iy, p=4*(ix+sw*iy), r=p+sw*4;
          for(let ch=0;ch<4;ch++){
            const top=pixels[p+ch]*(1-tx)+pixels[p+4+ch]*tx;
            const bottom=pixels[r+ch]*(1-tx)+pixels[r+4+ch]*tx;
            out[pos++]=top*(1-ty)+bottom*ty;
          }
        }
      }
      ctx.putImageData(output,0,0);
      canvas.setAttribute('aria-hidden','true');
      frame.append(canvas);
      frame.classList.add('projected');
    };
    if(img.complete)render();
    else img.addEventListener('load',render,{once:true});
  }
  // Studio cover colorways share a photographed printing stencil. Recolor that
  // exact photographed contour; never use AI-drawn lines or substitute motifs.
  // The source photo is unchanged and stays visible if the reference fails.
  const studioTemplates=new Map(),studioCanvases=new Map();
  function paintStudio(frame){
    const id=frame.dataset.studioKey,info=window.KIYO_ARTWORK?.[id]?.studioRestoration;
    if(!info||frame.dataset.restoring)return;
    frame.dataset.restoring='true';
    const show=master=>{
      if(!frame.isConnected)return;
      const canvas=document.createElement('canvas');canvas.width=master.width;canvas.height=master.height;
      const ctx=canvas.getContext('2d');if(!ctx)return;
      ctx.drawImage(master,0,0);canvas.setAttribute('aria-hidden','true');frame.append(canvas);frame.classList.add('studio-rendered');
    };
    if(studioCanvases.has(id)){show(studioCanvases.get(id));return;}
    const src=appUrl(info.template);
    if(!studioTemplates.has(src)){
      const image=new Image();
      studioTemplates.set(src,new Promise((resolve,reject)=>{image.onload=()=>resolve(image);image.onerror=reject;image.src=src;}));
    }
    studioTemplates.get(src).then(image=>{
      if(studioCanvases.has(id)){show(studioCanvases.get(id));return;}
      const [sx,sy,sw,sh]=info.sourceRect,mask=document.createElement('canvas');
      mask.width=sw;mask.height=sh;
      const mc=mask.getContext('2d',{willReadFrequently:true});if(!mc)return;
      mc.drawImage(image,sx,sy,sw,sh,0,0,sw,sh);
      const pix=mc.getImageData(0,0,sw,sh);
      for(let i=0;i<pix.data.length;i+=4){
        // RGB from the actual photograph: dark ink R≈38, pink stencil R≈167.
        const t=Math.max(0,Math.min(1,(pix.data[i]-48)/(157-48)));
        pix.data[i]=info.motifColor[0];pix.data[i+1]=info.motifColor[1];pix.data[i+2]=info.motifColor[2];pix.data[i+3]=255*t;
      }
      mc.putImageData(pix,0,0);
      const c=document.createElement('canvas');c.width=c.height=800;
      const cx=c.getContext('2d');if(!cx)return;
      const rgb=v=>`rgb(${v.join(',')})`;cx.scale(4,4);
      // The archive presents the series on white. Keep the photographed paper values in the source data.
      cx.fillStyle='#fff';cx.fillRect(0,0,200,200);
      cx.fillStyle=rgb(info.panelColor);cx.fillRect(...info.panel);
      const [x,y,w,h]=info.motif;
      if(info.rotate){cx.save();cx.translate(x+w/2,y+h/2);cx.rotate(Math.PI);cx.drawImage(mask,-w/2,-h/2,w,h);cx.restore();}
      else cx.drawImage(mask,x,y,w,h);
      studioCanvases.set(id,c);show(c);
    }).catch(()=>{}); // original image is the safe fallback
  }
  function fitJackets(root){
    for(const frame of root.querySelectorAll('[data-studio-key]'))paintStudio(frame);
    for(const frame of root.querySelectorAll('.front-on')){
      paintFront(frame);
      if(jacketObserver) jacketObserver.observe(frame);
      else sizeJacket(frame,frame.clientWidth);
    }
  }
  function releaseJackets(root){
    if(jacketObserver) root.querySelectorAll('.front-on').forEach(frame=>jacketObserver.unobserve(frame));
  }
  if(!jacketObserver) window.addEventListener('resize',()=>fitJackets(document));
  window.KIYO_UI={artwork,formatLabel,caption,mixUrl,appUrl,fitJackets,releaseJackets};
  const navLinks=[['/archive/','ARCHIVE'],['/series/','SERIES'],['/tracks/','TRACKS'],['/about/','ABOUT']];
  const active=PATH.startsWith('/mixes/')?'/archive':PATH;
  const nav=()=>navLinks.map(([url,label])=>`<a href="${e(appUrl(url))}" ${active===url.slice(0,-1)?'aria-current="page"':''}>${label}</a>`).join('');
  const brandLogo=(dark=false)=>{
    const color=dark?'white':'black';
    return `<picture class="brand-logo"><source media="(max-width: 360px)" srcset="${appUrl(`/assets/brand/kiyo-wordmark-${color}-transparent.svg`)}" width="1200" height="400"><source media="(max-width: 760px)" srcset="${appUrl(`/assets/brand/kiyo-compact-${color}-transparent.svg`)}" width="1200" height="320"><img src="${appUrl(`/assets/brand/kiyo-horizontal-${color}-transparent.svg`)}" alt="DJ KIYO MIXTAPE ARCHIVE" width="1800" height="420" decoding="async"></picture>`;
  };
  const header=()=>`<header class="site-header wrap"><a class="brand" href="${appUrl('/')}" aria-label="DJ KIYO MIXTAPE ARCHIVE ホーム">${brandLogo(PATH==='/')}</a><nav class="main-nav" aria-label="メインメニュー">${nav()}</nav><div class="header-credit">CURATED & WRITTEN BY<br><strong><a href="https://djnaoyaman.github.io/" aria-label="DJ NaoyamanのMINAへ">MINA a.k.a DJ Naoyaman</a></strong></div><button class="menu-toggle" aria-label="メニューを開く" aria-expanded="false" aria-controls="mobile-nav">${icon('menu')}${PATH==='/'?'<span class="gallery-menu-word">Menu</span>':''}</button><a class="search-link" href="${appUrl('/archive/?focus=search')}" aria-label="アーカイブを検索">${icon('search')}<span>検索</span></a><nav class="mobile-nav" id="mobile-nav" aria-label="モバイルメニュー">${nav()}<a class="creator-link" href="https://djnaoyaman.github.io/" aria-label="DJ NaoyamanのMINAへ">MINA a.k.a DJ Naoyaman</a></nav></header>`;
  const footer=()=>`<footer class="site-footer wrap"><div><a href="${appUrl('/')}" class="footer-brand" aria-label="DJ KIYO MIXTAPE ARCHIVE ホーム">${brandLogo()}</a><p class="footer-caption">あの曲の、ひとつ前。</p></div><div class="footer-right"><p>Curated & Written by <a href="${appUrl('/about/')}">MINA a.k.a DJ Naoyaman</a></p><p>個人で編んでいる非公式アーカイブです。<br>資料と写真の出どころは、各作品のページに記しました。</p><p>${external("https://royalcollective.stores.jp/","Royal Collective 公式ストア ↗","text-link")}</p><p><a href="https://djnaoyaman.github.io/">MINA</a>　／　<a href="${appUrl('/feed.xml')}">RSS</a></p><p><a href="${appUrl('/about/#editorial')}">編集方針と情報提供</a>　／　<a href="${appUrl('/about/#privacy')}">アクセス解析</a></p></div></footer><div class="footer-bottom wrap">INDEPENDENT MUSIC ARCHIVE · EST. 2026 · ${MIXES.length} CATALOG RECORDS</div>`;
  const crumbs=items=>`<nav class="breadcrumb" aria-label="パンくずリスト"><ol><li><a href="${appUrl('/')}">ホーム</a></li>${items.map(it=>`<li>${it.url?`<a href="${e(appUrl(it.url))}">${e(it.title)}</a>`:`<span aria-current="page">${e(it.title)}</span>`}</li>`).join('')}</ol></nav>`;
  function card(m) {
    return `<article class="mix-card"><a href="${mixUrl(m)}" aria-label="${e(m.title+(m.subtitle?' '+m.subtitle:'')+(releaseLabel(m)?' '+releaseLabel(m):''))}の作品情報"><div class="cover-wrap">${artwork(m)}</div><div class="card-meta">${releaseDates[m.id]?.reissue?'':'<span>'+e(formatLabel(m))+'</span>'}${releaseTime(m)}</div><h3>${e(m.title)}${completeTracklistMark(m)}</h3>${m.subtitle?`<p class="subtitle">${e(m.subtitle)}</p>`:''}<p class="card-foot">${e(m.listedArtist||m.series)}${m.tracks.length?' · 曲目'+m.tracks.length+'項目':''}${m.recordings?.length?' · 音源記録'+m.recordings.length+'件':''}</p></a></article>`;
  }
  const options=(values,first)=>`<option value="">${first}</option>${values.map(v=>`<option value="${e(v)}">${e(v)}</option>`).join('')}`;
  const decades=[...new Set(MIXES.map(m=>m.decade).filter(Boolean))].sort();
  function catalog(){return `<div class="filters"><label class="search-field"><span class="visually-hidden">作品名・アーティスト・収録曲を検索</span>${icon('search')}<input id="catalog-search" type="search" placeholder="作品名・アーティスト・曲名で検索" autocomplete="off"></label><label class="select-wrap"><span class="visually-hidden">シリーズで絞り込み</span><select id="series-filter">${options([...seriesNames].sort(),'シリーズ／レーベル')}</select></label><label class="select-wrap"><span class="visually-hidden">作品の種類</span><select id="type-filter"><option value="">すべての掲載記録</option value="mix">ミックスの記録</option><option value="related">関連作品</option></select></label><label class="select-wrap"><span class="visually-hidden">フォーマットで絞り込み</span><select id="format-filter"><option value="">すべての形式</option value="Cassette">カセット</option><option value="CD">CD</option><option value="Digital">デジタル</option><option value="7インチ">7インチ</option><option value="12インチ">12インチ</option><option value="unknown">形式未確認</option></select></label><label class="select-wrap"><span class="visually-hidden">並び順</span><select id="sort-filter"><option value="newest">発売日が新しい順</option><option value="oldest">発売日が古い順</option><option value="featured">アーカイブ順</option><option value="source">元リストの順番</option><option value="title">タイトル順</option></select></label></div><div class="catalog-toolbar"><div class="filter-chips" role="group" aria-label="年代で絞り込み"><button class="chip" data-decade="" aria-pressed="true">すべて</button>${decades.map(d=>`<button class="chip" data-decade="${e(d)}" aria-pressed="false">${e(d==='UNKNOWN'?'年未確認':d)}</button>`).join('')}</div><div class="view-switch" role="group" aria-label="一覧の表示方法"><button data-view="grid" aria-label="ジャケットで表示" aria-pressed="true">${icon('grid')}</button><button data-view="list" aria-label="リストで表示" aria-pressed="false">${icon('list')}</button></div></div><p class="catalog-caveat">★は、確認した版のトラックリストを全曲掲載した作品です。「頃」は推定した時期に、「以降」はその起点となる年月に並べています。時期がわからない作品は発売日順の末尾に並びます。</p><p class="result-count" id="result-count" aria-live="polite"></p><div class="mix-grid" id="mix-grid"></div><nav class="pagination" id="catalog-pages" aria-label="作品一覧のページ"></nav>`;}
  function home(){
    const initialIndex=0;
    const first=GALLERY[initialIndex];
    return `<main id="main" class="gallery-home"><h1 class="visually-hidden">DJ KIYO MIXTAPE ARCHIVE</h1><section class="gallery-shell" aria-label="作品名をスクロールしてミックスを探す">
      <div class="gallery-grid" aria-hidden="true"></div>
      <div class="gallery-stage" id="gallery-stage" aria-hidden="true"><div class="gallery-backdrop"><div class="jacket-orbit">${Array.from({length:7},(_,i)=>`<div class="orbit-sleeve" data-slot="${i}"></div>`).join('')}</div><div class="gallery-vignette"></div></div></div>
      <div class="gallery-viewport" id="gallery-viewport" data-initial-index="${initialIndex}" tabindex="0" aria-label="作品名の一覧。縦スクロール、横スワイプ、方向キーで作品を選べます"><ol class="gallery-titles">${GALLERY.map((m,i)=>{
        const fullTitle=m.title+(m.subtitle?' · '+m.subtitle:'');
        return `<li class="gallery-title-row ${i===initialIndex?'is-active':''}" data-mix-index="${i}"><a href="${mixUrl(m)}" class="gallery-title-link" data-gallery-link="${i}" title="${e(fullTitle)}" aria-label="${e(fullTitle+(releaseLabel(m)?'、'+releaseLabel(m):'')+(completeTracklistLabel(m)?'、'+completeTracklistLabel(m):'')+'。作品を読む')}" ${i===initialIndex?'aria-current="true"':''}><span class="gallery-title">${e(fullTitle)}${completeTracklistMark(m)}</span>${releaseTime(m,'gallery-title-date')}</a></li>`;
      }).join('')}</ol></div>
      <div class="gallery-scroll-cue" aria-hidden="true">Swipe to explore</div>
      <div class="gallery-bottom"><div class="gallery-current"><div class="gallery-count"><span id="gallery-number">${String(initialIndex+1).padStart(3,'0')}</span><span class="gallery-divider">/</span><span>${GALLERY.length}</span></div><p class="visually-hidden" id="gallery-current-caption">${caption(first)}</p></div><div class="gallery-controls"><button id="gallery-prev" aria-label="前の作品" ${initialIndex===0?'disabled':''}>Prev</button><button id="gallery-next" aria-label="次の作品">Next</button><button id="gallery-motion" aria-pressed="false">動きを止める</button></div><a class="gallery-open" id="gallery-open" href="${mixUrl(first)}">作品を読む</a></div>
      <p class="visually-hidden" id="gallery-live" aria-live="polite"></p>
    </section></main>`;
  }
  function archive(){return `<main id="main" class="archive-page wrap">${crumbs([{title:'作品一覧'}])}<section class="page-heading"><p class="eyebrow">THE COLLECTION</p><h1 class="display">MIX ARCHIVE</h1><p>ジャケットは覚えている。タイトルが、どうしても出てこない。そんなときは、年代やカセット、CDの区別からどうぞ。<br>DJ Naoyamanの所蔵リスト${sourceCount}件と、調査で加えた${MIXES.length-sourceCount}作品を掲載しています。</p><div class="archive-stats"><span><strong>${num(MIXES.length)}</strong> 掲載ページ</span><span><strong>${num(sourceRows)}</strong> 元リストの収録情報</span><a href="${appUrl('/archive/?type=related')}">うち${relatedCount}件は関連作品の記録</a></div></section><section class="section" aria-label="作品一覧">${catalog()}</section></main>`;}
  function seriesPage(){
    const names=seriesNames;
    const rows=names.map((name,index)=>{
      const works=MIXES.filter(m=>seriesOf(m).includes(name)).sort(name==='ROYALTY' ? compareRoyaltyDate : compareReleaseDateNewest);
      const id='series-'+index;
      const jackets=works.map(m=>{
        const title=[m.title,m.subtitle].filter(Boolean).join(' ');
        const label=name.length>18 && title.toUpperCase().startsWith(name+' ') ? title.slice(name.length+1) : title;
        return `<a class="series-work" href="${mixUrl(m)}" title="${e(title)}" aria-label="${e(title+(m.editionLabel?' '+m.editionLabel:''))}の作品情報">
          <div class="series-art"><template>${artwork(m)}</template></div>
          <span class="series-title">${e(label)}</span>${m.editionLabel?`<small class="series-edition">${e(m.editionLabel)}</small>`:''}
        </a>`;
      }).join('');
      return `<section class="series-card" aria-labelledby="${id}-title">
        <div class="series-heading"><h2 id="${id}-title" style="text-transform:none">${e(name)}</h2><span>全${works.length}件</span></div>
        <div class="series-covers" id="${id}">${jackets}</div>
        <div class="series-actions">
          <a class="text-link" href="${appUrl('/archive/')}?series=${encodeURIComponent(name)}" aria-label="${e(name)}の作品一覧">このシリーズを見る</a>
          <div class="series-controls" hidden>
            <button type="button" aria-controls="${id}" aria-label="${e(name)}の前の作品"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg></button>
            <button type="button" aria-controls="${id}" aria-label="${e(name)}の次の作品"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg></button>
          </div>
        </div>
      </section>`;
    }).join('');
    return `<main id="main" class="wrap">${crumbs([{title:'シリーズ・レーベル一覧'}])}<section class="page-heading"><p class="eyebrow">ANOTHER WAY INTO THE COLLECTION</p><h1 class="display">SERIES & LABEL</h1><p>同じシリーズを並べると、少しずつ顔つきが変わっていく。<br>ジャケットを横に送って、好きな一枚の前後も覗いてみてください。</p></section><div class="series-grid">${rows}</div></main>`;
  }

  function wireSeries(){
    const rows=document.querySelectorAll('.series-covers');
    const saved=history.state?.seriesRows;
    // Preload the next jacket in either direction without fetching an entire long row.
    function reveal(item){
      const template=item?.querySelector('template');
      if(!template)return;
      template.replaceWith(template.content);
      fitJackets(item);
    }
    const visible='IntersectionObserver' in window ? new IntersectionObserver(entries=>{
      for(const {target,intersectionRatio,isIntersecting} of entries){
        if(!isIntersecting)continue;
        reveal(target.previousElementSibling);
        reveal(target);
        reveal(target.nextElementSibling);
        target.classList.toggle('partial',intersectionRatio<.95);
      }
    },{rootMargin:'420px 0px',threshold:[0,.95]}) : null;
    for(const row of rows){
      const controls=row.closest('.series-card').querySelector('.series-controls');
      const [prev,next]=controls.querySelectorAll('button');
      const items=row.children;
      for(const item of items)visible ? visible.observe(item) : reveal(item);
      const step=()=>items.length>1 ? items[1].getBoundingClientRect().left-items[0].getBoundingClientRect().left : 0;
      const sync=()=>{
        const end=row.scrollWidth-row.clientWidth;
        controls.hidden=end<=1;
        prev.disabled=row.scrollLeft<=1;
        next.disabled=row.scrollLeft>=end-1;
      };
      // Base each arrow step on the actual jacket spacing, including a partial last step.
      function move(direction){
        const width=step();
        if(!width)return;
        const position=row.scrollLeft/width;
        const i=direction>0 ? Math.floor(position+0.02)+1 : Math.ceil(position-0.02)-1;
        row.scrollTo({left:i*width});
      }
      prev.addEventListener('click',()=>move(-1));
      next.addEventListener('click',()=>move(1));
      row.addEventListener('scroll',sync,{passive:true});
      if('ResizeObserver' in window) new ResizeObserver(sync).observe(row);
      else window.addEventListener('resize',sync);
      row.addEventListener('keydown',ev=>{
        if(ev.altKey||ev.ctrlKey||ev.metaKey||ev.shiftKey)return;
        const current=ev.target.closest('.series-work');
        if(!current)return;
        const target={ArrowLeft:current.previousElementSibling,ArrowRight:current.nextElementSibling,
          Home:items[0],End:items[items.length-1]}[ev.key];
        if(!target)return;
        ev.preventDefault();
        target.focus({preventScroll:true});
        target.scrollIntoView({block:'nearest',inline:'nearest'});
      });
      if(saved?.[row.id])row.scrollTo({left:saved[row.id],behavior:'instant'});
      sync();
    }
    // The async catalog may finish after the browser attempts to restore the page.
    if(saved && !location.hash)window.scrollTo({top:history.state.seriesY,behavior:'instant'});
    // Keep each row's position in this history entry when returning from a release.
    window.addEventListener('pagehide',()=>{
      const seriesRows=Object.fromEntries([...rows].map(row=>[row.id,row.scrollLeft]));
      history.replaceState({...history.state,seriesRows,seriesY:window.scrollY},'');
    });
  }

  function tracksPage(){return `<main id="main" class="wrap">${crumbs([{title:'収録曲索引'}])}<section class="page-heading"><p class="eyebrow">FROM A TRACK TO A MIX</p><h1 class="display">TRACK INDEX</h1><p>あの曲、どのテープで覚えたんだっけ。<br>曲名かアーティスト名を手がかりに、元の一枚に戻れます。<br>曲名とアーティストを記載した${num(namedTracks.length)}項目を索引化しています。同じ表記の曲はまとめて表示します。</p><p class="catalog-caveat">曲名未確認の項目と、A面・全編などの音源ファイルは各作品ページに掲載しています。</p></section><label class="search-field block-search"><span class="visually-hidden">曲名またはアーティスト名を検索</span>${icon('search')}<input id="track-index-search" type="search" placeholder="例　Common、Gang Starr、Resurrection" autocomplete="off"></label><p class="result-count index-count" id="index-count" aria-live="polite"></p><div id="track-index-results" class="track-index-results"></div><nav class="pagination" id="track-pages" aria-label="収録曲索引のページ"></nav></main>`;}
  function trackRow(t,m){
    const search='https://www.whosampled.com/search/?q='+encodeURIComponent(t.artist+' '+t.title);
    const related=eligibleTrack(t)?[...new Map((trackMap.get(normalize(t.artist+' '+t.title)) || []).filter(x=>x.mix.id!==m.id).map(x=>[x.mix.id,x.mix])).values()].slice(0,6):[];
    const original=t.sourceRow?`所蔵リストの${t.sourceRow}行目。` : '';
    const changed=t.sourceTitle && t.sourceTitle!==t.title || t.sourceArtist && String(t.sourceArtist)!==t.artist;
    return `<details class="track-row" id="${trackId(t)}" data-track-search="${eligibleTrack(t)?e(normalize(t.artist+' '+t.title)):''}"><summary><span class="track-num"${t.unlisted?' aria-label="曲目表にない音源"':''}>${trackNumber(t)}</span><span><span class="track-artist">${e(t.artist || 'アーティスト未確認')}${t.artistStatus==='estimated'?'（推定）':''}</span><span class="track-title">${e(t.title || '曲名未確認')}${t.titleEstimated?'（推定）':''}${t.highlight?'<span class="highlight-mark" title="元記事の注目曲">✳</span>':''}</span>${t.duration?` <span class="small track-duration" aria-label="${m.collectionEdition?.orderBasis==='catalog_cd'||t.creditSources||t.publishedDuration?'曲の長さ':'ファイルの長さ'} ${e(t.duration)}">${e(t.duration)}</span>`:''}</span><span class="track-expand"><span class="sample-label">${t.samples?.length?'SAMPLES':eligibleTrack(t)?'DIG':'INFO'}</span><span class="plus-icon" aria-hidden="true">+</span><span class="visually-hidden">曲の詳細</span></span></summary><div class="track-detail"><p>${e(t.identification || '所蔵リストの記載を収録しています。')}<br>${e(original)}${m.confirmedType||m.trackBasis||t.unlisted?'':'使用バージョン・開始時刻は未確認です。'}</p>${t.entryNote?`<p class="sample-note">${e(t.entryNote)}</p>`:''}${t.insertTitle?`<p class="sample-note">${m.printedList?'原画像の表記':'付属曲目表'}　${e([t.insertArtist,t.insertTitle].filter(Boolean).join(" / "))}</p>`:""}${t.officialTitle && (t.officialTitle!==t.title||t.officialArtist!==t.artist)?`<p class="sample-note">公式の表記　${e([t.officialArtist,t.officialTitle].filter(Boolean).join(" / "))}</p>`:""}${t.providedTitle || t.providedArtist?`<p class="sample-note">提供時の表記　${e([t.providedArtist,t.providedTitle].filter(Boolean).join(" / "))}</p>`:''}${(t.creditSources||[]).map((u,i)=>external(u,"照合資料 "+(i+1)+" ↗","text-link")).join("　")}${t.creditUrl?external(t.creditUrl,'曲名・名義の表記を確認した資料','text-link'):''}${t.comparisonUrl?'　'+external(t.comparisonUrl,'照合参考：CD目録','text-link'):''}${changed?`<p class="sample-note">${m.recordingChecked||m.collectionEdition?.orderBasis==='label_cd'?'資料の表記':'元リストの表記'}　${e(t.sourceArtist||"名義記載なし")} / ${e(t.sourceTitle)}</p>`:''}${(t.samples||[]).map(s=>`<div class="sample-reference"><span class="eyebrow">SAMPLE SOURCE</span><br><strong>${e(s.artist)} — ${e(s.title)}</strong><br>${external(s.sourceUrl,'サンプル関係の出典','text-link')}${s.whoSampledUrl?'　'+external(s.whoSampledUrl,'WhoSampledで関係を見る','text-link'):''}</div>`).join('')}<div class="sample-links">${t.whoSampledUrl?external(t.whoSampledUrl,'WhoSampledの曲ページ'):''}${eligibleTrack(t)?external(search,'WhoSampledで検索'):''}${t.sourceUrl?external(t.sourceUrl,'曲順の出典'):'<a class="small-link" href="#sources">掲載情報の出典</a>'}</div>${!eligibleTrack(t)&&t.artistStatus!=='estimated'&&!t.unlisted?'<p class="sample-note">曲を特定できる情報が揃ってから、WhoSampledの検索リンクを追加します。</p>':''}${t.samples?.length?'<p class="sample-note">収録曲の元音源についての情報です。KIYOがミックス内で直接重ねた音を示すものではありません。</p>':''}${t.whoSampledUrl?'<p class="sample-note">曲ページのリンクは公開資料で確認したものです。リンク先の最新内容は未確認です。</p>':''}${related.length?`<p class="sample-note">同じ曲名・アーティスト表記のある作品　${related.map(r=>`<a class="text-link" href="${mixUrl(r)}">${e(r.title)}</a>`).join('　')}</p>`:''}</div></details>`;
  }
  function listenerEvidence(m){
    const c=m.listenLog, memo=m.sourceMemo;
    const link=o=>external(o.source,e(o.label)+' ↗','text-link');
    const note=memo?`<aside class="source-observation"><p>${e(memo.text)}</p>${link(memo)}</aside>`:'';
    if(!c)return note;
    // The jacket supplies the titles and order. Link the reference without a second tracklist.
    if(m.printedList && c.role==='artist_reference')return note;
    const label=t=>(t.side||'')+String(t.number).padStart(2,'0');
    return `<details class="listen-log" ${!m.tracks.length?'open':''}>
      <summary>epmdさんの曲目メモ　${c.rows.length}件</summary>
      <p>個人の聴き取りによる候補です。番号は記事に従い、公式曲順と収録曲索引には含めていません。${e(c.note)}</p>
      ${link(c)}<ol>${c.rows.map(t=>`<li><b>${e(label(t))}</b><span>${t.cue?`<time>${e(t.cue)}</time> `:''}${e(t.artist||'名義未確認')}<strong>${e(t.title||'曲名未確認')}</strong></span></li>`).join('')}</ol>
    </details>`+note;
  }
  function compareRecords(m){
    if(m.printedList && m.sourceCollectionTracks?.length){
      return `<details class="provisional source-order"><summary>所蔵リストの元の並びを見る</summary>
        <p>ファイル名を含む登録時の記録です。下の曲目は原画像に印刷された順に並べています。</p>
        <ol>${m.sourceCollectionTracks.map(t=>`<li>${e([t.sourceArtist,t.sourceTitle||t.title].filter(Boolean).join(' — '))}</li>`).join('')}</ol></details>`;
    }
    const c=m.trackComparison;
    if(!c)return '';
    const rows=new Map(m.tracks.map(t=>[t.number,t]));
    return `<details class="provisional comparison-log"><summary>所蔵表とブログを見比べる（${c.rows.length}枠）</summary>
      <p>${e(c.note)}</p>${external(c.source,e(c.label)+' の記事を開く ↗','text-link')}
      <ol>${c.rows.map(t=>{
        const record=rows.get(t.number);
        const known=record && record.searchEligible!==false;
        const song=x=>e([x.artist,x.title].filter(Boolean).join(' — '));
        return `<li><b>${String(t.number).padStart(2,'0')}</b>
          <span><small>所蔵表</small>${known?song(record):'曲名未確認'}</span>
          <span><small>ブログ</small>${t.title?song(t):'空欄'}</span></li>`;
      }).join('')}</ol></details>`;
  }
  function tracklist(m){
    const hasSides=m.tracks.some(t=>t.side);
    const groups=hasSides?[...new Set(m.tracks.map(t=>t.side || 'list'))]:['list'];
    let body='';
    if(m.tracks.length){
      const unknown=m.tracks.filter(t=>!eligibleTrack(t)).length;
      body=`<div class="section-title-line"><h2>TRACKLIST${completeTracklistMark(m)}</h2><span class="track-total">${m.tracks.length} ENTRIES</span></div><p class="section-description">${m.sideSplit?'赤い曲目カードの掲載順。A面13曲、B面10曲。　'+external(m.sideSplit.source,'曲目カードを見る ↗','text-link'):m.printedList?e(m.printedList.note)+'　'+external(m.printedList.source,'ジャケット原画像 ↗','text-link')+(m.listenLog?.role==='artist_reference'?'　'+external(m.listenLog.source,'epmdさんの曲目メモ ↗','text-link'):''):m.officialList?e(m.officialList.note)+'　'+external(m.officialList.source,m.officialList.orderType==='insert'?'現物資料 ↗':'公式曲順 ↗','text-link'):m.collectionEdition?.orderBasis==='catalog_cd'?`${e(m.collectionEdition.tracklistNote)}　${external(m.collectionEdition.formatSource,'曲順の出典 ↗','text-link')}${m.collectionEdition.timeSource?'　'+external(m.collectionEdition.timeSource,'収録時間の出典 ↗','text-link'):''}`:m.collectionEdition?.orderBasis==='label_cd'?`${external(m.collectionEdition.formatSource,e(m.collectionEdition.formatLabel),'text-link')}に掲載された${m.collectionEdition.entryCount}曲。<br>${e(m.collectionEdition.tracklistNote)}`:m.collectionEdition?`${e(m.collectionEdition.source)}から${m.collectionEdition.entryCount}項目を${m.collectionEdition.orderBasis==='listed'?'上から順に掲載しました。番号はこのページ内の順番です。時間は提供表の記載です。':'ライブラリの曲順で掲載しました。時間は各ファイルの長さです。'}<br>製品は${external(m.collectionEdition.formatSource,e(m.collectionEdition.formatLabel || 'Royal CollectiveのMIX CD'),'text-link')}。${e(m.collectionEdition.tracklistNote || '盤面の公式トラック番号・曲順と同一とは確認していません。')}`:m.cassetteEdition?`カセット版 · ${e(m.cassetteEdition.label)} ${e(m.cassetteEdition.catalogNumber)} · A面${m.cassetteEdition.sideCounts.A}曲／B面${m.cassetteEdition.sideCounts.B}曲。<br>${external(m.cassetteEdition.source,'Discogsでこの版の収録曲を確認','text-link')}${m.cassetteEdition.comparisonNote?' <br>'+e(m.cassetteEdition.comparisonNote)+' '+external(m.cassetteEdition.comparisonSource,'Royal Collectiveの掲載曲','text-link'):''}`:m.listingNote?e(m.listingNote):m.editorialKind==='original_notes'?e(m.tracklistEdition || 'DJ Naoyamanの既存記事による曲順です。')+'<br>✳は元記事の注目曲。':'所蔵リストに記載された順番で掲載しています。番号はこのページ内の掲載順で、公式トラック番号ではありません。'}${unknown&&!m.printedList&&!m.tracks.some(t=>t.unlisted)&&!m.recordingChecked?'<br>曲名未確認の項目も、元の記録を残しています。':''}<br>${m.printedList?'各曲を開くと、ジャケットの表記と名義の照合資料を確認できます。':'各曲を開くとWhoSampledへの検索リンクと出典を表示します。'}${m.trackNote?`<br>${e(m.trackNote)}`:""}${m.tracklistEditionNote?'<br>'+e(m.tracklistEditionNote):''}</p>${listenerEvidence(m)}${compareRecords(m)}<div class="track-filter"><label class="search-field block-search"><span class="visually-hidden">この作品の収録曲を検索</span>${icon('search')}<input id="within-mix-search" type="search" placeholder="この作品の曲を探す" autocomplete="off"></label></div><p class="visually-hidden" id="within-mix-count" aria-live="polite"></p>${groups.map(side=>`<div class="side-group"><h3 class="side-heading">${side==='list'?(m.listingNote?e(m.listingHeading||'配信画面の掲載順'):m.officialList?'Royal Collectiveの掲載順':m.collectionEdition?(m.collectionEdition.orderBasis==='catalog_cd'?'CD収録順':m.collectionEdition.orderBasis==='listed'?'所蔵表の掲載順':'DJ Naoyamanのライブラリ曲順'):'所蔵リストの記載順'):(m.collectionEdition?.orderBasis==='label_cd'||/^(CD|Part) [0-9]+$/.test(side))?e(side):'SIDE '+e(side)+(m.id==='high-school-high-251cab16'?(side==='A'?' · DJ KIYO':' · DJ HAZIME'):'')}</h3>${m.tracks.filter(t=>(t.side || 'list')===side).map(t=>trackRow(t,m)).join('')}</div>`).join('')}<p id="within-empty" class="note-banner" hidden>該当する曲がありません。別の曲名やアーティスト名で探してみてください。</p>`;
    }else if(m.collectionNotes){
      body='<h2>TRACKLIST</h2>';
    }else if(m.listenLog && !m.artistRoster?.length){
      body='<h2>曲目の手がかり</h2>';
    }else if(m.artistRoster?.length){
      body=`<h2>FEATURED ARTISTS</h2><p class="section-description">公式商品ページで公開されている収録アーティストです。曲名・曲順は確認待ちです。</p><ul class="artist-roster">${m.artistRoster.map(a=>`<li>${e(a)}</li>`).join('')}</ul>`;
    }else{
      body=m.noTracksNote?`<h2>TRACKLIST</h2><p class="note-banner">${e(m.noTracksNote)}</p>`:`<h2>TRACKLIST</h2><p class="note-banner">曲別のトラックリストは確認待ちです。${m.recordings?.length?'元リストにある音源ファイルは、下の「音源記録」に掲載しています。':'元リストの登録内容は、基本情報と出典欄に記録しています。'}</p>`;
    }
    const back = m.cassetteEdition?.backArtwork;
    const backSrc = back ? (back.largeSrc || back.src) : null;
    const backPhoto = back ? `<figure class="cassette-back"><a href="${e(appUrl(backSrc))}"><img src="${e(appUrl(backSrc))}" width="${Number(back.largeWidth || back.width)}" height="${Number(back.largeHeight || back.height)}" loading="lazy" alt="${e(imageCaption(m,backSrc,'photos',back.alt))}"></a><figcaption>${e(back.caption)}${back.largeSrc ? `　${imageLink(m,back.src,'元写真を見る')}` : ''}</figcaption></figure>` : '';
    return `<section class="detail-section" id="tracklist">${body}${m.tracks.length?'':listenerEvidence(m)}${collectionTrackNotes(m)}${provisionalList(m)}${backPhoto}</section>`;
  }
  function recordings(m){if(!m.recordings?.length)return '';const labels={mix_side_recording:'面の録音',mix_part_recording:'区間の録音',full_mix_recording:'ミックス全編',unidentified_recording:'音源の区分未確認'};return `<section class="detail-section" id="recordings"><div class="section-title-line"><h2>RECORDING LOG</h2><span class="track-total">${m.recordings.length} FILES</span></div><p class="section-description">元リストにある音源ファイルの記録です。A面・B面、全編、別バージョンのファイルを個別楽曲の数に含めていません。Remasterなどの表記は元ファイル名に基づきます。</p><ol class="recording-list">${m.recordings.map(r=>`<li><span class="recording-kind">${e(labels[r.kind] || '音源記録')}</span><h3>${e(r.title)}</h3><p>${e(r.artist || '担当者未確認')}${r.duration?' · '+e(r.duration):''}</p><small>元リスト ${r.sourceRow} 行目${r.variantLabels?.length?' · '+e(r.variantLabels.join(' / ')):''}</small></li>`).join('')}</ol></section>`;}
  function artworkCredit(m){
    const hi=highArtwork(m), enlarged=hi?.cover || m.cover;
    if(!enlarged) return 'ジャケット画像は確認待ちです。作品名を使った仮の表示です。';
    const zoom=external(appUrl(enlarged), '画像を原寸で開く','artwork-zoom');
    if(m.artworkReferenceOnly) return `カセット版 · ${external(m.imageSourceUrl,'版の資料（Discogs）','')}<br>${zoom}`;
    if(!hi) return `画像出典　${external(m.imageSourceUrl,e(m.imageSourceName || '掲載資料'),'')}${m.artworkCredit?' ／ Artwork by '+e(m.artworkCredit):''}${m.artworkEdition?'<br>掲載画像　'+e(m.artworkEdition):''}<br>${zoom}`;
    if(hi.ownerSupplied) return `画像提供　${e(hi.sourceName)}　${zoom}`;
    if(hi.boxSources)return `3本組ボックス　外箱（参考復元）　${zoom}`;
    if(hi.pairedCovers)return `${e(hi.sourceName)}　${external(appUrl(enlarged),'原画像を開く（'+hi.width+'×'+hi.height+'）','artwork-zoom')}`;
    if(hi.cdDesign) return `DJ Naoyaman Collection　アーカイブ版　${zoom}`;
    if(hi.referenceViews && hi.artworkFormat==='Cassette') return `カセット版の参考復元　${zoom}`;
    if(hi.referenceViews && hi.kind==='reconstruction' && hi.alt) return `AIによる参考復元　${zoom}`;
    if(hi.referenceViews) return `実物資料をもとにした参考復元　${zoom}${hi.previous?'　'+external(hi.previousSourceUrl,'旧掲載元','text-link')+'　'+imageLink(m,hi.previous,'旧画像'):''}`;
    if(hi.studioRestoration) return `実物写真をもとに共通図案と配色を復元し、白い台紙で表示しています。色は写真からの推定です。<br>${external(hi.sourceUrl,'この版の画像出典','')}　${imageLink(m,hi.referencePhoto||hi.cover,'復元前の実物画像を見る')}<br>${external(hi.studioRestoration.maskSource,'共通図案の実物資料','')}`;
    const edition=hi.kind==='reconstruction'&&!hi.showEdition?'':e(hi.edition)+'<br>';
    if(hi.kind==='photograph') return `${e(hi.edition)}<br>元写真　${external(hi.sourceUrl,e(hi.sourceName),'')}　${zoom}${hi.referencePhoto?'　'+imageLink(m,hi.referencePhoto,hi.referencePhotoLabel || '元の写真を見る'):''}`;
    const original=hi.referencePhoto||hi.previous ? imageLink(m,hi.referencePhoto || hi.previous,hi.referencePhoto?(hi.referencePhotoLabel || '元の写真を見る'):'従来の画像を見る') : '';
    const credit=e(hi.credit || m.artworkCredit || "");
    const status=hi.kind==='detail'?'実物写真からジャケット部分を抜粋。<br>':'';
    return `${status}${edition}${hi.showEdition?'版の資料':hi.kind==='reconstruction'?'参照写真':'画像出典'}　${external(hi.sourceUrl,e(hi.sourceName || (hi.sourceUrl.includes('discogs.com')?'Discogs':'Royal Collective')),'')}${credit?' ／ Artwork by '+credit:''}<br>${zoom}　${original}`;
  }
  function photoSection(m){
    const standard=`<div class="detail-cover">${artwork(m,{priority:true})}</div><p class="image-credit">${artworkCredit(m)}</p>`;
    const extraInfo=highArtwork(m), extra=extraInfo?.additionalPhoto;
    const extraView=extra?`<details class="store-photo"><summary>${e(extraInfo.additionalPhotoLabel || "ケースとカセットを並べた写真を見る")}</summary><figure><img src="${e(appUrl(extra))}" alt="${e(imageCaption(m,extra,'photos',extraInfo.additionalPhotoAlt || 'ケースとカセット'))}" loading="lazy" decoding="async"><figcaption>${e(extraInfo.additionalPhotoCredit || "DJ Naoyaman提供写真")}　${external(appUrl(extra),'画像を原寸で開く','text-link')}${extraInfo.additionalPhotoSourceUrl?'　'+external(extraInfo.additionalPhotoSourceUrl,e(extraInfo.additionalPhotoSourceLabel || '公式商品情報'),'text-link'):''}${extraInfo.additionalPhotoCaption?'<p>'+e(extraInfo.additionalPhotoCaption)+'</p>':''}</figcaption></figure></details>`:'';
    const views=extraInfo?.photoViews || extraInfo?.referenceViews;
    const archiveLink=extraInfo?.archivedPhoto ? imageLink(m,extraInfo.archivedPhoto,'以前の掲載画像を見る') : '';
    if(!views?.length)return standard+extraView+officialPhotograph(m);
    const items=[{key:'reference',label:extraInfo.primaryLabel || (extraInfo.photoViews?'表ジャケット':'参考復元')}, ...views];
    const viewCaption=v=>imageCaption(m,v.asset,'photos',v.label);
    const preview=i=>extraInfo.pairedCovers
      ? `<img src="${e(appUrl(i ? items[i].asset : extraInfo.cover))}" alt="${e(i?viewCaption(items[i]):imageCaption(m,extraInfo.cover))}" aria-hidden="true" width="48" height="48">` : '';
    const sourceSet=extraInfo.boxSources ? `<details class="store-photo box-evidence"><summary>実物写真を見る（${extraInfo.boxSources.length}点）</summary>${extraInfo.boxSources.map(v=>`<figure><a href="${e(appUrl(v.asset))}" target="_blank" rel="noopener noreferrer"><img loading="lazy" decoding="async" src="${e(appUrl(v.asset))}" width="${v.width}" height="${v.height}" alt="${e(imageCaption(m,v.asset,'photos',v.label+'の実物写真'))}"></a><figcaption>${e(v.label)}　DJ Naoyaman 提供</figcaption></figure>`).join('')}</details>${extraView}` : extraView;
    const controls=items.map(({key,label},i)=>
      `<button type="button" aria-pressed="${i===0}" aria-controls="cover-${e(key)}">${preview(i)}${e(label)}</button>`).join('');
    const originals=views.map(v=>{
      const photo={...m,id:v.front || m.id+'-'+v.key,cover:v.asset,imageWidth:v.width,imageHeight:v.height,imageAlt:v.alt||m.title+'の'+v.label};
      const credit=v.credit ? `<strong>${e(v.label)}　${e(v.credit)}</strong>　${external(appUrl(v.asset),'参考復元を原寸で開く','artwork-zoom')}` : v.download
        ? `${e(v.name)}　<a class="artwork-zoom" href="${e(appUrl(v.asset))}" download="${e(v.download)}">原写真を保存（${v.width}×${v.height}）</a>`
        : `${external(v.url,e(v.name),'text-link')}　${external(appUrl(v.asset),extraInfo.pairedCovers?'原画像を開く（'+v.width+'×'+v.height+'）':'元画像を開く（'+v.width+' px）','artwork-zoom')}`;
      return `<div class="jacket-pane" id="cover-${e(v.key)}" hidden>
        <div class="detail-cover"${v.nativeSize?' style="max-width:'+Number(v.width)+'px;margin-inline:auto"':''}>${artwork(photo,{caption:viewCaption(v)})}</div>
        <p class="image-credit">${credit}</p>
      </div>`;
    }).join('');
    return `<div class="jacket-switch${extraInfo.boxSources?' box-switch':''}${extraInfo.pairedCovers?' jacket-pair':''}" role="group" aria-label="${e(extraInfo.switchLabel || 'ジャケットを見比べる')}">${controls}</div>
      <div class="jacket-pane" id="cover-reference">${standard}</div>${originals}
      <p class="jacket-compare">${e(m.photoView?.caption || extraInfo.compareNote)}${archiveLink?'　'+archiveLink:''}</p>${sourceSet}`;
  }
  function wireJackets(){
    const group=document.querySelector('.jacket-switch');
    if(!group)return;
    const buttons=[...group.querySelectorAll('button')];
    const pane=b=>document.getElementById(b.getAttribute('aria-controls'));
    const activate=button=>buttons.forEach(b=>{
      const active=b===button;
      b.setAttribute('aria-pressed',String(active));
      pane(b).hidden=!active;
    });
    const linked=buttons.find(b=>'#'+pane(b).id===location.hash);
    if(linked)activate(linked);
    buttons.forEach(button=>{
      button.addEventListener('click',()=>activate(button));
      const image=pane(button).querySelector('img');
      const unavailable=()=>{
        button.disabled=true;
        button.title='この画像を読み込めませんでした';
        const fallback=buttons.find(b=>!b.disabled);
        if(!pane(button).hidden && fallback)activate(fallback);
      };
      image.addEventListener('error',unavailable,{once:true});
      if(image.complete&&!image.naturalWidth)unavailable();
    });
  }
  function officialPhotograph(m){
    if(m.officialPhoto && highArtwork(m)?.sourceImageUrl?.split("/fit=")[0]===m.officialPhoto.split("/fit=")[0])return "";
    if(!m.officialPhoto?.startsWith("https://imagedelivery.net/QondspN4HIUvB_R16-ddAQ/")) return '';
    return `<details class="store-photo"><summary>Royal Collectiveの掲載写真を見る</summary>
      <figure><img data-store-photo="${e(m.officialPhoto)}" referrerpolicy="no-referrer" alt="${e(imageSubject(m))}　Royal Collectiveの公式ストア掲載写真" width="920" height="920" decoding="async">
      <figcaption><span role="status"></span>${external(m.official[0].url,'公式商品ページを開く ↗','text-link')}</figcaption></figure></details>`;
  }
  function wireStorePhoto(){
    const disclosure=document.querySelector('.store-photo [data-store-photo]')?.closest('details');
    if(!disclosure)return;
    disclosure.addEventListener('toggle',()=>{
      const img=disclosure.querySelector('img'), status=disclosure.querySelector('[role="status"]');
      if(!disclosure.open||img.hasAttribute('src'))return;
      status.textContent='読み込み中…　';
      const fallback=()=>{img.hidden=true;status.textContent='写真は公式ページでご覧ください。　';};
      const timer=setTimeout(fallback,8000);
      img.onload=()=>{clearTimeout(timer);img.hidden=false;status.textContent='';};
      img.onerror=()=>{clearTimeout(timer);fallback();};
      img.src=img.dataset.storePhoto;
    });
  }
  function officialLinks(m){
    if(m.labelShop)return `<div class="royal-links"><span>${e(m.labelShop.name)} <small>公式</small></span><div>${external(m.labelShop.url,e(m.labelShop.label)+' ↗','edition-link')}</div></div>`;
    if(!m.official?.length)return '';
    return `<div class="royal-links"><span>ROYAL COLLECTIVE <small>公式</small></span><div>${m.official.map(s=>external(s.url,e(s.label)+' ↗','edition-link')).join('')}</div></div>`;
  }
  // A collector’s partial identification log does not determine the track count or search index.
  function collectionTrackNotes(m) {
    const c=m.collectionNotes;
    if(!c)return '';
    return `<details class="provisional collection-tracks"${m.tracks.length?'':' open'}><summary>${e(c.label)}</summary><p>${e(c.note)}</p>
      ${c.groups.map(g=>`${g.label?`<h3>${e(g.label)}</h3>`:''}<ul>${g.rows.map(row=>`<li>${e(row)}</li>`).join('')}</ul>`).join('')}
      ${external(c.source,'DJ Naoyamanの旧記事を開く ↗','text-link')}</details>`;
  }
  function provisionalList(m) {
    if(!m.provisional?.length)return '';
    return `<details class="provisional"><summary>聴取記録から辿る ${m.provisional.length}曲の候補</summary><p>${e(m.trackNote)} 公式の曲目とは分け、楽曲検索の対象から外しています。</p><ol>${m.provisional.map(t=>`<li>${e(t.artist)} — ${e(t.title)}　${external(t.sources.at(-1),'資料 ↗','text-link')}</li>`).join('')}</ol>${external(m.provisional[0].sources[1],'曲順を参照した聴取記録 ↗','text-link')}</details>`;
  }
  function reviewIllustration(m) {
    const art=m.review?.illustration;
    if(!art || !/^[a-z0-9-]+\.jpg$/.test(art.file))return '';
    return `<aside class="review-art" id="private-jacket" aria-labelledby="jacket-heading" data-nosnippet>
      <h3 id="jacket-heading">${e(art.heading)}</h3>
      ${art.text.split(/\n\s*\n/).map(p=>`<p class="review-text">${e(p)}</p>`).join('')}
      <figure><img data-review-art src="${e(mixUrl(m)+art.file)}" width="1254" height="1254" alt="${e(imageSubject(m)+'　'+art.alt)}" loading="lazy" decoding="async">
        <figcaption>${e(art.credit)}</figcaption></figure>
    </aside>`;
  }
  function listeningNote(m){
    const n=m.review;
    if(!n)return '';
    const others=n.related.map(id=>MIXES.find(x=>x.id===id)).filter(Boolean);
    return `<section class="detail-section listening-review" id="review"><p class="eyebrow">音楽評</p><h2>${e(n.headline)}</h2>
      ${n.text.split(/\n\s*\n/).map(p=>`<p class="review-text">${e(p)}</p>`).join('')}
      <p class="section-description">文　MINA a.k.a DJ Naoyaman</p>
      <details class="review-evidence"><summary>${n.method?'音源の分析と出典':'曲目から読む音楽評　資料と出典'}</summary>
        <p>${n.method?e(n.method):m.recordingChecked?'この音楽評は曲順と下記の資料をもとに執筆しました。曲目欄はその後、手元の音源と照合して更新しています。':'この原稿を書くにあたって音源は直接試聴していません。手がかりにしたのは曲順と下記の資料です。ほかの方が耳で確かめた箇所には、本文にその出どころを記しました。'}</p>
        <ul>${n.sources.map(s=>`<li>${external(s.url,e(s.label),'review-reference')}</li>`).join('')}</ul>
      </details>
      ${reviewIllustration(m)}
      <div class="listen-next"><h3>聴き比べる</h3>${others.map(x=>`<a href="${mixUrl(x)}${x.review?'#review':''}"><span>${e(x.title)}${x.subtitle?' · '+e(x.subtitle):''}</span> ↗</a>`).join('')}</div>
    </section>`;
  }
  function mixPage(m){
    const variant = m.catalogVariantOf ? MIXES.find(x=>x.id===m.catalogVariantOf) : MIXES.find(x=>x.catalogVariantOf===m.id);
    const links=(m.connections||[]).map(id=>MIXES.find(x=>x.id===id)).filter(Boolean);
    const related=[...links,...MIXES.filter(x=>x.id!==m.id && !links.includes(x) && x.recordType===m.recordType).sort((a,b)=>(b.series===m.series)-(a.series===m.series) || Boolean(b.cover)-Boolean(a.cover))].slice(0,4);
    const noteKind=m.editorialKind || 'catalog';
    const noteTitle=noteKind==='original_notes'?"NAOYAMAN’S NOTES":noteKind==='release_info'?'RELEASE NOTES':'COLLECTION NOTES';
    const hasSource=m.sourceAlbumLabel;
    const reissue=releaseDates[m.id]?.reissue;
    const releaseRows=reissue ? `<div><dt>${e(firstTapeLabel(m))}</dt><dd>${external(releaseDates[m.id].source,e(releaseSortKey(m))+'年','')}</dd></div><div><dt>${e(reissue.format)}再発</dt><dd>${external(reissue.source,e(reissue.year)+'年','')}<br>${e(reissue.label)} ／ ${e(reissue.catalogNumber || "品番未確認")}</dd></div>` : '';
    const recordMeta=`${m.sourceYears?.length?m.sourceYears.join(' / '):'年の記載なし'}`;
    return `<main id="main" class="wrap">${crumbs([{title:'作品一覧',url:'/archive/'},{title:m.title}])}<section class="mix-hero"><div class="detail-art">${photoSection(m)}</div><div class="mix-intro"><p class="eyebrow"${m.listedArtist||m.series==='Neo Comfort'?' style="text-transform:none"':''}>${m.listedArtist?e(m.listedArtist):(m.recordType==='related'?'RELATED WORK':'DJ KIYO')+' · '+e(m.series)}</p><h1>${e(m.title)}${completeTracklistMark(m)}</h1>${releaseTime(m,'mix-release-month')}${m.subtitle?`<p class="detail-subtitle">${e(m.subtitle)}</p>`:''}${m.review && m.synopsis?.startsWith("DJ Naoyamanの所蔵")?"":`<p class="lead">${e(m.synopsis)}</p>`}<div class="mix-tags">${m.confirmedType?`<span>${e(m.confirmedType)}</span>`:m.recordType==='related'?'<span>関連作品・暫定分類</span>':''}${(m.tags || []).map(t=>`<span>${e(t)}</span>`).join('')}</div>${variant?`<p><a class="text-link" href="${mixUrl(variant)}">${variant.formats.includes('Cassette')?'テープ版':'CD版'}のページを見る</a></p>`:''}${officialLinks(m)}<div class="mix-intro-actions"><a class="button" href="#${m.tracks.length || m.listenLog || m.artistRoster?.length || m.provisional || m.collectionNotes?'tracklist':m.recordings?.length?'recordings':'information'}">${m.tracks.length?'トラックリストを見る':m.listenLog?'曲目の手がかりを見る':m.artistRoster?.length?'収録アーティストを見る':m.collectionNotes?'所蔵記事の曲目を見る':m.provisional?'曲の候補を見る':m.recordings?.length?'音源記録を見る':'作品情報を見る'}</a><a class="button secondary" href="${m.review?'#review':'#notes'}">${m.review?'音楽評を読む':noteKind==='original_notes'?'解説を読む':'作品について'}</a><button class="button secondary" type="button" id="share-mix" aria-describedby="share-mix-status">この作品を共有</button></div><p class="data-note" id="share-mix-status" role="status" aria-live="polite"></p></div></section><nav class="section-nav" aria-label="作品ページ内のメニュー"><a href="#information">基本情報</a>${m.review?'<a href="#review">音楽評</a>':''}<a href="#tracklist">トラックリスト</a>${m.recordings?.length?'<a href="#recordings">音源記録</a>':''}<a href="#notes">${noteKind==='original_notes'?'解説':'作品メモ'}</a><a href="#sources">出典</a><a href="#related">関連作品</a></nav><div class="detail-layout"><aside class="details-aside" id="information"><h2>RELEASE INFORMATION</h2><dl class="metadata">${m.listedArtist?`<div><dt>作品名義</dt><dd>${e(m.listedArtist)}</dd></div>`:''} ${estimatedRelease(m)?`<div><dt>${releaseDateNotes[m.id]?.estimatedDate ? "配布時期" : "リリース時期"}</dt><dd>${e(releaseLabel(m))}</dd></div>`:''}${hasSource?`<div><dt>所蔵リストの登録年</dt><dd>${e(recordMeta)}</dd></div>`:''}<div><dt>確認済みフォーマット</dt><dd>${e(m.formats?.length?m.formats.join(' / '):'未確認')}</dd></div>${releaseRows}<div><dt>${reissue?'初版レーベル':'レーベル'}</dt><dd>${e(m.cassetteEdition?.label || m.label || '未確認')}</dd></div><div><dt>${reissue?'初版品番':'品番'}</dt><dd>${e(m.cassetteEdition?.catalogNumber || m.catalogNumber || '未確認')}</dd></div><div><dt>収録時間</dt><dd>${m.publishedDuration?e(m.publishedDuration):m.printedMinutes?e(m.printedMinutes)+'分（ジャケット表記）':m.durationApproxMinutes?'約'+m.durationApproxMinutes+'分（手元音源）':'未確認'}</dd></div><div><dt>シリーズ／レーベル</dt><dd>${seriesOf(m).map(seriesLink).join('<br>')}</dd></div>${!reissue && m.editions?.length?`<div><dt>版の情報</dt><dd>${m.editions.map(d=>`${external(d.sourceUrl,e(d.name),'')} · ${e(d.year)} · ${e(d.format)}`).join('<br>')}</dd></div>`:''}</dl><p class="data-note">${releaseDates[m.id] ? e(releaseDates[m.id].edition)+'　'+external(releaseDates[m.id].source,'出典','') : releaseDateNotes[m.id] ? e(releaseDateNotes[m.id].text)+'　'+Object.entries(releaseDateNotes[m.id].sources).map(([label,url])=>external(url,e(label),'')).join('　') : e(m.releaseNote || '発売情報は確認できた資料から順次追記します。')}</p>${hasSource?'<p class="data-note">登録年は所蔵リストの値です。発売年の確定情報とは区別しています。</p>':''}${m.durationNote?`<p class="data-note">${e(m.durationNote)}</p>`:''}${m.artworkYearNote?`<p class="data-note">${e(m.artworkYearNote)}</p>`:''}</aside><div class="detail-main">${m.recordType==='related'?`<p class="note-banner">${e(m.sourceScopeNote || '元リストの関連作品として掲載しています。作品形態は確認待ちです。')}</p>`:''}${listeningNote(m)}${tracklist(m)}${recordings(m)}<section class="detail-section" id="notes"><h2>${noteTitle}</h2><p class="note-byline">${noteKind==='original_notes'?'EDITED FROM DJ NAOYAMAN’S ORIGINAL NOTES':noteKind==='release_info'?'BASED ON THE RELEASE INFORMATION':'FROM DJ NAOYAMAN’S COLLECTION'}</p>${(m.editorNotes || []).map(n=>`<article class="listening-note"><h3>${e(n.title)}</h3><p>${e(n.text)}</p>${n.sourceUrl?external(n.sourceUrl,'資料を開く ↗','text-link'):''}</article>`).join('')}${noteKind==='original_notes'?`<p class="section-description">DJ Naoyamanの既存note記事を短く再編集しています。</p>${external(m.sources.find(s=>s.url?.includes('note.com'))?.url,'元の解説をnoteで読む','text-link')}`:`<p class="section-description">${noteKind==='release_info'?'公開された作品情報に基づく紹介です。':'所蔵リストの記載に基づく作品メモです。'}</p>`}</section><section class="detail-section" id="sources"><h2>SOURCES & UPDATES</h2><p class="section-description">作品情報・曲順・画像の出典。</p>${m.collectionEdition?.orderBasis==='catalog_cd'?`<p>${e(m.collectionEdition.source)}。</p>`:m.collectionEdition?`<p>${e(m.collectionEdition.source)}：01〜${m.collectionEdition.entryCount}。公式商品ページは製品版の出典で、この曲目と掲載順の出典とは別です。</p>`:''}${m.cassetteEdition?`<p>${external(m.cassetteEdition.source,'Discogs — 掲載カセット版の収録曲','text-link')}</p>`:''}${hasSource?`<div class="source-catalog"><p><strong>所蔵リスト</strong></p><p>元のアルバム表記　${e(m.sourceAlbumLabel)}</p><p>掲載記録 ${m.sourceRowCount} 件 ／ 元リストのアルバム ${String(m.sourceAlbumOrdinal).padStart(3,'0')}</p><p>曲目と音源ファイルを分け、元の行との対応を保持しています。</p></div>`:''}<ul class="source-list">${[...(m.sources || []),...(releaseDates[m.id]?[{url:releaseDates[m.id].source,label:'発売・配布時期の出典（掲載版）'}]:[])].filter((s,i,all)=>s.url && all.findIndex(x=>x.url===s.url)===i).map(s=>`<li>${external(s.url,e(s.label),'')}</li>`).join('')}</ul><p class="source-updated">LAST UPDATED · ${updates.works?.[m.id] ? (updates.works[m.id].updated||"2026-12-15").replaceAll("-",".") : "2026.12.12"}</p></section></div></div><section class="section" id="related"><div class="section-heading"><div><p class="eyebrow">KEEP DIGGING</p><h2>次の一枚へ。</h2></div><a class="text-link" href="${appUrl('/archive/')}">作品一覧へ</a></div><div class="mix-grid">${related.map(card).join('')}</div></section></main>`;
  }
  function about(){return `<main id="main" class="wrap">${crumbs([{title:'このアーカイブについて'}])}<section class="page-heading"><p class="eyebrow" style="text-transform:none">CURATED & WRITTEN BY MINA a.k.a DJ Naoyaman</p><h1 class="display">ABOUT THE ARCHIVE</h1><p>曲名をひとつ調べて、気がついたら夜中の二時。</p></section><div class="about-layout"><div class="about-signature">MINA<br><small style="display:block;font:600 18px/1.6 var(--mono)">a.k.a DJ Naoyaman</small><span class="accent">.</span><p>LISTEN. READ. DIG.<br>THEN LISTEN AGAIN.</p><div class="about-numbers"><strong>${MIXES.length}</strong><span>CATALOG PAGES</span><strong>${num(sourceRows)}</strong><span>ORIGINAL LIST ENTRIES</span></div></div><div class="about-copy"><section><h2>あの曲の、ひとつ前。</h2><p>好きな曲を一曲だけかける。ちゃんと好きな曲なのに、どうも何かが足りない。しばらく考えて、ああ、あのテープで、この曲の前にかかっていたやつだ、と気がつく。</p><p>困ったことに、そっちの曲名を覚えていない。</p><p>そんなときに開けるように、手元のDJ KIYOのカセットやCD、配信作品の曲順を、ここに集めました。一曲調べるつもりが、ついでに裏面まで眺めてしまう。そういう寄り道は大歓迎です。</p></section><section><h2>棚の中身と、★のこと</h2><p>もとになったのは、手元のリストのアルバム欄、${sourceCount}件です。別々に登録してあったものは別々のまま。先に調べていた${MIXES.length-sourceCount}作品も合わせて、いまは${MIXES.length}ページあります。</p><p>うち${relatedCount}件はEPや参加作など。元の表記を頼りに、ひとまず「関連作品」に分けました。作品一覧で切り替えられます。</p><ul><li>手元のリストに登録した年と、世に出た年。違うことがあるので、分けて記しています。</li><li>★は、その版の全曲を確認して載せた印です。カセットはDiscogsで版と両面の曲順を照合します。手元に全曲分の記録があっても、製品版と照らし合わせるまでは星をつけません。</li><li>もとの${num(sourceRows)}行には、片面まるごとの録音も、別バージョンも混じっています。ですから、行数をそのまま曲数にはできません。</li><li>曲名や歌い手がまだわからないものも、作品のページに残しました。曲の索引には、名前がわかったものから載せています。</li><li>以前に書いた記事があるときは、その抜粋を。ほかの作品には資料をもとにしたメモを添えました。</li><li>WhoSampledには、曲のページに直接行けるものと、曲名で検索するものがあります。検索先を載せた段階では、サンプリングの関係は未確認です。</li><li>出典のわかる画像があるのは${MIXES.filter(m=>m.cover||highArtwork(m)).length}ページ。実物写真は画面上で背景と傾きを整え、余白や印刷のかすれはそのままに。確認中のものには仮の画像を置きました。</li><li>「音楽評」では、手元の曲目と公開資料から、一枚ともう一枚の縁を辿ります。以前の記事は別の欄に残しています。</li></ul></section><section><h2>書き手について</h2><p>MINA a.k.a DJ Naoyaman。好きな曲を人に教えるのに、その前と、そのあとも聴いてほしくなる。そんな調子でこの棚を編んでいます。</p>${external('https://note.com/djnaoyaman','DJ Naoyamanのnote','text-link')}</section><section><h2>訂正・情報提供</h2><p>「うちの盤は、ここと曲順が違うよ」というお話も、ぜひ。発売年や版の違いなど、お気づきの点は作品名と資料を添えて、noteの該当記事までお知らせください。</p>${external('https://note.com/djnaoyaman/n/n3012dd8ad808','UNBELIEVABLEの記事','text-link')}${external('https://note.com/djnaoyaman/n/n383c9b2f509f','UNSTOPPABLEの記事','text-link')}</section><section id="keep-this-archive"><h2>このアーカイブを手元に</h2><p>また読みたい一枚があったら、そのページをブックマークに。スマートフォンの共有メニューやブラウザに「ホーム画面に追加」があれば、そこからアイコンも置けます。</p></section><section id="privacy"><h2>アクセス解析について</h2><p>どの一枚がよく読まれているのか、目当ての作品を探しやすくできないか。サイトを手直しするために、Google アナリティクスを使っています。GoogleはCookieなどを使って閲覧や操作に関する情報を収集します。作品の選択、絞り込みの種類、共有方法、外部リンクのドメインを記録します。独自の計測イベントには検索欄の入力内容を含めていません。</p><p>${external('https://policies.google.com/technologies/partner-sites?hl=ja','Googleによるデータの利用','text-link')}　${external('https://tools.google.com/dlpage/gaoptout?hl=ja','アクセス解析を無効にする方法','text-link')}</p></section><p class="muted">MINA a.k.a DJ Naoyaman が編集しています。DJ KIYOの公式サイトではありません。</p></div></div></main>`;}
  function pagination(el,page,total,onChange){
    if(total<=1){el.innerHTML='';return;}
    const pages=[...new Set([1,...Array.from({length:5},(_,i)=>page-2+i).filter(n=>n>1&&n<total),total])].sort((a,b)=>a-b);
    el.innerHTML=`<button data-page="${page-1}" ${page===1?'disabled':''} aria-label="前のページ">PREV</button>${pages.map((p,i)=>`${i&&p-pages[i-1]>1?'<span aria-hidden="true">…</span>':''}<button data-page="${p}" ${p===page?'aria-current="page"':''} aria-label="${p}ページ目">${p}</button>`).join('')}<button data-page="${page+1}" ${page===total?'disabled':''} aria-label="次のページ">NEXT</button>`;
    el.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>onChange(Number(b.dataset.page))));
  }
  function wireCatalog(){
    const input=document.getElementById('catalog-search');if(!input)return;
    const series=document.getElementById('series-filter'),format=document.getElementById('format-filter'),type=document.getElementById('type-filter'),sort=document.getElementById('sort-filter'),grid=document.getElementById('mix-grid'),qs=new URLSearchParams(location.search);
    let decade=qs.get('decade')||'',view=qs.get('view')==='list'?'list':'grid',page=Math.max(1,Number(qs.get('page'))||1);const pageSize=40;
    input.value=qs.get('q')||'';const requestedSeries=qs.get('series')||'';series.value=seriesNames.find(n=>n.toLowerCase()===requestedSeries.toLowerCase())||requestedSeries;format.value=qs.get('format')||'';type.value=qs.get('type')||'';sort.value=qs.get('sort')||DEFAULT_SORT;if(!sort.value)sort.value=DEFAULT_SORT;if(!decades.includes(decade))decade='';
    const haystacks=new Map(MIXES.map(m=>[m.id,[m.title,m.originalTitle,...(m.aliases||[]),...(m.searchTerms||[]),...(highArtwork(m)?.pairedCovers?[highArtwork(m).primaryLabel,...highArtwork(m).photoViews.map(v=>v.label)]:[]),m.review?.headline,m.subtitle,m.sourceAlbumLabel,m.artist,...seriesOf(m),...(m.formats||[]).map(f=>/cassette|カセット/i.test(f)?'Mix Tape Mixtape Mix Taple ミックステープ カセット':/CD/i.test(f)?'Mix CD MixCD ミックスCD':f),...(m.artistRoster||[]),...m.tracks.filter(eligibleTrack).map(t=>t.artist+' '+t.title),...(m.recordings||[]).map(r=>r.artist+' '+r.title)].join(' ')]));
    function refresh(reset=false){
      if(reset)page=1;
      let found=MIXES.filter(m=>matches(haystacks.get(m.id),input.value)&&(!series.value||seriesOf(m).includes(series.value))&&(!type.value||m.recordType===type.value)&&(!decade||m.decade===decade)&&(!format.value||(format.value==='unknown'?!m.formats?.length:m.formats.some(f=>f.toLowerCase().includes(format.value.toLowerCase())||(format.value==='Digital'&&f.includes('配信'))||(format.value==='Cassette'&&f.includes('カセット'))))));
      if(sort.value==='newest')found.sort(series.value==='ROYALTY'?compareRoyaltyDate:compareReleaseDateNewest);
      if(sort.value==='oldest')found.sort((a,b)=>series.value==='ROYALTY'?compareRoyaltyDate(a,b,-1):compareReleaseDate(a,b,-1));
      if(sort.value==='title')found.sort((a,b)=>a.title.localeCompare(b.title));
      if(sort.value==='source')found.sort((a,b)=>(a.sourceAlbumOrdinal || 9999)-(b.sourceAlbumOrdinal || 9999));
      const query=normalize(input.value);
      const exactTitle=query && sort.value===DEFAULT_SORT && found.some(m=>normalize(m.title)===query);
      if(exactTitle)found.sort((a,b)=>Number(normalize(b.title)===query)-Number(normalize(a.title)===query));
      const totalPages=Math.max(1,Math.ceil(found.length/pageSize));page=Math.min(page,totalPages);
      releaseJackets(grid);
      grid.innerHTML=found.length?found.slice((page-1)*pageSize,page*pageSize).map(card).join(''):'<div class="empty-state"><p>条件に合う作品がありません。<br>検索語や絞り込みを変えてみてください。</p><button class="button secondary" id="reset-filters">絞り込みを解除</button></div>';
      fitJackets(grid);
      grid.classList.toggle('list-view',view==='list');
      document.getElementById('result-count').textContent=`${found.length} 件 / 全 ${MIXES.length} 件${found.length?'　·　'+((page-1)*pageSize+1)+'–'+Math.min(page*pageSize,found.length)+' 件を表示':''}${exactTitle&&found.length>1?'（作品名の完全一致を優先）':''}`;
      document.querySelectorAll('[data-decade]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.decade===decade)));
      document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
      const params=new URLSearchParams();if(input.value)params.set('q',input.value);if(series.value)params.set('series',series.value);if(format.value)params.set('format',format.value);if(type.value)params.set('type',type.value);if(decade)params.set('decade',decade);if(sort.value!==DEFAULT_SORT)params.set('sort',sort.value);if(page>1)params.set('page',page);if(view==='list')params.set('view',view);
      history.replaceState(null,'',location.pathname+(params.toString()?'?'+params:'')+location.hash);
      pagination(document.getElementById('catalog-pages'),page,totalPages,p=>{page=p;refresh();document.getElementById('result-count').scrollIntoView({block:'start'});});
      const resetButton=document.getElementById('reset-filters');if(resetButton)resetButton.onclick=()=>{input.value='';series.value='';format.value='';type.value='';sort.value=DEFAULT_SORT;decade='';refresh(true);input.focus();};
    }
    input.addEventListener('input',()=>refresh(true));[series,format,type,sort].forEach(el=>el.addEventListener('change',()=>refresh(true)));
    document.querySelectorAll('[data-decade]').forEach(b=>b.addEventListener('click',()=>{decade=b.dataset.decade;refresh(true);}));
    document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{view=b.dataset.view;refresh();}));
    refresh();if(qs.get('focus')==='search')input.focus();
  }
  function wireTracks(){
    const inp=document.getElementById('track-index-search');
    if(inp){
      const entries=[...trackMap.values()].map(items=>({artist:items[0].track.artist,title:items[0].track.title,items})).sort((a,b)=>a.artist.localeCompare(b.artist)||a.title.localeCompare(b.title));
      const qs=new URLSearchParams(location.search);inp.value=qs.get('q')||'';let page=Math.max(1,Number(qs.get('page'))||1);const pageSize=60;
      function update(reset=false){
        if(reset)page=1;const found=entries.filter(x=>matches(x.artist+' '+x.title,inp.value));const total=Math.max(1,Math.ceil(found.length/pageSize));page=Math.min(page,total);
        document.getElementById('index-count').textContent=`${num(found.length)} 件の曲名・アーティスト表記${found.length?'　·　'+num((page-1)*pageSize+1)+'–'+num(Math.min(page*pageSize,found.length))+' 件を表示':''}`;
        document.getElementById('track-index-results').innerHTML=found.length?found.slice((page-1)*pageSize,page*pageSize).map(t=>`<article class="index-row"><div><p>${e(t.artist)}</p><h2>${e(t.title)}</h2>${external('https://www.whosampled.com/search/?q='+encodeURIComponent(t.artist+' '+t.title),'WhoSampledで検索','index-sample-link')}</div><div class="index-mixes">${t.items.map(({mix,track})=>`<a href="${mixUrl(mix)}#${trackId(track)}">${e(mix.title)} <span class="index-track-number">${track.side?track.side+'-':''}${trackNumber(track)}</span></a>`).join('')}</div></article>`).join(''):'<div class="empty-state"><p>該当する曲がありません。別の言葉で探してみてください。</p></div>';
        pagination(document.getElementById('track-pages'),page,total,p=>{page=p;update();document.getElementById('index-count').scrollIntoView({block:'start'});});
        const params=new URLSearchParams();if(inp.value)params.set('q',inp.value);if(page>1)params.set('page',page);history.replaceState(null,'',location.pathname+(params.toString()?'?'+params:''));
      }
      inp.addEventListener('input',()=>update(true));update();
    }
    const within=document.getElementById('within-mix-search');
    if(within)within.addEventListener('input',()=>{let count=0;document.querySelectorAll('.track-row').forEach(row=>{row.hidden=!matches(row.dataset.trackSearch,within.value);if(!row.hidden)count++;});document.querySelectorAll('.side-group').forEach(group=>group.hidden=![...group.querySelectorAll('.track-row')].some(t=>!t.hidden));document.getElementById('within-empty').hidden=count>0;document.getElementById('within-mix-count').textContent=count+'項目';});
  }
  function wireShare(){
    const button=document.getElementById('share-mix');if(!button)return;
    const status=document.getElementById('share-mix-status');
    button.addEventListener('click',async()=>{
      const url=document.querySelector('link[rel="canonical"]')?.href || new URL(appUrl(PATH+'/'),location.href).href;
      button.disabled=true;status.textContent='';
      try{
        if(typeof navigator.share==='function'){
          try{
            await navigator.share({title:document.title,url});
            status.textContent='共有しました。';
            window.kiyoTrack?.('share',{method:'native',content_type:'mixtape'});
            return;
          }catch(error){
            if(error?.name==='AbortError')return;
          }
        }
        if(!navigator.clipboard?.writeText)throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(url);
        status.textContent='作品ページのURLをコピーしました。';
        window.kiyoTrack?.('share',{method:'copy',content_type:'mixtape'});
      }catch{
        status.textContent='URLのコピーを完了できませんでした。ブラウザのアドレス欄からコピーしてください。';
      }finally{
        button.disabled=false;
      }
    });
  }
  // The artist directory is shipped as ordinary HTML for readers and crawlers.
  const directory = PATH==='/tracks' ? document.getElementById('artist-directory') : null;
  if (document.querySelector('[data-prerender]') && (!sourceMixes.length || !updates.works || !Object.keys(editions).length || !Object.keys(collectionEditions).length)) return;
  let content;
  if(PATH==='/')content=home();
  else if(PATH==='/archive')content=archive();
  else if(PATH==='/series')content=seriesPage();
  else if(PATH==='/tracks')content=tracksPage();
  else if(PATH==='/about')content=about();
  else if(PATH.startsWith('/mixes/')){const m=MIXES.find(x=>encodeURIComponent(x.id)===PATH.split('/')[2]);content=m?mixPage(m):null;}
  if(!content)content=`<main id="main" class="wrap error-page"><h1>MIX NOT FOUND</h1><p>この作品ページはまだありません。</p><a class="button" href="${appUrl('/archive/')}">作品一覧へ</a></main>`;
  document.body.classList.toggle('gallery-mode',PATH==='/');
  document.getElementById('app').innerHTML=header()+content+(PATH==='/'?'':footer());
  if(directory)document.querySelector('.block-search')?.before(directory);
  document.querySelector('.menu-toggle').addEventListener('click',function(){const open=this.getAttribute('aria-expanded')!=='true';this.setAttribute('aria-expanded',String(open));this.setAttribute('aria-label',open?'メニューを閉じる':'メニューを開く');document.getElementById('mobile-nav').classList.toggle('open',open);});
  document.addEventListener('keydown',ev=>{if(ev.key==='Escape'){const button=document.querySelector('.menu-toggle');if(button.getAttribute('aria-expanded')==='true'){button.click();button.focus();}}});
  fitJackets(document);
  if(PATH==='/series')wireSeries();
  wireCatalog();wireTracks();wireShare();wireStorePhoto();wireJackets();
  if(PATH==='/' && window.initKiyoGallery)window.initKiyoGallery(GALLERY);
  if(location.hash){let id;try{id=decodeURIComponent(location.hash.slice(1));}catch{id='';}const target=document.getElementById(id)||document.getElementById(id.replace(/\s+/g,'-'));if(target){if(target.tagName==='DETAILS')target.open=true;if(target.closest('#artist-directory'))directory.open=true;requestAnimationFrame(()=>target.scrollIntoView({block:'start'}));}}
})();
