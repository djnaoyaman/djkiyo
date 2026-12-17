// Render with the same edition, attribution and track selection rules as the browser.
// Run from publish.py. No network, process, or filesystem bindings in the page context.
'use strict';
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'../docs',p),'utf8');
const origin='https://djnaoyaman.github.io/djkiyo/';
const code=read('app.js').split('  // The artist directory is shipped')[0];
if(code.length===read('app.js').length) throw Error('Missing render boundary');
const script=new vm.Script(code+`
  window.api={header,footer,seriesOf,home,archive,about,seriesPage,tracksPage,card,mixPage,highArtwork,imageSubject,
    MIXES,GALLERY,trackId,trackMap,namedTracks,eligibleTrack,releaseSortKey,releaseLabel,releaseDates,
    releaseDateNotes,completeTracklistLabel,compareReleaseDateNewest,sourceRows};
})();`);
async function render(route){
 const window={addEventListener(){}};
 const ctx=vm.createContext({window,location:new URL(route,origin),URL,URLSearchParams,AbortSignal,console,
    document:{currentScript:{src:origin+'app.js'},querySelector:s=>s==='meta[name="app-base"]'?{content:'/djkiyo/'}:null},
    fetch:async u=>({ok:true,json:async()=>JSON.parse(read(path.basename(u.pathname)))})});
 for(const p of ['data.js','artwork-hires.js','artwork-fronts.js','release-dates.js'])vm.runInContext(read(p),ctx);
 await script.runInContext(ctx);
 return window.api;
}
(async()=>{
 const t=await render('mixes/'),ordered=[...t.MIXES].sort(t.compareReleaseDateNewest);
 const all=ordered.map(m=>{
   let art=t.highArtwork(m);
   return {id:m.id,imageSubject:t.imageSubject(m),title:m.title,subtitle:m.subtitle,artist:m.artist,aliases:m.aliases||[],series:t.seriesOf(m),
    recordType:m.recordType,formats:m.formats||[],variant:m.catalogVariantOf,summary:m.synopsis,
    date:t.releaseSortKey(m),label:t.releaseLabel(m),reissue:t.releaseDates[m.id]?.reissue,qualifier:t.releaseDates[m.id]?.qualifier,edition:t.releaseDates[m.id]?.edition,
    timeInfo:t.releaseDateNotes[m.id]?.text,complete:!!t.completeTracklistLabel(m),
    art:art||{cover:m.cover,width:m.imageWidth,height:m.imageHeight,alt:m.imageAlt,sourceName:m.imageSourceName,sourceUrl:m.imageSourceUrl},
    artworkReferenceOnly:m.artworkReferenceOnly,review:m.review?.headline,official:m.official||[],catalogNumber:m.catalogNumber,
    tracks:m.tracks.map((a,i)=>({artist:a.artist,title:a.title,no:a.displayNumber||a.number,n:i+1,side:a.side,
      anchor:t.trackId(a),eligible:!!t.eligibleTrack(a),estimated:a.artistStatus==='estimated'})),
    body:t.header()+t.mixPage(m)+t.footer()};
 });
 const pages={};
 for(const [route,method] of [['','home'],['archive','archive'],['series','seriesPage'],['about','about'],['tracks','tracksPage']]){
   const api=await render(route?route+'/':'');pages[route]=api.header()+api[method]()+(route?api.footer():'');
 }
 const index=Array.from(t.trackMap.values()).map(items=>({artist:items[0].track.artist,title:items[0].track.title,
   matches:items.map(({mix,track})=>[mix.id,t.trackId(track),track.artistStatus==='estimated'])}))
   .sort((a,b)=>a.artist.localeCompare(b.artist,'en')||a.title.localeCompare(b.title,'en'));
 process.stdout.write(JSON.stringify({all,pages,index,rows:t.sourceRows,entries:t.namedTracks.length}));
})().catch(e=>{console.error(e);process.exitCode=1});
