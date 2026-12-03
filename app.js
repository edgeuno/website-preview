// EdgeUno website behaviour: navigation, location filter, contact form. No dependencies, no trackers.
(function () {
  var body = document.body;
  var burger = document.querySelector('.burger');
  if (burger) burger.addEventListener('click', function () {
    document.documentElement.style.setProperty('--navtop', document.querySelector('.site-header').getBoundingClientRect().bottom + 'px');
    var open = body.classList.toggle('nav-open');
    burger.setAttribute('aria-expanded', open);
  });
  document.querySelectorAll('.nav-top').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var item = btn.parentElement, was = item.classList.contains('open');
      document.querySelectorAll('.nav-item.open').forEach(function (i) { i.classList.remove('open'); i.firstElementChild.setAttribute('aria-expanded', 'false'); });
      if (!was) { item.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); }
    });
  });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('.nav-item')) document.querySelectorAll('.nav-item.open').forEach(function (i) { i.classList.remove('open'); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { document.querySelectorAll('.nav-item.open').forEach(function (i) { i.classList.remove('open'); }); body.classList.remove('nav-open'); }
  });

  // Location directory filter
  var q = document.getElementById('q');
  if (q) {
    var rows = [].slice.call(document.querySelectorAll('.site-row'));
    var count = document.getElementById('count');
    var norm = function (s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
    q.addEventListener('input', function () {
      var v = norm(q.value.trim()), n = 0;
      rows.forEach(function (r) { var hit = !v || norm(r.dataset.s).indexOf(v) > -1; r.hidden = !hit; if (hit) n++; });
      document.querySelectorAll('.country').forEach(function (c) { c.hidden = !c.querySelector('.site-row:not([hidden])'); });
      count.textContent = n === 1 ? count.dataset.one : count.dataset.many.replace('{n}', n);
    });
  }

  // Contact form: composes an email to the right team. Replace with a CRM web form endpoint in production.
  var form = document.getElementById('contact-form');
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = new FormData(form), g = function (k) { return (d.get(k) || '').toString(); };
    var to = ['sales@edgeuno.com', 'support@edgeuno.com', 'marketing@edgeuno.com'][form.elements.topic.selectedIndex] || 'sales@edgeuno.com';
    var subject = '[' + g('topic') + '] ' + g('company') + (g('product') ? ' / ' + g('product') : '');
    var text = g('message') + '\n\n' + g('first') + ' ' + g('last') + '\n' + g('company') + ', ' + g('country') + '\n' + g('email');
    window.location.href = 'mailto:' + to + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text);
  });
})();
