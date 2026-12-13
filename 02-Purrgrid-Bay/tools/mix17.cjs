// Render every sample of the production graph, including its limiter, in Chrome.
const {chromium} = require('playwright'),fs=require('node:fs'),a=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try {
  const page=await browser.newPage();
  const result=await page.evaluate(async source=>{
    const sr=48000;
    const sounds=['press','deny','undo','heart','clear','loop','rise','star','swell','dock','menu','win','lose','overlap'];
    const rows=[];
    for (const [i,name] of sounds.entries()) {
      const context=new OfflineAudioContext(1,2*sr,sr);
      // Schedule the production voices in chronological order before rendering.
      let now=0;
      const clock = new Proxy(context, {get(c,k){
        if(k==='state')return 'running';
        if(k==='currentTime')return now;
        const v=c[k];
        return typeof v==='function'?v.bind(c):v;
      },set(){return true}});
      const window={AudioContext:class {constructor(){return clock}},addEventListener(){}};
      const document={hidden:false,addEventListener(){}};
      let seed=731+i;
      const math=Object.create(Math);
      math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
      const instantiate=new Function('window','document','AudioContext','forcedMute','setInterval','Math',source+';return makeSound;');
      let tick;
      const create=instantiate(window,document,window.AudioContext,false,fn=>{tick=fn},math);
      const synth=create({fx:1,music:name==='overlap'?1:0});
      synth.unlock();
      const queue=[];
      const trigger=(at,fn)=>queue.push({at,fn});
      trigger(.1,()=>{
        if(name==='overlap'){
          for(const key of ['press','rise','loop','heart','swell'])synth.hit(key,10);
        }else synth.hit(name,name==='star'?2:name==='rise'?3:6);
      });
      if(name==='overlap'){
        for (let i=1;i<=19;i++) trigger(i*.098,()=>tick());
        trigger(.38,()=>{for(const key of ['clear','loop','rise'])synth.hit(key,9)});
        trigger(.75,()=>{synth.hit('dock');synth.hit('win');synth.hit('star',0)});
        trigger(.91,()=>synth.hit('star',1));
        trigger(1.07,()=>synth.hit('star',2));
      }
      for (const {at,fn} of queue.sort((a,b)=>a.at-b.at)) {now=at;fn()}
      const data=(await Promise.race([context.startRendering(),
        new Promise((_,reject)=>setTimeout(()=>reject(Error(name+' rendering timeout')),3000))
      ])).getChannelData(0);
      let peak=0,sum=0;
      for(const v of data){peak=Math.max(peak,Math.abs(v));sum+=v*v}
      const db=x=>Number((20*Math.log10(x)).toFixed(2));
      rows.push([name,db(peak),db(Math.sqrt(sum/data.length))]);
    }
    return rows;
  },fs.readFileSync('src/sound.js','utf8'));
  console.log('effect,peak_dBFS,rms_dBFS');
  for(const row of result) console.log(row.join(','));
  for(const [key,peak,rms] of result) a.ok(peak < -1 && Number.isFinite(rms), key);
 }finally{await browser.close()}
})();
