/* Quotes use the EdgeUno receiver when available, with an explicit email alternative. */
(function () {
  'use strict';
  const form = document.getElementById('project-request');
  if (!form) return;

  const api = 'https://edgeuno.com/wp-json/edgeuno-quotes/v1/';
  const fields = form.elements;
  const submit = form.querySelector('[type="submit"]');
  const alternate = document.getElementById('email-alternative');
  const status = document.getElementById('quote-alert');
  const delivery = document.getElementById('delivery-mode');
  const copyResult = document.getElementById('copy-result');
  const summary = document.getElementById('quote-brief');
  const receipt = document.getElementById('quote-receipt');
  const heading = document.getElementById('contact-title');
  const quoteTitle = heading.textContent;
  const query = new URLSearchParams(location.search);
  const language = document.documentElement.lang.replace('es-419', 'es');
  const allSites = Array.from(fields.site.options);
  const allSpeeds = Array.from(fields.capacity.options);
  const allCommits = Array.from(fields.commit.options);
  const ranges = {
    'ip-transit': ['1G', '10G', '100G', '400G'],
    wave: ['10G', '100G', '400G'],
    ethernet: ['100M', '1G', '10G', '100G'],
    'cloud-connect': ['1G', '5G', '10G', '25G', '50G']
  };
  const extraFields = ['start', 'units', 'power', 'workload'];
  const projectFields = ['product', 'market', 'site', 'capacity', 'commit', ...extraFields];
  const personalFields = ['firstName', 'lastName', 'company', 'email', 'phone'];
  const requestedLocation = (query.get('location') || '').trim().slice(0, 100);
  const canSend = typeof fetch === 'function' && typeof AbortController === 'function' &&
    !!window.crypto && typeof window.crypto.randomUUID === 'function';
  let online = false;
  let busy = false;
  let completed = false;
  let lastAttempt;

  function valueOf(name) {
    const field = fields.namedItem(name);
    return field && !field.disabled ? field.value.trim() : '';
  }

  function selectedLine(name) {
    const field = fields.namedItem(name);
    const value = valueOf(name);
    if (!value) return '';
    const label = field.closest('label').querySelector('span').textContent;
    return label + ': ' + (field.tagName === 'SELECT' ? field.selectedOptions[0].text : value);
  }

  function details(names) {
    return names.map(selectedLine).filter(Boolean).join('\n');
  }

  function brief() {
    const lines = [details(projectFields)];
    if (requestedLocation && fields.topic.value === 'sales') lines.push(form.dataset.locationLabel + ': ' + requestedLocation);
    return lines.filter(Boolean).join('\n');
  }

  function pick(field, candidate) {
    if (!candidate) return;
    const normalized = candidate.trim().toLowerCase();
    const option = Array.from(field.options).find(item =>
      item.value.toLowerCase() === normalized || item.text.trim().toLowerCase() === normalized);
    if (option) field.value = option.value;
  }

  function filterOptions(field, originals, isAllowed) {
    const previous = field.value;
    field.replaceChildren(...originals.filter(option => !option.value || isAllowed(option)));
    if (Array.from(field.options).some(option => option.value === previous)) field.value = previous;
    else field.selectedIndex = 0;
  }

  function megabits(speed) {
    return parseInt(speed, 10) * (speed.endsWith('G') ? 1000 : 1);
  }

  function updateOptions() {
    const sales = fields.topic.value === 'sales';
    heading.textContent = sales ? quoteTitle : heading.dataset.contactTitle;
    document.getElementById('quote-topic-field').hidden = sales;
    document.getElementById('other-topic').hidden = !sales;
    form.querySelectorAll('[data-sales]').forEach(element => {
      element.hidden = !sales;
      element.querySelectorAll('select').forEach(select => { select.disabled = !sales; });
    });
    form.querySelectorAll('[data-products]').forEach(label => {
      const visible = sales && label.dataset.products.split(' ').includes(fields.product.value);
      label.hidden = !visible;
      label.querySelector('select').disabled = !visible;
    });
    filterOptions(fields.site, allSites, option => !fields.market.value || option.dataset.market === fields.market.value);
    const showSite = sales && !!fields.market.value && fields.site.options.length > 1;
    document.getElementById('quote-site-field').hidden = !showSite;
    fields.site.disabled = !showSite;
    const speeds = ranges[fields.product.value] || [];
    filterOptions(fields.capacity, allSpeeds, option => speeds.includes(option.value));
    filterOptions(fields.commit, allCommits, option => !fields.capacity.value || megabits(option.value) <= megabits(fields.capacity.value));
    const region = document.getElementById('specified-location');
    region.textContent = requestedLocation ? form.dataset.locationLabel + ': ' + requestedLocation : '';
    region.hidden = !requestedLocation || !sales;
  }

  function render() {
    const direct = online && fields.topic.value === 'sales';
    delivery.textContent = direct ? delivery.dataset.direct : delivery.dataset.email;
    submit.textContent = busy ? form.dataset.busy : direct ? form.dataset.send : form.dataset.draft;
    alternate.hidden = !direct;
    const text = brief();
    summary.textContent = text || form.dataset.noBrief;
    document.getElementById('brief-preview').hidden = !text;
    copyResult.textContent = '';
  }

  function announce(message, focus) {
    status.textContent = message;
    status.hidden = !message;
    if (message && focus) status.focus();
  }

  pick(fields.topic, query.get('topic'));
  const aliases = { 'cloud-vps': 'cloud', 'data-centers': 'colocation', 'ddos': 'ddos-mitigation', 'epl': 'ethernet' };
  const product = (query.get('product') || query.get('service') || '').toLowerCase();
  pick(fields.product, Object.hasOwn(aliases, product) ? aliases[product] : product);
  const marketAliases = { brasil: 'Brazil', us: 'USA', uk: 'United Kingdom', turkey: 'Türkiye' };
  const market = (query.get('market') || query.get('country') || '').toLowerCase();
  pick(fields.market, Object.hasOwn(marketAliases, market) ? marketAliases[market] : market);
  const initialSite = allSites.find(option => option.value && option.value.toUpperCase() === (query.get('site') || '').toUpperCase());
  if (initialSite && !fields.market.value) fields.market.value = initialSite.dataset.market;
  updateOptions();
  pick(fields.site, query.get('site'));
  pick(fields.capacity, query.get('capacity'));
  updateOptions();
  pick(fields.commit, query.get('commit'));
  if (valueOf('capacity') || valueOf('commit')) document.getElementById('quote-options').open = true;
  render();
  form.hidden = false;
  form.addEventListener('change', function (event) {
    if (event.target === fields.site && fields.site.value && !fields.market.value) {
      fields.market.value = fields.site.selectedOptions[0].dataset.market;
    }
    if (event.target.tagName === 'SELECT') updateOptions();
    render();
    if (!busy) announce('', false);
  });

  document.getElementById('copy-brief').addEventListener('click', async function () {
    try {
      await navigator.clipboard.writeText(brief());
      copyResult.textContent = form.dataset.copied;
    } catch {
      summary.focus();
      const range = document.createRange();
      range.selectNodeContents(summary);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copyResult.textContent = form.dataset.manual;
    }
  });

  function openDraft() {
    if (busy || completed || !form.reportValidity()) return;
    const topic = fields.topic.value;
    const address = topic === 'support' ? 'support' : topic === 'media' ? 'marketing' : 'sales';
    const subject = [fields.topic.selectedOptions[0].text, valueOf('product') && fields.product.selectedOptions[0].text, valueOf('site')].filter(Boolean).join(' / ');
    const message = [brief(), details(personalFields), form.dataset.languageLabel + ': ' + form.dataset.language].filter(Boolean).join('\n\n');
    announce(form.dataset.emailOpened, false);
    // Assemble the address only after the buyer explicitly chooses an email draft.
    window.location.assign('mailto:' + address + '@edgeuno.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(message));
  }

  async function request(path, options, timeout) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(api + path, { credentials: 'omit', cache: 'no-store', redirect: 'error', ...options, signal: controller.signal });
      const result = response.ok ? await response.json() : null;
      return { response, result };
    } finally {
      window.clearTimeout(timer);
    }
  }

  if (canSend) request('status', {method: 'GET'}, 4000).then(({response, result}) => {
    online = response.ok && result && result.version === 1 && result.accepting === true;
    render();
  }).catch(() => { /* The published contact form and email draft remain available. */ });

  alternate.addEventListener('click', openDraft);
  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (busy || completed || !form.reportValidity()) return;
    if (!online || fields.topic.value !== 'sales') { openDraft(); return; }

    const payload = {topic: 'sales', language, location: requestedLocation, details: details(extraFields), consent: fields.consent.checked, websiteTrap: ''};
    [...personalFields, 'product', 'market', 'site', 'capacity', 'commit'].forEach(name => { payload[name] = valueOf(name); });
    const signature = JSON.stringify(payload);
    if (!lastAttempt || lastAttempt.signature !== signature) lastAttempt = {signature, id: window.crypto.randomUUID()};
    payload.requestId = lastAttempt.id;
    busy = true;
    announce('', false);
    const controls = Array.from(form.elements).filter(field => !field.disabled);
    controls.forEach(field => { field.disabled = true; });
    form.setAttribute('aria-busy', 'true');
    submit.textContent = form.dataset.busy;
    try {
      const {response, result} = await request('requests', {method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload)}, 20000);
      if ([200,201].includes(response.status) && result && result.received === true && /^E1Q-[A-F0-9]{16}$/.test(result.reference)) {
        completed = true;
        lastAttempt = null;
        document.getElementById('quote-reference').textContent = result.reference;
        form.hidden = true;
        receipt.hidden = false;
        receipt.focus();
      } else {
        announce(response.status === 429 ? form.dataset.limited : response.status === 422 ? form.dataset.invalid : form.dataset.failed, true);
      }
    } catch {
      announce(form.dataset.failed, true);
    } finally {
      controls.forEach(field => { field.disabled = false; });
      form.removeAttribute('aria-busy');
      busy = false;
      render();
    }
  });
})();
