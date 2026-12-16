// Exercise the actual page bootstrap with the Google network removed.
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const doc=file=>fs.readFileSync(require('node:path').join(__dirname,'../docs',file),'utf8');
const home=doc('index.html'),bootstrap=home.match(/<script>([\s\S]+?)<\/script>/)[1],events=doc('analytics.js');
const id=require('../launch-config.json').ga4_measurement_id;
const base='https://djnaoyaman.github.io/djkiyo/', listeners={};
const ctx=vm.createContext({URL,document:{
  querySelector:s=>s.includes('canonical')?{href:base}:{},
  referrer:base+'tracks/?q=private#private',
  addEventListener:(n,fn)=>{assert(!listeners[n]);listeners[n]=fn;}
},location:new URL(base+'?q=private')});
ctx.window=ctx;
vm.runInContext(bootstrap,ctx);
for(let i=0;i<2;i++)vm.runInContext(events,ctx);
listeners.change({target:{id:'catalog-search',value:'private'}});
listeners.change({target:{id:'format-filter'}});
for(let href of [base+'mixes/blendy/', 'https://example.com/?q=private']){
  listeners.click({target:{closest:()=>({href})}});
}
ctx.kiyoTrack('share',{method:'native',query:'private'});
ctx.kiyoTrack('page_view');
ctx['ga-disable-'+id]=true;
ctx.kiyoTrack('share',{method:'copy'});
const calls=ctx.dataLayer.map(cmd=>Array.from(cmd));
assert.equal(calls.filter(a=>a[0]==='js').length,1);
assert.equal(calls.filter(a=>a[0]==='config').length,0);
assert.deepEqual(Array.from(calls.filter(a=>a[0]==='event'),a=>a[1]),['archive_filter','select_content','outbound_click','share']);
assert(calls.filter(a=>a[0]==='event').every(a=>a[2].send_to===id&&a[2].page_location===base));
assert(!JSON.stringify(calls).includes('private'));
console.log('OK: one bootstrap, bounded events, no manual pageview or query text.');
