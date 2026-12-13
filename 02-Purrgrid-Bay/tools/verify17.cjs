// Keep gate output verbatim. Reproof and legacy screenshots run in a disposable mirror.
const fs = require('node:fs'), {spawnSync} = require('node:child_process'), path = require('node:path');
const stage = process.argv[2] || 'local', out = 'ops/evidence/' + stage;
if (!/^[a-z0-9-]+$/.test(stage)) throw Error(stage);
fs.mkdirSync(out, {recursive:true});
const mirror = path.resolve('dist/verification-'+stage);
for (const dir of ['src','data','tools','docs']) fs.mkdirSync(mirror+'/'+dir,{recursive:true});
for (const f of ['data/levels.json','data/proofs.json','tools/reproof.cjs','tools/search.cjs','tools/screens.cjs','src/engine.js','src/solver.js'])
  fs.copyFileSync(f,mirror+'/'+f);
const steps = ['tools/check.cjs','--test','tools/funnel.cjs','tools/reproof.cjs','tools/fonts.cjs',
 'tools/build.cjs --target=crazygames --ads=off','tools/preflight.cjs dist/crazygames-basic --target=crazygames-basic',
 'tools/build.cjs --target=crazygames --ads=on','tools/preflight.cjs dist/crazygames-full --target=crazygames-full',
 'tools/build.cjs --debug','tools/build.cjs','tools/preflight.cjs dist/basic',
 ...['browser','flows','screens','layouts','locales','edgecases','sdk-smoke','audio','release','frames'].map(k=>'tools/'+k+'.cjs'+(k==='release'?' --soak':''))];
const log = out+'/gates.txt';
fs.writeFileSync(log,'Node '+process.version+'\n');
for(const step of steps) {
 const isolated = /^tools\/(screens|reproof)/.test(step);
 if(step==='tools/screens.cjs')fs.copyFileSync('Purrgrid-Bay.html',mirror+'/Purrgrid-Bay.html');
 const r = spawnSync(process.execPath,step.split(' '),{cwd:isolated?mirror:process.cwd(),timeout:300000,maxBuffer:20e6});
 fs.appendFileSync(log,'\n$ node '+step+'\n');
 for(const b of [r.stdout,r.stderr])if(b?.length)fs.appendFileSync(log,b);
 const status = 'exit '+r.status+(r.error?' '+r.error:'');
 fs.appendFileSync(log,status+'\n');
 console.log(step,status);
 if(r.status!==0)process.exitCode=1;
 if(step==='tools/reproof.cjs')for(const f of ['data/levels.json','data/proofs.json']){
   const same=fs.readFileSync(f).equals(fs.readFileSync(mirror+'/'+f));
   fs.appendFileSync(log,f+' byte-identical: '+same+'\n');
   if(!same)process.exitCode=1;
 }
}
