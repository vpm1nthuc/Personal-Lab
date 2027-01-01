import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {coverFor,coverPathFor} from '../../frontend/src/app/catalog.js';
const html=fs.readFileSync(new URL('../../frontend/assets/goc-co.html',import.meta.url),'utf8');
const embedded=id=>html.match(new RegExp('<script id="'+id+'" type="text/plain">([\\s\\S]*?)</script>'))[1];
const moduleOf=source=>import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const {Chess}=await moduleOf(embedded('chess-lib'));
const {castlingIntent,castlingProblem}=await moduleOf(embedded('castle-input'));
const initial='r3k2r/ppp2ppp/8/8/8/8/PPP2PPP/R3K2R w KQkq - 0 1';
function play(view,from,to){const intent=castlingIntent(view,from,to);assert.ok(intent);assert.equal(castlingProblem(view,intent),'');return view.move({from,to:intent.to});}
test('All four orthodox castles work by king destination AND rook gesture',()=>{
 for(const color of ['w','b'])for(const side of ['k','q'])for(const gesture of ['square','rook']){
  const c=new Chess(initial.replace(' w ',' '+color+' ')),rank=color==='w'?'1':'8',near=side==='k';
  const before=c.fen(),intent=castlingIntent(c,'e'+rank,(gesture==='rook'?(near?'h':'a'):(near?'g':'c'))+rank);
  const m=play(c,intent.from,gesture==='rook'?intent.rookFrom:intent.to);
  assert.equal(m.san,near?'O-O':'O-O-O');assert.equal(c.get(intent.to).type,'k');assert.equal(c.get(intent.rookTo).type,'r');
  assert.equal(c.get(intent.from),undefined);assert.equal(c.get(intent.rookFrom),undefined);
  assert.equal(c.turn(),color==='w'?'b':'w');assert.equal(m.captured,undefined);
  const replay=new Chess();replay.loadPgn(c.pgn());assert.equal(replay.fen(),c.fen());
  const restored=new Chess(c.fen());assert.deepEqual(restored.getCastlingRights(color),{k:false,q:false});
  c.undo();assert.equal(c.fen(),before);assert.deepEqual(c.getCastlingRights(color),{k:true,q:true});
 }
});
test('Real opening castles and undo preserves the other side rights',()=>{
 const c=new Chess();for(const m of ['e4','e5','Nf3','Nc6','Bc4','Bc5'])c.move(m);
 assert.equal(play(c,'e1','h1').san,'O-O');assert.deepEqual(c.getCastlingRights('b'),{k:true,q:true});
 c.undo();assert.ok(c.moves({square:'e1'}).includes('O-O'));
});
test('Blockers, check, transit attack, destination attack, and lost rights forbid castling',()=>{
 const cases=[
  ['r3k2r/ppp2ppp/8/8/8/8/PPP2PPP/RN2K2R w KQkq - 0 1','a1',/dọn trống/],
  ['r3k2r/ppp2ppp/8/8/8/8/PPP2PPP/R3KB1R w KQkq - 0 1','h1',/dọn trống/],
  ['r3k2r/ppp2ppp/8/8/8/4r3/PPP2PPP/R3K2R w KQkq - 0 1','h1',/đang bị chiếu/],
  ['4k3/8/8/8/2b5/8/8/4K2R w K - 0 1','h1',/tấn công \(f1\)/],
  ['4k3/8/8/8/8/4b3/8/4K2R w K - 0 1','h1',/tấn công \(g1\)/],
  [initial.replace('KQkq','Qkq'),'h1',/không còn quyền/]
 ];
 for(const [fen,rook,why] of cases){const c=new Chess(fen),i=castlingIntent(c,'e1',rook);assert.match(castlingProblem(c,i),why);assert.ok(!c.moves({square:'e1',verbose:true}).some(m=>m.to===i.to));}
});
test('Returning a king or rook home never restores the castling right',()=>{
 for(const moves of [['Kf1','Kf8','Ke1','Ke8'],['Rh1f1','Rh8f8','Rf1h1','Rf8h8']]){
  const c=new Chess(initial);for(const san of moves)c.move(san);
  assert.equal(c.getCastlingRights('w').k,false);assert.match(castlingProblem(c,castlingIntent(c,'e1','h1')),/không còn quyền/);
 }
});
test('An attacked rook or attacked b-square alone does not forbid castling',()=>{
 const rook=new Chess('r3k2r/ppp2ppp/8/8/8/7r/PPP2PP1/R3K2R w KQkq - 0 1');
 assert.equal(rook.isAttacked('h1','b'),true);assert.equal(play(rook,'e1','h1').san,'O-O');
 const b=new Chess('r3k2r/ppp2ppp/8/8/8/1r6/P1P2PPP/R3K2R w KQkq - 0 1');
 assert.equal(b.isAttacked('b1','b'),true);assert.equal(play(b,'e1','a1').san,'O-O-O');
});
// Exercise the real input controller; stubs replace rendering/transport, not rules.
const attemptSource=html.slice(html.indexOf('function attempt(from,to){'),html.indexOf('function setPremove(move)'));
function controller(c,{queued=false,guest=false}={}){
 const messages=[],sent=[],out={messages,sent};
 const ctx={game:c,config:{side:'w'},castlingIntent,castlingProblem,myTurn:()=>!queued,canPremove:()=>queued,notice:x=>messages.push(x),promote:()=>assert.fail('Unexpected promotion'),setPremove:m=>sent.push({queued:m}),submitMove:m=>{sent.push(m);if(!guest)c.move(m);}};
 vm.createContext(ctx);vm.runInContext(attemptSource,ctx);out.attempt=ctx.attempt;return out;
}
test('Tap and drag controller sends canonical e1g1, including online guest and premove',()=>{
 for(const queued of [false,true])for(const guest of [false,true]){
  const c=new Chess(initial.replace(' w ',queued?' b ':' w ')),ui=controller(c,{queued,guest});
  assert.equal(ui.attempt('e1','h1'),true);const sent=ui.sent[0];assert.equal((queued?sent.queued:sent).to,'g1');
  if(!queued&&!guest)assert.equal(c.get('f1').type,'r');
 }
 const c=new Chess(),ui=controller(c);const before=c.fen();
 assert.equal(ui.attempt('e1','h1'),true);assert.match(ui.messages[0],/dọn trống/);assert.equal(ui.sent.length,0);assert.equal(c.fen(),before);
});
test('Friendly bishop selection and non-castling moves remain normal',()=>{
 const c=new Chess();assert.equal(castlingIntent(c,'e1','c1'),null);assert.equal(castlingIntent(c,'e2','e4'),null);
 const ui=controller(c);assert.equal(ui.attempt('e2','e4'),true);assert.equal(c.get('e4').type,'p');
});
test('Real square selection routes king then rook to castling instead of selecting rook',()=>{
 const c=new Chess(initial),sent=[];
 const source=html.slice(html.indexOf('function chooseSquare(name){'),html.indexOf('function setPremove(move)'));
 const context={game:c,config:{side:'w'},selected:null,premove:null,castlingIntent,castlingProblem,
  pickColor:()=>c.turn(),myTurn:()=>true,canPremove:()=>false,selectFigure:name=>{context.selected=name;},
  renderStatus:()=>{},cancelPick:()=>{context.selected=null;},notice:()=>{},submitMove:m=>{sent.push(m);c.move(m);}};
 vm.createContext(context);vm.runInContext(source,context);
 context.chooseSquare('e1');context.chooseSquare('h1');
 assert.equal(sent.length,1);assert.equal(sent[0].to,'g1');assert.equal(c.get('g1').type,'k');assert.equal(c.get('f1').type,'r');
});
test('Board renderer labels castles, outlines both rooks, and highlights both moving pieces in either orientation',()=>{
 const c=new Chess(initial),names=Array.from({length:64},(_,i)=>'abcdefgh'[i%8]+(8-(i>>3)));
 const squares=new Map(names.map(name=>[name,{dataset:{},setAttribute(k,v){this[k]=v;}}]));
 const ctx={game:c,Chess,replayGame:null,replayIndex:null,records:[],selected:'e1',legal:c.moves({square:'e1',verbose:true}),squares,squareList:names,
  lastDirection:undefined,focusSquare:'e1',whiteBelow:()=>true,board:{replaceChildren(){}},document:{activeElement:null},castlingIntent,premove:null,hint:null,gesture:null,
  art:(type)=>'<svg>'+type+'</svg>',names:{k:'Vua',r:'Xe',p:'Tốt'},sideName:x=>x,renderCastleTools:()=>{},$:()=>({replaceChildren(){}})};
 const source=html.slice(html.indexOf('function renderBoard(){'),html.indexOf("board.addEventListener('keydown'"));
 vm.createContext(ctx);vm.runInContext(source,ctx);ctx.renderBoard();
 assert.match(squares.get('g1').innerHTML,/O-O/);assert.match(squares.get('c1').innerHTML,/O-O-O/);
 assert.match(squares.get('h1').className,/castle-rook/);assert.match(squares.get('a1').className,/castle-rook/);
 const move=play(c,'e1','h1');ctx.records.push({move});ctx.selected=null;ctx.legal=[];
 for(const white of [true,false]){ctx.whiteBelow=()=>white;ctx.renderBoard();for(const name of ['e1','f1','g1','h1'])assert.match(squares.get(name).className,/last/);assert.doesNotMatch(squares.get('b1').className,/last/);}
 ctx.replayIndex=0;ctx.replayGame=new Chess(initial);ctx.renderBoard();assert.doesNotMatch(squares.get('g1').className,/last/);
});
test('Built-in game covers stay distinct even with stale local cover choices',()=>{
 const chess={asset:'chess',cover:'town'},town={asset:'dream-town',cover:'chess'};
 assert.equal(coverFor(chess),'chess');assert.equal(coverFor(town),'town');
 assert.notEqual(coverPathFor(chess),coverPathFor(town));
 for(const p of [chess,town])assert.ok(fs.statSync(new URL('../../frontend/'+coverPathFor(p),import.meta.url)).size>10000);
 assert.notDeepEqual(fs.readFileSync(new URL('../../frontend/'+coverPathFor(chess),import.meta.url)),fs.readFileSync(new URL('../../frontend/'+coverPathFor(town),import.meta.url)));
});
