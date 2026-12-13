// Sustained puzzle play: trusted clicks with the mixer running. No menu dwell in the sample.
const { chromium }=require('playwright'),L=require('../data/levels.json'),
  path=require('node:path'),{pathToFileURL}=require('node:url'),a=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const p=await browser.newPage({viewport:{width:800,height:450}});
  p.setDefaultTimeout(6000);
  p.on('pageerror',err=>{throw err});
  await p.goto(pathToFileURL(path.resolve('Purrgrid-Bay.html')).href);
  await p.evaluate(()=>document.fonts.ready);
  const c=await p.context().newCDPSession(p);
  await c.send('Emulation.setCPUThrottlingRate',{rate:4});
  await p.click('#expert');await p.click('[data-act=go120]');
  await p.waitForTimeout(1000);
  const scores=[];
  for(const [i,level] of L.slice(120,123).entries()){
    if(i)await p.click('[data-act=next]');
    a.ok((await p.textContent('#tag')).endsWith(level.id.slice(1)));
    // Resolve stationary tile centers outside the sample. Avoid injecting an
    // actionability script and forcing style reads before each mouse event.
    const centers=await p.locator('.tile').evaluateAll(nodes=>nodes.map(tile=>{
      const r=tile.getBoundingClientRect();
      return [r.x+r.width/2, r.y+r.height/2];
    }));
    await p.evaluate(()=>{
      window.samples=[];
      const frame=t=>{samples.push(t);window.timer=requestAnimationFrame(frame)};
      timer=requestAnimationFrame(frame);
    });
    for(const j of level.route){
      const mark=performance.now();
      if (process.argv.includes('--locator')) await p.locator('[data-i="'+j+'"]').click();
      else await p.mouse.click(...centers[j]);
      await p.waitForTimeout(Math.max(1,900-(performance.now()-mark)));
    }
    await p.waitForSelector('.stars');
    const times=await p.evaluate(()=>{cancelAnimationFrame(timer);return samples});
    const n=times.length-1,ms=times.at(-1)-times[0];
    const intervals=times.slice(1).map((v,j)=>v-times[j]).sort((a,b)=>a-b);
    scores.push([n,ms]);
    console.log(level.id,level.par,'moves',n,'frames',Math.round(ms),'ms', (n*1e3/ms).toFixed(1),'fps p95',intervals[Math.floor(n*.95)].toFixed(1),'ms');
  }
  const fps=scores.reduce((s,x)=>s+x[0],0)*1000/scores.reduce((s,x)=>s+x[1],0);
  console.log('800x450 Chrome',browser.version(),'4x CPU, 900 ms tap cadence',fps.toFixed(2),'fps',fps>=55?'PASS':'BELOW TARGET');
  if(fps<55)process.exitCode=1;
 }finally{await browser.close()}
})();
