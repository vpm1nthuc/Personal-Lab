import {MAPS,PETS,newGame,mapOf,tilesFor,current,owned,netWorth,rentFor,upgradeCost,roll,buy,startAuction,bid,upgrade,mortgage,redeem,sellLevel,choice,bankrupt,endTurn,trade,botStep,validateGame} from './engine.js';
import {pet,house,landscape} from './art.js';
import {animate, diceFaces, motionAllowed, finishMotion, tumbleDice, tileRoute, hopToken, tileBurst, celebrate} from './motion.js';
import {RHYTHMS,actionReceipt} from './flow.js';
import {waitStage,showStage,closeStage} from './presenter.js';
const $=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='dream-town-save-v1';let s=null,selectedMap='matcha',view='lobby',busy=false,sound=true,audio,botTimer,toastTimer;
let speed = 'full';
let skipSequence = false;
let previous = null;
let celebratedGame = null;
let rhythm = 'relaxed';
let zoomed = false;
let eventBefore = null;
let lastReceipt = null;
let guideSeen = false;
try {
  const storedRhythm = localStorage.getItem('dream-town-rhythm');
  if (RHYTHMS[storedRhythm]) rhythm = storedRhythm;
  guideSeen = localStorage.getItem('dream-town-guide') === '2';
} catch {}
const timing = () => RHYTHMS[rhythm];
const snapshot = () => JSON.parse(JSON.stringify(s));
try {
  const stored = localStorage.getItem('dream-town-motion');
  if (['full', 'fast', 'reduced'].includes(stored)) speed = stored;
} catch {}
document.documentElement.dataset.motion = speed;
try{sound=localStorage.getItem('dream-town-sound')!=='off';const old=localStorage.getItem(KEY);if(old)s=validateGame(JSON.parse(old));}catch{try{localStorage.removeItem(KEY);}catch{}}
const btn=(text,action,cls='',attrs='')=>`<button type="button" data-act="${action}" class="${cls}" ${attrs}>${text}</button>`;
const avatar=i=>pet(PETS[i].face,PETS[i].color);
const cash=n=>Math.round(n).toLocaleString('vi-VN');
function save(){try{if(s)localStorage.setItem(KEY,JSON.stringify(s));}catch{toast('Bộ nhớ đầy. Ván vẫn chơi được trong phiên này.');}}
function toast(text){$('#toast').textContent=text;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,3200);}
function tone(type='move'){if(!sound)return;try{const A=window.AudioContext||window.webkitAudioContext;if(!A)return;audio??=new A();audio.resume().catch(()=>{});const notes=type==='win'?[523,659,784,1047]:type==='buy'?[440,660]:type==='roll'?[320,390,460]:[380,510];notes.forEach((freq,i)=>{const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.1;o.type='sine';o.frequency.setValueAtTime(freq,t);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.07,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+.2);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.22);});}catch{}}
function vibrate(){navigator.vibrate?.(20);}
function lobby(){clearTimeout(botTimer);view='lobby';previous=null;const map=MAPS.find(m=>m.id===selectedMap);$('#game').innerHTML=`<div class="lobby view-in"><header class="row between lobby-top"><div class="row wordmark"><span class="logo">⌂</span> Phố Mộng Mơ</div>${btn('Cách chơi','rules','small quiet')}</header><section class="intro"><div><span class="eyebrow">MỘT CHUYẾN ĐI NHỎ, NHIỀU NIỀM VUI</span><h1>Xây phố xinh.<br><em>Gom ước mơ.</em></h1><p>Mua cửa tiệm, xây khu phố và khám phá những bất ngờ cùng hội thú cưng. Một ván cờ tỉ phú nhẹ nhàng, thêm chút chiến thuật.</p></div><div class="intro-art">${landscape(map)}</div></section>${s&&s.phase!=='over'?`<div class="row between panel resume"><div><b>Chuyến đi còn dang dở</b><p class="muted">${esc(mapOf(s).name)} · vòng ${s.round}/${s.rounds} · ${s.players.length} cư dân</p></div>${btn('Chơi tiếp','resume','primary')}</div>`:''}<div class="setup"><section class="panel"><h2>Chọn miền đất của bạn</h2><div class="map-list">${MAPS.map(m=>`<button class="map-card ${m.id===selectedMap?'chosen':''}" data-act="map" data-map="${m.id}" aria-pressed="${m.id===selectedMap}">${landscape(m)}<span><b>${m.emoji} ${m.name}</b><small>${m.tag}</small></span><span class="check">${m.id===selectedMap?'✓':''}</span></button>`).join('')}</div><p class="rules-tip" id="map-description">${esc(map.description)}</p><div class="pet-option">${avatar(0)}<span>4 bạn nhỏ, 4 năng lực riêng. Chạm “Cách chơi” để khám phá.</span></div></section><section class="panel"><h2>Hẹn hội bạn nhỏ</h2><form id="setup" class="setup-fields"><label>Tên của bạn<input name="name" maxlength="24" value="Bạn" autocomplete="nickname" required></label><div class="row"><label class="grow">Cư dân<select name="count"><option value="2">2 người</option><option value="3" selected>3 người</option><option value="4">4 người</option></select></label><label class="grow">Chơi cùng<select name="humans"><option value="1">Máy (bot)</option><option value="2">2 người + bot</option><option value="all">Tất cả là người</option></select></label></div><label>Độ dài chuyến đi<select name="rounds"><option value="12">12 vòng · Ván ngắn</option><option value="16" selected>16 vòng · Thảnh thơi</option><option value="24">24 vòng · Xây phố lớn</option></select></label><button class="primary" type="submit">Bắt đầu chuyến đi</button><p class="rules-tip">Chơi tại máy · tự lưu ván · không cần tài khoản. Bạn bè chuyền điện thoại khi tới lượt.</p></form></section></div><p class="section-note">Game nguyên bản của Personal AI Lab. Xu & sao chỉ dùng trong trò chơi.</p></div>`;}
function coord(i){if(i<7)return [1,i+1];if(i<13)return [i-5,7];if(i<19)return [7,19-i];return [25-i,1];}
function tileHtml(t){const a=s.properties[t.id],players=s.players.map((p,i)=>({p,i})).filter(x=>x.p.pos===t.id&&!x.p.out);const [row,col]=coord(t.id),icons={start:'⌂',event:'💌',travel:'⛵',tax:'🌱',festival:'🎪',rest:'🌳'};return `<button type="button" class="tile ${a?'owned':''} ${a?.mortgaged?'mortgaged':''} ${current(s).pos===t.id?'active-tile':''}" style="grid-row:${row};grid-column:${col};${a?'--owner:'+PETS[s.players[a.owner].pet].color:''}" data-act="tile" data-tile="${t.id}" aria-label="${esc(t.name)}${a?', của '+esc(s.players[a.owner].name):''}">${t.type==='property'?`<span class="stripe" style="background:${t.color}"></span>${house(t.color,t.id)}${a?.level?`<span class="level">${'★'.repeat(a.level)}</span>`:''}`:`<span class="special">${icons[t.type]}</span>`}<span class="tile-name">${esc(t.name)}</span><span class="price">${t.type==='property'?(a?a.mortgaged?'Thế chấp':'♧ '+rentFor(s,t.id):cash(t.price)+' xu'):t.id===0?'+'+mapOf(s).salary+' xu':'Khám phá'}</span><span class="tokens">${players.map(({p,i})=>`<span class="token" data-token="${i}" title="${esc(p.name)}">${avatar(p.pet)}</span>`).join('')}</span></button>`;}
// Keep the board, scroll containers and controls mounted across turns.
function play() {
  view = 'play';
  const m = mapOf(s);
  const actorId = s.phase === 'auction' ? s.auction.order[s.auction.index] : s.active;
  const actor = s.players[actorId];
  if (!$('#game .play')) {
    $('#game').innerHTML = `<div class="play view-in" data-map="${m.id}"><header class="gamebar"><span class="logo" aria-hidden="true">⌂</span><div><h1>Phố Mộng Mơ</h1><small id="round-label"></small></div><div class="tools">${btn('♫', 'sound', '', 'id="sound-toggle"')}${btn('＋', 'zoom', '', 'id="board-zoom" aria-label="Phóng lớn bàn cờ"')}${btn('☰', 'menu', '', 'aria-label="Menu game"')}</div></header><div class="turn-banner" aria-live="polite"></div><div class="game-layout"><div class="board-wrap" tabindex="0" aria-label="Bàn cờ có thể cuộn khi phóng lớn"><div class="board" aria-label="Bàn cờ ${esc(m.name)}"><div class="center"><span class="season"></span><div class="center-art">${landscape(m)}</div><h2 class="turn-name"></h2><div class="dice-row" role="img" aria-label="Xúc xắc"><span class="die"></span><span class="die"></span></div><p class="turn-perk"></p></div></div></div><aside class="side"><div class="players"></div><section class="action-panel" aria-live="polite"></section><div class="row controls">${btn('⌂ Tài sản','assets','small grow')}${btn('☷ Nhật ký','log','small grow')}</div><div class="recent-action" aria-live="polite"></div><div class="log-mini"></div></aside></div></div>`;
  }

  const board = $('.board');
  $('#game .play').classList.toggle('zoomed-board', zoomed);
  $('#board-zoom').textContent = zoomed ? '−' : '＋';
  $('#board-zoom').setAttribute('aria-label', zoomed ? 'Thu nhỏ bàn cờ' : 'Phóng lớn bàn cờ');
  $('#board-zoom').setAttribute('aria-pressed', zoomed);
  const cells = tilesFor(s);
  for (const tile of cells) {
    const markup = tileHtml(tile);
    const node = board.querySelector('[data-tile="' + tile.id + '"]');
    if (node?._markup === markup) continue;
    const template = document.createElement('template');
    template.innerHTML = markup;
    const update = template.content.firstElementChild;
    if (node) {
      // Preserve button identity so keyboard focus and landing animations survive.
      node.className = update.className;
      node.style.cssText = update.style.cssText;
      node.setAttribute('aria-label', update.getAttribute('aria-label'));
      node.replaceChildren(...update.childNodes);
      node._markup = markup;
    } else {
      update._markup = markup;
      board.insertBefore(update, $('.center'));
    }
  }

  $('#round-label').textContent = m.name + ' · Vòng ' + Math.min(s.round, s.rounds) + '/' + s.rounds;
  $('#sound-toggle').setAttribute('aria-label', (sound ? 'Tắt' : 'Bật') + ' âm thanh');
  $('#sound-toggle').setAttribute('aria-pressed', sound);
  $('.turn-name').textContent = s.phase === 'over' ? 'Chuyến đi tuyệt vời!' : actor.name + ' ơi, tới lượt!';
  $('.turn-perk').textContent = s.phase === 'over' ? 'Cùng nhìn lại khu phố bạn đã xây.' : PETS[actor.pet].perk;
  const season = $('.season');
  const district = cells.filter(tile => tile.group === s.market).map(tile => tile.name).join(' · ');
  season.style.setProperty('--district', m.colors[s.market]);
  season.textContent = district + ' · Thuê +30%';
  $('.dice-row').setAttribute('aria-label', 'Xúc xắc ' + s.dice.join(' và '));
  $('.dice-row').querySelectorAll('.die').forEach((die, i) => { die.textContent = diceFaces[s.dice[i]]; });
  updateRegion($('.turn-banner'), '<span class="turn-portrait">' + avatar(actor.pet) + '</span><div><b>' +
    esc(actor.name) + (actor.bot ? ' · Máy' : ' · Đến lượt bạn') + '</b><span>' + esc(PETS[actor.pet].perk) + '</span></div>');
  const recent = lastReceipt ? '<b>Vừa diễn ra</b>' + receiptBody(lastReceipt, true) : '';
  updateRegion($('.recent-action'), recent);
  updateRegion($('.players'), s.players.map((player, i) => playerCard(player, i, actorId)).join(''));
  const tile = cells[current(s).pos];
  const focus = s.phase !== 'roll' && s.phase !== 'over' ? '<div class="landing-card"><span class="landing-art">' +
    (tile.type === 'property' ? house(tile.color) : avatar(actor.pet)) + '</span><div><small>Ô đang dừng</small><b>' + esc(tile.name) +
    '</b><span>' + (s.properties[tile.id] ? 'Chủ tiệm · ' + esc(s.players[s.properties[tile.id].owner].name) : tile.type === 'property' ? 'Cửa tiệm còn trống' : 'Ô đặc biệt') +
    '</span></div></div>' : '';
  updateRegion($('.action-panel'), focus + actionsHtml(actor));
  updateRegion($('.log-mini'), s.log.slice(0, 3).map(line => '<p>' + esc(line) + '</p>').join(''));
  if (!busy) previous = {
    actorId,
    market: s.market,
    players: s.players.map(player => ({ cash: player.cash, quests: player.quests.length, stars: player.stars })),
  };
  scheduleBot();
}

function updateRegion(node, html) {
  if (node._markup === html) return;
  const focusedAction = node.contains(document.activeElement) ? document.activeElement.dataset.act : null;
  node.innerHTML = html;
  node._markup = html;
  if (focusedAction) {
    const target = [...node.querySelectorAll('[data-act]')].find(button => button.dataset.act === focusedAction);
    target?.focus({ preventScroll: true });
  }
}

function playerCard(player, i, actorId) {
  return `<div class="player ${i === actorId ? 'active' : ''} ${player.out ? 'out' : ''}" data-player="${i}" style="--pet-color:${PETS[player.pet].color}"><span class="avatar">${avatar(player.pet)}</span><div class="grow"><strong>${esc(player.name)}${player.bot ? ' · Bot' : ''}</strong><small>${player.out ? 'Đã rời ván' : owned(s, i).length + ' tiệm · ' + player.stars + ' ★ · ' + cash(netWorth(s, i)) + ' điểm'}</small></div><span class="cash">${cash(player.cash)}<small>xu</small></span></div>`;
}

function selectMap(button) {
  selectedMap = button.dataset.map;
  const map = MAPS.find(item => item.id === selectedMap);
  for (const card of document.querySelectorAll('.map-card')) {
    const chosen = card === button;
    card.classList.toggle('chosen', chosen);
    card.setAttribute('aria-pressed', chosen);
    card.querySelector('.check').textContent = chosen ? '✓' : '';
  }
  $('#map-description').textContent = map.description;
  const art = $('.intro-art');
  art.innerHTML = landscape(map);
  if (motionAllowed(speed)) animate(art, [
    { opacity: .45, transform: 'scale(.978) translateY(4px)' },
    { opacity: 1, transform: 'scale(1) translateY(0)' },
  ], { duration: 230, easing: 'ease-out' });
}

function jump(node, offset = 4) {
  if (!motionAllowed(speed)) return;
  animate(node, [
    { transform: 'translateY(0)' },
    { transform: 'translateY(-' + offset + 'px)', offset: .43 },
    { transform: 'translateY(0)' },
  ], { duration: 300, easing: 'ease-out' });
}

function showFeedback(old, tileId, type, animateEffects = true) {
  if (!old) return;
  const tile = tileId === undefined ? null : $('.tile[data-tile="' + tileId + '"]');
  if (tile && animateEffects) {
    jump(tile, 3);
    if (type === 'buy' || type === 'upgrade') tileBurst(tile, '#e7bb57', speed);
    if (type === 'land') tileBurst(tile, mapOf(s).colors[s.market], speed);
  }
  if (animateEffects && old.market !== s.market) jump($('.season'), 5);
  if (animateEffects && old.actorId !== previous.actorId) jump($('.player.active .avatar'), 5);
  for (const [i, player] of s.players.entries()) {
    const before = old.players[i];
    const delta = player.cash - before.cash;
    const stars = player.stars - before.stars;
    if (!delta && !stars) continue;
    const card = $('.player[data-player="' + i + '"]');
    card.querySelector('.balance-delta')?.remove();
    const marker = document.createElement('span');
    marker.className = 'balance-delta ' + (delta < 0 ? 'spent' : 'earned');
    marker.setAttribute('role', 'status');
    marker.textContent = [delta ? (delta > 0 ? '+' : '−') + cash(Math.abs(delta)) + ' xu' : '', stars ? '+' + stars + ' ★' : ''].filter(Boolean).join(' · ');
    card.append(marker);
    if (animateEffects && motionAllowed(speed)) animate(marker, [
      { opacity: 0, transform: 'translateY(6px) scale(.9)' },
      { opacity: 1, transform: 'translateY(0) scale(1)' },
    ], { duration: 250, easing: 'ease-out' });
    setTimeout(() => marker.remove(), 2250);
    if (animateEffects && (stars || player.quests.length > before.quests)) jump(card.querySelector('.avatar'), 7);
  }
}

function receiptBody(receipt, compact = false) {
  const player = s.players[receipt.actor];
  if (compact) return '<p>' + esc(receipt.title) + '</p>' + receipt.changes.map(change => {
    const balance = change.delta ? (change.delta < 0 ? '−' : '+') + cash(Math.abs(change.delta)) + ' xu' : '';
    const stars = change.stars ? '+' + change.stars + ' ★' : '';
    return '<p>' + esc(change.name) + ' · ' + [balance, stars].filter(Boolean).join(' · ') + '</p>';
  }).join('');
  return '<div class="stage-portrait">' + avatar(player.pet) + '</div>' +
    '<p class="stage-actor">' + esc(player.name) + (player.bot ? ' · Máy' : '') + '</p>' +
    (receipt.tile !== undefined ? '<div class="receipt-place">' + esc(tilesFor(s)[receipt.tile].name) + '</div>' : '') +
    '<div class="receipt-balances">' + receipt.changes.map(change => '<p><b>' + esc(change.name) + '</b><span class="' +
      (change.delta < 0 ? 'expense' : 'income') + '">' + (change.delta < 0 ? '−' : '+') + cash(Math.abs(change.delta)) + ' xu' +
      (change.stars ? ' · +' + change.stars + ' ★' : '') + '</span></p>').join('') + '</div>' +
    '<div class="receipt-lines">' + receipt.lines.map(line => '<p>' + esc(line) + '</p>').join('') + '</div>';
}

async function presentReceipt(receipt, bot = false) {
  lastReceipt = receipt;
  if (!bot || !receipt.economic) {
    delete s.presentation;
    save();
    return;
  }
  s.presentation = receipt;
  save();
  await waitStage({
    title: esc(receipt.title), body: receiptBody(receipt),
    auto: timing().receipt,
  });
  delete s.presentation;
  save();
}

async function commitAndRender(tileId, type) {
  const old = previous;
  const before = eventBefore;
  eventBefore = null;
  const receipt = before ? actionReceipt(before, s, tilesFor(s)) : null;
  busy = true;
  save();
  play();
  showFeedback(old, tileId, type);
  try {
    if (receipt?.economic) await presentReceipt(receipt);
  } finally {
    busy = false;
    play();
  }
  if (s.phase === 'over') results();
}

function diceMarkup(dice) {
  return '<div class="big-dice-row" role="img" aria-label="Xúc xắc ' + dice.join(' và ') + '">' +
    dice.map(value => '<span class="die">' + diceFaces[value] + '</span>').join('') + '</div>';
}

async function presentMove(travel = false, savedPlan = null) {
  if (busy) return;
  busy = true;
  skipSequence = false;
  clearTimeout(botTimer);
  const from = previous;
  let plan = savedPlan;
  try {
    const who = plan ? plan.who : s.active;
    const player = s.players[who];
    if (!plan) {
      const before = snapshot();
      const start = player.pos;
      if (travel) choice(s, true);
      else roll(s);
      plan = {
        kind: 'dice', who, start, travel,
        steps: travel ? 4 : s.dice[0] + s.dice[1],
        dice: [...s.dice],
        receipt: actionReceipt(before, s, tilesFor(s)),
      };
      s.presentation = plan;
      save();
      if (!travel) {
        const stage = showStage(esc(player.name) + ' đang gieo…', diceMarkup(plan.dice) +
          '<p>Hai viên xúc xắc đang lăn</p>');
        tone('roll');
        await tumbleDice(stage.querySelector('.big-dice-row'), plan.dice, speed, timing().roll);
      }
    }
    if (!plan.travel) {
      await waitStage({
        title: esc(player.name) + ' gieo được ' + plan.steps,
        body: diceMarkup(plan.dice) + '<div class="dice-equation">' + plan.dice.join(' + ') +
          ' = <b>' + plan.steps + '</b></div><p>Quân sẽ đi ' + plan.steps + ' ô theo chiều kim đồng hồ.</p>',
        auto: timing().result,
      });
    } else {
      await waitStage({
        title: esc(player.name) + ' lên tàu mây',
        body: '<div class="stage-portrait">' + avatar(player.pet) + '</div><p>Di chuyển thêm 4 ô đến ' +
          esc(tilesFor(s)[player.pos].name) + '.</p>',
        auto: timing().result,
      });
    }
    if (!skipSequence && motionAllowed(speed)) {
      updateRegion($('.action-panel'), '<h3>' + esc(player.name) + ' đang đi ' + plan.steps + ' ô…</h3>');
      await hopToken($('.board'), who, tileRoute(plan.start, plan.steps), avatar(player.pet), speed, plan.travel, timing().step);
    }
    delete s.presentation;
    save();
    play();
    showFeedback(from, player.pos, 'land', !skipSequence);
    if (plan.receipt.economic) await presentReceipt(plan.receipt, player.bot);
  } finally {
    busy = false;
    closeStage();
    play();
  }
}

async function resumeGame() {
  play();
  if (s.presentation?.kind === 'dice') {
    await presentMove(!!s.presentation.travel, s.presentation);
  } else if (s.presentation?.kind === 'receipt') {
    busy = true;
    try { await presentReceipt(s.presentation, s.players[s.presentation.actor].bot); }
    finally { busy = false; play(); }
  }
  if (!guideSeen && !busy) guide(0);
}

function skipMovement() {
  skipSequence = true;
  finishMotion();
}
function actionsHtml(actor){if(s.phase==='over')return `<h3>✦ ${s.winner===null?'Kết thúc':esc(s.players[s.winner].name)+' thắng!'}</h3>${btn('Xem bảng tổng kết','results','primary')}`;if(actor.bot)return `<h3>${esc(actor.name)} đang cân nhắc…</h3><p>${s.phase==='buy'?'Máy đang chọn mua cửa tiệm hoặc mở đấu giá.':s.phase==='end'?'Máy đang xem có thể nâng cấp cửa tiệm trước khi kết thúc lượt.':esc(s.message)}</p>`;const p=current(s),t=tilesFor(s)[p.pos];if(s.phase==='roll')return `<h3>${esc(p.name)} · Một ngày mới!</h3><p>Mua tiệm, nâng cấp và gom sao để tăng tổng tài sản.</p>${btn('⚄ Gieo xúc xắc','roll','primary')}`;if(s.phase==='buy')return `<h3>${esc(t.name)} đang chờ chủ mới</h3><p>Giá ${t.price} xu · thuê cơ bản ${t.rent} xu. Hai tiệm cùng khu cho thưởng bộ +50% tiền thuê.</p><div class="row">${btn('Mua · '+t.price+' xu','buy','primary',p.cash<t.price?'disabled':'')}${btn('Đấu giá','auction','small')}</div>`;if(s.phase==='auction'){const a=s.auction;return `<h3>Đấu giá · ${esc(actor.name)}</h3><p>${esc(tilesFor(s)[a.tile].name)} · Giá cao nhất ${a.highest} xu${a.winner!==null?' ('+esc(s.players[a.winner].name)+')':''}. Mỗi người trả giá một lần.</p><form id="bid-form" class="row"><label class="grow">Giá của bạn<input name="amount" aria-label="Giá đấu" type="number" step="1" min="${Math.max(40,a.highest+20)}" max="${actor.cash}" value="${Math.max(40,a.highest+20)}" required></label><button class="primary" ${actor.cash<Math.max(40,a.highest+20)?'disabled':''}>Trả giá</button></form>${btn('Bỏ qua','passbid','small')}`;}
 if(s.phase==='festival')return `<h3>🎪 Lễ hội mở cửa!</h3><p>Góp 80 xu để nhận 1 sao (tính 80 điểm cuối ván), hoặc ghé hội chợ để nhận 30 xu.</p><div class="row">${btn('Góp vui · +1 ★','yes','primary',p.cash<80?'disabled':'')}${btn('Hội chợ · +30 xu','no','small')}</div>`;
 if(s.phase==='travel')return `<h3>⛵ Lên chuyến tàu mây?</h3><p>Đi thẳng 4 ô với ${mapOf(s).travel} xu. Tới đâu, xử lý ô đó ngay.</p><div class="row">${btn('Lên tàu','yes','primary',p.cash<mapOf(s).travel?'disabled':'')}${btn('Ở lại','no','small')}</div>`;
 if(s.phase==='debt')return `<h3>Cần thêm ${cash(s.pending.due)} xu</h3><p>Bán nâng cấp hoặc thế chấp cửa tiệm trong Tài sản. Tiền vừa thu sẽ tự thanh toán khi đủ.</p>${btn('Quản lý tài sản','assets','primary')}${btn('Tuyên bố phá sản','bankrupt','small danger')}`;
 return `<h3>${esc(t.name)} · Đã ghé thăm</h3><p>${esc(s.message)}</p>${btn('Kết thúc lượt','end','primary')}`;
}
function show(title, html) {
  clearTimeout(botTimer);
  const dialog = $('#sheet');
  const wasOpen = dialog.open;
  const scroll = dialog.querySelector('h2')?.textContent === title ? dialog.scrollTop : 0;
  dialog.innerHTML = `<header class="sheet-head"><h2 id="sheet-title">${esc(title)}</h2>${btn('×','close','small','aria-label="Đóng"')}</header><div class="sheet-body">${html}</div>`;
  if (!wasOpen) dialog.showModal();
  dialog.scrollTop = scroll;
  if (wasOpen && motionAllowed(speed)) animate(dialog.querySelector('.sheet-body'), [
    { opacity: .4, transform: 'translateY(5px)' }, { opacity: 1, transform: 'translateY(0)' },
  ], { duration: 170, easing: 'ease-out' });
}

function close() {
  const dialog = $('#sheet');
  if (dialog.open) dialog.close();
  scheduleBot();
}

function scheduleBot() {
  clearTimeout(botTimer);
  if (!s || view !== 'play' || s.phase === 'over' || busy || $('#sheet').open ||
      $('#spotlight')?.open || document.hidden || s.presentation) return;
  const actorId = s.phase === 'auction' ? s.auction.order[s.auction.index] : s.active;
  const actor = s.players[actorId];
  if (!actor.bot) return;
  botTimer = setTimeout(async () => {
    try {
      if (s.phase === 'roll') { await presentMove(); return; }
      if (s.phase === 'travel' && actor.cash > 150) { await presentMove(true); return; }
      const before = snapshot();
      const old = previous;
      const tile = actor.pos;
      busy = true;
      botStep(s);
      const receipt = actionReceipt(before, s, tilesFor(s));
      save();
      play();
      showFeedback(old, tile, 'buy');
      await presentReceipt(receipt, true);
    } catch (error) {
      toast(error.message);
    } finally {
      busy = false;
      play();
      if (s.phase === 'over') results();
    }
  }, timing().turn);
}

function openMenu() {
  show('Tạm nghỉ một chút', `<p>Ván được tự lưu sau mỗi hành động.</p><div class="setup-fields" style="margin-top:16px"><label>Nhịp chơi<select id="game-rhythm">${Object.entries(RHYTHMS).map(([id, value]) => '<option value="' + id + '" ' + (rhythm === id ? 'selected' : '') + '>' + value.name + '</option>').join('')}</select></label><label>Chuyển động<select id="motion-speed"><option value="full" ${speed === 'full' ? 'selected' : ''}>Đầy đủ</option><option value="fast" ${speed === 'fast' ? 'selected' : ''}>Nhanh</option><option value="reduced" ${speed === 'reduced' ? 'selected' : ''}>Giảm chuyển động</option></select></label>${btn('Chơi tiếp','close','primary')}${btn('Hướng dẫn từng bước','guide')}${btn('Luật đầy đủ','rules')}${btn('Nhiệm vụ','quests')}${btn('Về sảnh · giữ ván','lobby')}${btn('Bắt đầu ván mới','restart','danger')}</div>`);
}

async function action(kind,t){
 if (busy && kind !== 'sound') return;
 if (kind === 'guide') { guide(0); return; }
 if (kind === 'guide-next') { guide(Number(t.dataset.step)); return; }
 if (kind === 'guide-done') {
   guideSeen = true;
   try { localStorage.setItem('dream-town-guide', '2'); } catch {}
   close();
   return;
 }
 if (kind === 'zoom') { zoomed = !zoomed; play(); return; }
 if (kind === 'map') { selectMap(t); return; }if(kind==='resume'){await resumeGame();return;}if(kind==='close'){close();return;}if(kind==='sound'){sound=!sound;try { localStorage.setItem('dream-town-sound',sound?'on':'off'); } catch {}
 if(sound)tone();
 t.setAttribute('aria-pressed', sound);
 t.setAttribute('aria-label', (sound ? 'Tắt' : 'Bật') + ' âm thanh');
 return;}if(kind==='rules'){rules();return;}if(kind==='menu'){openMenu();return;}if(kind==='lobby'){close();lobby();return;}if(kind==='restart'){show('Mở chuyến đi mới?',`<p>Ván đang lưu sẽ được thay thế khi bạn bắt đầu ván mới.</p><div class="row" style="margin-top:16px">${btn('Chọn bản đồ mới','lobby','primary')}${btn('Tiếp tục ván này','close')}</div>`);return;}if(kind==='assets'){assets();return;}if(kind==='tile'){tileDetail(Number(t.dataset.tile));return;}if(kind==='quests'){quests();return;}if(kind==='log'){show('Nhật ký chuyến đi',s.log.map(x=>`<p style="padding:8px 0;border-bottom:1px solid #e1e6d7">${esc(x)}</p>`).join(''));return;}if(kind==='results'){results();return;}if(kind==='bankrupt'){show('Rời chuyến đi?',`<p>Đây là phá sản: bạn rời ván, tài sản chuyển cho chủ nợ. Có thể bán nâng cấp và thế chấp trước.</p><div class="row" style="margin-top:16px">${btn('Xem tài sản','assets','primary')}${btn('Xác nhận phá sản','confirmbankrupt','danger')}</div>`);return;}if(kind==='tradeform'){tradeForm(Number(t.dataset.tile));return;}
 // Information dialogs are usable during bot turns; only the current human may act.
 const actor=s.phase==='auction'?s.players[s.auction.order[s.auction.index]]:current(s);if(actor.bot||s.phase==='over')return;
 if (kind === 'roll') { vibrate(); await presentMove(); return; }
 if (kind === 'yes' && s.phase === 'travel') { tone('roll'); await presentMove(true); return; }
 eventBefore = snapshot();
 const tile = current(s).pos;
 if (kind === 'buy') { buy(s); tone('buy'); vibrate(); }
 else if (kind === 'auction') startAuction(s);
 else if (kind === 'passbid') bid(s, 0);
 else if (kind === 'end') endTurn(s);
 else if (kind === 'yes' || kind === 'no') choice(s, kind === 'yes');
 else if (kind === 'confirmbankrupt') { close(); bankrupt(s); }
 else if (['upgrade', 'mortgage', 'redeem', 'sell'].includes(kind)) {
   const property = Number(t.dataset.tile);
   ({upgrade, mortgage, redeem, sell: sellLevel})[kind](s, property);
   if (kind === 'upgrade') tone('buy');
   close();
   await commitAndRender(property, kind);
   assets();
   return;
 } else return;
 await commitAndRender(kind === 'buy' ? tile : undefined, kind);
}

function guide(step) {
  const slides = [
    {
      title: 'Xây phố và tích lũy tài sản',
      art: '<div class="guide-scene">' + landscape(mapOf(s)) + '</div>',
      text: 'Sau ' + s.rounds + ' vòng, người có tổng tài sản cao nhất thắng. Tiền mặt, cửa tiệm, nâng cấp và sao đều được tính điểm.',
      example: '1 sao = 80 điểm. Tiệm thế chấp bị trừ phần nợ.',
    },
    {
      title: 'Mỗi lượt có 3 bước',
      art: diceMarkup([3, 4]),
      text: 'Chạm Gieo xúc xắc. Hai viên xúc xắc hiện kết quả trên màn hình lớn, sau đó nhân vật tự đi từng ô. Khi tới nơi, bạn chọn hành động.',
      example: 'Xúc xắc 3 + 4 nghĩa là đi 7 ô. Đổ đôi không thêm lượt.',
    },
    {
      title: 'Mua tiệm, nhận tiền thuê',
      art: '<div class="guide-house">' + house(mapOf(s).colors[0]) + '</div>',
      text: 'Dừng ở tiệm trống để mua hoặc mở đấu giá. Người khác dừng ở tiệm của bạn sẽ trả thuê. Chạm ô bất kỳ để xem chủ tiệm và giá.',
      example: 'Có cả 2 tiệm cùng khu → thuê tăng 50%. Mỗi tiệm nâng tối đa 3 cấp trong Tài sản.',
    },
    {
      title: 'Theo dõi từng người thật rõ',
      art: '<div class="guide-pets">' + s.players.map(player => '<span>' + avatar(player.pet) + '</span>').join('') + '</div>',
      text: 'Mục Vừa diễn ra ghi ai đã mua, nâng cấp hoặc trả tiền thuê và số xu thay đổi. Mở Nhật ký để xem các lượt trước.',
      example: 'Dùng nút ＋ để phóng bàn. Muốn có thêm thời gian đọc kết quả xúc xắc, chọn nhịp Thư thả trong Menu.',
    },
  ];
  const slide = slides[step] || slides[0];
  show('Hướng dẫn chơi · ' + (step + 1) + '/4', '<div class="guide">' +
    slide.art + '<h3>' + slide.title + '</h3><p>' + slide.text + '</p><div class="guide-example">' +
    slide.example + '</div><div class="row">' + (step ? btn('Quay lại', 'guide-next', '', 'data-step="' + (step - 1) + '"') : '') +
    (step < 3 ? btn('Tiếp theo', 'guide-next', 'primary', 'data-step="' + (step + 1) + '"') :
      btn('Mình đã hiểu · Vào chơi', 'guide-done', 'primary')) + '</div></div>');
}

function assets(){const p=current(s),can=['roll','end','debt'].includes(s.phase)&&!p.bot;show('Những cửa tiệm của bạn',`<p><b>${esc(p.name)}</b> · ${cash(p.cash)} xu · Tổng điểm hiện tại ${cash(netWorth(s,s.active))}</p><p class="muted">Nhà thế chấp vẫn tính giá gốc ở tổng điểm, trừ khoản nợ thế chấp. Bán nâng cấp thu 50% chi phí xây.</p>${owned(s,s.active).map(t=>{const a=s.properties[t.id],attrs=`data-tile="${t.id}"`;return `<article class="asset"><div class="row"><span style="width:42px">${house(t.color)}</span><div><b>${esc(t.name)}</b><p>Cấp ${a.level}/3 · ${a.mortgaged?'Đang thế chấp':'Thuê '+rentFor(s,t.id,(s.active+1)%s.players.length)+' xu (ước tính)'}</p></div></div>${can?`<div class="row">${!a.mortgaged&&a.level<3&&s.phase!=='debt'?btn('Nâng · '+upgradeCost(s,t.id),'upgrade','',attrs+(p.cash<upgradeCost(s,t.id)?' disabled':'')):''}${a.level?btn('Bán 1 cấp','sell','',attrs):!a.mortgaged?btn('Thế chấp · '+Math.floor(t.price*.5),'mortgage','',attrs):s.phase!=='debt'?btn('Chuộc · '+Math.ceil(t.price*.55),'redeem','',attrs+(p.cash<Math.ceil(t.price*.55)?' disabled':'')):''}${!a.level&&!a.mortgaged&&s.phase!=='debt'?btn('Giao dịch','tradeform','',attrs):''}</div>`:''}</article>`;}).join('')||'<p class="rules-tip">Chưa có cửa tiệm. Ghé một ô bất động sản để mua nhé!</p>'}`);}
function tileDetail(id){const t=tilesFor(s)[id],a=s.properties[id];show(t.name,`<div style="max-width:140px;margin:auto">${t.type==='property'?house(t.color):landscape(mapOf(s))}</div>${t.type==='property'?`<p>Giá gốc <b>${t.price} xu</b> · thuê cơ bản <b>${t.rent} xu</b></p><p>${a?'Chủ tiệm: '+esc(s.players[a.owner].name)+' · cấp '+a.level+(a.mortgaged?' · đang thế chấp':''):'Tiệm thuộc ngân hàng, mua khi dừng ở ô này.'}</p><p>Ghép đủ hai tiệm cùng khu: thuê ×1,5. Khu thịnh vượng: ×1,3. Nâng mỗi cấp tăng thêm một lần thuê cơ bản. Năng lực Mèo Mít giảm 20% số tiền phải trả.</p>`:'<p>'+({start:'Qua Nhà: nhận lương của bản đồ. Thỏ Mây nhận thêm 40 xu.',event:'Một bưu thiếp ngẫu nhiên: tiền thưởng, chi phí sửa chữa, sao hoặc đổi mùa.',travel:'Tự chọn đi tiếp 4 ô hoặc ở lại. Đảo San Hô miễn phí tàu.',tax:'Đóng góp 70 xu vào quỹ phố.',festival:'Chọn góp 80 xu nhận 1 sao, hoặc nhận 30 xu ở hội chợ.',rest:'Nghỉ chân và nhận 50 xu.'}[t.type])+'</p>'}`);}
function quests(){if(!s)return rules();const p=current(s);show('Những ước mơ nho nhỏ',`<p><b>${esc(p.name)}</b> · ${PETS[p.pet].perk}.</p><p>Mỗi nhiệm vụ hoàn thành một lần: +120 xu và +1 sao. Cáo Cam được thêm 50 xu. Mỗi sao = 80 điểm cuối ván.</p>${[['homes','Mở 3 cửa tiệm',owned(s,s.active).length,3],['build','Nâng cấp 2 lần',p.built,2],['laps','Khám phá 2 vòng',p.laps,2],['events','Nhận 3 bưu thiếp',p.events,3]].map(([key,label,n,target])=>`<div class="quest row between"><span>${p.quests.includes(key)?'✓':'○'} ${label}</span><b>${Math.min(n,target)}/${target}</b></div>`).join('')}`);}
function tradeForm(tile){const targets=s.players.map((p,i)=>({p,i})).filter(x=>x.i!==s.active&&!x.p.out);show('Mời hàng xóm mua tiệm',`<p>${esc(tilesFor(s)[tile].name)} · Bán theo giá hai bên thỏa thuận. Người mua là người: chuyền máy để họ chấp thuận. Bot chỉ chấp nhận ≤80% giá gốc và giữ lại 150 xu.</p><form id="trade-form" data-tile="${tile}" class="trade-form"><label>Người mua<select name="to">${targets.map(({p,i})=>`<option value="${i}">${esc(p.name)} · ${p.cash} xu</option>`).join('')}</select></label><label>Giá giao dịch<input name="price" type="number" min="1" step="1" value="${Math.round(tilesFor(s)[tile].price*.8)}" required></label><button class="primary">Đề nghị giao dịch</button></form>`);}
function rules(){show('Cẩm nang phố nhỏ',`<h3>Chuyến đi hoạt động thế nào?</h3><p>Gieo 2 xúc xắc, di chuyển quanh 24 ô. Mua tiệm trống hoặc mở đấu giá một vòng. Thu tiền khi người khác dừng ở tiệm bạn; nâng tối đa 3 cấp trong Tài sản.</p><h3>Không cần chờ ai phá sản</h3><p>Sau 12, 16 hoặc 24 vòng, người có tổng điểm cao nhất thắng: tiền mặt + giá gốc tiệm + chi phí nâng cấp còn lại + 80 mỗi sao − nợ thế chấp (50% giá gốc). Nếu chỉ còn một người, ván kết thúc sớm. Hòa điểm ưu tiên sao, sau đó thứ tự vào ván.</p><h3>Chiến thuật nhỏ, khác biệt lớn</h3><p>Ghép hai tiệm cùng khu nhận +50% thuê. Khu thịnh vượng luân phiên mỗi 3 vòng nhận +30%. Hoàn thành 4 nhiệm vụ để lấy xu và sao. Mỗi bản đồ có một lợi thế riêng. Bạn không được thêm lượt khi đổ đôi.</p><h3>Bốn người bạn</h3>${PETS.map((p,i)=>`<div class="pet-option">${avatar(i)}<span><b>${p.name}</b> · ${p.perk}</span></div>`).join('')}<h3>Đấu giá & giao dịch</h3><p>Mỗi người được trả giá một lần theo thứ tự chỗ ngồi (khởi điểm 40 xu, hơn giá trước ít nhất 20). Người cao nhất mua tiệm. Giao dịch tự nguyện chỉ dành cho tiệm chưa xây, chưa thế chấp. Bot quyết định bằng quy tắc ngân sách.</p><h3>Hết tiền?</h3><p>Tiền hiện có được trả trước. Bán nâng cấp lấy 50% chi phí, thế chấp nhà trống lấy 50% giá gốc (dừng thu thuê), chuộc lại với 55% giá gốc. Khi đủ tiền, phần nợ tự thanh toán. Phá sản chuyển tài sản cho chủ nợ, hoặc về ngân hàng.</p><p class="rules-tip">Mọi hình ảnh là SVG tích hợp. Âm thanh tạo trên máy. Không quảng cáo, không nạp tiền, không thu thập dữ liệu.</p>`);}
function results(){clearTimeout(botTimer);const ranking=s.players.map((p,i)=>({p,i,score:netWorth(s,i)})).sort((a,b)=>(a.p.out-b.p.out)||b.score-a.score||b.p.stars-a.p.stars||a.i-b.i);show('Một khu phố, thật nhiều kỷ niệm',`${ranking.map(({p,i,score},n)=>`<div class="score"><b>${['🏆','🥈','🥉','🌸'][n]}</b><span class="avatar">${avatar(p.pet)}</span><div class="grow"><b>${esc(p.name)}</b><p>${p.out?'Đã phá sản':owned(s,i).length+' cửa tiệm · '+p.stars+' sao'}</p></div><b>${cash(score)}<small style="display:block">điểm</small></b></div>`).join('')}<p class="rules-tip">Tiền mặt + tài sản + nâng cấp + sao − nợ thế chấp.</p><div class="row" style="margin-top:16px">${btn('Chuyến đi mới','lobby','primary')}${btn('Xem bàn cờ','close')}${btn('Nhật ký','log')}</div>`);
  if (celebratedGame !== s) {
    celebratedGame = s;
    tone('win');
    celebrate($('#sheet'), mapOf(s).colors, speed);
  }
}
document.addEventListener('click',e=>{const t=e.target.closest('[data-act]');if(t)Promise.resolve(action(t.dataset.act,t)).catch(e=>{busy=false;toast(e.message);if(view==='play')play();});});
document.addEventListener('submit',e=>{e.preventDefault();const f=e.target,d=Object.fromEntries(new FormData(f));try{if(f.id==='setup'){const count=Number(d.count),humans=d.humans==='all'?count:Math.min(Number(d.humans),count);if(s&&s.phase!=='over'){show('Thay thế ván đang lưu?',`<p>Bắt đầu ván này sẽ thay thế ván đang lưu.</p>${btn('Bắt đầu ván mới','newconfirmed','primary')}${btn('Hủy','close','small')}`);const b=$('[data-act="newconfirmed"]');b.onclick=()=>{begin(d,count,humans);};return;}begin(d,count,humans);}else if(f.id==='bid-form'){eventBefore=snapshot();bid(s,Number(d.amount));commitAndRender();}else if(f.id==='trade-form'){const tile=Number(f.dataset.tile),to=Number(d.to),price=Number(d.price),buyer=s.players[to];if(!buyer||buyer.out)throw new Error('Người mua không còn trong ván');if(!Number.isInteger(price)||price<1||price>buyer.cash)throw new Error('Giá cần là số nguyên dương và trong ngân sách');if(buyer.bot){if(price>tilesFor(s)[tile].price*.8||buyer.cash-price<150)throw new Error('Bot từ chối: giá cao hoặc cần giữ 150 xu dự phòng');eventBefore=snapshot();trade(s,tile,to,price);close();commitAndRender(tile, 'buy');}else{show('Bạn có đồng ý mua?',`<p><b>${esc(buyer.name)}</b>, bạn có muốn mua <b>${esc(tilesFor(s)[tile].name)}</b> với <b>${price} xu</b> từ ${esc(current(s).name)}?</p><div class="row" style="margin-top:16px">${btn('Đồng ý mua','accepttrade','primary')}${btn('Từ chối','close')}</div>`);$('[data-act="accepttrade"]').onclick=()=>{try{eventBefore=snapshot();trade(s,tile,to,price);close();commitAndRender(tile, 'buy');}catch(e){toast(e.message);}};}}}catch(e){toast(e.message);}});
function begin(d,count,humans){close();lastReceipt=null;$('#game').replaceChildren();s=newGame({map:selectedMap,players:Array.from({length:count},(_,i)=>({name:i===0?d.name:(i<humans?'Bạn '+(i+1):PETS[i].name),bot:i>=humans})),rounds:Number(d.rounds)});save();tone();play();if(!guideSeen)guide(0);}
$('#sheet').addEventListener('close', scheduleBot);
document.addEventListener('change', event => {
  if (event.target.id === 'game-rhythm') {
    rhythm = event.target.value;
    try { localStorage.setItem('dream-town-rhythm', rhythm); } catch {}
    return;
  }
  if (event.target.id !== 'motion-speed') return;
  speed = event.target.value;
  document.documentElement.dataset.motion = speed;
  if (speed === 'reduced') skipMovement();
  try { localStorage.setItem('dream-town-motion', speed); } catch {}
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    skipMovement();
    clearTimeout(botTimer);
  } else scheduleBot();
});
window.addEventListener('resize', () => { if (busy) skipMovement(); });
window.addEventListener('pagehide', skipMovement);
lobby();
