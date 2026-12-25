/* Filters, page numbers and search. The site can be read without this file, apart from search. */
(function () {
  'use strict';
  const low = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const quick = document.querySelector('form.find');
  if (quick) quick.addEventListener('submit', e => { e.preventDefault(); location.href = 'search.html?q=' + encodeURIComponent(quick.elements.q.value); });
  document.querySelectorAll('form[data-list]').forEach(form => {
    const items = [...document.querySelectorAll('#' + form.dataset.list + ' [data-item]')], out = document.getElementById(form.dataset.list + '-count'), more = document.getElementById(form.dataset.list + '-more');
    let max = 50;
    const run = () => {
      let n = 0;
      items.forEach(el => {
        const ok = [...form.elements].every(c => {
          if (!c.name || !c.value) return true;
          const v = el.dataset[c.name] || '';
          if (c.name === 'text') return low(c.value).split(/\s+/).every(w => low(v).includes(w));
          if (c.name === 'from') return (el.dataset.year || '') && +el.dataset.year >= +c.value;
          if (c.name === 'to') return (el.dataset.year || '') && +el.dataset.year <= +c.value;
          return v.split('|').includes(c.value);
        });
        if (ok) n++;
        el.hidden = !ok || n > max;
      });
      out.textContent = n === 1 ? '1 result' : n + ' results';
      more.hidden = n <= max;
    };
    form.addEventListener('input', () => { max = 50; run(); });
    form.addEventListener('submit', e => e.preventDefault());
    form.addEventListener('reset', () => setTimeout(() => { max = 50; run(); }));
    more.addEventListener('click', () => { max += 50; run(); });
    const p = new URLSearchParams(location.search);
    [...form.elements].forEach(c => { if (c.name && p.get(c.name)) c.value = p.get(c.name); });
    run();
  });

  const box = document.getElementById('results');
  if (!box || !window.NEXUS_INDEX) return;
  const form = document.getElementById('search'), count = document.getElementById('results-count');
  const p = new URLSearchParams(location.search);
  ['q', 'type', 'country'].forEach(k => { if (p.get(k)) form.elements[k].value = p.get(k); });
  function run() {
    const words = low(form.elements.q.value).split(/\s+/).filter(Boolean), type = form.elements.type.value, country = form.elements.country.value;
    box.textContent = '';
    if (!words.length && !type && !country) { count.textContent = 'Enter a word, or choose a type or country.'; return; }
    const hits = window.NEXUS_INDEX.map(x => {
      if ((type && x.k !== type) || (country && !x.c.includes(country))) return null;
      const h = low(x.h), s = low(x.s); let score = 0;
      for (const w of words) { if (h.includes(w)) score += 3; else if (s.includes(w)) score += 1; else return null; }
      return { x, score };
    }).filter(Boolean).sort((a, b) => b.score - a.score);
    count.textContent = (hits.length === 1 ? '1 result' : hits.length + ' results') + (hits.length > 100 ? '. The first 100 are shown.' : '');
    hits.slice(0, 100).forEach(({ x }) => {
      const d = document.createElement('div'), h = document.createElement('h2'), a = document.createElement('a'), t = document.createElement('p'), s = document.createElement('p');
      d.className = 'item'; a.href = x.u; a.textContent = x.h; h.append(a);
      [x.k, x.l].filter(Boolean).forEach(v => { const g = document.createElement('span'); g.className = 'tag'; g.textContent = v; t.append(g); });
      s.textContent = x.s.length > 260 ? x.s.slice(0, 260) + '…' : x.s; d.append(h, t, s); box.append(d);
    });
  }
  form.addEventListener('input', run);
  form.addEventListener('submit', e => { e.preventDefault(); run(); });
  run();
})();
