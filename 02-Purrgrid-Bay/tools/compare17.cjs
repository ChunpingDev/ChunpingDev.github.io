const { chromium } = require('playwright');
const fs = require('node:fs');
(async () => {
  const root = 'docs/review/', before = process.argv[2] || 'before', after = process.argv[3] || 'after';
  const b = await chromium.launch({channel: 'chrome'});
  try {
    const p = await b.newPage();
    await p.addScriptTag({content: fs.readFileSync('tools/vendor/pixelmatch/index.mjs','utf8')
      .replace('export default function pixelmatch', 'function pixelmatch')});
    console.log('viewport,screen,changed_pixels,total_pixels');
    for (const size of fs.readdirSync(root+before).sort()) {
      for (const file of fs.readdirSync(root+before+'/'+size).sort().filter(f=>f.endsWith('.png'))) {
        const sources = [before,after].map(t=>fs.readFileSync(root+t+'/'+size+'/'+file).toString('base64'));
        const counts = await p.evaluate(async sources => {
          let w,h;
          const images = await Promise.all(sources.map(async data=>{
            const img = new Image();
            img.src='data:image/png;base64,'+data;
            await img.decode();
            const c=document.createElement('canvas');
            c.width=w=img.width;
            c.height=h=img.height;
            const ctx=c.getContext('2d');
            ctx.drawImage(img,0,0);
            return ctx.getImageData(0,0,w,h).data;
          }));
          return [pixelmatch(...images,null,w,h,{threshold:.1}),w*h];
        },sources);
        console.log([size,file,...counts].join(','));
      }
    }
  } finally {await b.close()}
})();
