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

/* Welcome assistant: a scripted, four-question helper that hands the enquiry to sales by email.
   No AI and no third party. To post leads to a server later, set ENDPOINT to a URL that accepts JSON. */
(function () {
  var TO = 'sales@edgeuno.com', ENDPOINT = '';
  var lang = (document.documentElement.lang || 'en').toLowerCase().slice(0, 2);
  var T = {
    en: { open: 'Chat with us', title: 'EdgeUno', sub: 'Usually replies within one business day', close: 'Close',
      hi: 'Hi, welcome to EdgeUno. What are you looking for?', ctx: 'Hi, welcome to EdgeUno. I see you are looking at {x}. Is that what you need, or something else?', teaser: 'Need a hand? Tell us what you are building.',
      needs: ['Connectivity', 'Cloud or bare metal', 'GPU', 'DDoS protection', 'Just looking'],
      where: 'Got it. Which country or city do you need it in?', places: ['Brazil', 'Mexico', 'Colombia', 'Chile', 'Somewhere else'],
      wherePh: 'Country or city', self: 'Good to know: you can order this online today.', selfLink: 'See pricing',
      look: 'No problem. The network map and the location directory are a good place to start. I am here if you need anything.',
      ask: 'Want someone from our team to follow up? Leave your details and we will write back.',
      name: 'Your name', company: 'Company', email: 'Work email', note: 'Anything else we should know? (optional)',
      consent: 'We use these details only to answer your request.', privacy: 'Privacy policy', send: 'Send to sales', skip: 'No thanks',
      bad: 'Please add your name and a valid email.', sentMail: 'Your email app is opening with the message ready. Press send and it goes straight to our sales team.',
      sent: 'Thank you. Our sales team has your request and will write back.', fail: 'That did not go through. You can write to us at ', bye: 'All good. Enjoy the site.',
      subject: 'Website enquiry', f: ['Need', 'Where', 'Name', 'Company', 'Email', 'Note', 'Page', 'Language'] },
    es: { open: 'Hablar con nosotros', title: 'EdgeUno', sub: 'Solemos responder en un día hábil', close: 'Cerrar',
      hi: 'Hola, bienvenido a EdgeUno. ¿Qué estás buscando?', ctx: 'Hola, bienvenido a EdgeUno. Veo que estás mirando {x}. ¿Es lo que necesitas, o buscas otra cosa?', teaser: '¿Te ayudamos? Cuéntanos qué estás construyendo.',
      needs: ['Conectividad', 'Cloud o bare metal', 'GPU', 'Protección DDoS', 'Solo estoy mirando'],
      where: 'Entendido. ¿En qué país o ciudad lo necesitas?', places: ['Brasil', 'México', 'Colombia', 'Chile', 'Otro lugar'],
      wherePh: 'País o ciudad', self: 'Buena noticia: esto se puede pedir en línea hoy mismo.', selfLink: 'Ver precios',
      look: 'Perfecto. El mapa de la red y el directorio de ubicaciones son un buen punto de partida. Aquí estoy si necesitas algo.',
      ask: '¿Quieres que alguien del equipo te contacte? Déjanos tus datos y te escribimos.',
      name: 'Tu nombre', company: 'Empresa', email: 'Correo de trabajo', note: '¿Algo más que debamos saber? (opcional)',
      consent: 'Usamos estos datos solo para responder tu solicitud.', privacy: 'Política de privacidad', send: 'Enviar a ventas', skip: 'No, gracias',
      bad: 'Agrega tu nombre y un correo válido.', sentMail: 'Se abrirá tu correo con el mensaje listo. Pulsa enviar y llega directo a nuestro equipo de ventas.',
      sent: 'Gracias. Nuestro equipo de ventas recibió tu solicitud y te escribirá.', fail: 'No se pudo enviar. Puedes escribirnos a ', bye: 'Todo bien. Disfruta el sitio.',
      subject: 'Consulta desde el sitio web', f: ['Necesidad', 'Dónde', 'Nombre', 'Empresa', 'Correo', 'Nota', 'Página', 'Idioma'] },
    pt: { open: 'Fale com a gente', title: 'EdgeUno', sub: 'Costumamos responder em um dia útil', close: 'Fechar',
      hi: 'Olá, bem-vindo à EdgeUno. O que você procura?', ctx: 'Olá, bem-vindo à EdgeUno. Vi que você está olhando {x}. É isso que você precisa, ou procura outra coisa?', teaser: 'Precisa de ajuda? Conte o que você está construindo.',
      needs: ['Conectividade', 'Cloud ou bare metal', 'GPU', 'Proteção DDoS', 'Só estou olhando'],
      where: 'Entendi. Em qual país ou cidade você precisa?', places: ['Brasil', 'México', 'Colômbia', 'Chile', 'Outro lugar'],
      wherePh: 'País ou cidade', self: 'Boa notícia: dá para contratar isso online hoje mesmo.', selfLink: 'Ver preços',
      look: 'Sem problema. O mapa da rede e o diretório de localidades são um bom começo. Estou aqui se precisar.',
      ask: 'Quer que alguém do time entre em contato? Deixe seus dados e a gente escreve.',
      name: 'Seu nome', company: 'Empresa', email: 'E-mail corporativo', note: 'Algo mais que devemos saber? (opcional)',
      consent: 'Usamos esses dados apenas para responder ao seu pedido.', privacy: 'Política de privacidade', send: 'Enviar para vendas', skip: 'Não, obrigado',
      bad: 'Informe seu nome e um e-mail válido.', sentMail: 'Seu e-mail vai abrir com a mensagem pronta. Clique em enviar e ela chega direto ao nosso time de vendas.',
      sent: 'Obrigado. Nosso time de vendas recebeu seu pedido e vai responder.', fail: 'Não foi possível enviar. Escreva para ', bye: 'Tudo certo. Aproveite o site.',
      subject: 'Contato pelo site', f: ['Necessidade', 'Onde', 'Nome', 'Empresa', 'E-mail', 'Observação', 'Página', 'Idioma'] },
    zh: { open: '在线咨询', title: 'EdgeUno', sub: '通常在一个工作日内回复', close: '关闭',
      hi: '您好，欢迎访问 EdgeUno。请问您需要什么？', ctx: '您好，欢迎访问 EdgeUno。看到您正在了解 {x}。这是您需要的，还是想找别的？', teaser: '需要帮忙吗？告诉我们您的业务需求。',
      needs: ['网络连接', '云服务器或裸金属', 'GPU', 'DDoS 防护', '随便看看'],
      where: '好的。您需要在哪个国家或城市部署？', places: ['巴西', '墨西哥', '哥伦比亚', '智利', '其他地区'],
      wherePh: '国家或城市', self: '提示：这项服务现在就可以在线下单。', selfLink: '查看价格',
      look: '没问题。可以先看看网络地图和节点目录，有需要随时找我。',
      ask: '需要我们的团队与您联系吗？留下联系方式，我们会回复您。',
      name: '姓名', company: '公司', email: '工作邮箱', note: '还有其他需要说明的吗？（选填）',
      consent: '这些信息仅用于回复您的咨询。', privacy: '隐私政策', send: '发送给销售团队', skip: '暂时不用',
      bad: '请填写姓名和有效的邮箱。', sentMail: '即将打开您的邮件客户端，内容已填好，点击发送即可直达我们的销售团队。',
      sent: '谢谢。销售团队已收到您的咨询，会尽快回复。', fail: '发送失败。您可以直接写信至 ', bye: '好的，祝您浏览愉快。',
      subject: '网站咨询', f: ['需求', '地区', '姓名', '公司', '邮箱', '备注', '页面', '语言'] }
  }, t = T[lang] || T.en;
  var SELF = [1, 2];                       // needs that can be ordered online
  var me = document.querySelector('script[src$="app.js"]'), base = me ? me.getAttribute('src').replace(/app\.js$/, '') : '';
  var get = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
  var set = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };
  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var state = { need: '', where: '' }, started = false;

  var launch = el('button', 'chat-launch'); launch.type = 'button'; launch.setAttribute('aria-label', t.open); launch.setAttribute('aria-expanded', 'false');
  launch.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H11l-4.6 3.7a.6.6 0 0 1-1-.5V16A2.5 2.5 0 0 1 4 13.5Z"/></svg>';
  var teaser = el('button', 'chat-teaser', t.teaser); teaser.type = 'button'; teaser.hidden = true;
  var panel = el('div', 'chat-panel'); panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', t.open);
  var head = el('div', 'chat-head'), hd = el('div'); hd.appendChild(el('strong', '', t.title)); hd.appendChild(el('span', '', t.sub));
  var x = el('button', 'chat-x', '×'); x.type = 'button'; x.setAttribute('aria-label', t.close); head.appendChild(hd); head.appendChild(x);
  var log = el('div', 'chat-log'); log.setAttribute('aria-live', 'polite'); var foot = el('div', 'chat-foot');
  panel.appendChild(head); panel.appendChild(log); panel.appendChild(foot);
  document.body.appendChild(panel); document.body.appendChild(teaser); document.body.appendChild(launch);

  var say = function (text, who) { var m = el('div', 'chat-msg ' + (who || 'bot'), text); log.appendChild(m); log.scrollTop = log.scrollHeight; return m; };
  var chips = function (list, pick) { foot.textContent = ''; var w = el('div', 'chat-chips');
    list.forEach(function (label, i) { var b = el('button', 'chat-chip', label); b.type = 'button'; b.onclick = function () { pick(label, i); }; w.appendChild(b); }); foot.appendChild(w); };
  var field = function (ph, type, auto) { var i = el(type === 'area' ? 'textarea' : 'input', 'chat-in'); if (type !== 'area') i.type = type || 'text'; else i.rows = 2;
    i.placeholder = ph; i.setAttribute('aria-label', ph); if (auto) i.autocomplete = auto; return i; };

  var PRODUCT = /\/(ip-transit|wave|ethernet|cloud-connect|cloud|vpc|bare-metal|gpu|inference-exchange|white-label|ddos-mitigation|backup|low-latency|anti-ddos|enter-latam|data-residency|ai-connectivity|gaming|edgegpt|pricing)\.html$/.test(location.pathname);
  var topic = (document.title || '').split('|')[0].trim();
  var askNeed = function () { say(PRODUCT && topic ? t.ctx.replace('{x}', topic) : t.hi); chips(t.needs, function (label, i) { state.need = label; say(label, 'me');
    if (i === 4) { say(t.look); return askContact(); }
    if (SELF.indexOf(i) > -1) { var m = say(t.self + ' '); var a = el('a', '', t.selfLink + ' →'); a.href = base + (lang === 'en' ? '' : { es: 'es/', pt: 'pt-br/', zh: 'zh/' }[lang]) + 'pricing.html'; m.appendChild(a); }
    askWhere(); }); };
  var askWhere = function () { say(t.where); chips(t.places, function (label, i) {
    if (i < 4) { state.where = label; say(label, 'me'); return askContact(); }
    foot.textContent = ''; var f = el('form', 'chat-form'), inp = field(t.wherePh), go = el('button', 'chat-send', '→'); go.type = 'submit';
    f.appendChild(inp); f.appendChild(go); f.className = 'chat-form row'; foot.appendChild(f); inp.focus();
    f.onsubmit = function (e) { e.preventDefault(); var v = inp.value.trim(); if (!v) return; state.where = v; say(v, 'me'); askContact(); }; }); };
  var askContact = function () { say(t.ask); foot.textContent = '';
    var f = el('form', 'chat-form'), n = field(t.name, 'text', 'name'), c = field(t.company, 'text', 'organization'), m = field(t.email, 'email', 'email'), o = field(t.note, 'area');
    var err = el('p', 'chat-err'); err.hidden = true; f.oninput = function () { err.hidden = true; }; var fine = el('p', 'chat-fine', t.consent + ' '); var pl = el('a', '', t.privacy); pl.href = base + 'legal-privacy-policy.html'; fine.appendChild(pl);
    var row = el('div', 'chat-actions'), go = el('button', 'chat-send', t.send), no = el('button', 'chat-skip', t.skip); go.type = 'submit'; no.type = 'button';
    row.appendChild(go); row.appendChild(no); [n, c, m, o, err, fine, row].forEach(function (e) { f.appendChild(e); }); foot.appendChild(f); log.scrollTop = log.scrollHeight;
    no.onclick = function () { foot.textContent = ''; say(t.bye); set('e1-chat', 'done'); };
    f.onsubmit = function (e) { e.preventDefault();
      if (!n.value.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m.value.trim())) { err.textContent = t.bad; err.hidden = false; return; }
      var vals = [state.need, state.where, n.value.trim(), c.value.trim(), m.value.trim(), o.value.trim(), location.pathname, lang];
      var lines = t.f.map(function (k, i) { return vals[i] ? k + ': ' + vals[i] : ''; }).filter(Boolean).join('\n');
      foot.textContent = ''; set('e1-chat', 'done');
      if (ENDPOINT) { fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ need: vals[0], where: vals[1], name: vals[2], company: vals[3], email: vals[4], note: vals[5], page: vals[6], lang: lang }) })
        .then(function (r) { if (!r.ok) throw 0; say(t.sent); }).catch(function () { var p = say(t.fail); var a = el('a', '', TO); a.href = 'mailto:' + TO; p.appendChild(a); }); return; }
      say(t.sentMail);
      window.location.href = 'mailto:' + TO + '?subject=' + encodeURIComponent(t.subject + ': ' + (state.need || '') + (vals[3] ? ' (' + vals[3] + ')' : '')) + '&body=' + encodeURIComponent(lines);
    }; };

  var sget = function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } };
  var sset = function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} };
  var open = function () { teaser.hidden = true; panel.hidden = false; launch.setAttribute('aria-expanded', 'true'); launch.classList.add('on'); set('e1-chat-seen', '1');
    if (!started) { started = true; askNeed(); } };
  var close = function () { panel.hidden = true; launch.setAttribute('aria-expanded', 'false'); launch.classList.remove('on'); sset('e1-chat-closed', '1'); };
  launch.onclick = function () { panel.hidden ? open() : close(); };
  teaser.onclick = open; x.onclick = close;
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) close(); });

  // Proactive: the assistant opens by itself shortly after the page loads and asks the first question.
  // Once the visitor closes it, it stays closed for the rest of that visit; after a lead is sent it does not reopen.
  if (!sget('e1-chat-closed') && get('e1-chat') !== 'done') setTimeout(function () { if (panel.hidden) open(); }, 1500);
})();

/* Footer base: last update and version in place of the sign-off, plus the legal links. Keeps pages published earlier in line. */
(function () {
  var B = {"v":"0.38","iso":"2026-12-04T13:06:09.322Z","time":"08:06","date":{"en":"4 Dec 2026","es":"4 dic 2026","pt":"4 de dez. de 2026","zh":"2026年12月4日"}}, F = {"en":["Updated","Version","Legal","Privacy","Terms","Cookies"],"es":["Actualizado","Versión","Legal","Privacidad","Términos","Cookies"],"pt":["Atualizado","Versão","Legal","Privacidade","Termos","Cookies"],"zh":["更新于","版本","法律","隐私","条款","Cookie"]}, G = ["legal-privacy-policy.html","legal-terms-and-conditions.html","legal-cookie-policy.html"], lang = (document.documentElement.lang || 'en').toLowerCase().slice(0, 2);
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