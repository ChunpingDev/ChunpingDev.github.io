// Decode the same MP4s a player sees. Keep filmstrips and native-resolution samples.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try {
  for (const kind of ['wide','tall']){
   const p=await b.newPage();
   const file='video/preview-'+kind+'-phase17.mp4';
   const bytes=fs.readFileSync(file);
   assert.ok(bytes.includes('vide') && !bytes.includes('soun'));
   await p.setContent('<video muted></video>');
   await p.evaluate(data=>{
     document.querySelector('video').src=URL.createObjectURL(new Blob([Uint8Array.fromBase64(data)],{type:'video/mp4'}));
   },bytes.toString('base64'));
   await p.waitForFunction(()=>document.querySelector('video')?.readyState>=2,null,{timeout:12000});
   const times=[.02,.4,.82,1.25,1.8,2.25,2.55,2.75,2.95,3.15,3.35,3.6,4,4.6,5.1,6.2,7.2,7.8,8.2,8.5,8.9,9.55,10.3,11.3,12.5,13.7,13.85,13.95,14.1,14.15,14.25,14.65,15,15.35,16,16.9];
   const {width,height,duration,strip,samples}=await p.evaluate(async times=>{
    const v=document.querySelector('video');
    v.pause();
    const width=v.videoWidth,height=v.videoHeight,duration=v.duration;
    const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true});
    c.width=960;c.height=Math.ceil(times.length/6)*160*height/width;
    const big=document.createElement('canvas'),g=big.getContext('2d');
    big.width=width;big.height=height;
    const samples=[];
    for(const [j,t] of times.entries()){
     const wait=new Promise((res,rej)=>{v.onseeked=res;setTimeout(()=>rej(Error('Could not seek to '+t)),3000)});
     v.currentTime=t;await wait;
     await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
     ctx.drawImage(v,j%6*160,Math.floor(j/6)*160*height/width,160,160*height/width);
     if([.4,2.55,3.15,8.2,16.9].includes(t)){
       g.drawImage(v,0,0);
       samples.push([t,big.toDataURL('image/jpeg',.98).split(',')[1]]);
     }
    }
    return {width,height,duration,strip:c.toDataURL().split(',')[1],samples};
   },times);
   assert.ok(samples[0][1].length > 100000, 'Cover did not decode');
   console.log(file,bytes.length,width,height,duration,'s, no sound handler, decoded',times.length,'seeks');
   assert.deepEqual([width,height],kind==='wide'?[1920,1080]:[1080,1620]);
   assert.ok(duration>=15 && duration<=20);
   fs.writeFileSync('art/phase17/filmstrip-'+kind+'.png',Buffer.from(strip,'base64'));
   for(const [t,img] of samples)fs.writeFileSync('dist/'+kind+'-'+t+'.jpg',Buffer.from(img,'base64'));
   await p.close();
  }
 }finally{await b.close()}
})();
