const { webkit }=require('playwright-core');
const fs=require('node:fs'),http=require('node:https'),path=require('node:path');
const base=path.resolve('docs');
require('node:child_process').execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-keyout','/tmp/test-key.pem','-out','/tmp/test-cert.pem'],{stdio:'ignore'});
const server=http.createServer({key:fs.readFileSync('/tmp/test-key.pem'),cert:fs.readFileSync('/tmp/test-cert.pem')},(req,res)=>{
  let url=new URL(req.url,'http://localhost').pathname;
  if(!url.startsWith('/djkiyo/')){res.writeHead(404);return res.end();}
  const k=path.resolve(base,url.slice(8)+(url.endsWith('/')?'index.html':''));
  if(!k.startsWith(base+path.sep)||!fs.existsSync(k)||!fs.statSync(k).isFile()){res.writeHead(404);return res.end();}
  res.setHeader('Content-Type',({js:'application/javascript',css:'text/css',html:'text/html; charset=utf-8',json:'application/json',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',svg:'image/svg+xml',avif:'image/avif',ttf:'font/ttf'})[path.extname(k).slice(1)]||'application/octet-stream');
  fs.createReadStream(k).pipe(res);
});
server.listen(0,'127.0.0.1',async()=>{
const root='https://127.0.0.1:'+server.address().port+'/djkiyo/';
let failures=0;
const check=(ok,msg)=>{if(!ok){failures++;console.log('FAIL '+msg)}};
const br=await webkit.launch({headless:true});
console.log('WebKit '+br.version());
try{
const p=await br.newPage({ignoreHTTPSErrors:true,reducedMotion:'reduce'});
p.setDefaultTimeout(13500);p.on('pageerror',e=>check(false,e.message));
await p.route('https://**',r=>r.request().url().startsWith(root)?r.continue():r.abort());
p.on('console',m=>{if(m.type()==='error')console.log('CLIENT',m.text().slice(0,180))});
p.on('requestfailed',r=>{if(r.url().startsWith(root))console.log('NETWORK',r.url(),r.failure())});
const sleep=ms=>p.waitForTimeout(ms);
async function go(url){
  await p.goto(root+url,{waitUntil:'domcontentloaded'});
  await p.locator('header.site-header').waitFor();await p.evaluate(()=>document.fonts.ready);await sleep(245);
  check((await p.locator('[href*="/djkiyo/notes/"]').count())===0,'Independent page link '+url);
  check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Overflow '+url+' '+p.viewportSize().width);
}
async function snap(name){
  const x=(await p.screenshot({type:'jpeg',quality:57})).toString('base64');
  for(let i=0;i<x.length;i+=7000)console.log('IMAGE_'+name+'_'+(i/7000)+' '+x.slice(i,i+7000)+' ENDIMG');
}
for(const [width,height] of [[375,812],[1280,800],[768,1024],[844,390]]){
  await p.setViewportSize({width,height});await go('');
  const run=async()=>{
    const result=await p.evaluate(()=>{
      const box=x=>document.querySelector(x).getBoundingClientRect();
      const title=box('.gallery-title-row.is-active .gallery-title-link');
      const index=Number(document.querySelector('#gallery-number').innerText)-1;
      const sleeve=box('[data-assigned-index="'+index+'"]');
      const link=box('.gallery-open'),logo=box('.brand-logo'),menu=box('.menu-toggle');
      return {index,gap:Math.round(Math.max(sleeve.left-title.right,title.top-sleeve.bottom)),edge:Math.round(innerWidth-link.right),logoGap:Math.round(menu.left-logo.right),size:Math.round(sleeve.width),offscreen:Math.round(Math.max(0,-sleeve.top,sleeve.bottom-innerHeight,-sleeve.left,sleeve.right-innerWidth)),bar:Math.round(link.bottom-innerHeight)};
    });
    console.log('MEASURE '+width+' '+JSON.stringify(result));
    check(result.gap>=0&&result.edge>=0&&result.logoGap>=0&&!result.offscreen&&result.bar<=0,'Collision at '+width);
    return result.index;
  };
  check(await run()===0,'first '+width);
  if(width===375)await snap('home'+width);
  await p.locator('#gallery-next').click();await sleep(250);
  
  check(await run()===1,'next '+width);
  await p.locator('#gallery-prev').click();await sleep(250);check((await p.locator('#gallery-number').innerText())==='001','previous '+width);
  await p.locator('.menu-toggle').click();check(await p.locator('.mobile-nav').isVisible(),'menu '+width);
  await p.keyboard.press('Escape');
  await go('archive/');check(await p.locator('.mix-card').count()>0,'no cards');
  if(width===375){
    await p.locator('.mix-card').first().evaluate(el=>el.scrollIntoView({block:'start'}));await sleep(250);
    await snap('grid'+width);
  }
  await p.locator('[data-view=list]').click();await p.locator('#catalog-search').fill('Healing Basics 2');await sleep(80);
  check((await p.locator('#mix-grid').innerText()).includes('Healing Basics 2'),'search '+width);
  check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'list overflow '+width);
  if(width===375)await snap('list');
  await go('mixes/healing-basics-2-fbcbbf85/');
  check(await p.locator('#review').count()===1,'review missing');
  await p.locator('[aria-controls=cover-royal]').click();await p.locator('#cover-royal img').evaluate(el=>el.decode());
  await sleep(240);if(width===375)await snap('royal');
  await p.locator('a[href="#review"]').first().click();await sleep(160);
  if(width===375)await snap('review');
  await go('mixes/neo-comfort-14/');check(await p.locator('.track-row').count()===27,'tracks');
  if(width===375)await snap('detail'+width);
  await go('series/');if(width===375)await snap('series');
  await go('tracks/');await go('about/');
}
await p.setViewportSize({width:1000,height:735});
await go('archive/');
let rendered=await p.evaluate(async()=>{
  const ui=window.KIYO_UI;
  let entries=Object.entries(window.KIYO_ARTWORK_FRONTS).filter(([id,x])=>{const a=x.transform.split(',').map(Number);return a[3]||a[7]});
  const area=document.createElement('div');
  area.style.cssText='position:fixed;inset:0;background:#eee;z-index:99999;display:grid;grid-template-columns:repeat(5,1fr);gap:12px;padding:12px;align-items:center';
  area.innerHTML=entries.map(([id,info])=>'<div>'+ui.artwork({id,title:id,formats:[]},{priority:true})+'</div>').join('');
  document.body.append(area);
  for (const box of area.querySelectorAll('.front-on')){ box.style.width='var(--fit-width)'; }
  ui.fitJackets(area);
  await Promise.all([...area.querySelectorAll('img')].map(x=>x.decode()));
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  return [...area.querySelectorAll('canvas')].map(el=>[el.parentNode.dataset.artKey,el.width,el.height]);
});
check(rendered.length===14,'oblique photos '+rendered.length);
console.log('MEASURE oblique '+JSON.stringify(rendered));
await snap('proof');
console.log('RESULT '+failures);if(failures)process.exitCode=1;
}finally{await br.close();server.close();}
});