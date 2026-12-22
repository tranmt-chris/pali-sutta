import { test } from 'node:test';
import assert from 'node:assert/strict';
import {sectionAtTime, markerFor, markerEnd, validateMarkers} from '../sync.mjs';
const sections=[{id:'pe-090'},{id:'pe-091'},{id:'pe-092'},{id:'pe-093'}];
const markers=[{sectionId:'pe-090',start:1},{sectionId:'pe-091',start:3.5},{sectionId:'pe-092',start:6.2}];const rec={markers};
test('actual recording position selects current verse, including exact boundary',()=>{assert.equal(sectionAtTime(rec,0.99),null);assert.equal(sectionAtTime(rec,1),'pe-090');assert.equal(sectionAtTime(rec,3.49),'pe-090');assert.equal(sectionAtTime(rec,3.5),'pe-091');assert.equal(sectionAtTime(rec,6.2),'pe-092');assert.equal(sectionAtTime(rec,2),'pe-090')});
test('seeking and repeat end use original timestamps, independent of speed',()=>{assert.equal(markerFor(rec,'pe-091').start,3.5);assert.equal(markerEnd(rec,'pe-091',9),6.2);assert.equal(markerEnd(rec,'pe-092',9),9);assert.equal(markerEnd(rec,'pe-093',9),Infinity)});
test('valid chronological partial markers accepted; invalid or duplicate ones rejected',()=>{assert.equal(validateMarkers(markers,9,sections),true);assert.equal(validateMarkers([{sectionId:'pe-091',start:1},{sectionId:'pe-090',start:4}],9,sections),false);assert.equal(validateMarkers([{sectionId:'pe-090',start:0},{sectionId:'pe-091',start:0}],9,sections),false);assert.equal(validateMarkers([{sectionId:'pe-093',start:9}],9,sections),false);assert.equal(validateMarkers([{sectionId:'not-found',start:1}],9,sections),false)});
