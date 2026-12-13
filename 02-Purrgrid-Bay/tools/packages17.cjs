// Run after all target builds. Verify installed player and immutable rules against the audited base.
const fs=require('node:fs'),a=require('node:assert/strict'),crypto=require('node:crypto'),
  {execFileSync}=require('node:child_process'),bundle=require('./build.cjs');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const root='games/Purrgrid-Bay/';
const packages=[
 ['basic',{target:'basic'}],['crazygames-basic',{target:'crazygames',ads:'off'}],
 ['crazygames-full',{target:'crazygames',ads:'on'}],['debug',{debug:true}]
];
console.log('path,bytes,sha256');
for(const [dir,options] of packages){
 const name='dist/'+dir+'/index.html',b=fs.readFileSync(name);
 a.ok(b.length<800000);a.deepEqual(fs.readdirSync('dist/'+dir),['index.html']);
 a.equal(sha(b),sha(bundle(options)),'stale '+name);
 if(dir==='basic')a.equal(sha(b),sha(fs.readFileSync('Purrgrid-Bay.html')));
 console.log([name,b.length,sha(b)].join(','));
}
for(const name of ['src/engine.js','data/levels.json','data/proofs.json','data/opening.json']){
 const b=fs.readFileSync(name),base=execFileSync('git',['show','cf8276f:'+root+name],{maxBuffer:1e7});
 a.equal(sha(b),sha(base),'protected input '+name);
 console.log([name,b.length,sha(b)].join(','));
}
for(const name of ['video/preview-wide-phase17.mp4','video/preview-tall-phase17.mp4',
 ...['a','b'].flatMap(v=>['1920x1080','800x1200','800x800'].map(r=>'art/phase17/'+v+'/cover-'+r+'.png'))]){
 const b=fs.readFileSync(name);
 console.log([name,b.length,sha(b)].join(','));
}
