import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrangeSelection, suggestMelds } from './selection.ts';
const t=(color,value,id=`${color}-${value}`)=>({id,color,value});
test('recommendation combines disjoint low melds to reach opening threshold',()=>{
  const hand=[4,7].flatMap(v=>['red','blue','black'].map(c=>t(c,v)));
  const {recommended}=suggestMelds(hand,false);
  assert.equal(recommended.score,33);assert.equal(recommended.melds.length,2);
  assert.equal(new Set(recommended.melds.flat().map(t=>t.id)).size,6);
  assert.equal(arrangeSelection(recommended.melds.flat()).score,33);
});
test('low meld remains visible but is not recommended before opening',()=>{
  const hand=['red','blue','black'].map(c=>t(c,2));
  assert.equal(suggestMelds(hand,false).options.length,1);
  assert.equal(suggestMelds(hand,false).recommended,null);
  assert.equal(suggestMelds(hand,true).recommended.score,6);
});
test('recommendation includes jokers and refreshes when tiles leave',()=>{
  const hand=[t('red',9),t('red',11),t('black',0)];
  const result=suggestMelds(hand,false);assert.equal(result.recommended.score,30);
  assert.equal(suggestMelds(hand.slice(0,2),true).recommended,null);
});
test('overlapping candidates cannot be counted twice toward opening',()=>{
  const hand=[t('red',2),t('blue',2),t('black',2),t('red',1),t('red',3)];
  const result=suggestMelds(hand,false);assert.equal(result.options.length,2);assert.equal(result.recommended,null);
});
test('unordered run is normalized for the server',()=>{
  const result=arrangeSelection([t('red',12),t('red',10),t('red',11)]);
  assert.deepEqual(result.melds[0].map(t=>t.value),[10,11,12]); assert.equal(result.score,33);
});
test('multiple melds cover every selected tile for a 30-point opening',()=>{
  const result=arrangeSelection([t('red',4),t('blue',4),t('black',4),t('red',7),t('blue',7),t('black',7)]);
  assert.equal(result.score,33);assert.equal(result.melds.length,2);
});
test('joker fills the gap and uses the represented score',()=>{
  const result=arrangeSelection([t('red',11),t('black',0),t('red',9)]);
  assert.deepEqual(result.melds[0].map(t=>t.value),[9,0,11]);assert.equal(result.score,30);
});
test('rejects leftovers, duplicate colors and duplicate tile IDs',()=>{
  assert.equal(arrangeSelection([t('red',10),t('blue',10),t('black',10),t('red',2)]),null);
  assert.equal(arrangeSelection([t('red',10),t('red',10,'copy'),t('black',10)]),null);
  assert.equal(arrangeSelection([t('red',10),t('red',10),t('black',10)]),null);
});
test('does not wrap 13 to 1 and keeps a low opening score visible',()=>{
  assert.equal(arrangeSelection([t('red',12),t('red',13),t('red',1)]),null);
  assert.equal(arrangeSelection([t('red',1),t('blue',1),t('black',1)]).score,3);
});
test('ambiguous grouping searches for a complete partition',()=>{
  const hand=['red','blue','black'].flatMap(c=>[9,10,11].map(v=>t(c,v)));
  const result=arrangeSelection(hand);assert.equal(result.score,90);
  assert.equal(new Set(result.melds.flat().map(t=>t.id)).size,9);
});
