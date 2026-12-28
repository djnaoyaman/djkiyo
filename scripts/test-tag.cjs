'use strict';
const {readFileSync}=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const read=f=>readFileSync(require('node:path').join(__dirname,'../docs',f),'utf8');
const loader=read('analytics.js');
const host='https://djnaoyaman.github.io',consent='mina:consent:djkiyo:v1';
function target(){return {listeners:{},addEventListener(e,fn){(this.listeners[e]??=[]).push(fn)},fire(e,arg={}){(this.listeners[e]||[]).forEach(fn=>fn(arg))},append(...xs){(this.elements??=[]).push(...xs)},setAttribute(k,v){this[k]=v},focus(){},textContent:''}}
function store(entries={}){return {entries,getItem(k){return this.entries[k]??null},setItem(k,v){this.entries[k]=v}}}
function mock(path,config={}){
 const location=new URL(path,host);
 const panel=target(),tags=[],doc=Object.assign(target(),{cookie:'',prerendering:false,head:{appendChild(s){tags.push(s)}},querySelector(x){return x==='[data-mina-consent]'?panel:null},createElement(tag){return Object.assign(target(),{tag})}});
 const env=Object.assign(target(),{URL,URLSearchParams,location,document:doc,navigator:{},localStorage:store({[consent]:'granted'}),sessionStorage:store()},config);
 env.window=env.self=env.top=env;
 vm.createContext(env);
 function run(){vm.runInContext(loader,env);}
 run();run();
 const events=()=>JSON.parse(JSON.stringify((env.dataLayer||[]).filter(x=>x[0]==='event').map(x=>[x[1],x[2]])));
 function click(href,extra={}){const anchor={href,getAttribute(k){return k==='href'?href:null},hasAttribute(){return false}};doc.fire('click',{target:{closest(){return anchor}},...extra})}
 return {env,doc,panel,events,tags,click}
}

const root='/djkiyo/';
const paths=[...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]).pathname);
assert(paths.length>5);
assert.equal(new Set(paths).size,paths.length);
const ids=new Set();
for(const path of [...paths,root+'index.html']){
 const s=mock(path+'?campaign=PRIVATE_VALUE#PRIVATE_VALUE');
 assert.equal(s.tags.length,1,path);
 assert.equal(s.tags[0].src,'https://www.googletagmanager.com/gtm.js?id=GTM-5C8NB8QH');
 assert.equal(s.tags[0].referrerPolicy,'no-referrer');
 s.env.fire('pageshow');s.env.fire('popstate');s.env.fire('hashchange');s.doc.fire('visibilitychange');
 assert.equal(s.events().length,1);
 const [name,p]=s.events()[0];
 assert.equal(name,'page_view');assert.equal(p.site_id,'djkiyo');assert.equal(p.site_category,'music');
 assert.equal(p.page_location,host+path.replace(/\/index\.html$/,'/'));assert.equal(p.page_referrer,'');
 assert.equal(p.send_to,'G-H8FLV1B8H1');assert.equal(s.env.dataLayer[0][2].ad_storage,'denied');assert.equal(s.env.dataLayer[1][1].send_page_view,false);
 assert(!JSON.stringify(s.env.dataLayer).includes('PRIVATE_VALUE'));ids.add(p.content_id);
 const h=read(path.endsWith('index.html')?'index.html':path.slice(root.length)+'index.html');
 assert.equal((h.match(/ data-mina-consent /g)||[]).length,1);
 assert.equal((h.match(/src="\/djkiyo\/analytics.js\?v=/g)||[]).length,1);
 assert(!/gtag\s*\(|G-S4MXG0VK42|G-PT03XG7KQR/.test(h));
}
assert.equal(ids.size,paths.length);
const blocked = [
 [root+'404.html'],[root+'mixes/unknown/'],['/'],['/kpp/'],['https://preview.example.com'+root],
 [root+'?q=PRIVATE_VALUE'],[root+'?search=PRIVATE_VALUE'],[root+'?mina_no_track=1'],
 [root+'?qa=1'],[root+'?gtm_debug=x'],[root+'?preview=1'],[root,{navigator:{webdriver:true}}],
 [root,{navigator:{userAgent:'CodexBrowser'}}],[root,{navigator:{userAgent:'HeadlessChrome'}}],
 [root,{navigator:{globalPrivacyControl:true}}],[root,{navigator:{doNotTrack:'1'}}],
 [root,{'ga-disable-G-S4MXG0VK42':true}],[root,{'ga-disable-G-H8FLV1B8H1':true}],
 [root,{localStorage:store()}],[root,{localStorage:store({[consent]:'denied'})}],
 [root,{localStorage:store({[consent]:'granted','mina:production':'1'})}],
 [root,{localStorage:store({[consent]:'granted',analytics_consent:'denied'})}],
 [root,{sessionStorage:store({mina_internal:'1'})}],[root,{localStorage:{getItem(){throw Error('denied')}}}]
];
for(const [p,c] of blocked){const s=mock(p,c);assert.equal(s.tags.length,0,p);assert.equal(s.events().length,0,p)}
assert(!/data-mina-consent|analytics.js|G-S4MXG0VK42/.test(read('404.html')));
const s=mock(root,{localStorage:store()});
s.panel.elements[0].fire('click');
const [yes,no]=s.panel.elements[1].elements.filter(x=>x.tag==='button');
assert.equal(s.events().length,0);yes.fire('click');assert.equal(s.events().length,1);
s.doc.fire('change',{isTrusted:true,target:{id:'series-filter',value:'PRIVATE_VALUE'}});
s.doc.fire('change',{isTrusted:true,target:{id:'catalog-search',value:'PRIVATE_VALUE'}});
s.click(host+paths.find(p=>p.includes('/mixes/')),{isTrusted:true});
s.click('https://example.com/?q=PRIVATE_VALUE',{isTrusted:true});
s.env.kiyoTrack('share',{method:'copy',query:'PRIVATE_VALUE'});
s.env.kiyoTrack('select_content',{content_type:'mixtape',item_id:'PRIVATE_VALUE'});
s.env.minaTrack('page_view');
assert.deepEqual(s.events().map(x=>x[0]),['page_view','archive_filter','select_content','outbound_click','share']);
assert(!JSON.stringify(s.events()).includes('PRIVATE_VALUE'));
no.fire('click');s.env.kiyoTrack('share',{method:'native'});
assert.equal(s.events().length,5);assert(s.env['ga-disable-G-H8FLV1B8H1']);
const st=mock(root);st.env.localStorage.setItem(consent,'denied');st.env.fire('storage');assert(st.env['ga-disable-G-H8FLV1B8H1']);
const failure=mock(root);failure.tags[0].onerror();assert(failure.env['ga-disable-G-H8FLV1B8H1']);
console.log('PASS',paths.length,'public pages,',blocked.length,'excluded cases; consent and event safety, no network');
