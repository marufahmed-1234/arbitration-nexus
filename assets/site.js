/* Page behaviour for The Arbitration Nexus. No outside code. The site can be read without this file, apart from search and comparison. */
(function () {
  'use strict';
  const up = document.body.dataset.up || '', $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const el = (tag, props, ...kids) => { const n = document.createElement(tag); Object.entries(props || {}).forEach(([k, v]) => { if (k === 'text') n.textContent = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (v !== null && v !== false) n.setAttribute(k, v === true ? '' : v); }); n.append(...kids.filter(k => k !== null && k !== undefined)); return n; };
  const loaded = {};
  const load = name => loaded[name] || (loaded[name] = new Promise((ok, no) => { const s = el('script', { src: up + document.body.dataset[name] }); s.onload = ok; s.onerror = no; document.head.append(s); }));
  const index = () => load('index').then(() => window.NEXUS_ENGINE || (window.NEXUS_ENGINE = window.NexusEngine.engine(window.NEXUS_INDEX.countries, window.NEXUS_INDEX.docs)));
  const records = () => load('records').then(() => window.NEXUS_RECORDS);
  const tracker = set => load('reforms').then(() => window.NEXUS_REFORMS[set]);
  const rowsOf = set => set ? tracker(set) : records();
  const MONTHS = 'January February March April May June July August September October November December'.split(' ');
  const day = d => { if (!d) return ''; const p = d.split('-'); return [p[2] && +p[2], p[1] && MONTHS[p[1] - 1], p[0]].filter(Boolean).join(' '); };
  const live = $('#live');
  const say = t => { if (live) { live.textContent = ''; setTimeout(() => { live.textContent = t; }, 30); } };

  /* ---------- the visitor's own list, kept only in this browser */
  const store = key => { let memory = []; return {
    get() { try { const v = JSON.parse(localStorage.getItem(key)); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : memory; } catch (e) { return memory; } },
    set(v) { memory = v; try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* storage is switched off: the list lasts until the page closes */ } paint(); },
    toggle(id) { const v = this.get(); this.set(v.includes(id) ? v.filter(x => x !== id) : v.concat(id)); }
  }; };
  const lists = { treaty: store('nexus-list'), reform: store('nexus-reforms') };
  const onReforms = !!$('[data-picks=reform],[data-store=reform],#compare[data-set=reforms]'), list = onReforms ? lists.reform : lists.treaty;
  function paint() {
    const v = list.get(), one = onReforms ? 'reform' : 'treaty', many = onReforms ? 'reforms' : 'treaties';
    $$('[data-pick]').forEach(b => { b.checked = v.includes(b.dataset.pick); });
    $$('[data-save]').forEach(b => { const on = v.includes(b.dataset.save); b.textContent = on ? 'Remove from my list' : 'Save to my list'; b.setAttribute('aria-pressed', on); });
    const t = $('#tray'); if (t) { t.hidden = !v.length; $('#tray-n').textContent = v.length === 1 ? '1 ' + one + ' on your list' : v.length + ' ' + many + ' on your list'; const c = $('#tray-go'); c.href = up + (onReforms ? 'reforms/compare.html?r=' : 'compare.html?t=') + v.slice(0, 4).join(','); c.textContent = v.length > 4 ? 'Compare the first 4' : 'Compare'; c.hidden = v.length < 2; }
  }
  addEventListener('storage', paint);

  /* ---------- copying and downloading */
  function copy(text, button, node) {
    const done = m => { say(m); if (button) { const old = button.dataset.label || (button.dataset.label = button.textContent); button.textContent = m; setTimeout(() => { button.textContent = old; }, 2200); } };
    const pick = () => { if (!node) return done('Copying is blocked'); const r = document.createRange(); r.selectNodeContents(node); const s = getSelection(); s.removeAllRanges(); s.addRange(r); done('Selected. Now press copy'); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => done('Copied'), pick); else pick();
  }
  function download(name, type, text) { const a = el('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); say('Downloaded ' + name); }
  const COLS = [['identifier', r => r.id], ['title', r => r.title], ['parties', r => r.parties.map(p => p.name).join('; ')], ['regions', r => r.parties.map(p => p.region).join('; ')], ['type', r => r.treaty_type], ['signed', r => r.signed], ['entry_into_force', r => r.in_force], ['terminated', r => r.end_disputed || r.terminated], ['continuing_effects_ended', r => r.end_disputed || r.continuing_ended], ['status', r => r.status + (r.status_note ? ' (' + r.status_note + ')' : '')], ['treaty_series', r => r.series], ['not_decided', r => r.no_conclusion], ['verification_status', r => r.checking], ['verified_on', r => r.checked_on], ['verified_part', r => r.checked_scope], ['sources_reviewed_on', r => r.reviewed], ['still_needs_checking', r => r.pending], ['note', r => r.note], ['points', r => r.points.map(p => p.text + ' (' + p.label + ', ' + p.pin + (p.also ? '; ' + p.also.label + ' ' + p.also.url : '') + ')').join(' ; ')], ['sources', r => r.sources.map(s => s.label + ' ' + s.url).join(' ; ')], ['page', r => r.page], ['provision_categories_examined', r => (r.provisions || []).filter(p => p.status === 'published').length + ' of ' + (window.NEXUS_PROVISIONS || []).length], ['provision_summaries', r => (window.NEXUS_PROVISIONS || []).map(c => { const p = (r.provisions || []).find(p => p.category === c.id); return p ? c.name + ' (' + p.article + '): ' + p.summary + ' [' + (p.status === 'published' ? 'Checked ' + day(p.checked_on) : 'Needs checking') + ']' : ''; }).filter(Boolean).join(' ; ')]];
  const cell = v => { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const NOTICE = 'Incomplete directory. Empty means not recorded, not absent. Read the verification label on each record.';
  function save(rs, kind, name, set) {
    // Tracker rows already have their column names. Longer parts, such as a reform's events, go into the JSON file only.
    const cols = set ? Object.keys(rs[0] || {}).filter(k => k !== 'id' && k !== 'tag' && k !== 'check' && typeof rs[0][k] !== 'object').map(k => [k, r => r[k]]) : COLS;
    const note = set ? 'Public facts with sources. A record and its entries have separate labels. “Needs checking” means that the Founder and Editor has not verified that record or that entry yet.' : NOTICE;
    if (kind === 'csv') download(name + '.csv', 'text/csv;charset=utf-8', '\ufeff' + [cols.map(c => c[0]).join(',')].concat(rs.map(r => cols.map(c => cell(c[1](r))).join(','))).join('\r\n') + '\r\n');
    else download(name + '.json', 'application/json', JSON.stringify({ source: 'The Arbitration Nexus', exported: new Date().toISOString().slice(0, 10), notice: note, [set || 'treaties']: rs }, null, 1));
  }
  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-do]'); if (!b) return;
    const d = b.dataset.do;
    if (d === 'print') print();
    if (d === 'copy') { const n = $(b.dataset.from); copy(n.textContent.trim(), b, n); }
    if (d === 'link') copy(b.dataset.link, b);
    if (d === 'save') list.toggle(b.dataset.save);
    if (d === 'csv' || d === 'json') rowsOf(b.dataset.set).then(R => save(R.filter(r => r.id === b.dataset.id), d, b.dataset.id, b.dataset.set));
    if (d === 'clear-list') list.set([]);
  });
  $$('.needs-js').forEach(n => { n.hidden = false; });
  // A scheduled step whose date has gone by says so, even if the site has not been rebuilt.
  $$('[data-until]').forEach(n => { n.hidden = n.dataset.until >= new Date().toISOString().slice(0, 10); });
  $$('[data-today]').forEach(n => { n.textContent = day(new Date().toISOString().slice(0, 10)); });

  $$('form.find').forEach(f => f.addEventListener('submit', ev => { ev.preventDefault(); location.href = up + 'search.html?q=' + encodeURIComponent(f.elements.q.value.trim()); }));

  /* ---------- suggestions while typing */
  let boxes = 0;
  $$('input[data-suggest]').forEach(input => {
    const id = 'sug' + ++boxes, box = el('ul', { id, role: 'listbox', class: 'sug', hidden: true, 'aria-label': 'Suggestions' }); let items = [], at = -1;
    input.after(box);
    Object.entries({ role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': id, autocomplete: 'off' }).forEach(([k, v]) => input.setAttribute(k, v));
    const close = () => { box.hidden = true; at = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
    const go = x => { close(); if (x.u) location.href = up + x.u; else { input.value = x.text; if (input.dataset.suggest === 'go') input.form.requestSubmit(); else input.dispatchEvent(new Event('input', { bubbles: true })); close(); } };
    const mark = () => { [...box.children].forEach((c, i) => c.setAttribute('aria-selected', i === at)); if (at >= 0) { input.setAttribute('aria-activedescendant', id + '-' + at); box.children[at].scrollIntoView({ block: 'nearest' }); } else input.removeAttribute('aria-activedescendant'); };
    let turn = 0;
    const show = () => { const now = ++turn; index().then(E => {
      if (now !== turn || document.activeElement !== input) return;
      items = E.suggest(input.value, 7); box.replaceChildren(...items.map((x, i) => el('li', { role: 'option', id: id + '-' + i, 'aria-selected': 'false', onmousedown: ev => { ev.preventDefault(); go(x); } }, el('b', { text: x.text }), el('span', { text: x.n ? x.n + (x.n === 1 ? ' treaty' : ' treaties') : x.kind }))));
      box.hidden = !items.length; input.setAttribute('aria-expanded', String(!!items.length)); at = -1; input.removeAttribute('aria-activedescendant');
    }); };
    input.addEventListener('focus', () => index());
    input.addEventListener('input', ev => { if (ev.isTrusted) show(); });
    input.addEventListener('blur', () => { turn++; close(); });
    input.addEventListener('keydown', ev => {
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { if (box.hidden) { if (input.value) show(); return; } ev.preventDefault(); at = (at + (ev.key === 'ArrowDown' ? 1 : -1) + items.length + 1) % (items.length + 1); if (at === items.length) at = -1; mark(); }
      else if (ev.key === 'Enter' && !box.hidden && at >= 0) { ev.preventDefault(); go(items[at]); }
      else if (ev.key === 'Enter') { turn++; close(); }
      else if (ev.key === 'Escape' && !box.hidden) { ev.preventDefault(); close(); }
    });
  });

  /* ---------- addresses that remember the filters */
  const params = new URLSearchParams(location.search);
  const remember = o => { const q = new URLSearchParams(); Object.entries(o).forEach(([k, v]) => { if (v) q.set(k, v); }); const s = q.toString(); try { history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash); } catch (e) { /* not allowed in some previews */ } };
  const restore = f => [...f.elements].forEach(c => { if (!c.name) return; const v = params.get(c.name); if (v === null) return; c.value = v; if (c.value !== v) c.value = ''; });
  const values = f => { const o = {}; [...f.elements].forEach(c => { if (c.name && c.value.trim()) o[c.name] = c.value.trim(); }); return o; };
  const caption = c => { const n = (c.labels && c.labels[0] && c.labels[0].firstChild.textContent.trim()) || c.name; return n + ': ' + (c.tagName === 'SELECT' ? c.selectedOptions[0].textContent.replace(/ \(\d+\)$/, '') : c.value); };
  function chips(form, box, run) { box.replaceChildren(...[...form.elements].filter(c => c.name && c.name !== 'sort' && c.value.trim()).map(c => el('button', { type: 'button', class: 'chip', onclick: () => { c.value = ''; run(); c.focus(); }, 'aria-label': 'Remove filter ' + caption(c) }, caption(c), el('span', { 'aria-hidden': 'true', text: ' ×' })))); }

  /* ---------- lists with filters: directory, case notes, research */
  $$('form[data-list]').forEach(form => {
    const name = form.dataset.list, holder = $('#' + name), items = $$('[data-item]', holder), count = $('#' + name + '-count'), more = $('#' + name + '-more'), pills = $('#' + name + '-chips'), none = $('#' + name + '-none'), noun = form.dataset.noun.split('|');
    const table = holder.tagName === 'TABLE' ? holder : null, body = table ? $('tbody', table) : holder, top = +form.dataset.max || 50, set = form.dataset.set, groups = $$('.pair', holder); let max = top, sort = params.get('sort') || '', shown = items, engine = null;
    const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f’']/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), words = new Map();
    // Lists without a search file look at their own text. Every word must begin a word in the entry.
    const has = (i, q) => { if (!words.has(i)) words.set(i, ' ' + plain(i.textContent + ' ' + (i.dataset.pair || '')).replace(/\barts? (?=\d)/g, 'article ') + ' '); return plain(q).replace(/\barts? (?=\d)/g, 'article ').split(' ').every(w => words.get(i).includes(/^\d+$/.test(w) ? ' ' + w + ' ' : ' ' + w)); };
    if (table && (holder.dataset.picks || !set)) {
      $('thead tr', table).prepend(el('th', { scope: 'col', role: 'columnheader', text: 'Select' }));
      items.forEach(r => r.prepend(el('td', { role: 'cell', class: 'pick' }, el('label', {}, el('input', { type: 'checkbox', 'data-pick': r.dataset.id, onchange: () => list.toggle(r.dataset.id) }), el('span', { class: 'vh', text: 'Add ' + r.dataset.name + ' to my list' })))));
    }
    if (table) {
      $$('th[data-sort]', table).forEach(th => { const t = th.textContent; th.replaceChildren(el('button', { type: 'button', text: t, onclick: () => { const k = th.dataset.sort; sort = sort === k ? '-' + k : k; run(); say('Sorted by ' + t + (sort[0] === '-' ? ', last to first' : ', first to last')); } })); });
    }
    const year = (el, k) => +(el.dataset[k] || '').slice(0, 4);
    function run() {
      const f = values(form); let match = null, result = null;
      if (f.q && form.dataset.kind) { if (!engine) { index().then(E => { engine = E; run(); }); return; } result = engine.search(f.q, x => x.k === form.dataset.kind); match = new Map(result.hits.map((h, i) => [h.x.id, i])); }
      shown = items.filter(i => Object.entries(f).every(([k, v]) => {
        if (k === 'sort') return true;
        if (k === 'q') return match ? match.has(i.dataset.id) : has(i, v);
        const m = k.match(/^(signed|force)(from|to)$/); if (m) { const y = year(i, m[1]); return y && (m[2] === 'from' ? y >= +v : y <= +v); }
        return (i.dataset[k === 'with' ? 'country' : k] || '').split('|').includes(v);
      }));
      const k = sort.replace('-', ''), dir = sort[0] === '-' ? -1 : 1;
      if (k) shown.sort((a, b) => { const x = a.dataset[k] || '', y = b.dataset[k] || ''; return !x || !y ? (x ? -1 : y ? 1 : 0) : dir * x.localeCompare(y, 'en') || a.dataset.name.localeCompare(b.dataset.name, 'en'); });
      else if (match) shown.sort((a, b) => match.get(a.dataset.id) - match.get(b.dataset.id));
      const on = new Set(shown.slice(0, max)); items.forEach(i => { i.hidden = !on.has(i); });
      if (groups.length) groups.forEach(g => { g.hidden = !$('[data-item]:not([hidden])', g); }); else body.append(...shown);
      if (table) { $$('th[data-sort]', table).forEach(th => { if (th.dataset.sort === k) th.setAttribute('aria-sort', dir > 0 ? 'ascending' : 'descending'); else th.removeAttribute('aria-sort'); }); }
      if (form.elements.sort) { form.elements.sort.value = sort; if (form.elements.sort.value !== sort) form.elements.sort.value = ''; }
      const all = shown.length === items.length;
      count.textContent = all ? (items.length === 1 ? '1 ' + noun[0] : 'All ' + items.length + ' ' + noun[1]) : shown.length + ' of ' + items.length + ' ' + noun[1];
      if (shown.length > max) count.textContent += '. Showing the first ' + max + '.';
      if (table) table.hidden = !shown.length;
      more.hidden = shown.length <= max; more.parentNode.hidden = more.hidden;
      none.hidden = !!shown.length;
      if (!shown.length && form.dataset.none) none.replaceChildren(el('p', {}, el('b', { text: 'No ' + noun[0] + ' matches.' })), el('p', { text: form.dataset.none }));
      else if (!shown.length) { const fix = f.q && engine.correct(f.q); none.replaceChildren(el('p', {}, el('b', { text: 'No ' + noun[0] + ' matches.' })), el('p', { text: result && !result.hits.length && result.countries.length ? 'Recognised: ' + result.countries.join(', ') + '. This directory is a small selection, so a missing treaty may still exist. Try the official databases below.' : 'Remove a filter, or try another spelling. This directory is a small selection, so a missing treaty may still exist.' }), fix ? el('p', {}, 'Did you mean ', el('button', { type: 'button', class: 'linkish', text: fix, onclick: () => { form.elements.q.value = fix; run(); } }), '?') : null); }
      if (pills) chips(form, pills, run);
      remember(Object.assign(f, { sort }));
      paint();
    }
    form.addEventListener('input', ev => { if (ev.target.name === 'sort') sort = ev.target.value; max = top; run(); });
    form.addEventListener('submit', e => { e.preventDefault(); run(); });
    form.addEventListener('reset', () => setTimeout(() => { max = top; sort = ''; run(); }));
    more.addEventListener('click', () => { const first = max; max += top; run(); const n = shown[first]; if (n) $('a', n).focus(); });
    $$('[data-export]').forEach(b => b.addEventListener('click', () => { const ids = shown.map(i => i.dataset.id); rowsOf(set).then(R => save(ids.map(i => R.find(r => r.id === i)), b.dataset.export, form.dataset.file || 'arbitration-nexus-treaties', set)); }));
    restore(form); const adv = $('details', form); if (adv && [...adv.querySelectorAll('[name]')].some(c => c.value)) adv.open = true;
    run();
  });
  $$('[data-export-list]').forEach(b => b.addEventListener('click', () => rowsOf(onReforms && 'reforms').then(R => save(R.filter(r => list.get().includes(r.id)), b.dataset.exportList, onReforms ? 'my-reforms' : 'my-treaties', onReforms && 'reforms'))));

  /* ---------- site search */
  const sform = $('#search');
  if (sform) index().then(E => {
    const out = $('#results'), count = $('#results-count'), docs = window.NEXUS_INDEX.docs; let max = 25; restore(sform);
    const item = x => el('article', { class: 'item' }, el('h2', {}, el('a', { href: up + x.u, text: x.h })), el('p', { class: 'meta' }, [x.k, x.t, x.l].filter(Boolean).join(' · ')), el('p', { text: x.s.length > 230 ? x.s.slice(0, 230).replace(/\s\S*$/, '') + '…' : x.s }), x.o && x.o.length ? el('details', { class: 'quals' }, el('summary', { text: 'Qualifications and open questions' }), ...x.o.map(([h, v]) => el('p', {}, el('b', { text: h + '. ' }), v.join(' ')))) : null);
    function run() {
      const f = values(sform), keep = x => (!f.type || x.k === f.type) && (!f.country || x.c.includes(f.country)) && (!f.check || x.l === f.check); remember(f); chips(sform, $('#results-chips'), run);
      if (!Object.keys(f).length) { count.textContent = docs.length + ' pages can be searched. Enter a country, a treaty or a topic.'; out.replaceChildren(); return; }
      const r = E.search(f.q || '', keep), hits = r.hits; const kids = [];
      count.textContent = (hits.length === 1 ? '1 result' : hits.length + ' results') + (f.q ? ' for “' + f.q + '”' : '') + (hits.length > max ? '. Showing the first ' + max + '.' : '');
      hits.slice(0, max).forEach(h => kids.push(item(h.x)));
      if (hits.length > max) kids.push(el('button', { type: 'button', text: 'Show more', onclick: () => { max += 25; run(); } }));
      if (!hits.length) {
        const fix = E.correct(f.q || ''), n = el('div', { class: 'empty' }, el('p', {}, el('b', { text: 'Nothing here matches every word.' })));
        if (fix) n.append(el('p', {}, 'Did you mean ', el('button', { type: 'button', class: 'linkish', text: fix, onclick: () => { sform.elements.q.value = fix; run(); } }), '?'));
        n.append(el('p', { text: r.countries.length ? 'Recognised: ' + r.countries.join(', ') + '. The directory is a small selection, so a treaty between them may exist without being listed here.' : 'Use fewer words, or a country name. You can write UK, GBR or United Kingdom.' }), el('p', {}, el('a', { href: up + 'treaties/index.html#elsewhere', text: 'Official databases with wider coverage' }))); kids.push(n);
        if (r.partial.length) { kids.push(el('h2', { class: 'part', text: 'Results that match some of your words' })); r.partial.slice(0, 8).forEach(h => kids.push(item(h.x))); }
      }
      out.replaceChildren(...kids);
    }
    sform.addEventListener('input', () => { max = 25; run(); }); sform.addEventListener('submit', e => { e.preventDefault(); run(); }); sform.addEventListener('reset', () => setTimeout(run)); run();
  }, () => { $('#results-count').textContent = 'The search file did not load. Reload the page, or browse the directory.'; });

  /* ---------- comparison */
  const cmp = $('#compare');
  if (cmp) rowsOf(cmp.dataset.set).then(R => {
    const RF = cmp.dataset.set === 'reforms', key = RF ? 'r' : 't', noun = RF ? 'reform' : 'treaty', page = RF ? 'reforms/compare.html' : 'compare.html'; if (RF) R.forEach(r => { r.short = r.name; });
    const by = new Map(R.map(r => [r.id, r])), add = $('#compare-add'), form = $('#compare-form'), MAX = 4; let ids = (params.get(key) ? params.get(key).split(',') : list.get()).filter(i => by.has(i)).filter((x, i, a) => a.indexOf(x) === i).slice(0, MAX);
    const tag = r => el('span', { class: 'tag ' + r.check, text: r.checking }), links = s => el('ul', { class: 'plain' }, ...s.map(x => el('li', {}, el('a', { href: x.url, text: x.label })))), miss = t => el('span', { class: 'miss', text: t || 'Not recorded' });
    const doc = x => el('span', {}, el('a', { href: x.source, text: x.document }), ', ' + x.paragraph_or_page);
    const RROWS = !RF ? [] : [['Status', r => el('span', { class: 'st st-' + r.tag, text: r.status })], ['Category', r => r.category], ['Responsible institution', r => r.institutions], ['Purpose', r => r.purpose], ['How it can be used', r => r.use]].concat(window.NEXUS_REFORMS.legal_fields.map(([k, t]) => [t, r => r.legal[k] || miss('Not applicable or not recorded')]), [['Latest development', r => { const x = r.events.filter(x => x.completed_or_scheduled === 'Completed').pop(); return el('span', {}, x.title + ', ' + day(x.end_date || x.date) + '. ', doc(x)); }], ['Next expected step', r => r.next_step + (r.next_date ? ', ' + r.next_date.split(' to ').map(d => /^\d/.test(d) ? day(d) : d.toLowerCase()).join(' to ') : '')], ['Completed steps recorded', r => String(r.events.filter(x => x.completed_or_scheduled === 'Completed').length)], ['Verification status', r => el('span', { class: 'tag ' + r.check, text: r.verification_status })], ['Last personal verification', r => r.verified_on ? day(r.verified_on) : el('span', {}, 'Whole record: not verified yet. ', r.entries_last_verified_on ? 'Individual entries: ' + r.entries_verified + ' verified, last on ' + day(r.entries_last_verified_on) : 'Individual entries: none verified yet')], ['What was verified', r => r.verified_scope || miss('Nothing yet')], ['Outstanding', r => r.outstanding || miss(r.verification_status === 'Needs checking' ? 'The whole record' : 'None listed')], ['Not confirmed yet', r => r.not_confirmed_yet || miss('None listed')], ['Entries verified, by kind', r => r.entries_by_kind.join ? r.entries_by_kind.join('; ') : r.entries_by_kind], ['Sources reviewed', r => day(r.sources_reviewed_on)], ['Last substantive update', r => day(r.last_substantive_update)]]);
    const ROWS = RF ? RROWS : [['Parties', r => r.parties.map(p => p.name).join(', ')], ['Regions', r => [...new Set(r.parties.map(p => p.region))].join(', ')], ['Type', r => r.treaty_type], ['Status', r => r.status_note ? r.status + '. ' + r.status_note : r.status], ['Signed', r => day(r.signed) || miss()], ['Entry into force', r => r.in_force ? day(r.in_force) + (r.new_dates.includes('in_force') ? ' (needs checking)' : '') : miss()], ['Treaty ended', r => r.end_disputed || day(r.terminated) || miss(r.status === 'In force' ? 'No end date recorded' : undefined)], ['Continuing effects ended', r => r.end_disputed ? r.end_disputed : r.continuing_ended ? day(r.continuing_ended) + (r.points.some(p => p.checked_on && p.text.includes(day(r.continuing_ended))) ? '' : ' (needs checking)') : miss(r.terminated ? undefined : 'Not applicable or not recorded')], ['Verification status', tag], ['Still outstanding', r => r.outstanding.length ? el('ul', { class: 'plain' }, ...r.outstanding.map(x => el('li', { text: x }))) : miss(r.checking === 'Needs checking' ? 'The whole record has not been verified' : 'None listed')], ['Not decided here', r => r.no_conclusion || miss('No statement recorded')], ['Last personal verification', r => r.checked_on ? el('span', {}, day(r.checked_on) + (r.checked_scope ? ' (' + r.checked_scope + ')' : '')) : miss('Not verified yet')], ['Sources last reviewed', r => day(r.reviewed) || miss()], ['Research note', r => r.note || miss()], ['Dates and provisions with sources', r => r.points.length ? el('ul', { class: 'pts' }, ...r.points.map(p => el('li', {}, p.text, el('span', { class: 'from' }, el('a', { href: p.url, text: p.label }), ', ' + p.pin, p.also ? '; ' : '', p.also ? el('a', { href: p.also.url, text: p.also.label }) : '', '. ' + (p.checked_on ? 'Verified ' + day(p.checked_on) : 'Needs checking'))))) : miss('None added yet')], ['Treaty text', r => r.text_url ? el('span', {}, el('a', { href: r.text_url, text: 'Read the text' }), r.text_note ? el('span', { class: 'miss', text: ' ' + r.text_note }) : '') : miss('No direct link yet. See the sources.')], ['Sources', r => links(r.sources)], ['Identifier', r => r.id]];
    const table = (cap, rows, sel) => el('table', { class: 'cmp', role: 'table', style: '--n:' + sel.length }, el('caption', { text: cap }), el('thead', { role: 'rowgroup' }, el('tr', { role: 'row' }, el('td', { role: 'cell' }), ...sel.map(r => el('th', { scope: 'col', role: 'columnheader' }, el('a', { href: up + (RF ? 'reforms/' : 'treaties/') + r.id + '.html', text: r.short }))))), el('tbody', { role: 'rowgroup' }, ...rows.map(([h, f]) => el('tr', { role: 'row' }, el('th', { scope: 'row', role: 'rowheader', text: h }), ...sel.map(r => el('td', { role: 'cell' }, f(r)))))));
    function run() {
      const sel = ids.map(i => by.get(i)); remember({ [key]: ids.join(',') });
      $('#compare-chosen').replaceChildren(...sel.map(r => el('button', { type: 'button', class: 'chip', 'aria-label': 'Remove ' + r.short, onclick: () => { ids = ids.filter(i => i !== r.id); run(); add.focus(); } }, r.short, el('span', { 'aria-hidden': 'true', text: ' ×' }))));
      add.replaceChildren(el('option', { value: '', text: ids.length < MAX ? 'Choose a ' + noun : 'Four chosen, which is the most' }), ...R.filter(r => !ids.includes(r.id)).map(r => el('option', { value: r.id, text: r.short }))); add.disabled = ids.length >= MAX;
      $('#compare-tools').hidden = sel.length < 2;
      if (sel.length < 2) { cmp.replaceChildren(el('p', { class: 'empty', text: sel.length ? 'Choose one more ' + noun + ' to compare.' : RF ? 'Choose two to four reforms. You can also tick them in the summary.' : 'Choose two to four treaties. You can also tick them in the directory.' })); return; }
      const wrap = (label, t) => el('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-label': label }, t);
      if (RF) { cmp.replaceChildren(wrap('Comparison table', table('Recorded facts', ROWS, sel))); return; }
      const cats = window.NEXUS_PROVISIONS || [], prov = c => r => { const p = (r.provisions || []).find(p => p.category === c.id); return p ? el('span', {}, el('b', { text: p.article }), ' ', p.summary + ' ', el('a', { href: p.source, text: 'Source' }), el('span', { class: 'miss', text: p.status === 'published' ? ' Checked ' + day(p.checked_on) : ' Needs checking' })) : miss('Not examined yet'); };
      cmp.replaceChildren(el('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-label': 'Comparison table' }, table('Recorded details', ROWS, sel)), el('details', { class: 'more', open: sel.some(r => (r.provisions || []).length) }, el('summary', { text: 'Provisions (' + cats.length + ' categories)' }), el('p', { text: '“Not examined yet” means that nobody has checked this provision here. It does not mean that the treaty lacks it.' }), el('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-label': 'Provisions table' }, table('Provisions', cats.map(c => [c.name, prov(c)]), sel))));
    }
    form.addEventListener('submit', e => e.preventDefault());
    add.addEventListener('change', () => { if (!add.value) return; ids.push(add.value); const n = by.get(add.value).short; run(); say(n + ' added'); });
    $$('[data-cmp]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.cmp; if (k === 'link') copy((document.body.dataset.site || location.origin + location.pathname.replace(/(reforms\/)?compare.*$/, '')) + page + '?' + key + '=' + ids.join(','), b); else save(ids.map(i => by.get(i)), k, noun + '-comparison', RF && 'reforms'); }));
    run();
  }, () => { cmp.textContent = 'The file did not load. Please reload the page.'; });

  /* ---------- the diagram on the front page */
  const map = $('#map');
  if (map) {
    const pick = $('#map-pick'), rows = $('#map-rows'), hub = $('#map-hub'), svg = $('#map-lines');
    const draw = () => { const H = rows.offsetHeight, n = rows.children.length; svg.setAttribute('viewBox', '0 0 100 ' + H); [...rows.children].forEach((li, i) => { const p = svg.children[i], y = li.offsetTop + li.offsetHeight / 2; if (p) p.setAttribute('d', `M0 ${H / 2} C55 ${H / 2} 45 ${y} 100 ${y}`); }); void n; };
    const LIMIT = 12;
    const show = party => index().then(() => {
      const T = window.NEXUS_INDEX.docs.filter(x => x.k === 'Treaty' && x.c.includes(party)).sort((a, b) => a.h.localeCompare(b.h)), NS = 'http://www.w3.org/2000/svg';
      hub.textContent = party;
      rows.replaceChildren(...T.slice(0, LIMIT).map(x => el('li', { 'data-line': x.line }, el('a', { href: up + x.u }, x.c.filter(c => c !== party).join(', ') + (x.y ? ' ' + x.y : '')), el('span', { text: x.st }))));
      svg.replaceChildren(...T.slice(0, LIMIT).map(x => { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', x.line); return p; }));
      const a = $('#map-all'); a.href = up + 'treaties/index.html?country=' + encodeURIComponent(party); a.textContent = T.length > LIMIT ? 'All ' + T.length + ' treaties of ' + party : 'Open in the directory'; draw(); hot();
    });
    const hot = () => [...rows.children].forEach((li, i) => { const f = on => () => { svg.children[i].classList.toggle('hot', on); }; ['mouseenter', 'focusin'].forEach(e => li.addEventListener(e, f(true))); ['mouseleave', 'focusout'].forEach(e => li.addEventListener(e, f(false))); });
    pick.addEventListener('change', () => { show(pick.value).then(() => say('Showing the treaties of ' + pick.value)); });
    draw(); hot(); addEventListener('resize', draw); if (document.fonts) document.fonts.ready.then(draw);
  }
  paint();
})();

;(function(){var box=document.querySelector('.slides');if(!box)return;
var L=box.querySelectorAll('li'),b=box.querySelector('.slidebtn'),i=0,t=null,hold=false;
var run=!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function next(){if(hold)return;L[i].className='';i=(i+1)%L.length;L[i].className='on';}
function set(){clearInterval(t);if(run)t=setInterval(next,4000);b.textContent=run?'Pause slides':'Play slides';}
b.hidden=false;b.addEventListener('click',function(){run=!run;set();});
var ul=box.querySelector('ul');ul.addEventListener('mouseenter',function(){hold=true;});ul.addEventListener('mouseleave',function(){hold=false;});
set();})();
