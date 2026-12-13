// Print plates for Phase 17. All vectors come from the game and this file.
const { chromium } = require('playwright');
const fs = require('node:fs');
const { Paint, cat } = new Function(['art','mica'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n')+
  '\nreturn {Paint,cat}')();
const face = fs.readFileSync('art/fonts/LilitaOne-Regular.ttf').toString('base64');
const root = 'art/phase17';
const sizes = [[1920,1080],[800,1200],[800,800]];
const layer = s=>s.replace(/^<svg[^>]+>/,'').replace(/<\/svg>$/,'');
const ink='#123341', cream='#fff3d5';
function title(x,y,k) {
  const row = (word,cx,cy,size,length,color)=>`<text x="${cx}" y="${cy}" font-size="${size}" fill="${color}" textLength="${length}" lengthAdjust="spacingAndGlyphs">${word}</text>`;
  const words=row('Purrgrid',0,225,276,907,cream)+row('Bay',188,491,355,560,'#ffc34c');
  return `<g transform="translate(${x} ${y}) scale(${k}) rotate(-6 450 260)" font-family="Lilita" stroke="${ink}" stroke-linejoin="round" paint-order="stroke">
   <g transform="translate(5 16)" stroke-width="46">${words}</g><g stroke-width="37">${words}</g>
  </g>`;
}
function stamp(b){
  let drawing=layer(cat(b?'cheering':'catch')).replace('stroke-width="5"','stroke-width="4"');
  const core='<g stroke="#123341" stroke-width="4.5">'+layer(Paint.tile('X'))+'</g>';
  drawing=drawing.replace('M48 54Q76', 'M36 60L48 54Q76');
  if(b){
    drawing=drawing.replace('translate(56 126)','translate(56 160)').replace('translate(142 109)','translate(142 153)')
      .replace('<g transform="translate(56 160)',`<g transform="translate(56 119) scale(.92) rotate(8 50 50)">${core}</g><g transform="translate(56 160)`);
  } else {
    drawing=drawing.replace('translate(175 80)','translate(181 72)').replaceAll('cx="-3" cy="-6"','cx="3" cy="-6"');
    drawing+=`<g transform="translate(160 -16) scale(.76) rotate(17 50 50)">
      ${core}<path d="M9 16l-12-13M32 0l-4-12M59 0l3-13" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round"/></g>`;
  }
  return drawing;
}
function harbor(w,h,b) {
  const horizon=h*.68;
  const houses=Array.from({length:28},(_,i)=>{
    const x=i*77-56, y=horizon-(i*37%49)-10;
    return `<g transform="translate(${x} ${y})"><path fill="${i%2?'#185562':ink}" d="M0 0L40-30 78 0V78H0ZM57-26H67V0H57Z"/>
      <path fill="${i%3?'#ffc34c':cream}" d="M14 6h11v14H14ZM35 6h11v14H35Z"/></g>`;
  }).join('');
  const tower = `<g transform="translate(${w>1100?151:76} ${horizon+36}) rotate(-5) scale(${w>1100?.84:.56})" stroke="${ink}" stroke-width="12" stroke-linejoin="round">
    <path fill="${cream}" d="M-63 0L-40-244H40L64 0Z"/>
    <path fill="#f47e59" stroke="none" d="M-39-208H37L43-151H-46ZM-52-96H49L55-38H-57Z"/>
    <path fill="#ffc34c" d="M-40-246V-311H40V-246Z"/>
    <path fill="#f47e59" d="M-57-310L0-354 57-310ZM0-354V-388"/>
    <path d="M-69-245H69" stroke-width="21"/><circle cy="-279" r="16" fill="${cream}" stroke="none"/>
  </g>`;
  return `<rect width="${w}" height="${h}" fill="${b?'#185562':'#78bdd0'}"/>
    <circle cx="${w*.62}" cy="${h*.52}" r="${Math.min(w,h)*.445}" fill="${b?'#b6dbdc':'#fff3d5'}"/>
    <path d="M-50 ${h*.26}l${w*.51} -15 -${w*.51} 66ZM${w} ${h*.19}l-340 41 340 -9Z" fill="${cream}" opacity=".3"/>
    <g transform="translate(0 ${horizon})" fill="${b?'#123341':'#185562'}" opacity=".6">
      <path d="M0-93L178-160 281-110 570-149 761-18 938-76 1110-215 1482-40 1743-199 1946-111V120H0Z"/>
    </g>${houses}${tower}
    <path d="M0 ${horizon+41}l${w} -22v${h}H0Z" fill="${b?'#123341':'#185562'}"/>
    <path d="M0 ${horizon+69}l400 -16 -70 21 -140 3 -25 13H0ZM${w} ${horizon+43}l-316 18 316 10Z" fill="#52c5ae"/>`;
}
function plate(width,height,variant) {
  const b=variant==='b', wide=width>height,tall=width<height,w=wide?1920:1000,h=wide?1080:tall?1500:1000;
  const [x,y,k]=wide?(b?[929,126,4.12]:[905,211,4.16]):tall?(b?[79,590,3.98]:[41,636,3.98]):b?[205,406,2.77]:[213,448,3.15];
  const foam=`<g transform="translate(0 ${h}) scale(${w/1000} ${wide?1:tall?1.24:.85})">
    <path d="M0-214Q48-248 103-194Q165-138 238-193Q236-143 172-121Q365-89 421-236Q449-182 421-143Q492-181 493-117Q478-138 453-123Q412-74 306-55Q73 0 0-70Z" fill="${cream}"/>
    <path d="M0-187Q126-70 196-167Q190-135 135-116Q359-78 416-204Q431-161 405-120Q343-46 0-4Z" fill="#52c5ae"/>
    <path d="M0-114Q112-35 245-76T478-64Q567-29 675-69T864-72Q959-56 1000-155V10H0Z" fill="${ink}"/>
    <path d="M0-57Q73 0 208-38T400-35Q347-38 268-15L181 0H0ZM778 0Q852-76 922-49T1000-91V0Z" fill="#52c5ae"/>
    <path d="M376-207C342-229 372-263 376-207ZM438-246C436-297 479-281 438-246ZM950-156C955-232 1000-207 950-156Z" fill="${cream}"/>
  </g>`;
  const hull = wide && !b ? '<path fill="#f47e59" stroke="#123341" stroke-width="16" stroke-linejoin="round" d="M890 828Q1354 957 1960 741L1817 985 1052 1033Z"/><path d="M949 882Q1381 983 1931 788L1911 822Q1450 1007 974 912Z" fill="#fff3d5"/>' : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${w} ${h}">
   <defs><style>@font-face{font-family:Lilita;src:url(data:font/ttf;base64,${face})}</style>
    <pattern id="flecks" patternUnits="userSpaceOnUse" width="73" height="67">
    <path stroke="#123341" stroke-width="1.7" d="M3 13l5-2M49 25l-3 2M7 48h3M36 55l8-2M21 24h2M64 40h2M30 4l2-1"/>
    <path stroke="#fff3d5" stroke-width="2" d="M15 41l3-1M31 18l5-3M2 35h3M65 3l2-1M60 61h5M54 32h3"/></pattern></defs>
   ${harbor(w,h,b)}
   ${b ? foam : ''}
   <g transform="translate(${x} ${y}) scale(${k})">${stamp(b)}</g>
   ${hull}
   ${b ? '' : foam}
   ${wide?title(86,118,.88):tall?title(86,78,.84):title(68,39,.64)}
   <path fill="url(#flecks)" opacity=".12" d="M0 0H${w}V${h}H0Z"/>
  </svg>`;
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try {
   const p=await browser.newPage(), thumbs=[];
   for(const v of ['a','b']){
    fs.mkdirSync(root+'/'+v,{recursive:true});
    for(const [w,h] of sizes){
      const base=root+'/'+v+'/cover-'+w+'x'+h;
      const svg=plate(w,h,v);
      fs.writeFileSync(base+'.svg',svg);
      await p.setViewportSize({width:w,height:h});
      await p.setContent('<style>body{margin:0}</style>'+svg);
      await p.evaluate(()=>document.fonts.ready);
      const png=await p.screenshot({path:base+'.png'});
      thumbs.push('<img width="160" src="data:image/png;base64,'+png.toString('base64')+'"/>');
      console.log(base,png.length);
    }
   }
   await p.setViewportSize({width:512,height:504});
   await p.setContent('<style>body{display:grid;grid-template-columns:repeat(3,160px);gap:8px;background:#123341;align-items:center}</style>'+thumbs.join(''));
   await p.screenshot({path:root+'/proof-160.png'});
 }finally{await browser.close()}
})();
