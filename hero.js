/* Home hero: scroll zoom of the console and KPI count-up. Loaded by index.html only. */
(function () {
  var root = document.querySelector('.pty');
  if (!root) return;
  var stage = root.querySelector('.pty-stage'), termw = root.querySelector('.pty-termw');
  var header = document.querySelector('.site-header');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cur = 0, raf = 0;
  document.documentElement.classList.add('pty-js');

  function clamp(v) { return Math.min(1, Math.max(0, v)); }
  function progress() {
    var hh = parseFloat(getComputedStyle(stage).top) || 0;
    return clamp((hh - root.getBoundingClientRect().top) / Math.max(1, root.offsetHeight - stage.offsetHeight));
  }
  function frame() {
    var t = progress();
    raf = 0;
    cur = reduce || Math.abs(t - cur) < 0.001 ? t : cur + (t - cur) * 0.12;
    root.style.setProperty('--q', cur.toFixed(4));
    if (cur !== t) raf = requestAnimationFrame(frame);
  }
  function wake() { if (!raf) raf = requestAnimationFrame(frame); }
  function measure() {
    root.style.setProperty('--ty', Math.max(0, termw.offsetTop - (header ? header.offsetHeight : 0) - 16));
    root.style.setProperty('--ts', Math.min(1.2, Math.max(1, stage.clientWidth * 0.94 / termw.offsetWidth)).toFixed(3));
    wake();
  }
  function countUp(card) {
    var b = card.querySelector('b[data-to]');
    if (!b || reduce) return;
    var to = +b.dataset.to, suffix = b.dataset.suffix || '', t0 = performance.now();
    (function step(t) {
      var p = Math.min(1, (t - t0) / 1100);
      b.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))).toLocaleString('en-US') + suffix;
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }
  function reveal(entries, io) {
    entries.filter(function (e) { return e.isIntersecting; }).forEach(function (e) {
      e.target.classList.add('seen');
      countUp(e.target);
      io.unobserve(e.target);
    });
  }

  function spot(e) {
    var r = stage.getBoundingClientRect();
    stage.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    stage.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }
  if (!reduce) stage.addEventListener('pointermove', spot, { passive: true });

  var io = new IntersectionObserver(reveal, { threshold: 0.25 });
  document.querySelectorAll('.rv').forEach(function (el) { io.observe(el); });
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', measure);
  addEventListener('load', measure);
  measure();
})();
