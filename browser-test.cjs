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
const updates=JSON.parse(fs.readFileSync(path.join(base,'catalog-updates.json'),'utf8')).works;
const ids=fs.readdirSync(path.join(base,'mixes')).filter(id=>fs.existsSync(path.join(base,'mixes',id,'index.html')));
const pages=ids.length;
let reviews=0,shots=0,dimensions=0;
let ctx=await br.newContext({reducedMotion:'reduce'});
await Promise.all([0,1,2].map(async worker=>{
  const p=await ctx.newPage();
  p.setDefaultTimeout(9500);
  p.on('pageerror',err=>check(false,'JavaScript '+err.message));
  await p.route('https://**',r=>r.abort());
  while(ids.length){
    let id=ids.shift();
    await p.goto(root+'mixes/'+id+'/',{waitUntil:'domcontentloaded'});
    await p.locator('.mix-intro h1').waitFor();
    const {n,bad}=await p.evaluate(async()=>{
      await document.fonts.ready;
      const photo=document.querySelector('.detail-cover img');
      if(photo){photo.loading='eager';await Promise.race([photo.decode(),new Promise((_,reject)=>setTimeout(()=>reject(new Error('No image '+location.href)),8500))])}
      const bad=[...document.querySelectorAll('a[href^="#"]')].filter(a=>a.hash && !document.getElementById(decodeURIComponent(a.hash.slice(1)))).map(a=>a.hash);
      return {n:document.querySelectorAll('#review').length,bad};
    });
    reviews+=n;
    check(n===Number(!!updates[id]?.review),'Review '+id+' '+n);
    check(!bad.length,'Anchors '+id+' '+bad.join(' '));
    for(const [width,height] of [[320,568],[375,812],[768,1024],[1280,800]]){
      await p.setViewportSize({width,height});
      const issues=await p.evaluate(async()=>{
        await Promise.race([new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),new Promise(r=>setTimeout(r,250))]);
        const list=[], find=s=>document.querySelector(s),rect=el=>el.getBoundingClientRect();
        if(document.documentElement.scrollWidth>innerWidth+1){
          const els=[...document.querySelectorAll('body *')].filter(el=>!el.closest('.front-on')&&rect(el).right>innerWidth+1);
          list.push('overflow '+(document.documentElement.scrollWidth-innerWidth)+' '+els.slice(-4).map(el=>el.localName+'.'+el.className).join(' '));
        }
        const cover=rect(find('.detail-art')),title=rect(find('.mix-intro h1'));
        if(cover.right>title.left+1&&cover.bottom>title.top+1)list.push('overlap');
        const el=[...document.querySelectorAll('.detail-cover .front-on')].find(node=>!node.closest('[hidden]'));
        if(el && (!el.clientWidth||!el.clientHeight||Math.abs(parseFloat(el.style.getPropertyValue('--front-scale')||0)*el.dataset.frameWidth-el.clientWidth)>1))list.push('cover size');
        if(find('a[href*="/djkiyo/notes/"]'))list.push('notes');
        if(find('.section-nav')&&find('.section-nav').scrollWidth>find('.section-nav').clientWidth+1)list.push('navigation');
        return list;
      });
      if(id==='healing-basics-2-fbcbbf85'){
        for(const option of ['cover-royal','cover-shop']){
          await p.locator('[aria-controls="'+option+'"]').click();
          await p.locator('#'+option+' img').evaluate(el=>{el.loading='eager';return Promise.race([el.decode(),new Promise((_,reject)=>setTimeout(()=>reject(new Error('No switched photo '+location.href)),7500))])});
          await p.waitForFunction((k)=>{
            const pane=document.getElementById(k),frame=pane.querySelector('.front-on');
            return !pane.hidden && pane.clientWidth>0 && pane.clientHeight>0 && (!frame||Math.abs(parseFloat(frame.style.getPropertyValue('--front-scale')||0)*frame.dataset.frameWidth-frame.clientWidth)<1);
          },option);
        }
      }
      dimensions++;
      if(issues.length)check(false,id+' '+width+' '+issues.join(' '));
    }
    if(++shots%40===0)console.log('MEASURE releases '+shots);
  }
  await p.close();
}));
console.log('RESULT '+JSON.stringify({pages,reviews,dimensions,failures}));
if(failures)process.exitCode=1;
}finally{await br.close();server.close();}
});