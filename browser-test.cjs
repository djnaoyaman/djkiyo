const { chromium }=require('playwright-core');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
(async()=>{
const root='https://djnaoyaman.github.io/djkiyo/';
let failures=0;
const check=(ok,msg)=>{if(!ok){failures++;console.log('FAIL '+msg)}};
const br=await chromium.launch({channel:'chrome',headless:true});
console.log('Chrome '+br.version());
try{
const p=await br.newPage({reducedMotion:'reduce'});
p.setDefaultTimeout(5500);p.on('pageerror',e=>check(false,e.message));
await p.route('https://**',r=>r.request().url().startsWith(root)?r.continue():r.abort());
p.setDefaultTimeout(18500);
p.on('response',res=>{if(res.url().startsWith(root)&&res.status()>=400)check(false,'response '+res.status()+' '+res.url())});
const sleep=ms=>p.waitForTimeout(ms);
async function go(url){
  const resp=await p.goto(root+url,{waitUntil:'domcontentloaded'});
  check(resp?.status()===200 && (await resp.text()).includes('app.js?v=20261215-r4'),'Wrong production page '+url);
  await p.locator('header.site-header').waitFor();await p.evaluate(()=>document.fonts.ready);await sleep(120);
  check((await p.locator('[href*="/djkiyo/notes/"]').count())===0,'Independent page link '+url);
  check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Overflow '+url+' '+p.viewportSize().width);
}
async function snap(name){
  const x=(await p.screenshot({type:'jpeg',quality:57})).toString('base64');
  for(let i=0;i<x.length;i+=7000)console.log('IMAGE_'+name+'_'+(i/7000)+' '+x.slice(i,i+7000)+' ENDIMG');
}
for(const [width,height] of [[375,812],[1280,800]]){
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
  await p.locator('.orbit-sleeve[data-assigned-index="0"] img').evaluate(e=>e.decode());await p.locator('[data-assigned-index="0"] canvas').waitFor();await sleep(220);await snap('home'+width);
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
  if(width===375){await p.locator('#mix-grid').evaluate(e=>e.scrollIntoView());await sleep(270);await snap('list');}
  await go('mixes/healing-basics-2-fbcbbf85/');
  check(await p.locator('#review').count()===1,'review missing');
  await p.locator('#cover-shop img').evaluate(e=>e.decode());
  if(width===375)await snap('black');
  await p.locator('[aria-controls=cover-royal]').click();await p.locator('#cover-royal img').evaluate(el=>el.decode());
  await p.locator('#cover-royal canvas').waitFor();await sleep(230);if(width===375)await snap('royal');
  await p.locator('a[href="#review"]').first().click();await sleep(160);
  if(width===375)await snap('review');
  await go('mixes/neo-comfort-14/');await p.locator('.detail-cover canvas').waitFor();check(await p.locator('.track-row').count()===27,'tracks');
  if(width===1280||width===375||width===768)await snap('detail'+width);
  await go('series/');
  await go('tracks/');await go('about/');
  const liveStats=await p.evaluate(()=>({links:[...document.querySelectorAll('.main-nav a')].map(el=>el.innerText),count:window.KIYO_GALLERY.length,reviewed:window.KIYO_GALLERY.filter(x=>x.review).length}));
  console.log('MEASURE production '+JSON.stringify(liveStats));
  check(liveStats.count===185&&!liveStats.links.includes('NOTES'),'gallery count and nav');

}
const obsolete=await p.request.get(root+'notes/?check='+Date.now());
console.log('MEASURE retired notes HTTP '+obsolete.status());
check(obsolete.status()===404,'Retired notes route');
const map=await p.request.get(root+'sitemap.xml?check='+Date.now());
check(map.ok()&&!(await map.text()).includes('djkiyo/notes/'),'sitemap');
const data=await p.request.get(root+'catalog-updates.json?check='+Date.now());
const archive=await data.json();
check(!archive.chapters&&Object.values(archive.works).filter(work=>work.review).length===78,'public review entries');
console.log('RESULT '+failures);if(failures)process.exitCode=1;
}finally{await br.close();}
})();