import test from 'node:test';
import assert from 'node:assert/strict';
import {RHYTHMS,actionReceipt} from '../../frontend/assets/dream-town/flow.js';
import {newGame,tilesFor,buy,endTurn,roll} from '../../frontend/assets/dream-town/engine.js';

test('Purchase receipt identifies owner and cost even after turn changes',()=>{
  const before=newGame({seed:20});
  before.active=1;before.players[1].pos=1;before.phase='buy';before.pending={tile:1};
  const after=globalThis.structuredClone(before);
  buy(after);endTurn(after);
  const receipt=actionReceipt(before,after,tilesFor(after));
  assert.equal(receipt.actor,1);
  assert.equal(receipt.title,before.players[1].name+' đã mua '+tilesFor(after)[1].name);
  assert.equal(receipt.tile,1);
  assert.equal(receipt.changes[0].delta,-120);
  assert.equal(receipt.economic,true);
});
test('Rent receipt shows both payment and credit without changing the game',()=>{
  const before=newGame({seed:20});
  before.players[0].pos=23;before.properties[2]={owner:1,level:3,mortgaged:false};
  const after=globalThis.structuredClone(before);roll(after);
  const serialized=JSON.stringify(after);
  const receipt=actionReceipt(before,after,tilesFor(after));
  assert.equal(receipt.changes.length,2);
  // Salary on passing home and rent are both preserved in the narrative.
  assert.ok(receipt.lines.some(line=>line.includes('qua Nhà')));
  assert.ok(receipt.lines.some(line=>line.includes('thuê')));
  assert.equal(JSON.stringify(after),serialized);
});
test('Default reading and bot delays remain slower than the previous short animation',()=>{
  assert.ok(RHYTHMS.relaxed.roll>=1000);
  assert.ok(RHYTHMS.relaxed.result>=2200);
  assert.ok(RHYTHMS.relaxed.receipt>=3000);
  assert.ok(RHYTHMS.relaxed.step>RHYTHMS.standard.step);
});
