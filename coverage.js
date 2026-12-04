(() => {
  const field = document.getElementById('coverage-query');
  const product = document.getElementById('coverage-product');
  const capacity = document.getElementById('coverage-capacity');
  const count = document.getElementById('coverage-count');
  const empty = document.getElementById('coverage-empty');
  const countries = Array.from(document.querySelectorAll('#dir .country'));
  const start = new URLSearchParams(window.location.search);

  function normalize(text) {
    return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }

  const languageLinks = Array.from(document.querySelectorAll('.lang-opt, .foot-langs a[lang]'));
  const portRequest = document.getElementById('dir').dataset.portRequest;
  const groups = countries.map(country => ({
    country,
    count: country.querySelector('h3 small'),
    sites: Array.from(country.querySelectorAll('.site-row'), row => ({
      row,
      index: normalize(row.dataset.s + ' ' + row.querySelector('.addr').textContent),
      link: row.querySelector('.coverage-inquiry'),
      action: row.querySelector('.coverage-action'),
      originalAction: row.querySelector('.coverage-action').textContent,
      originalLabel: row.querySelector('.coverage-inquiry').getAttribute('aria-label'),
      url: new URL(row.querySelector('.coverage-inquiry').href)
    }))
  }));

  function siteCount(total) {
    return total === 1 ? count.dataset.one : count.dataset.many.replace('{n}', total);
  }

  function setOptional(params, key, value) {
    if (value) params.set(key, value);
    else params.delete(key);
  }

  function applyProduct(url) {
    setOptional(url.searchParams, 'product', product.value);
    setOptional(url.searchParams, 'capacity', product.value === 'ip-transit' ? capacity.value : '');
    return url.pathname.split('/').pop() + url.search;
  }

  function update(updateUrl) {
    const terms = normalize(field.value).split(' ').filter(Boolean);
    const showSpeed = product.value === 'ip-transit';
    capacity.closest('label').hidden = !showSpeed;
    let total = 0;
    for (const group of groups) {
      let matches = 0;
      for (const site of group.sites) {
        const match = terms.every(term => site.index.includes(term));
        site.row.hidden = !match;
        if (match) matches++;
        site.link.href = applyProduct(site.url);
        const portLabel = showSpeed && capacity.value
          ? portRequest.replace('{capacity}', capacity.value).replace('{site}', site.url.searchParams.get('site'))
          : '';
        site.action.textContent = portLabel || site.originalAction;
        site.link.setAttribute('aria-label', portLabel || site.originalLabel);
      }
      group.country.hidden = !matches;
      group.count.textContent = siteCount(matches);
      total += matches;
    }
    count.textContent = siteCount(total);
    empty.hidden = total !== 0;
    const inquiry = new URL('contact.html', location.href);
    setOptional(inquiry.searchParams, 'location', field.value.trim());
    empty.querySelector('a').href = applyProduct(inquiry);
    const url = new URL(location.href);
    url.searchParams.delete('market');
    url.searchParams.delete('site');
    setOptional(url.searchParams, 'q', field.value.trim());
    setOptional(url.searchParams, 'product', product.value);
    setOptional(url.searchParams, 'capacity', showSpeed ? capacity.value : '');
    if (updateUrl) history.replaceState(null, '', url);
    for (const link of languageLinks) {
      const target = new URL(link.href);
      if (target.pathname.endsWith('/locations.html')) {
        target.search = url.search;
        link.href = target.href;
      }
    }
  }

  field.value = start.get('q') || start.get('site') || start.get('market') || '';
  product.value = start.get('product') || '';
  capacity.value = start.get('capacity') || '';
  if (product.selectedIndex < 0) product.selectedIndex = 0;
  if (capacity.selectedIndex < 0) capacity.selectedIndex = 0;
  field.addEventListener('input', () => update(true));
  product.addEventListener('change', () => update(true));
  capacity.addEventListener('change', () => update(true));
  document.getElementById('coverage-reset').addEventListener('click', () => {
    field.value = '';
    update(true);
    field.focus();
  });
  update(false);
  document.querySelector('.coverage-controls').hidden = false;
})();
