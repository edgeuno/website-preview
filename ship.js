/* "Ship more. Page less." panel: builds itself when the section arrives, tabs switch panes. */
(function () {
  var sec = document.querySelector('.ship'), panel = sec && sec.querySelector('.panel');
  if (!panel) return;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, timers = [], shown = false;
  var tabs = sec.querySelectorAll('[role=tab]'), panes = sec.querySelectorAll('.pane');
  var steps = sec.querySelectorAll('.steps li'), fix = sec.querySelector('.pane .fix');

  function build(n) {
    panel.dataset.b = n;
    steps.forEach(function (li, i) { li.classList.toggle('on', i < n - 1); });
    fix.classList.toggle('on', n >= 7);
  }
  function clear() { timers.forEach(clearTimeout); timers = []; }
  function run() {
    clear();
    build(0);
    [500, 1100, 1650, 2200, 2750, 3300, 4000].forEach(function (ms, i) { timers.push(setTimeout(build, ms, i + 1)); });
  }
  function show(i) {
    clear();
    tabs.forEach(function (t, k) { t.setAttribute('aria-selected', k === i); });
    panes.forEach(function (p, k) { p.hidden = k !== i; });
    build(9);
  }
  function seen(entries) {
    var ratio = entries[0].intersectionRatio;
    if (ratio >= 0.5 && !shown) { shown = true; run(); }
    else if (ratio < 0.1 && shown) { shown = false; clear(); build(0); }
  }

  tabs.forEach(function (t, i) { t.addEventListener('click', function () { show(i); }); });
  if (reduce) return build(9);
  build(0);
  new IntersectionObserver(seen, { threshold: [0, 0.1, 0.5] }).observe(panel);
})();
