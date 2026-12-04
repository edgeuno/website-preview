/* Product families: tabs swap the inner product tiles, which arrive in a diagonal wave. */
(function () {
  var sec = document.querySelector('.fam');
  if (!sec) return;
  var tabs = [].slice.call(sec.querySelectorAll('[role=tab]')), panels = [].slice.call(sec.querySelectorAll('[role=tabpanel]'));
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, current = 0;

  function show(i, focus) {
    current = i;
    tabs.forEach(function (t, k) { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1; });
    panels.forEach(function (p, k) { p.hidden = k !== i; p.classList.remove('in'); });
    void panels[i].offsetWidth;
    panels[i].classList.add('in');
    if (focus) tabs[i].focus();
  }
  function key(e) {
    var step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (step) { e.preventDefault(); show((current + step + tabs.length) % tabs.length, true); }
  }
  function arrive(entries, io) {
    if (!entries[0].isIntersecting) return;
    panels[current].classList.add('in');
    io.disconnect();
  }

  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { show(i); });
    t.addEventListener('keydown', key);
  });
  if (reduce) return;
  document.documentElement.classList.add('fam-js');
  new IntersectionObserver(arrive, { threshold: 0.25 }).observe(sec);
})();
