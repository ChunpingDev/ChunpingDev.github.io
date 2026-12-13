// Run from project root with the pre-existing Playwright module on NODE_PATH.
const fs = require('node:fs'), { spawnSync } = require('node:child_process');
const root = 'ops/evidence/';
const items = {
  screens: ['review17.cjs after --access','access17.cjs','compare17.cjs','sheets17.cjs before','sheets17.cjs after'],
  speed: ['playfps17.cjs','feel17.cjs','frames.cjs'],
  media: ['preview.cjs','filmcheck17.cjs']
};
const group = process.argv[2];
if (!items[group]) throw Error('Specify screens, speed or media');
const log = root + group + '.txt';
fs.writeFileSync(log,'');
for (const command of items[group]) {
  const res = spawnSync(process.execPath, ('tools/'+command).split(' '), {
    timeout:240000, maxBuffer:20e6
  });
  const status = 'exit ' + res.status + (res.error ? ' ' + res.error : '');
  console.log(command,status);
  fs.appendFileSync(log, '$ node tools/' + command + '\n' + res.stdout + res.stderr + status + '\n');
  if (res.status) process.exitCode = 1;
  if (res.error) throw res.error;
  if (res.status===0 && command==='compare17.cjs') fs.writeFileSync(root+'pixels.csv',res.stdout);
  if (res.status===0 && command==='filmcheck17.cjs') fs.writeFileSync(root+'film.txt',res.stdout);
  if (res.status!==0 && group==='media') break;
}
