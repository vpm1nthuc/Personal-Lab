// Keep a single spotlight open from the dice animation through its result.
let resolveStage = null;
let clock = null;
let remaining = 0;
let deadline = 0;

function dialog() {
  let node = document.querySelector('#spotlight');
  if (!node) {
    node = document.createElement('dialog');
    node.id = 'spotlight';
    node.setAttribute('aria-labelledby', 'stage-title');
    node.addEventListener('cancel', event => event.preventDefault());
    document.body.append(node);
  }
  return node;
}

function stopTimer() {
  clearTimeout(clock);
  clock = null;
}

function completeStage() {
  stopTimer();
  const resolve = resolveStage;
  resolveStage = null;
  remaining = 0;
  const node = document.querySelector('#spotlight');
  if (node?.open) node.close();
  resolve?.();
}

function startClock() {
  stopTimer();
  if (!remaining || document.hidden || !resolveStage) return;
  deadline = Date.now() + remaining;
  clock = setTimeout(completeStage, remaining);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && clock !== null) {
    remaining = Math.max(1, deadline - Date.now());
    stopTimer();
  } else if (!document.hidden) startClock();
});

export function waitStage({ title, body, auto }) {
  if (resolveStage) throw new Error('Đang trình bày một hành động khác');
  const node = showStage(title, body + '<p class="stage-countdown">Tự tiếp tục sau ' +
    (auto / 1000).toFixed(1).replace('.', ',') + ' giây</p>');
  node.className = 'receipt-stage';
  const promise = new Promise(resolve => { resolveStage = resolve; });
  remaining = auto;
  startClock();
  return promise;
}

export function showStage(title, body) {
  const node = dialog();
  node.className = 'dice-stage';
  node.innerHTML = '<div class="stage-content"><h2 id="stage-title" tabindex="-1">' +
    title + '</h2>' + body + '</div>';
  if (!node.open) node.showModal();
  node.querySelector('h2').focus({ preventScroll: true });
  return node;
}

export function closeStage() {
  completeStage();
}
