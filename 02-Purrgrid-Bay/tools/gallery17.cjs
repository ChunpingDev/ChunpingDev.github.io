// Dev-only, file:// compatible comparison viewer. No server or embedded player.
const fs=require('node:fs'),path='docs/review/';
const scores=fs.readFileSync(path+'README.md','utf8').split('\n')
  .filter(s=>s.startsWith('|[')).map(s=>{
    const [,link,before,after,note]=s.split('|');
    const [,title,name]=link.match(/\[(.+)\]\(after\/800x450\/(.+)\.png\)/);
    return {title,name,before,after,note};
  });
const entries = scores.map(x=>({...x,sizes:fs.readdirSync(path+'before')
  .filter(dir=>['before','after'].every(t=>fs.existsSync(path+t+'/'+dir+'/'+x.name+'.png')))
  .sort((a,b)=>a==='800x450'?-1:b==='800x450'?1:parseInt(a)-parseInt(b))}));
if (entries.some(x=>!x.sizes.length)) throw Error('Missing captures for '+entries.filter(x=>!x.sizes.length).map(x=>x.name));
const n=entries.reduce((a,x)=>a+x.sizes.length,0);
fs.writeFileSync(path+'index.html',`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Purrgrid Bay · Phase 17 review</title>
<style>
@font-face{font-family:Lilita;src:url(../../art/fonts/LilitaOne-Regular.ttf)}
@font-face{font-family:Barlow;src:url(../../art/fonts/BarlowCondensed-SemiBold.ttf)}
*{box-sizing:border-box}
body{margin:0;background:#123341;color:#fff3d5;font:18px/1.28 Barlow,sans-serif}
main{max-width:1340px;margin:auto;padding:18px clamp(14px,4vw,48px)}
header,.controls,footer,section{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
header{border-bottom:1px solid #52c5ae;padding-bottom:12px}
h1{font:34px Lilita;margin:0}
h1 span,a{color:#ffc34c} .controls,footer{margin:15px 0}
label{display:flex;align-items:center;gap:10px}
select,button{font:inherit;border:0;color:#123341;background:#fff3d5;padding:7px 11px;border-radius:4px}
:focus-visible{outline:3px solid #ffc34c;outline-offset:4px}
figure{position:relative;margin:auto;touch-action:pan-y;overflow:hidden;cursor:ew-resize}
img{width:100%;height:100%;display:block}
#new{position:absolute;inset:0;clip-path:inset(0 0 0 var(--split))}
#rule{position:absolute;top:0;bottom:0;width:3px;background:#ffc34c;left:var(--split);box-shadow:0 0 2px #123341}
#rule:after{content:"";width:13px;height:23px;border-radius:4px;position:absolute;left:-5px;top:48%;background:#ffc34c;border:1px solid #123341}
input{min-width:40%;flex:1;accent-color:#ffc34c}
section{margin-top:10px;background:#fff3d5;color:#123341;padding:14px 18px;border-radius:3px 14px 3px 3px}
table{font-size:16px;text-align:center;border-collapse:collapse}
th,td{padding:2px clamp(3px,.9vw,12px);font-weight:400}
tr:first-child{border-bottom:1px dashed #913d2d}td{font:18px Lilita}
p{max-width:480px;margin:0}small{font-size:15px}
@media(max-width:600px){section{padding:10px}table{font-size:13px}}
</style><main><header><h1>Purrgrid <span>Bay</span></h1><span>Phase 17 / ${scores.length} views / ${n} pairs</span><a href="../../ops/phase17-report.md">Report</a></header>
<div class="controls"><label>Screen <select id="names"></select></label><label>Viewport <select id="sizes"></select></label><button id="next">Next screen</button></div>
<figure><img id="old" alt="Original"><img id="new" alt="Phase 17"><div id="rule"></div></figure>
<footer><a id="original">Before</a><input id="split" type="range" min="0" max="100" value="50" aria-label="Comparison split"><a id="final">After</a></footer>
<section><table><thead><tr><th></th><th>Clarity</th><th>Hierarchy</th><th>Style</th><th>Charm</th><th>Reading</th></tr></thead><tbody></tbody></table>
<p></p></section><small>Author scores at 800 × 450. Drag the divider or use the arrow keys on the slider. Open either image at full size via the links.</small></main>
<script>
const rows=${JSON.stringify(entries)},q=s=>document.querySelector(s), names=q('#names'),sizes=q('#sizes'), split=q('#split'),fig=q('figure');
rows.forEach((r,i)=>names.add(new Option(r.title,i)));
function show(){
 const row=rows[names.value], file=sizes.value+'/'+row.name+'.png', [w,h]=sizes.value.split('x').map(Number);
 q('#old').src=q('#original').href='before/'+file;
 q('#new').src=q('#final').href='after/'+file;
 fig.style.aspectRatio=w+'/'+h;
 fig.style.width='min(100%,'+w+'px,'+(59*w/h)+'vh)';
 q('tbody').innerHTML=['before','after'].map(v=>'<tr><th>'+v+'</th>'+[...row[v]].map(n=>'<td>'+n+'</td>').join('')+'</tr>').join('');
 q('p').textContent=row.note;
}
function choose(){
 const prev=sizes.value;
 sizes.replaceChildren();
 rows[names.value].sizes.forEach(s=>sizes.add(new Option(s.replace('x',' × '),s)));
 if(rows[names.value].sizes.includes(prev))sizes.value=prev;
 show();
}
names.onchange=choose;sizes.onchange=show;
q('#next').onclick=()=>{names.selectedIndex=(names.selectedIndex+1)%rows.length;choose()};
split.oninput=()=>fig.style.setProperty('--split',split.value+'%');
const move=e=>{
 const r=fig.getBoundingClientRect();
 split.value=100*(e.clientX-r.left)/r.width;split.oninput();
};
fig.onpointerdown=e=>{e.preventDefault();fig.setPointerCapture(e.pointerId);move(e)};
fig.onpointermove=e=>{if(fig.hasPointerCapture(e.pointerId))move(e)};
choose();split.oninput();
</script></html>`);
console.log('Comparison gallery',entries.length,'views',n,'pairs');
