import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
const json=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
const index=json('content/index.json'), root='content/word-guide/';
const dict=json(root+'dpd-index.json'), forms={}, entries={};
for(const path of dict.shards){const s=json(root+path);Object.assign(forms,s.forms);Object.assign(entries,s.entries)}
const normalize=w=>w.toLowerCase().normalize('NFC').replace(/ṁ/g,'ṃ');
test('all currently published Pāli word forms have valid dictionary or contextual entries',()=>{
 const words=new Set();
 for(const t of Object.values(index.collections).flat()){
  for(const s of json(t.path).sections)for(const line of s.pali.split('\n')){
   if(/^\s*(?:\(repeat three times\)|Meditation of Loving Kindness|May all beings be well and happy\.)\s*$/i.test(line))continue;
   for(const w of line.split(/([\p{L}\p{M}’'-]+)/u))if(/\p{L}/u.test(w))words.add(normalize(w));
  }
 }
 for(const w of words){const d=forms[w];assert.ok(d,w);assert.ok(d.meaning||d.ids?.length,w);for(const id of d.ids??[])assert.ok(entries[id]?.meaning,`${w}/${id}`)}
 assert.equal(words.size,dict.counts.total);
 assert.equal(Object.keys(forms).length,dict.counts.total);
 assert.equal(Object.values(forms).filter(x=>x.contextual).length,dict.counts.contextual);
 assert.equal(Object.values(forms).filter(x=>x.ids?.length).length,dict.counts.dpd);
});
test('Pūjā, sandhi, inflection and ambiguous forms are available',()=>{
 assert.match(entries[forms.pūjayāmi.ids[0]].meaning,/honours/);
 assert.match(forms.paṭigganhātu.meaning,/accept/);
 assert.match(entries[forms.buddhassa.ids[0]].meaning,/Buddha/);
 assert.ok(forms.buddhassa.forms.includes('masc gen sg'));
 assert.match(entries[forms['saraṇaṃ'].ids[0]].meaning,/refuge/);
 assert.match(forms['yathāññamanusāsati'].meaning,/instructs another/);
});
