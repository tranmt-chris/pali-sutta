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
 assert.equal(embeddedRecording({...t,chantingAudio:{published:false}}),null)
});
