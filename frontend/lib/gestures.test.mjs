import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nearbyMeld,moveTiles} from './gestures.ts';
const rack=['a','b','c','d','e','f'].map(id=>({id,color:'red',value:1}));
const option=(ids)=>({melds:[ids.map(id=>rack.find(t=>t.id===id))],score:30});
test('hold prefers nearby valid meld containing the anchor',()=>{
  const near=option(['b','c','d']),far=option(['a','c','f']);
  assert.equal(nearbyMeld(rack,[far,near],'c'),near);
  assert.equal(nearbyMeld(rack,[near],'a'),null);
});
test('manual ordering changes which candidate is nearby',()=>{
  const near=option(['b','c','d']),far=option(['a','c','f']);
  const reordered=['a','c','f','b','d','e'].map(id=>rack.find(t=>t.id===id));
  assert.equal(nearbyMeld(reordered,[near,far],'c'),far);
});
test('drag preserves relative order and does not duplicate tiles',()=>{
  assert.deepEqual(moveTiles(['a','b','c','d'],['a','c'],'d'),['b','a','c','d']);
  assert.deepEqual(moveTiles(['a','b','c','d'],['b','c'],null),['a','d','b','c']);
  assert.deepEqual(moveTiles(['a','b','c'],['b'],'b'),['a','b','c']);
});
test('table workspace can accumulate individual drops without duplicates',()=>{
  const place=(current, incoming)=>[...current,...incoming.filter(id=>!current.includes(id))];
  assert.deepEqual(place([],['a']),['a']);
  assert.deepEqual(place(['a'],['c','a']),['a','c']);
  assert.deepEqual(place(['a','c'],['b']),['a','c','b']);
});
