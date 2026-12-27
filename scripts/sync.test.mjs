import { test } from 'node:test';
import assert from 'node:assert/strict';
import {sectionAtTime, markerFor, markerEnd, validateMarkers} from '../sync.mjs';
const sections=[{id:'pe-090'},{id:'pe-091'},{id:'pe-092'},{id:'pe-093'}];
const markers=[{sectionId:'pe-090',start:1},{sectionId:'pe-091',start:3.5},{sectionId:'pe-092',start:6.2}];const rec={markers};
test('actual recording position selects current verse, including exact boundary',()=>{assert.equal(sectionAtTime(rec,0.99),null);assert.equal(sectionAtTime(rec,1),'pe-090');assert.equal(sectionAtTime(rec,3.49),'pe-090');assert.equal(sectionAtTime(rec,3.5),'pe-091');assert.equal(sectionAtTime(rec,6.2),'pe-092');assert.equal(sectionAtTime(rec,2),'pe-090')});
test('seeking and repeat end use original timestamps, independent of speed',()=>{assert.equal(markerFor(rec,'pe-091').start,3.5);assert.equal(markerEnd(rec,'pe-091',9),6.2);assert.equal(markerEnd(rec,'pe-092',9),9);assert.equal(markerEnd(rec,'pe-093',9),Infinity)});
test('valid chronological partial markers accepted; invalid or duplicate ones rejected',()=>{assert.equal(validateMarkers(markers,9,sections),true);assert.equal(validateMarkers([{sectionId:'pe-091',start:1},{sectionId:'pe-090',start:4}],9,sections),false);assert.equal(validateMarkers([{sectionId:'pe-090',start:0},{sectionId:'pe-091',start:0}],9,sections),false);assert.equal(validateMarkers([{sectionId:'pe-093',start:9}],9,sections),false);assert.equal(validateMarkers([{sectionId:'not-found',start:1}],9,sections),false)});

import {collectionNeighbor, initialReaderPage} from '../sync.mjs';
test('collection neighbors follow admin order with no wrapping or unknown-text jump',()=>{
 const ids=['buddha-vandana','ti-sarana','panca-sila'];
 assert.equal(collectionNeighbor(ids,'ti-sarana',1),'panca-sila');
 assert.equal(collectionNeighbor(ids,'ti-sarana',-1),'buddha-vandana');
 assert.equal(collectionNeighbor(ids,ids[0],-1),null);
 assert.equal(collectionNeighbor(ids,ids.at(-1),1),null);
 assert.equal(collectionNeighbor(ids,'not-listed',1),null);
 assert.equal(collectionNeighbor(undefined,'ti-sarana',1),null);
});
test('collection transitions open first or last section while direct links resume saved position',()=>{
 assert.equal(initialReaderPage(7,4,'first'),0);
 assert.equal(initialReaderPage(7,1,'last'),6);
 assert.equal(initialReaderPage(7,4,null),4);
 assert.equal(initialReaderPage(7,99,null),6);
 assert.equal(initialReaderPage(7,-2,null),0);
 assert.equal(initialReaderPage(1,null,'last'),0);
});

import {parseTimestamp,embeddedRecording,recordingParts,partForSection} from '../sync.mjs';
test('timestamp strings accept seconds, M:SS and H:MM:SS; blanks are optional',()=>{
 assert.equal(parseTimestamp('1:41'),101);
 assert.equal(parseTimestamp('1:02:03.5'),3723.5);
 assert.equal(parseTimestamp('0'),0);
 assert.equal(parseTimestamp('  '),null);
 assert.ok(Number.isNaN(parseTimestamp('1:72')));
});
test('embedded recording builds ordered parts using passage positions, no manually entered IDs',()=>{
 const t={id:'test',paliTitle:'Chant',chantingAudio:{published:true},sections:[
 {id:'s1',audioFile:'/assets/audio/a.mp3',audioTimestamp:'0:07',audioDuration:30},
 {id:'s2',audioTimestamp:'0:17'},
 {id:'s3',audioFile:'/assets/audio/b.mp3'},
 {id:'s4'}
 ]};
 const r=embeddedRecording(t);assert.equal(r.parts.length,2);
 assert.deepEqual(r.parts[0].markers,[{sectionId:'s1',start:7},{sectionId:'s2',start:17}]);
 assert.deepEqual(r.parts[1].markers,[]);
 assert.equal(r.parts[1].duration,null);
 assert.equal(partForSection(r.parts,t.sections,'s2'),0);
 assert.equal(partForSection(r.parts,t.sections,'s4'),1);
 assert.equal(validateMarkers(r.parts[1].markers,r.parts[1].duration,t.sections),true);
 assert.equal(recordingParts({audio:'legacy.mp3',duration:100,markers:[]},t.sections)[0].lastSectionId,'s4');
 assert.equal(embeddedRecording({...t,chantingAudio:{published:false}}).parts.length,2);
 assert.equal(embeddedRecording({...t,chantingAudio:undefined}).parts.length,2);
 assert.equal(embeddedRecording({...t,sections:[{id:'s1',audioTimestamp:'0:07'}]}),null)
});

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
test('site setting hides all audio, then restores assigned files and legacy recordings',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'pali-site-audio-'));
 const write=(file,value)=>fs.writeFileSync(path.join(root,file),JSON.stringify(value));
 try{
  for(const folder of ['content/chanting','content/dhammapada','content/suttas','content/collections','content/recordings','assets/audio'])fs.mkdirSync(path.join(root,folder),{recursive:true});
  const section={id:'s1',number:1,pali:'Namo',english:'Homage'};
  const chant={id:'chant',title:'Homage',paliTitle:'Namo',sections:[{...section,audioFile:'/assets/audio/chant.mp3'}]};
  write('content/chanting/chant.json',chant);
  write('content/chanting/broken.json',{...chant,id:'broken',sections:[{...section,audioFile:'/assets/audio/missing.mp3'}]});
  write('content/chanting/legacy.json',{...chant,id:'legacy',sections:[section]});
  write('content/recordings/legacy.json',{id:'old',textId:'legacy',title:'Old recording',audio:'/assets/audio/chant.mp3',duration:30,markers:[]});
  fs.writeFileSync(path.join(root,'assets/audio/chant.mp3'),'test asset');
  function build(enabled){
   write('content/site-settings.json',{audioEnabled:enabled});
   const run=spawnSync(process.execPath,[fileURLToPath(new URL('./build-index.mjs',import.meta.url))],{cwd:root,encoding:'utf8'});
   assert.equal(run.status,0,run.stderr);
   return JSON.parse(fs.readFileSync(path.join(root,'content/index.json'),'utf8'));
  }
  const on=build(true);
  assert.equal(on.audioEnabled,true);
  assert.deepEqual(on.recordings.map(r=>r.textId).sort(),['chant','legacy']);
  const off=build(false);
  assert.equal(off.audioEnabled,false);
  assert.deepEqual(off.recordings,[]);
  assert.deepEqual(off.collections,on.collections);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root,'content/chanting/chant.json'),'utf8')),chant);
  assert.deepEqual(build(true).recordings,on.recordings);
 }finally{fs.rmSync(root,{recursive:true,force:true})}
});


import {normalizeRepeatMode,nextRepeatMode,playbackCompletion} from '../sync.mjs';
test('repeat preferences migrate from previous boolean values',()=>{for(const [input,mode] of [[undefined,'off'],[false,'off'],[true,'page'],['off','off'],['page','page'],['sutta','sutta']])assert.equal(normalizeRepeatMode(input),mode)});
test('playback completion respects three repeat modes, parts and collection order',()=>{
 const base={repeatMode:'off',hasPageMarker:true,hasNextPart:true,hasNextText:true,jumpedToEnd:false};
 const complete=overrides=>playbackCompletion({...base,...overrides});
 assert.equal(complete({}),'next-part');
 assert.equal(complete({repeatMode:'page'}),'repeat-page');
 assert.equal(complete({repeatMode:'page',hasPageMarker:false}),'next-part');
 assert.equal(complete({repeatMode:'sutta'}),'next-part');
 assert.equal(complete({repeatMode:'sutta',hasNextPart:false}),'repeat-sutta');
 assert.equal(complete({hasNextPart:false}),'next-text');
 assert.equal(complete({repeatMode:'page',hasPageMarker:false,hasNextPart:false}),'next-text');
 assert.equal(complete({hasNextPart:false,hasNextText:false}),'stop');
 for(const repeatMode of ['off','page','sutta'])assert.equal(complete({repeatMode,jumpedToEnd:true}),'stop');
});

test('repeat cycles directly through off, page, sutta and skips page when untimed',()=>{
 assert.equal(nextRepeatMode('off',true),'page');
 assert.equal(nextRepeatMode('page',true),'sutta');
 assert.equal(nextRepeatMode('sutta',true),'off');
 assert.equal(nextRepeatMode('off',false),'sutta');
 assert.equal(nextRepeatMode('page',false),'sutta');
 assert.equal(nextRepeatMode('sutta',false),'off');
});

import {offlineAudioPlan} from '../sync.mjs';
import {runInNewContext} from 'node:vm';
import {readFileSync as readWorker} from 'node:fs';
test('offline downloads are scoped to the current collection and deduplicate shared audio parts',()=>{
 const index={compilations:[{id:'a',textIds:['one','two']},{id:'b',textIds:['three']}],recordings:[{textId:'one',parts:[{audio:'/assets/audio/a.mp3'},{audio:'assets/audio/b.mp3'}]},{textId:'two',audio:'assets/audio/a.mp3'},{textId:'three',audio:'assets/audio/c.mp3'},{textId:'two',audio:'https://example.org/stream.mp3'}]};
 const base='https://example.github.io/pali-sutta/#collections/a',prefix='https://example.github.io/pali-sutta/assets/audio/';
 assert.deepEqual(offlineAudioPlan(index,'a',base),{urls:[prefix+'a.mp3',prefix+'b.mp3'],external:['https://example.org/stream.mp3']});
 assert.deepEqual(offlineAudioPlan(index,'b',base),{urls:[prefix+'c.mp3'],external:[]});
 assert.equal(offlineAudioPlan(index,null,base).urls.length,3);
 assert.deepEqual(offlineAudioPlan(index,'unknown',base),{urls:[],external:[]});
});
test('saved audio supports offline playback, seeking, suffix ranges and invalid ranges',async()=>{
 const ctx={self:{addEventListener(){}},Response,Headers,URL};runInNewContext(readWorker(new URL('../sw.js',import.meta.url),'utf8'),ctx);
 const full=()=>new Response('0123456789',{headers:{'Content-Type':'audio/mpeg'}});
 assert.equal(await (await ctx.storedAudioResponse(full(),null)).text(),'0123456789');
 const partial=await ctx.storedAudioResponse(full(),'bytes=2-4');assert.equal(partial.status,206);assert.equal(partial.headers.get('Content-Range'),'bytes 2-4/10');assert.equal(partial.headers.get('Content-Length'),'3');assert.equal(await partial.text(),'234');
 assert.equal(await (await ctx.storedAudioResponse(full(),'bytes=7-')).text(),'789');
 assert.equal(await (await ctx.storedAudioResponse(full(),'bytes=-2')).text(),'89');
 assert.equal((await ctx.storedAudioResponse(full(),'bytes=11-')).status,416);
});
