// Horizontal tab strips: keep the open tab in view and fade the edge that has more tabs.
const strips = '.usage-tabs';

function markEdges(strip) {
  const left = strip.scrollLeft, room = strip.scrollWidth - strip.clientWidth;
  strip.dataset.before = String(left > 4);
  strip.dataset.after = String(room - left > 4);
}

export function revealTab() {
  for (const strip of document.querySelectorAll(strips)) {
    const tab = /** @type {HTMLElement|null} */(strip.querySelector('[aria-current]'));
    if (tab) strip.scrollLeft = tab.offsetLeft - strip.offsetLeft - (strip.clientWidth - tab.offsetWidth) / 2;
    markEdges(strip);
  }
}

export function watchTabs() {
  document.addEventListener('scroll', event => {
    const strip = /** @type {Element} */(event.target);
    if (strip.matches?.(strips)) markEdges(strip);
  }, {capture:true, passive:true});
  window.addEventListener('resize', () => document.querySelectorAll(strips).forEach(markEdges));
}
