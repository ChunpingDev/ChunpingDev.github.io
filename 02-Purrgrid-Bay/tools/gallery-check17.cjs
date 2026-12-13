const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),
  path=require('node:path'),a=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
  const p=await b.newPage({viewport:{width:1040,height:760}});
  p.on('pageerror',e=>{throw e});
  p.on('request',r=>{if(/^http/.test(r.url()))throw Error(r.url())});
  await p.goto(pathToFileURL(path.resolve('docs/review/index.html')).href);
  await p.evaluate(()=>document.fonts.ready);
  const fig=await p.locator('figure').boundingBox();
  await p.mouse.move(fig.x+fig.width*.5,fig.y+fig.height/2);
  await p.mouse.down();await p.mouse.move(fig.x+fig.width*.33,fig.y+fig.height/2);await p.mouse.up();
  a.equal(await p.inputValue('#split'),'33');
  await p.focus('#split');await p.keyboard.press('ArrowRight');
  a.equal(await p.inputValue('#split'),'34');
  await p.screenshot({path:'dist/gallery17.png'});
  const totals=await p.evaluate(async()=>{
    const names=document.querySelector('#names'),sizes=document.querySelector('#sizes');
    let count=0;
    for(let i=0;i<names.options.length;i++){
      names.selectedIndex=i;names.dispatchEvent(new Event('change'));
      for(let j=0;j<sizes.options.length;j++){
        sizes.selectedIndex=j;sizes.dispatchEvent(new Event('change'));
        for(const e of document.querySelectorAll('img')){
          await e.decode();
          if(e.naturalWidth+'x'+e.naturalHeight!==sizes.value)throw Error(e.src);
        }
        count++;
      }
    }
    return [names.options.length,count];
  });
  a.deepEqual(totals,[39,75]);
  await p.setViewportSize({width:360,height:640});
  await p.click('#next');
  a.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  console.log('39 views, 75 full-size pairs decoded. Mouse, keyboard and 360px viewport PASS');
 }finally{await b.close()}
})();
