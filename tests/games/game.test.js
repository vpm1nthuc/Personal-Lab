import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {MAPS,newGame,tilesFor,roll,buy,startAuction,bid,choice,upgrade,upgradeCost,rentFor,netWorth,mortgage,redeem,sellLevel,trade,bankrupt,endTurn,botStep,validateGame} from '../../frontend/assets/dream-town/engine.js';
import {isGame,partitionCatalog,migrateCatalog,coverFor,coverPathFor,assetPaths} from '../../frontend/src/app/catalog.js';
const seed=JSON.parse(fs.readFileSync(new URL('../../frontend/data/seed-projects.json',import.meta.url)));
const fresh=()=>newGame({seed:12345});
function at(s,tile,phase='buy'){s.players[s.active].pos=tile;s.phase=phase;s.pending={tile};return s;}
test('Catalog groups games separately, limits each group to 3, independently expands',()=>{const items=Array.from({length:7},(_,i)=>({id:'r'+i,entryType:'project'})).concat(Array.from({length:5},(_,i)=>({id:'g'+i,entryType:'game'})));let [r,g]=partitionCatalog(items);assert.equal(g.visible.length,3);assert.equal(r.visible.length,3);[r,g]=partitionCatalog(items,{games:true});assert.equal(g.visible.length,5);assert.equal(r.visible.length,3);[r,g]=partitionCatalog(items,{repos:true});assert.equal(r.visible.length,7);assert.equal(g.visible.length,3);assert.equal(isGame({asset:'chess'}),true);assert.equal(isGame({entryType:'project',category:'Game engine'}),false);});
test('Catalog migration preserves edits, adds the new game once, respects later removal',()=>{const s={projects:[{id:'chess',html:'private game',notes:'hi'}]};migrateCatalog(s,seed);assert.equal(s.projects.length,7);assert.equal(s.projects.find(x=>x.id==='chess').notes,'hi');migrateCatalog(s,seed);assert.equal(s.projects.length,7);s.projects=s.projects.filter(x=>!['dream-town','bong-vong','tram-do','ga-dem','day-may','facebook-comment-assistant'].includes(x.id));migrateCatalog(s,seed);assert.equal(s.projects.length,1);for(const p of seed){assert.ok(fs.existsSync(new URL('../../frontend/'+coverPathFor(p).replace('./',''),import.meta.url)));if(p.asset)assert.ok(fs.existsSync(new URL('../../frontend/'+assetPaths[p.asset].replace('./',''),import.meta.url)));}});
test('All maps have 24 unique tiles, 8 matched districts and distinct mechanics',()=>{assert.equal(MAPS.length,3);for(const m of MAPS){const tiles=tilesFor(newGame({map:m.id}));assert.equal(tiles.length,24);assert.equal(new Set(tiles.map(t=>t.id)).size,24);assert.equal(tiles.filter(t=>t.type==='property').length,16);for(let g=0;g<8;g++)assert.equal(tiles.filter(t=>t.group===g).length,2);}assert.equal(MAPS.find(m=>m.id==='coral').travel,0);assert.equal(MAPS.find(m=>m.id==='candy').bonus,30);});
test('Dice reproducibility, legal phase guard, purchasing and set + season rent',()=>{const a=fresh(),b=fresh();roll(a);roll(b);assert.deepEqual(a,b);assert.throws(()=>roll(a));at(a,1);buy(a);assert.equal(a.players[0].cash,1080);assert.equal(a.properties[1].owner,0);assert.equal(rentFor(a,1,1),29);at(a,2);buy(a);assert.equal(rentFor(a,1,1),43);a.active=1;assert.equal(rentFor(a,1),43);a.active=0;assert.equal(rentFor(a,1),34);});
test('One-round auction charges only winner, can leave unbid property unowned',()=>{const s=fresh();at(s,1);startAuction(s);assert.throws(()=>bid(s,20));bid(s,40);assert.throws(()=>bid(s,45));bid(s,80);assert.equal(s.properties[1].owner,1);assert.equal(s.players[0].cash,1200);assert.equal(s.players[1].cash,1120);assert.equal(s.phase,'end');at(s,2);startAuction(s);bid(s,0);bid(s,0);assert.equal(s.properties[2],undefined);});
test('Upgrade, mortgage, redemption and score account for mortgage debt',()=>{const s=fresh();at(s,1);buy(s);const original=netWorth(s,0);upgrade(s,1);assert.equal(netWorth(s,0),original);assert.throws(()=>mortgage(s,1));sellLevel(s,1);const before=netWorth(s,0);mortgage(s,1);assert.equal(netWorth(s,0),before);assert.equal(rentFor(s,1,1),0);redeem(s,1);assert.equal(netWorth(s,0),before-6);s.properties[1].level=3;assert.throws(()=>upgrade(s,1));s.active=1;s.phase='end';assert.throws(()=>upgrade(s,1));});
test('Four pet abilities, quest rewards and a bounded trip choice',()=>{const s=newGame({players:[{name:'A'},{name:'B'},{name:'C'},{name:'D'}]});assert.equal(upgradeCost(s,1,2),53);for(const id of [1,2,4]){at(s,id);buy(s);}assert.equal(s.players[0].stars,1);assert.equal(s.players[0].cash,1200-120-120-150+120);s.active=3;for(const id of [5,7,8]){at(s,id);buy(s);}assert.equal(s.players[3].cash,1200-150-180-180+170);const trip=fresh();trip.active=1;at(trip,22,'travel');choice(trip,true);assert.equal(trip.players[1].laps,1);assert.equal(trip.players[1].cash,1200-40+240);assert.equal(trip.players[1].pos,2);assert.equal(trip.phase,'buy');});
test('Trade rejects illegal ownership/budget; valid trade conserves money',()=>{const s=fresh();at(s,1);buy(s);assert.throws(()=>trade(s,2,1,50));assert.throws(()=>trade(s,1,0,50));assert.throws(()=>trade(s,1,1,5000));const total=s.players.reduce((n,p)=>n+p.cash,0);trade(s,1,1,100);assert.equal(s.properties[1].owner,1);assert.equal(s.players.reduce((n,p)=>n+p.cash,0),total);});
test('Debt is fully settled after liquidation; bankruptcy transfers assets and ends duel',()=>{const s=fresh();s.properties[1]={owner:0,level:1,mortgaged:false};s.properties[2]={owner:1,level:3,mortgaged:false};s.players[0].cash=0;s.phase='debt';s.pending={due:20,to:1,reason:'rent'};sellLevel(s,1);assert.equal(s.phase,'end');assert.equal(s.players[0].cash,13);assert.equal(s.players[1].cash,1220);s.phase='debt';s.pending={due:999,to:1,reason:'rent'};bankrupt(s);assert.equal(s.phase,'over');assert.equal(s.winner,1);assert.equal(s.properties[1].owner,1);assert.equal(s.players[1].cash,1233);assert.throws(()=>endTurn(s));});
test('Full bot games terminate on every map, save/resume deterministically with valid money/ownership',()=>{for(const map of MAPS)for(let seed=1;seed<=12;seed++){let s=newGame({map:map.id,rounds:12,seed,players:Array.from({length:4},(_,i)=>({name:'P'+i,bot:true}))});let steps=0;while(s.phase!=='over'&&steps<2500){botStep(s);validateGame(s);if(steps===30)s=validateGame(JSON.parse(JSON.stringify(s)));for(const p of s.players)assert.ok(Number.isInteger(p.cash)&&p.cash>=0);steps++;}assert.equal(s.phase,'over',map.id+' seed '+seed);assert.ok(s.winner!==null);assert.ok(steps<2500);}});
test('Malformed game saves rejected',()=>{assert.throws(()=>validateGame({}));const s=fresh();s.players[0].cash=-1;assert.throws(()=>validateGame(s));});
test('A postcard quest reward settles debt immediately without trapping the turn',()=>{const s=newGame({seed:20});s.players[0].events=2;s.players[0].cash=0;roll(s);assert.equal(s.phase,'end');assert.equal(s.pending,null);assert.equal(s.players[0].cash,30);assert.equal(s.players[0].stars,1);assert.ok(s.log.some(x=>x.includes('90/90')));});

test('Projects come before games and AI work leads, keeping the stored order otherwise', () => {
  const items = [{id:'tool',name:'Tool',tech:['HTML']},{id:'game',entryType:'game'},{id:'ai1',name:'WakeGuard',tech:['ONNX']},{id:'plain',name:'Email helper'},{id:'ai2',name:'Bot',category:'AI Agents'}];
  const groups = partitionCatalog(items);
  assert.deepEqual(groups.map(group => group.id), ['repos','games']);
  assert.deepEqual(groups[0].all.map(item => item.id), ['ai1','ai2','tool','plain']);
});

test('Catalog revision 13 adds Dạy Máy once and refreshes only the stock Bóng Vòng text', () => {
  const stock = seed.find(p => p.id === 'bong-vong').description.replace('18 màn', '8 màn');
  const state = {catalogRevision:12, projects:[{id:'bong-vong',description:stock,notes:'giữ'}]};
  migrateCatalog(state, seed);
  assert.equal(state.catalogRevision, 13);
  assert.match(state.projects.find(p => p.id === 'bong-vong').description, / 18 màn/);
  assert.equal(state.projects.find(p => p.id === 'bong-vong').notes, 'giữ');
  state.projects = state.projects.filter(p => p.id !== 'day-may');
  migrateCatalog(state, seed);
  assert.equal(state.projects.length, 1);
  const own = {catalogRevision:12, projects:[{id:'bong-vong',description:'Mô tả riêng'}]};
  migrateCatalog(own, seed);
  assert.equal(own.projects.find(p => p.id === 'bong-vong').description, 'Mô tả riêng');
});

test('Every repository of the owner shows its own picture, and other repositories keep the shared one',()=>{
 const names=['Personal-Lab','ledgerstead','Seed-Germination-Monitoring-System','daily-mood-classification','QuizWebapp','driver_distraction_detection_hci','vpm1nthuc.github.io','vpm1nthuc','Course-Project-Assignment-System','music_genre_analysis','ai_map','NhanDienTrangThaiMat','ChiaSeTaiLieu','ML-Project','TTLH-Final-Project'];
 const paths=names.map(name=>coverPathFor({name,category:'Python',repo:'https://github.com/vpm1nthuc/'+name}));
 assert.equal(new Set(paths).size,names.length);
 for(const path of paths){assert.ok(!path.endsWith('/code.svg'));assert.ok(fs.statSync(new URL('../../frontend/'+path,import.meta.url)).size>500);}
 assert.equal(coverPathFor({name:'x',repo:'https://github.com/someone/ledgerstead'}),'./assets/covers/code.svg');
 assert.equal(coverPathFor({name:'x',repo:'not a link'}),'./assets/covers/code.svg');
});
