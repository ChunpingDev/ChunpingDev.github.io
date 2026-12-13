// Local review contact sheets, made from the actual PNG captures in Chrome.
const fs=require('fs'),{chromium}=require('playwright');
(async()=>{
const b=await chromium.launch({channel:'chrome'});
try{
 const p=await b.newPage();
 const tag=process.argv[2]||'before', base='docs/review/'+tag;
 const sets=fs.readdirSync(base);
 const common=['board','win','fail','map','shop','daily'];
 async function sheet(name,files,w,h,n){
 const data=await p.evaluate(async ({sources,w,h,n})=>{
 const c=document.createElement('canvas');c.width=w*n;c.height=h*Math.ceil(sources.length/n);
 const ctx=c.getContext('2d');ctx.fillStyle='#241c18';ctx.fillRect(0,0,c.width,c.height);
 ctx.imageSmoothingQuality='high';
 for(const [i,s] of sources.entries()){
 const img=new Image();img.src='data:image/png;base64,'+s;await img.decode();
 const ratio=Math.min((w-2)/img.width,(h-2)/img.height);
 ctx.drawImage(img,i%n*w,Math.floor(i/n)*h,img.width*ratio,img.height*ratio);
 }
 return c.toDataURL('image/jpeg',.94).split(',')[1];
 },{sources:files.map(f=>fs.readFileSync(base+'/'+f).toString('base64')),w,h,n});
 fs.writeFileSync('dist/'+tag+name+'.jpg',Buffer.from(data,'base64'));
 }
 const files=keys=>keys.flatMap(k=>common.map(f=>k+'/'+f+'.png'));
 await sheet('a',files(['800x450','821x462','907x510']),468,264,3);
 await sheet('b',files(['1280x720','1920x1080']),510,288,3);
 await sheet('c',files(['390x844','360x640']),245,530,6);
 const rest=fs.readdirSync(base+'/800x450').filter(f=>!common.includes(f.split('.')[0]));
 if(rest.length)await sheet('d',rest.map(f=>'800x450/'+f),410,232,3);
}finally{await b.close()}
})();
