// EdgeUno website behaviour: navigation, location filter, contact form. No dependencies, no trackers.
(function () {
  var body = document.body;
  // Theme: follows the system until the visitor picks one; the choice is remembered on this device.
  var root = document.documentElement, tbtn = document.querySelector('.theme-toggle');
  var label = function () { if (!tbtn) return; var d = root.getAttribute('data-theme') === 'dark', s = d ? tbtn.dataset.light : tbtn.dataset.dark; tbtn.setAttribute('aria-label', s); tbtn.title = s; tbtn.setAttribute('aria-pressed', d); };
  label();
  if (tbtn) tbtn.addEventListener('click', function () {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next); try { localStorage.setItem('e1-theme', next); } catch (e) {} label();
  });
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) {
    var saved; try { saved = localStorage.getItem('e1-theme'); } catch (x) {}
    if (!saved) { root.setAttribute('data-theme', e.matches ? 'dark' : 'light'); label(); }
  });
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

  // Articles, news, stories and legal documents: the body comes from the live site's public REST API until the export is imported.
  var API = 'https://edgeuno.com/wp-json/wp/v2/', SITE = 'https://edgeuno.com';
  var KEEP = { P: 1, H2: 1, H3: 1, H4: 1, UL: 1, OL: 1, LI: 1, A: 1, STRONG: 1, EM: 1, BLOCKQUOTE: 1, FIGURE: 1, FIGCAPTION: 1, IMG: 1, TABLE: 1, THEAD: 1, TBODY: 1, TR: 1, TH: 1, TD: 1, CODE: 1, PRE: 1, BR: 1, HR: 1 };
  var DROP = { SCRIPT: 1, STYLE: 1, IFRAME: 1, FORM: 1, SVG: 1, NOSCRIPT: 1, BUTTON: 1, INPUT: 1, SELECT: 1, TEXTAREA: 1, OBJECT: 1, EMBED: 1, VIDEO: 1, AUDIO: 1, LINK: 1, META: 1, NAV: 1 };
  var RENAME = { H1: 'H2', B: 'STRONG', I: 'EM', H5: 'H4', H6: 'H4' };
  var abs = function (v) { try { var x = new URL(v, SITE); return /^(https?|mailto):$/.test(x.protocol) ? x.href : ''; } catch (e) { return ''; } };
  var copy = function (from, to) {
    [].forEach.call(from.childNodes, function (c) {
      if (c.nodeType === 3) { to.appendChild(document.createTextNode(c.nodeValue)); return; }
      if (c.nodeType !== 1) return;
      var tag = c.tagName.toUpperCase(); if (DROP[tag]) return; tag = RENAME[tag] || tag;
      var target = to;
      if (KEEP[tag]) {
        var el = document.createElement(tag);
        if (tag === 'A') { var h = abs(c.getAttribute('href') || ''); if (h) { el.setAttribute('href', h); el.rel = 'noopener'; } }
        if (tag === 'IMG') { var s = abs(c.getAttribute('data-src') || c.getAttribute('src') || ''); if (!s || /^mailto/.test(s)) return; el.setAttribute('src', s); el.alt = c.getAttribute('alt') || ''; el.loading = 'lazy'; }
        if (tag === 'TD' || tag === 'TH') ['colspan', 'rowspan'].forEach(function (a) { if (/^\d+$/.test(c.getAttribute(a) || '')) el.setAttribute(a, c.getAttribute(a)); });
        to.appendChild(el); target = el;
      }
      copy(c, target);
    });
  };
  var plain = function (html) { return (new DOMParser().parseFromString(html || '', 'text/html').body.textContent || '').trim(); };
  var path = function (u) { try { return new URL(u, SITE).pathname.replace(/\/$/, ''); } catch (e) { return ''; } };
  var failed = function (box, link) { box.innerHTML = ''; var p = document.createElement('p'), a = document.createElement('a'); a.href = link || SITE; p.appendChild(document.createTextNode('This page has not been moved to the new site yet. ')); a.textContent = 'Read it on edgeuno.com'; p.appendChild(a); box.appendChild(p); };
  var day = function (iso) { try { return new Intl.DateTimeFormat(document.documentElement.lang || 'en', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso)); } catch (e) { return ''; } };
  [].forEach.call(document.querySelectorAll('.live'), function (box) {
    var rest = box.dataset.rest, slug = box.dataset.slug, link = box.dataset.link, generic = box.dataset.fromHash;
    if (generic) { var m = /^#(posts|news|success_story)\/([a-z0-9-]+)$/.exec(location.hash); if (!m) { failed(box, SITE + '/our-blog/'); return; } rest = m[1]; slug = m[2]; link = ''; }
    if (/\/country\//.test(link || '')) { // legal documents are filed per country on the live site
      fetch(API + 'country?slug=' + encodeURIComponent(slug) + '&_fields=id').then(function (r) { return r.json(); }).then(function (terms) {
        if (!terms.length) throw 0; return fetch(API + 'legal_resource?per_page=100&country=' + terms[0].id + '&_fields=title,link');
      }).then(function (r) { return r.json(); }).then(function (docs) {
        if (!docs.length) throw 0; box.innerHTML = ''; var ul = document.createElement('ul');
        docs.forEach(function (d) { var li = document.createElement('li'), a = document.createElement('a'), h = abs(d.link); if (!h) return; a.href = h; a.rel = 'noopener'; a.textContent = plain(d.title.rendered).replace(/-/g, ' '); li.appendChild(a); ul.appendChild(li); });
        box.appendChild(ul);
      }).catch(function () { failed(box, link); });
      return;
    }
    var bases = rest.split(','), i = 0;
    var next = function () {
      if (i >= bases.length) { failed(box, link); return; }
      fetch(API + bases[i++] + '?slug=' + encodeURIComponent(slug) + '&_fields=title,date,link,content').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (list) {
        if (!list.length) { next(); return; }
        var item = list.filter(function (x) { return link && path(x.link) === path(link); })[0] || (link && bases.length > 1 && i < bases.length ? null : list[0]);
        if (!item) { next(); return; }
        var doc = new DOMParser().parseFromString(item.content.rendered || '', 'text/html'), out = document.createElement('div');
        copy(doc.body, out);
        [].forEach.call(out.querySelectorAll('p,h2,h3,h4,li,figure,blockquote,ul,ol'), function (e) { if (!e.textContent.trim() && !e.querySelector('img')) e.remove(); });
        if (!out.textContent.trim()) { failed(box, item.link || link); return; }
        box.innerHTML = '';
        if (generic) { var t = plain(item.title.rendered), h1 = document.querySelector('.page-hero h1'); if (h1) h1.textContent = t; document.title = t + ' | EdgeUno'; var d = document.createElement('p'); d.className = 'mono live-date'; d.textContent = day(item.date); box.appendChild(d); }
        while (out.firstChild) box.appendChild(out.firstChild);
      }).catch(next);
    };
    next();
  });
  [].forEach.call(document.querySelectorAll('.live-list'), function (box) {
    var rest = box.dataset.rest;
    fetch(API + rest + '?per_page=100&_fields=slug,title,date').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (list) {
      box.innerHTML = '';
      list.forEach(function (x) {
        var a = document.createElement('a'), s = document.createElement('span'), b = document.createElement('b'), w = document.createElement('span'), v = document.createElement('span');
        a.className = 'row row-2'; a.href = 'article.html#' + rest + '/' + x.slug; b.textContent = plain(x.title.rendered); w.className = 'where'; w.textContent = day(x.date);
        v.className = 'arrow-link'; v.textContent = box.dataset.verb; s.appendChild(b); s.appendChild(w); a.appendChild(s); a.appendChild(v); box.appendChild(a);
      });
    }).catch(function () { failed(box, SITE + (rest === 'news' ? '/news' : '/our-blog/')); });
  });
  window.addEventListener('hashchange', function () { if (document.querySelector('.live[data-from-hash]')) location.reload(); });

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
