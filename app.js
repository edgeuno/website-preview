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
  function closeMenus() {
    document.querySelectorAll('.nav-item.open').forEach(function (item) {
      item.classList.remove('open');
      item.firstElementChild.setAttribute('aria-expanded', 'false');
    });
  }
  document.addEventListener('click', function (event) {
    if (!event.target.closest('.nav-item')) closeMenus();
  });
  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    var openItem = document.querySelector('.nav-item.open');
    if (openItem) {
      closeMenus();
      openItem.firstElementChild.focus();
    } else if (body.classList.contains('nav-open')) {
      body.classList.remove('nav-open');
      burger.setAttribute('aria-expanded', 'false');
      burger.focus();
    }
  });

  // Carry the selected service through the directory and into the inquiry.
  var params = new URLSearchParams(location.search);
  var page = location.pathname.split('/').pop().replace(/\.html$/, '');
  var products = ['ip-transit', 'wave', 'ethernet', 'cloud-connect', 'bare-metal',
    'data-centers', 'ddos-mitigation', 'ai-connectivity', 'gaming', 'edgegpt', 'blockchain'];
  var product = products.includes(page) ? page : params.get('product');
  if (products.includes(product)) {
    document.querySelectorAll('main a[href]').forEach(function (link) {
      var url = new URL(link.href);
      if (url.origin === location.origin && /\/(locations|contact)\.html$/.test(url.pathname)) {
        url.searchParams.set('product', product);
        link.href = url.href;
      }
    });
  }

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
  if (form) {
    var option = Array.from(form.elements.product.options).find(function (item) {
      return product && item.dataset.product === product;
    });
    if (option) option.selected = true;
    var site = params.get('site');
    if (/^[A-Z]{3}[0-9]{1,2}$/.test(site) && !form.elements.message.value) {
      form.elements.message.value = form.dataset.locationLabel + ': ' + site + '\n';
    }
  }
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = new FormData(form), g = function (k) { return (d.get(k) || '').toString(); };
    var to = ['sales@edgeuno.com', 'support@edgeuno.com', 'marketing@edgeuno.com'][form.elements.topic.selectedIndex] || 'sales@edgeuno.com';
    var subject = '[' + g('topic') + '] ' + g('company') + (g('product') ? ' / ' + g('product') : '');
    var text = g('message') + '\n\n' + g('first') + ' ' + g('last') + '\n' + g('company') + ', ' + g('country') + '\n' + g('email');
    window.location.href = 'mailto:' + to + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text);
  });
})();
