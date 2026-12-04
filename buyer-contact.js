/* Build the technical brief here. Contact details and submission stay on EdgeUno’s contact form. */
(function () {
  'use strict';
  const form = document.getElementById('project-request');
  if (!form) return;

  const fields = form.elements;
  const button = form.querySelector('button[type="submit"]');
  const manual = document.getElementById('manual-brief');
  const preview = document.getElementById('brief-preview');
  const summary = preview.querySelector('textarea');
  const copyResult = document.getElementById('copy-result');
  const emailLink = document.getElementById('email-brief');
  const support = document.getElementById('support-help');
  const destination = form.dataset.contactUrl;
  const query = new URLSearchParams(window.location.search);
  const marketAliases = { us: 'USA', usa: 'USA', 'united states': 'USA', 'united states of america': 'USA', uk: 'United Kingdom', turkey: 'Türkiye', brasil: 'Brazil' };
  const productAliases = { 'data-centers': 'colocation', 'ip transit': 'ip-transit', 'cloud-vps': 'cloud', 'ethernet-private-line': 'ethernet', 'epl': 'ethernet', 'ddos': 'ddos-mitigation' };

  function prefill(name, value, aliases) {
    if (!value) return;
    const field = fields.namedItem(name);
    if (field.tagName !== 'SELECT') {
      field.value = value.slice(0, 100);
      return;
    }
    const normalized = value.trim().toLowerCase();
    const canonical = aliases && Object.hasOwn(aliases, normalized) ? aliases[normalized] : normalized;
    const match = Array.from(field.options).find(option => option.value.toLowerCase() === canonical.toLowerCase() || option.text.toLowerCase() === normalized);
    if (match) field.value = match.value;
  }

  prefill('topic', query.get('topic'));
  prefill('product', query.get('product') || query.get('service'), productAliases);
  prefill('market', query.get('market') || query.get('country'), marketAliases);
  ['site', 'location', 'capacity', 'commit'].forEach(name => prefill(name, query.get(name)));

  function brief() {
    const lines = [];
    for (const field of fields) {
      if (!field.name || field.disabled || !field.value.trim()) continue;
      if (field.name === 'topic' && field.value === 'sales') continue;
      const label = field.closest('label').querySelector('span').textContent;
      const value = field.tagName === 'SELECT' ? field.selectedOptions[0].text : field.value.trim();
      lines.push(label + ': ' + value);
    }
    if (lines.length) lines.push(form.dataset.languageLabel + ': ' + form.dataset.language);
    return lines.join('\n');
  }

  function update() {
    const sales = fields.topic.value === 'sales';
    form.querySelectorAll('[data-sales-field]').forEach(label => {
      label.hidden = !sales;
      label.querySelector('input, select').disabled = !sales;
    });
    form.querySelectorAll('[data-product-fields]').forEach(label => {
      const visible = sales && label.dataset.productFields.split(' ').includes(fields.product.value);
      label.hidden = !visible;
      label.querySelector('input').disabled = !visible;
    });
    const text = brief();
    const to = fields.topic.value === 'support' ? 'support' : fields.topic.value === 'media' ? 'marketing' : 'sales';
    const subject = [fields.topic, fields.product, fields.site].filter(field => field.value && !field.disabled)
      .map(field => field.tagName === 'SELECT' ? field.selectedOptions[0].text : field.value.trim()).join(' / ');
    emailLink.href = 'mailto:' + to + '@edgeuno.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text);
    button.textContent = text ? form.dataset.briefAction : form.dataset.defaultAction;
    support.hidden = fields.topic.value !== 'support';
    summary.value = text;
    preview.hidden = !text;
    copyResult.textContent = '';
    manual.hidden = true;
  }

  form.hidden = false;
  form.addEventListener('input', update);
  form.addEventListener('change', update);
  update();

  function showManualCopy() {
    manual.hidden = false;
    preview.open = true;
    summary.focus();
    summary.select();
  }

  document.getElementById('copy-brief').addEventListener('click', async function () {
    try {
      await navigator.clipboard.writeText(brief());
      copyResult.textContent = copyResult.dataset.copied;
    } catch {
      showManualCopy();
    }
  });

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (button.disabled) return;
    const text = brief();
    if (!text) {
      window.location.assign(destination);
      return;
    }
    button.disabled = true;
    try {
      await navigator.clipboard.writeText(text);
      window.location.assign(destination);
    } catch {
      showManualCopy();
    } finally {
      button.disabled = false;
    }
  });
})();
