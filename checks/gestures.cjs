const { chromium }=require('playwright-core');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const base=path.resolve('docs');
const server=http.createServer((req,res)=>{
  let url=new URL(req.url,'http://localhost').pathname;
  if(!url.startsWith('/djkiyo/')){res.writeHead(404);return res.end();}
  const k=path.resolve(base,url.slice(8)+(url.endsWith('/')?'index.html':''));
  if(!k.startsWith(base+path.sep)||!fs.existsSync(k)||!fs.statSync(k).isFile()){res.writeHead(404);return res.end();}
  res.setHeader('Content-Type',({js:'application/javascript',css:'text/css',html:'text/html; charset=utf-8',json:'application/json',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',svg:'image/svg+xml',avif:'image/avif',ttf:'font/ttf'})[path.extname(k).slice(1)]||'application/octet-stream');
  fs.createReadStream(k).pipe(res);
});
server.listen(0,'127.0.0.1',async()=>{
const root='http://127.0.0.1:'+server.address().port+'/djkiyo/';
let failures=0;
const check=(ok,msg)=>{if(!ok){failures++;console.log('FAIL '+msg)}};
const br=await chromium.launch({channel:'chrome',headless:true});
console.log('Chrome '+br.version());
try{
const p=await br.newPage({isMobile:true,hasTouch:true,reducedMotion:'no-preference',viewport:{width:390,height:844},deviceScaleFactor:1});
p.setDefaultTimeout(5500);p.on('pageerror',e=>check(false,e.message));
await p.route('https://**',r=>r.abort());
const sleep=ms=>p.waitForTimeout(ms);
async function go(url){
  await p.goto(root+url,{waitUntil:'domcontentloaded'});
  await p.locator('header.site-header').waitFor();await p.evaluate(()=>document.fonts.ready);await sleep(120);
  check((await p.locator('[href*="/djkiyo/notes/"]').count())===0,'Independent page link '+url);
  check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Overflow '+url+' '+p.viewportSize().width);
}
async function snap(name){
  const x=(await p.screenshot({type:'jpeg',quality:57})).toString('base64');
  for(let i=0;i<x.length;i+=7000)console.log('IMAGE_'+name+'_'+(i/7000)+' '+x.slice(i,i+7000)+' ENDIMG');
}

const cdp=await p.context().newCDPSession(p);
async function swipe(x,y,dx,dy){
  let send=(type,x,y)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
  await send('touchStart',x,y);
  for(let i=1;i<=12;i++){
    await send('touchMove',x+dx*i/12,y+dy*i/12);
    await sleep(24);
  }
  await send('touchEnd');await sleep(950);
}
await go('');await sleep(450);
const current=async()=>Number(await p.locator('#gallery-number').innerText());
p.on('console',msg=>{ if(msg.text().startsWith('DRAG'))console.log(msg.text()); });
await p.evaluate(()=>['pointerdown','pointermove','pointerup','pointercancel','gotpointercapture','lostpointercapture'].forEach(type=>document.addEventListener(type,e=>console.log('DRAG',type,e.target.className,e.clientX,document.getElementById('gallery-viewport').scrollTop),true)));
await swipe(305,191,-215,1);console.log('MEASURE swipe horizontal '+await current());check(await current()===2,'horizontal swipe');
await swipe(88,190,205,1);check(await current()===1,'reverse swipe');
await swipe(158,690,1,-154);console.log('MEASURE swipe vertical '+await current());check(await current()>2,'scroll titles');
const now=await current();
await p.setViewportSize({width:844,height:390});await sleep(440);
check(await current()===now,'rotate selection');
await snap('landscape');
await p.locator('#gallery-viewport').focus();await p.keyboard.press('End');await sleep(1750);console.log('MEASURE End '+await current());check(await current()===185,'end');
await p.keyboard.press('Home');await sleep(1700);check(await current()===1,'start');
await p.setViewportSize({width:375,height:812});await sleep(240);
await p.locator('#gallery-open').tap();await p.locator('.mix-intro').waitFor();check(p.url().includes('/neo-comfort-14/'),'correct work');
await p.locator('a[href="#review"]').first().tap();await sleep(1100);
check(await p.locator('#review').evaluate(e=>Math.abs(e.getBoundingClientRect().top)<150),'review scroll position');
await snap('reading');
await p.locator('#review .listen-next a').first().tap();await sleep(1300);
check(p.url().includes('/mixes/')&&!p.url().includes('/neo-comfort-14/'),'compare');
await go('mixes/healing-basics-2-fbcbbf85/');await sleep(220);await snap('originalJacket');
await go('archive/?q=Healing+Basics+2&view=list');
await p.locator('#mix-grid').evaluate(e=>e.scrollIntoView());await sleep(880);await snap('find');check((await p.locator('.mix-card h3').first().innerText()).includes('Healing Basics 2'),'title ranking');
for(const [width,height] of [[320,568],[768,1024],[1280,800]]){
  await p.setViewportSize({width,height});
  for(let page=1;page<=5;page++){
    await go('archive/?page='+page);
    let result=await p.evaluate(async()=>{
      let issues=[];
      const cards=[...document.querySelectorAll('.mix-card')];
      for(let el of cards){
        const area=el.querySelector('.cover-wrap'),art=area.firstElementChild,meta=el.querySelector('.card-meta');
        if(Math.abs(area.clientWidth-area.clientHeight)>1||art.clientWidth>area.clientWidth+1||art.clientHeight>area.clientHeight+1||meta.getBoundingClientRect().top<area.getBoundingClientRect().bottom-1)issues.push('Box '+el.querySelector('h3').textContent);
        const label=area.querySelector('.sleeve-bottom');
        if(label&&label.getBoundingClientRect().bottom>area.getBoundingClientRect().bottom+1)issues.push('Hidden placeholder '+el.querySelector('h3').textContent);
      }
      return {issues,n:cards.length};
    });
    check(result.n===(page===5?36:40),'total cards');
    if(result.issues.length)check(false,'Grid '+width+' '+result.issues.join(', '));
    if(page===4&&width===320){await p.locator('.mix-card').nth(8).evaluate(e=>e.scrollIntoView());await sleep(950);await snap('tapes');}
  }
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
  for(let i=0;i<100 && area.querySelectorAll('canvas').length!==entries.length;i++)await new Promise(resolve=>setTimeout(resolve,40));
  return [...area.querySelectorAll('canvas')].map(el=>[el.parentNode.dataset.artKey,el.width,el.height]);
});
check(rendered.length===14,'oblique photos '+rendered.length);
console.log('MEASURE oblique '+JSON.stringify(rendered));
await snap('proof');
console.log('RESULT '+failures);if(failures)process.exitCode=1;
}finally{await br.close();server.close();}
});