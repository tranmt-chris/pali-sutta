import fs from 'node:fs';
import path from 'node:path';
import {validateMarkers,embeddedRecording} from '../sync.mjs';
const siteSettings=JSON.parse(fs.readFileSync('content/site-settings.json','utf8'));
if(typeof siteSettings.audioEnabled!=='boolean')throw Error('Site settings: audioEnabled must be true or false.');
const index={version:2,audioEnabled:siteSettings.audioEnabled,collections:{},compilations:[],recordings:[]}, texts=new Map();
const nikayas=new Set(['dn','mn','sn','an','kn']);
for(const collection of ['chanting','dhammapada','suttas']){
 const folder=`content/${collection}`;index.collections[collection]=fs.readdirSync(folder).filter(f=>f.endsWith('.json')).map(f=>{const t=JSON.parse(fs.readFileSync(path.join(folder,f)));if(!t.id||!t.title||!t.paliTitle||!t.sections?.length)throw Error(`Invalid text ${f}`);if(texts.has(t.id))throw Error(`Duplicate text ID ${t.id}`);const sectionIds=new Set();for(const s of t.sections){if(!s.id||!s.pali||!s.english||sectionIds.has(s.id))throw Error(`Invalid or duplicate section in ${f}`);sectionIds.add(s.id)}const canonical=t.canonical?.length?t.canonical:collection==='dhammapada'?[{nikaya:'kn',book:'Dhammapada',reference:`Dhp ${t.sections[0].number}–${t.sections.at(-1).number}`}]:[];if(canonical.some(c=>!nikayas.has(c.nikaya)||!c.book))throw Error(`Invalid canonical navigation in ${f}`);if(collection==='suttas'&&!canonical.length)throw Error(`Canonical location required for ${f}`);texts.set(t.id,t);return {id:t.id,title:t.title,paliTitle:t.paliTitle,order:t.order,group:t.group,count:t.sections.length,first:t.sections[0].number,last:t.sections.at(-1).number,canonical,path:`${folder}/${f}`}}).sort((a,b)=>(a.order??0)-(b.order??0));
}
const collectionIds=new Set();for(const f of fs.readdirSync('content/collections').filter(x=>x.endsWith('.json'))){const c=JSON.parse(fs.readFileSync(`content/collections/${f}`));if(c.draft)continue;if(!c.id||!c.title||!c.texts?.length||collectionIds.has(c.id))throw Error(`Invalid compilation ${f}`);collectionIds.add(c.id);const seen=new Set();for(const {textId} of c.texts){if(!texts.has(textId)||seen.has(textId))throw Error(`Invalid or duplicate text ${textId} in ${f}`);seen.add(textId)}index.compilations.push({id:c.id,title:c.title,description:c.description??'',order:c.order??0,textIds:c.texts.map(t=>t.textId)});}index.compilations.sort((a,b)=>a.order-b.order);
const recordingIds=new Set();
function validateAudio(audio, name){
 if(typeof audio!=='string'||(!/^https:\/\//i.test(audio)&&!/^\/?assets\/audio\/[^?#]+\.(mp3|m4a|wav|ogg|opus|webm|aac|flac)$/i.test(audio)))throw Error(`Invalid audio path in ${name}`);
 if(!/^https:\/\//i.test(audio)&&!fs.existsSync(audio.replace(/^\//,'')))throw Error(`Missing audio file in ${name}`);
}
function addRecording(r){
 if(!r.id||recordingIds.has(r.id)||!r.title)throw Error(`Invalid or duplicate recording ${r.id}`);
 recordingIds.add(r.id);index.recordings.push(r);
}
if(siteSettings.audioEnabled){
for(const t of texts.values()){
 const r=embeddedRecording(t);if(!r)continue;
 // A missing/unusable audio asset must not block publication of the entire library.
 // Leave the source assignment intact so the admin can correct it in Pages CMS.
 try{for(const part of r.parts)validateAudio(part.audio,t.id)}catch(e){console.warn(`Skipping recording for ${t.id}: ${e.message}`);continue;}
 for(const part of r.parts){
  const first=t.sections.findIndex(s=>s.id===part.firstSectionId),last=t.sections.findIndex(s=>s.id===part.lastSectionId);
  if(first<0||last<first||!validateMarkers(part.markers,part.duration,t.sections.slice(first,last+1)))throw Error(`Invalid audio timestamp or duration in ${t.id}, section ${t.sections[first]?.number}`);
 }
 // First-file fallback for older installed readers while new clients use all parts.
 const first=r.parts[0];addRecording({...r,audio:first.audio,duration:first.duration??0,markers:first.markers});
}
for(const f of fs.readdirSync('content/recordings').filter(x=>x.endsWith('.json'))){
 const r=JSON.parse(fs.readFileSync(`content/recordings/${f}`));if(r.draft)continue;
 const t=texts.get(r.textId);if(!t||!validateMarkers(r.markers??[],r.duration,t.sections))throw Error(`Invalid recording or timestamps in ${f}`);
 try{validateAudio(r.audio,f)}catch(e){console.warn(`Skipping legacy recording ${f}: ${e.message}`);continue;}
 addRecording({id:r.id,title:r.title,textId:r.textId,speaker:r.speaker??'',duration:r.duration,audio:r.audio,markers:r.markers??[]});
}
}
fs.writeFileSync('content/index.json',JSON.stringify(index,null,2)+'\n');console.log(`Indexed ${texts.size} texts, ${[...texts.values()].reduce((n,t)=>n+t.sections.length,0)} sections, ${index.compilations.length} compilations and ${index.recordings.length} published recordings.`);
