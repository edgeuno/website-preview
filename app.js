// Shared navigation, editorial content and buyer actions.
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
  document.documentElement.classList.add('js-nav');
  var header = document.querySelector('.site-header');
  var burger = header && header.querySelector('.burger');
  var pinnedMenu = null;

  function closeMenus() {
    if (!header) return;
    header.querySelectorAll('.nav-item.open').forEach(function (item) {
      item.classList.remove('open');
      item.querySelector('button.nav-top').setAttribute('aria-expanded', 'false');
    });
    pinnedMenu = null;
  }
  function showMenu(item) {
    closeMenus();
    item.classList.add('open');
    item.querySelector('button.nav-top').setAttribute('aria-expanded', 'true');
  }
  function setMobileMenu(open) {
    closeMenus();
    body.classList.toggle('nav-open', open);
    burger.setAttribute('aria-expanded', String(open));
    if (open) {
      root.style.setProperty('--navtop', header.getBoundingClientRect().bottom + 'px');
      header.querySelector('.nav-top').focus();
    }
  }
  if (burger) {
    burger.addEventListener('click', function () {
      setMobileMenu(!body.classList.contains('nav-open'));
    });
    window.addEventListener('resize', function () {
      if (!body.classList.contains('nav-open')) return;
      if (!burger.getClientRects().length) setMobileMenu(false);
      else root.style.setProperty('--navtop', header.getBoundingClientRect().bottom + 'px');
    });
  }
  if (header) {
    header.querySelectorAll('button.nav-top').forEach(function (button) {
      var item = button.parentElement;
      button.addEventListener('click', function () {
        if (pinnedMenu === item) closeMenus();
        else { showMenu(item); pinnedMenu = item; }
      });
      item.addEventListener('pointerenter', function (event) {
        if (event.pointerType === 'mouse' && !burger.getClientRects().length && !item.classList.contains('open')) showMenu(item);
      });
      item.addEventListener('pointerleave', function () {
        if (item.classList.contains('open') && item !== pinnedMenu && !item.contains(document.activeElement)) closeMenus();
      });
      item.addEventListener('focusout', function (event) {
        if (item.classList.contains('open') && !item.contains(event.relatedTarget)) closeMenus();
      });
    });
    document.addEventListener('click', function (event) {
      if (!event.target.closest('.nav-item')) closeMenus();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      var item = header.querySelector('.nav-item.open');
      if (item) { closeMenus(); item.querySelector('button.nav-top').focus(); }
      else if (body.classList.contains('nav-open')) { setMobileMenu(false); burger.focus(); }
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

})();

/* On-demand buyer shortcuts. All inquiries use the site's contact flow. */
(function () {
  var page = location.pathname.split('/').pop();
  if (page === 'contact.html') return;
  var language = document.documentElement.lang.toLowerCase().slice(0, 2);
  var copy = {
    en: ['How can we help?', 'Close', 'Choose what you need', 'Find a facility', 'Compare cloud pricing', 'Request a quote', 'Customer support'],
    es: ['¿Cómo podemos ayudarte?', 'Cerrar', 'Elige lo que necesitas', 'Buscar una ubicación', 'Comparar precios de nube', 'Solicitar cotización', 'Soporte al cliente'],
    pt: ['Como podemos ajudar?', 'Fechar', 'Escolha o que você precisa', 'Buscar uma localidade', 'Comparar preços de nuvem', 'Solicitar cotação', 'Suporte ao cliente'],
    zh: ['需要什么帮助？', '关闭', '请选择您需要的服务', '查找机房', '比较云服务价格', '获取报价', '客户支持']
  }[language];
  if (!copy || !document.querySelector('.site-header')) return;
  function element(tag, className, label) {
    var node = document.createElement(tag);
    node.className = className;
    if (label) node.textContent = label;
    return node;
  }
  var launcher = element('button', 'chat-launch');
  launcher.type = 'button';
  launcher.setAttribute('aria-label', copy[0]);
  launcher.setAttribute('aria-expanded', 'false');
  launcher.setAttribute('aria-controls', 'buyer-help');
  launcher.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H11l-4.6 3.7a.6.6 0 0 1-1-.5V16A2.5 2.5 0 0 1 4 13.5Z"/></svg>';
  var panel = element('div', 'chat-panel');
  panel.id = 'buyer-help';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-labelledby', 'buyer-help-title');
  var head = element('div', 'chat-head');
  var title = element('strong', '', copy[0]);
  title.id = 'buyer-help-title';
  var close = element('button', 'chat-x', '×');
  close.type = 'button';
  close.setAttribute('aria-label', copy[1]);
  head.append(title, close);
  var links = element('div', 'chat-chips');
  var actions = ['locations.html', 'pricing.html', 'contact.html', 'contact.html?topic=support'];
  actions.forEach(function (href, i) {
    var link = element('a', 'chat-chip', copy[3 + i]);
    link.href = href;
    links.appendChild(link);
  });
  var foot = element('div', 'chat-foot');
  foot.append(element('p', '', copy[2]), links);
  panel.append(head, foot);
  document.body.append(launcher, panel);
  function toggle(open) {
    panel.hidden = !open;
    launcher.classList.toggle('on', open);
    launcher.setAttribute('aria-expanded', String(open));
    if (open) links.firstElementChild.focus(); else launcher.focus();
  }
  launcher.addEventListener('click', function () { toggle(panel.hidden); });
  close.addEventListener('click', function () { toggle(false); });
  document.addEventListener('keydown', function (event) { if (event.key === 'Escape' && !panel.hidden) toggle(false); });
  document.addEventListener('pointerdown', function (event) {
    if (!panel.hidden && !panel.contains(event.target) && !launcher.contains(event.target)) {
      panel.hidden = true;
      launcher.setAttribute('aria-expanded', 'false');
      launcher.classList.remove('on');
    }
  });
})();

/* Retain the selected service and market when moving between detail pages, coverage and sales. */
(function () {
  var products = ['ip-transit', 'wave', 'ethernet', 'cloud-connect', 'cloud', 'vpc', 'bare-metal', 'gpu',
    'inference-exchange', 'white-label', 'ddos-mitigation', 'backup', 'low-latency', 'anti-ddos',
    'enter-latam', 'data-residency', 'ai-connectivity', 'gaming', 'edgegpt', 'colocation'];
  var markets = { argentina: 'Argentina', bolivia: 'Bolivia', brazil: 'Brazil', chile: 'Chile',
    colombia: 'Colombia', ecuador: 'Ecuador', germany: 'Germany', mexico: 'Mexico', peru: 'Peru',
    'puerto-rico': 'Puerto Rico', turkey: 'Türkiye', 'united-kingdom': 'United Kingdom', usa: 'USA' };
  function pageName(url) { return url.pathname.split('/').pop().replace(/\.html$/, ''); }
  function productName(page) { return page === 'data-centers' ? 'colocation' : products.includes(page) ? page : ''; }
  var current = new URL(location.href);
  var page = pageName(current);
  var context = new URLSearchParams();
  ['product', 'site', 'market', 'capacity'].forEach(function (key) {
    var value = current.searchParams.get(key);
    if (value && value.length <= 100) context.set(key, value);
  });
  if (productName(page)) context.set('product', productName(page));
  if (markets[page]) context.set('market', markets[page]);
  var localeLinks = document.querySelectorAll('a.lang-opt, .foot-brand a[lang]');
  localeLinks.forEach(function (link) {
    var dest = new URL(link.href);
    if (dest.origin === current.origin && pageName(dest) === page) {
      current.searchParams.forEach(function (value, key) {
        if (['q', 'product', 'market', 'site', 'capacity', 'topic', 'location'].includes(key) && value.length <= 100) dest.searchParams.set(key, value);
      });
      link.href = dest.href;
    }
  });
  if (!context.toString()) return;
  document.querySelectorAll('main a[href], .header-cta a[href], .nav-link, #buyer-help a[href]').forEach(function (link) {
    var dest = new URL(link.href);
    var to = pageName(dest);
    if (dest.origin !== current.origin || dest.searchParams.get('topic') === 'support') return;
    if (to !== 'locations' && to !== 'contact' && !(markets[page] && productName(to))) return;
    context.forEach(function (value, key) {
      if (key === 'product' && productName(to)) return;
      if (!dest.searchParams.has(key)) dest.searchParams.set(key, value);
    });
    link.href = dest.href;
  });
})();

/* Footer base: last update and version in place of the sign-off, plus the legal links. Keeps pages published earlier in line. */
(function () {
  var B = {"v":"0.41","iso":"2026-12-04T13:34:28Z","time":"08:34","date":{"en":"4 Dec 2026","es":"4 dic 2026","pt":"4 de dez. de 2026","zh":"2026年12月4日"}}, F = {"en":["Updated","Version","Legal","Privacy","Terms","Cookies"],"es":["Actualizado","Versión","Legal","Privacidad","Términos","Cookies"],"pt":["Atualizado","Versão","Legal","Privacidade","Termos","Cookies"],"zh":["更新于","版本","法律","隐私","条款","Cookie"]}, G = ["legal-privacy-policy.html","legal-terms-and-conditions.html","legal-cookie-policy.html"], lang = (document.documentElement.lang || 'en').toLowerCase().slice(0, 2);
  var L = F[lang] || F.en, base = document.querySelector('.foot-base'); if (!base) return;
  var me = document.querySelector('script[src$="app.js"]'), root = me ? me.getAttribute('src').replace(/app\.js$/, '') : '';
  var old = base.querySelector('.signoff'), stamp = document.querySelector('.build-stamp');
  if (!stamp) { stamp = document.createElement('span'); stamp.className = 'build-stamp'; if (old) old.parentNode.parentNode.replaceChild(stamp, old.parentNode); else base.appendChild(stamp); }
  stamp.textContent = ''; var t = document.createElement('time'); t.dateTime = B.iso; t.textContent = (B.date[lang] || B.date.en) + ', ' + B.time + ' ET';
  stamp.appendChild(document.createTextNode(L[0] + ' ')); stamp.appendChild(t); stamp.appendChild(document.createTextNode(' · ' + L[1] + ' ' + B.v));
  if (!base.querySelector('.foot-legal') && base.firstElementChild) {
    var g = document.createElement('span'); g.className = 'foot-legal';
    [['legal.html', L[2]], [root + G[0], L[3]], [root + G[1], L[4]], [root + G[2], L[5]]].forEach(function (x) { g.appendChild(document.createTextNode('  ·  ')); var a = document.createElement('a'); a.href = x[0]; a.textContent = x[1]; g.appendChild(a); });
    base.firstElementChild.appendChild(g);
  }
})();
/* Footer: LinkedIn and X move from the bottom row into square buttons under the brand. */
(function () {
  var brand = document.querySelector('.foot-brand'), base = document.querySelector('.foot-base');
  if (!brand || !base || brand.querySelector('.foot-soc')) return;
  var ICON = {
    'linkedin.com': '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="3.6" cy="3.6" r="1.1" fill="currentColor"/><path d="M3.6 6.4v7M7 13.4V6.4M7 9.6c0-1.9 1.1-3.3 2.9-3.3 1.6 0 2.6 1 2.6 3v4.1" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    'x.com': '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.6 2.4h3.3l7.5 11.2h-3.3z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M13 2.4 8.9 7M7.1 9 3 13.6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>'
  };
  var list = document.createElement('ul'); list.className = 'foot-soc';
  Object.keys(ICON).forEach(function (host) {
    var a = base.querySelector('a[href*="//' + (host === 'x.com' ? '' : 'www.') + host + '/"]'); if (!a) return;
    var li = document.createElement('li'), btn = document.createElement('a');
    btn.href = a.href; btn.setAttribute('aria-label', a.textContent); btn.innerHTML = ICON[host];
    li.appendChild(btn); list.appendChild(li);
    if (a.previousSibling && a.previousSibling.nodeType === 3) a.previousSibling.remove();
    a.remove();
  });
  if (list.children.length) brand.insertBefore(list, brand.querySelector('.foot-langs'));
})();
