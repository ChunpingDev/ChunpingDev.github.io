// CDP sample with trusted input and active audio. V51 ends with a ten-tile delivery.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url'),path=require('node:path'),a=require('node:assert/strict');
const L=require('../data/levels.json');
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try {
  for(const reduce of [false,true]){
   const p=await b.newPage({viewport:{width:800,height:450}});
   await p.addInitScript(({medals,reduce})=>{
    localStorage.setItem('pgb.v4',JSON.stringify({version:4,medals,settings:{reduce}}));
    const AC=window.AudioContext;
    window.AudioContext=class extends AC{constructor(){super();window.ac=this;}};
   },{medals:Object.fromEntries(L.slice(0,50).map(l=>[l.id,3])),reduce});
   await p.goto(pathToFileURL(path.resolve('Purrgrid-Bay.html')).href);
   const c=await p.context().newCDPSession(p);
   await c.send('Emulation.setCPUThrottlingRate',{rate:4});
   await p.evaluate(()=>document.fonts.ready);
   await p.click('#help');await p.click('[data-act=back]');
   await p.waitForTimeout(800);
   await p.evaluate(()=>{
    window.times=[];window.lock=[];window.release=[];window.motion=new Set;
    const animate=Element.prototype.animate;
    Element.prototype.animate=function(...args){
      motion.add('WAAPI');
      return animate.apply(this,args);
    };
    document.addEventListener('animationstart',e=>motion.add(e.animationName),true);
    const measure=t=>{
     times.push(t);
     requestAnimationFrame(measure);
    };
    document.addEventListener('pointerup',e=>{
      if(!e.target.closest('#board'))return;
      const t=performance.now();
      new MutationObserver(function(list,self){
        if(list.some(m=>m.attributeName==='aria-busy') && document.querySelector('#board').getAttribute('aria-busy')==='false'){
          release.push(Math.round(performance.now()-t));self.disconnect();
        }
      }).observe(document.querySelector('#board'),{attributes:true});
      new MutationObserver(function(list,self){
       if(list.some(x=>x.target.id==='hint' || x.target.id==='cells')){
        lock.push(Math.round(performance.now()-t));self.disconnect();
       }
      }).observe(document.querySelector('main'),{attributes:true,subtree:true});
    },true);
    requestAnimationFrame(measure);
   });
   for(let i=0;i<3;i++){
     for(const j of L[50].route){
      await p.click('[data-i="'+j+'"]');
      await p.waitForTimeout(530);
     }
     await p.waitForSelector('.stars');
     await p.waitForTimeout(500);
     if(i<2)await p.click('[data-act=restart]');
   }
   const data=await p.evaluate(()=>({audio:ac.state,animations:[...motion],firstHUDUpdateMs:lock,inputMs:release,frames:times.length-1,fps:Math.round((times.length-1)*10000/(times.at(-1)-times[0]))/10}));
   console.log('V51 800x450 Chrome 4x', {reduce,...data});
   a.equal(data.inputMs.length,6);a.equal(data.audio,'running');a.equal(data.animations.includes('impact'),!reduce);
   if(reduce)a.equal(data.animations.length,0);
   if(data.inputMs.some(ms=>ms>450)||(!reduce&&data.fps<55))process.exitCode=1;
   await p.close();
  }
 }finally{await b.close()}
})();
