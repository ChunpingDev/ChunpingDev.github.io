const test = require('node:test'), a = require('node:assert/strict');
const fs = require('node:fs'), en=require('../src/i18n/en');
test('Nine matching dictionaries, localized missions and places, short coaching',()=>{
  const files=fs.readdirSync('src/i18n');
  a.equal(files.length,9);
  for (const file of files) {
    const t=require('../src/i18n/'+file);
    a.deepEqual(Object.keys(t), Object.keys(en));
    for(const k of Object.keys(t)) a.ok(t[k],file+' '+k);
    a.equal(t.places.length,15);
    a.equal(new Set(t.cats.map(k=>t[k.toLowerCase()])).size,15);
    if(t!==en){a.notDeepEqual(t.places,en.places);a.notDeepEqual(t.styles,en.styles)}
    for(const k of Object.keys(require('../src/economy').pool)) a.ok(t['m'+k[0].toUpperCase()+k.slice(1)]);
    for(const k of 'start pair hold refund drift reefTip two shellTip twinTip colorTip buoyTip stars stormTip drop look loop lost reveal cost'.split(' ')){
      a.ok(t[k].trim().split(/\s+/).length<=8,file+' '+k);
    }
  }
  a.doesNotMatch(JSON.stringify(en)+fs.readFileSync('ops/store-en.md','utf8'),
    /embark on|journey|unleash|dive into|seamless|elevate|whether you|!!|—/i);
});
