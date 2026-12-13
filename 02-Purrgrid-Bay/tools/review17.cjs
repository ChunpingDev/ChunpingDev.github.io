const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),url=require('url'),L=require('../data/levels.json');
const tag=process.argv[2]||'local',dir='docs/review/'+tag;
const input = tag==='before'?'dist/baseline-player.html':'Purrgrid-Bay.html';
const refill=require('./cases.cjs')('refill');
const sizes=[[800,450],[907,510],[821,462],[1280,720],[1920,1080],[390,844],[360,640]];
(async()=>{
 const checks=[];
 const b=await chromium.launch({channel:'chrome'});
 try{
 const p=await b.newPage({locale:'en',reducedMotion:'reduce',viewport:{width:800,height:450}});
 p.on('pageerror',e=>{throw e});
 p.on('request',r=>{if(/^http/.test(r.url()))throw Error(r.url())});
 p.setDefaultTimeout(5000);
 await p.clock.setFixedTime(new Date('2026-12-12T06:00:00Z'));
 const load=async(n=0)=>{
   await p.goto(url.pathToFileURL(path.resolve(input)).href);
   await p.evaluate(medals=>localStorage.setItem('pgb.v4',JSON.stringify({version:4,medals,settings:{reduce:true},coins:0})),Object.fromEntries(L.slice(0,n).map(l=>[l.id,3])));
   await p.reload(); await p.evaluate(()=>document.fonts.ready);
 };
 const act=k=>p.locator('[data-act="'+k+'"]').first().evaluate(el=>el.click()), click=q=>p.locator(q).evaluate(el=>el.click());
 const play=async route=>{for (const i of route)await click('[data-i="'+i+'"]')};
 const variants=async()=>{
   const E=require('../src/engine'),P=require('../src/solver');
   await load(3);await click('#map');await act('sea');await p.waitForSelector('#panel',{state:'hidden'});
   const seed=await p.evaluate(()=>Date.now()>>>0);
   const sea=await require('../src/sea').generate(seed,0,L,E,P);
   await play((await P.prepare(sea,E.start(sea))).route);
   await p.waitForSelector('[data-act=continueSea]');await shot('sea-win');
   await load(3);await p.click('#hint');await p.waitForSelector('.clue');await shot('hint');
   await load(3);await p.evaluate(()=>{
     const d=JSON.parse(localStorage.getItem('pgb.v4'));
     Object.assign(d,{freeHints:{V04:true},tokens:0,coins:500,freeContinue:false,failures:{V04:2}});
     localStorage.setItem('pgb.v4',JSON.stringify(d));
   });
   await p.reload();await p.click('#hint');await p.waitForSelector('[data-act=pay]');await shot('hint-choice');
   await act('decline');await play(refill.steps);await p.waitForSelector('[data-act=continue]');
   await act('continue');await shot('continue-choice');await act('decline');
   await act('skipLevel');await shot('skip-choice');await act('decline');
   await act('chart');await act('claim');await act('extra');await shot('gift-choice');
   await load(3);await click('#map');await act('shop');await act('buy-skin-1');await shot('shortfall',false,'#receipt');
   const stuck=require('./cases.cjs')('stuck');
   await load(stuck.i);await play(stuck.steps);await p.waitForSelector('#panel[open]');await shot('stuck');
 };
 const additional=async()=>{
   await load(1);await shot('lesson2');
   await load(2);await shot('lesson3');
   await load(50);await click('#settings');await p.check('#colorblind');await act('back');await shot('marks');
   await load(64);await shot('colored-docks');
   const E=require('../src/engine');
   let state=E.start(L[64]);
   for(const j of L[64].route){
     const m=E.move(L[64],state,j);state=m.next;
     await play([j]);
     if(m.sent && E.status(state)==='play'){await shot('delivery');break}
   }
   await load(72);await shot('buoy');
   await load(0);await click('#map');await act('tabN');await act('daily');
   const id=(await p.textContent('#tag')).split('/').at(-1).trim();
   await shot('daily-board');await play(L.find(l=>l.id==='N'+id).route);
   await p.waitForSelector('[data-act=share]');await shot('daily-win');
   await act('chart');await act('tabV');await act('claim');
   await p.waitForTimeout(1550);await shot('claimed',false,'.gift');
   await load(0);await click('#settings');await p.evaluate(()=>localStorage.setItem('pgb.v4','{'));await p.reload();
   await p.waitForSelector('#temporary');await shot('temporary');
 };
 const shot=async(name,all=false,focus='')=>{
   for(const [width,height] of all?sizes:[sizes[0]]){
     await p.setViewportSize({width,height});
     await p.evaluate(async focus=>{
       await document.fonts.ready;
       document.querySelector('#panel').scrollTop=0;
       if(focus)document.querySelector(focus).scrollIntoView({block:'center'});
       await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
     },focus);
     if(tag!=='before' && /<svg|undefined/.test(await p.locator('body').innerText()))throw Error('Broken text '+name);
     if(process.argv.includes('--access'))checks.push(await require('./contrast17.cjs')(p,name,width));
     await p.screenshot({path:dir+'/'+width+'x'+height+'/'+name+'.png',animations:'disabled'});
   }
   console.log(name);
 };
 if(process.argv.includes('--variants'))return await variants();
 if(process.argv.includes('--more'))return await additional();
 if(!process.argv.includes('--extra')){await load();await p.waitForSelector('.clue');await shot('board',true);
 await play(L[0].route);await p.waitForSelector('.stars');await shot('win',true);
 await act('double');await shot('choice');await act('decline');await act('chart');
 await shot('map',true);await shot('daily',true,'.gift');
 await act('shop');await shot('shop',true);await act('chart');
 await act('stats');await shot('stats');await act('chart');
 await act('tabN');await shot('daily-puzzle');await act('tabS');await shot('chart');
 await act('go120');await shot('storm');
 await load(refill.i);await play(refill.steps);await p.waitForSelector('[data-act=continue]');await shot('fail',true);
 }await load(80);await click('#map');await act('album');await shot('album');await act('chart');await act('back');
 await click('#help');await shot('help');await act('back');await click('#settings');await shot('settings');
 await act('credits');await shot('credits');await act('back');await click('#settings');await act('reset');await shot('confirm');
 await load(7);await play(L[7].route);await shot('restoration');
 await load(3);await click('#map');await act('sea');await p.waitForSelector('#panel',{state:'hidden'});await shot('sea');
 const loss=require('./cases.cjs')('loss');await load(loss.i);await play(loss.steps);await p.waitForSelector('[data-act=rewind]');if(tag!=='before' && !await p.isDisabled('#hint'))throw Error('Lost hint');await shot('recovery');
 await additional();await variants();console.log(b.version());
 if(checks.length) {
   fs.writeFileSync('ops/evidence/'+tag+'-contrast.json',JSON.stringify(checks,null,2)+'\n');
   const issues=checks.flatMap(c=>c.failures);
   console.log('contrast samples',checks.reduce((s,c)=>s+c.count,0),'below 4.5',issues.length);
   if(issues.length)process.exitCode=1;
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
