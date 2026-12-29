// Reading time and movement speed are independent from motion accessibility.
export const RHYTHMS = {
  relaxed: { name: 'Thư thả', roll: 1100, result: 2400, step: 190, turn: 1700, receipt: 3200 },
  standard: { name: 'Vừa phải', roll: 850, result: 1800, step: 145, turn: 1200, receipt: 2600 },
  quick: { name: 'Gọn hơn', roll: 600, result: 1200, step: 110, turn: 850, receipt: 1900 },
};

export function actionReceipt(before, after, tiles) {
  let actor = before.phase === 'auction'
    ? before.auction.order[before.auction.index]
    : before.active;
  let title = before.players[actor].name + ' đã hoàn tất hành động';
  let tile = before.players[before.active].pos;
  const changed = Object.entries(after.properties).find(([id, value]) => !before.properties[id] || before.properties[id].owner !== value.owner);
  const upgraded = Object.entries(after.properties).find(([id, value]) => before.properties[id] && value.level > before.properties[id].level);
  if (changed) {
    tile = Number(changed[0]);
    actor = changed[1].owner;
    title = after.players[actor].name + ' đã nhận ' + tiles[tile].name;
    if (!before.properties[tile]) title = after.players[actor].name + ' đã mua ' + tiles[tile].name;
  } else if (upgraded) {
    tile = Number(upgraded[0]);
    title = before.players[actor].name + ' nâng ' + tiles[tile].name + ' lên cấp ' + upgraded[1].level;
  } else if (before.phase === 'roll' || before.phase === 'travel') {
    tile = after.players[actor].pos;
    title = before.players[actor].name + ' đến ' + tiles[tile].name;
  } else if (before.phase === 'end') {
    title = before.players[actor].name + ' kết thúc lượt';
  } else if (after.phase === 'auction') {
    title = before.players[actor].name + ' mở đấu giá';
  }
  const changes = after.players.map((player, i) => ({
    name: player.name,
    delta: player.cash - before.players[i].cash,
    stars: player.stars - before.players[i].stars,
  })).filter(change => change.delta || change.stars);
  const split = after.log.indexOf(before.log[0]);
  const lines = after.log.slice(0, split < 0 ? 3 : split).reverse();
  return { kind: 'receipt', title, actor, tile, changes, lines, economic: changes.length > 0 || !!changed || !!upgraded };
}
