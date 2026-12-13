const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url'),
  a=require('node:assert/strict'),L=require('../data/levels.json');
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try {
  const p=await b.newPage({viewport:{width:800,height:450},locale:'en',reducedMotion:'reduce'});
  p.setDefaultTimeout(6000);
  p.on('pageerror',e=>{throw e});
  await p.goto(pathToFileURL(path.resolve('Purrgrid-Bay.html')).href);
  await p.evaluate(()=>document.fonts.ready);
  const focus=async n=>{
   const seen=new Set();
   for(let i=0;i<n;i++){
    await p.keyboard.press('Tab');
    const [id,outline,visible]=await p.evaluate(()=>{
     const e=document.activeElement,s=getComputedStyle(e),r=e.getBoundingClientRect();
     return [e.id||e.dataset.act||e.dataset.vol||e.nodeName,parseFloat(s.outlineWidth),
       e.matches(':focus-visible') && r.width>0 && r.bottom>0 && r.top<innerHeight];
    });
    if(id==='BODY')continue;
    a.ok(outline>=2&&visible,'Focus '+id);
    seen.add(id);
   }
   console.log('Visible outlines',seen.size,[...seen].join(' '));
   return seen;
  };
  const board=await focus(13);
  for(const id of ['map','help','settings','BUTTON','hint'])a.ok(board.has(id),id);
  await p.click('#settings');
  const settings=await focus(13);
  for(const id of ['music','fx','colorblind','language','reset'])a.ok(settings.has(id),id);
  await p.keyboard.press('Escape');
  a.ok(await p.isVisible('dialog[open]'));
  await p.check('#colorblind');await p.locator('[data-act=back]').first().click();
  await p.evaluate(medals=>{
   const data=JSON.parse(localStorage.getItem('pgb.v4'));
   data.medals=medals;
   localStorage.setItem('pgb.v4',JSON.stringify(data));
  },Object.fromEntries(L.slice(0,50).map(l=>[l.id,3])));
  await p.reload();
  const shapes=await p.evaluate(()=>[...'ABCD'].map(k=>{
    const tile=document.querySelector('[data-c="'+k+'"]');
    const s=getComputedStyle(tile,'::before');
    if(parseFloat(s.width)<6||s.content==='none')throw Error('missing mark '+k);
    return [s.borderRadius,s.rotate,s.clipPath].join('/');
  }));
  console.log('Extra tile marks',shapes);
  a.equal(new Set(shapes).size,4);
  await p.evaluate(()=>document.fonts.ready);
  await p.keyboard.press('Tab');
  await p.focus('.tile:enabled');
  await p.screenshot({path:'docs/review/focus-marks.png'});
  await p.click('#map');
  await focus(20);
  console.log('Escape reserved, persisted four shapes, keyboard focus PASS');
 } finally {await b.close()}
})();
