// Preserve the old player by building the historical full target in dist only.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),
  {execFileSync}=require('node:child_process'),{pathToFileURL}=require('node:url'),
  a=require('node:assert/strict'),L=require('../data/levels.json');
const cwd='dist/phase17-legacy',rev='cf8276f',prefix='games/Purrgrid-Bay/';
const targets=['src','art/fonts','data/levels.json','tools/build.cjs'].map(p=>prefix+p);
const names=execFileSync('git',['ls-tree','--full-tree','--name-only','-r',rev,'--', ...targets],{encoding:'utf8'}).trim().split(/\r?\n/).filter(Boolean).map(n=>n.slice(prefix.length));
for(const name of names){
  if(!/^(src\/|art\/fonts\/|data\/levels.json$|tools\/build.cjs$)/.test(name)||name.includes('..'))throw Error(name);
  fs.mkdirSync(path.dirname(cwd+'/'+name),{recursive:true});
  fs.writeFileSync(cwd+'/'+name,execFileSync('git',['show',rev+':'+prefix+name],{maxBuffer:10e6}));
}
execFileSync(process.execPath,['tools/build.cjs','--target=crazygames','--ads=on'],{cwd});
(async()=>{
  const b=await chromium.launch({channel:'chrome'});
  const checks=[];
  try{
    for(const tag of ['before','after']){
      const p=await b.newPage({viewport:{width:800,height:450},locale:'en',reducedMotion:'reduce'});
      p.setDefaultTimeout(7000);
      await p.addInitScript(medals=>{
        localStorage.setItem('pgb.v4',JSON.stringify({version:4,coins:500,medals,tokens:0,freeHints:{V04:true}}));
        window.adRequests=0;
      },Object.fromEntries(L.slice(0,3).map(l=>[l.id,3])));
      await p.route(/^https?:/,r=>r.request().url()==='https://sdk.crazygames.com/crazygames-sdk-v3.js'
        ? r.fulfill({contentType:'application/javascript',body:`
           window.CrazyGames={SDK:{init:async()=>{},data:localStorage,game:{},
             ad:{hasAdblock:()=>false,requestAd:(type,callbacks)=>{adRequests++;callbacks.adError({code:'adCooldown'})}}}};`})
        : r.abort());
      const input=(tag==='before'?cwd+'/':'')+'dist/crazygames-full/index.html';
      await p.goto(pathToFileURL(path.resolve(input)).href);
      await p.evaluate(()=>document.fonts.ready);
      await p.click('#hint');
      await p.waitForSelector('[data-act=watch]');
      const capture=async name=>{
        await p.screenshot({path:'docs/review/'+tag+'/800x450/'+name+'.png'});
        if(tag==='after') checks.push(await require('./contrast17.cjs')(p,name,800));
      };
      await capture('video-choice');
      a.equal(await p.evaluate(()=>adRequests),0);
      await p.click('[data-act=watch]');
      await p.waitForSelector('[data-act=watch]',{state:'detached'});
      a.equal(await p.evaluate(()=>adRequests),1);
      a.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('pgb.v4')).coins),500);
      a.equal(await p.locator('.clue').count(),0);
      await capture('video-error');
      console.log(tag, 'Mock reward choice and error, 500 coins preserved, no hint grant');
      await p.close();
    }
    console.log(JSON.stringify(checks));
    a.ok(checks.every(c=>c.count>0&&c.failures.length===0));
  }finally{await b.close()}
})();
