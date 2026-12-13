// Sample the actual backing surface under visible DOM text. The logo uses an opaque ink keyline.
module.exports = async function contrast(page, screen, size) {
  const targets = await page.evaluate(() => {
    const root=document.querySelector('dialog[open]') || document.body;
    const tree=document.createTreeWalker(root,NodeFilter.SHOW_TEXT), result=[];
    const rgb = s=>s.match(/[\d.]+/g).map(Number).slice(0,3);
    let n;
    while(n=tree.nextNode()){
      const e=n.parentElement;
      if(!n.data.trim()||e.closest('style,script,svg,option')||!e.getClientRects().length)continue;
      const s=getComputedStyle(e);
      if(s.visibility!=='visible')continue;
      const range=new Range();
      range.selectNodeContents(n);
      for(const r of range.getClientRects()){
        if(!r.width||!r.height)continue;
        const y=Math.floor(r.top+r.height*.5);
        if(y<0||y>=innerHeight)continue;
        for(const fraction of [.25,.5,.75]){
          const x=Math.floor(r.left+fraction*r.width);
          if(x<0||x>=innerWidth||!e.contains(document.elementFromPoint(x,y)))continue;
          result.push({text:n.data.trim(),x,y,color:rgb(s.color),
            stroke:parseFloat(s.webkitTextStrokeWidth)>=3?rgb(s.webkitTextStrokeColor):null});
        }
      }
    }
    return result;
  });
  const style=await page.addStyleTag({content:'*{-webkit-text-fill-color:transparent!important;text-shadow:none!important;-webkit-text-stroke:0px transparent!important}'});
  const png=await page.screenshot({animations:'disabled'});
  await style.evaluate(n=>n.remove());
  const samples=await page.evaluate(async({targets,bytes})=>{
    const image=new Image(); image.src='data:image/png;base64,'+bytes; await image.decode();
    const c=document.createElement('canvas');c.width=image.width;c.height=image.height;
    const g=c.getContext('2d',{willReadFrequently:true});
    g.drawImage(image,0,0);
    const lum=rgb=>rgb.map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
        .reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
    return targets.map(t=>{
      const bg=t.stroke||[...g.getImageData(t.x,t.y,1,1).data].slice(0,3);
      const a=lum(bg),b=lum(t.color);
      return {label:t.text,ratio:+((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toFixed(3),fg:t.color,bg};
    });
  },{targets,bytes:png.toString('base64')});
  samples.sort((a,b)=>a.ratio-b.ratio);
  return {screen,size,count:samples.length,minimum:samples[0],failures:samples.filter(s=>s.ratio<4.5)};
};
