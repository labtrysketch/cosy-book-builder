/* Cosy Book Builder · Research & Listing module
   Registers four views: Keywords, Market snapshot, Niche scorer (Research) and Listing creator (Listing).
   Classic script, no build step. State lives in project.data.research (autosaved by the shell).
   Needs: data.js + logic.js (loaded first via modules/manifest.js). */
(function () {
  'use strict';
  const RL = window.CBB_RL;
  const L = RL.logic, D = RL.DATA;
  const SID = 'research';
  // When the app is opened from file:// the serverless endpoints live on the deployed site.
  const LIVE = 'https://cosy-book-builder.vercel.app';
  const API_BASE = location.protocol === 'file:' ? LIVE : '';

  // load our stylesheet (relative to this script so it works from file:// and from the site)
  (function () {
    const cur = document.currentScript;
    const href = cur && cur.src ? cur.src.replace(/research\.js(\?.*)?$/, 'research.css') : 'modules/research/research.css';
    if (!document.querySelector('link[data-rl-css]')) {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.setAttribute('data-rl-css', '1'); document.head.appendChild(l);
    }
  })();

  /* ---------- tiny helpers ---------- */
  function h(tag, props) {
    const el = document.createElement(tag);
    if (props) for (const k in props) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') { for (const sk in v) { if (sk.slice(0, 2) === '--') el.style.setProperty(sk, v[sk]); else el.style[sk] = v[sk]; } }
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k in el && k !== 'list' && k !== 'form') { try { el[k] = v; } catch (e) { el.setAttribute(k, v); } }
      else el.setAttribute(k, v);
    }
    for (let i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) c.forEach((x) => add(el, x));
    else el.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
  const money = (n) => '$' + Number(n).toFixed(2);
  const debounce = (fn, ms) => { let t; return function () { const a = arguments; clearTimeout(t); t = setTimeout(() => fn.apply(null, a), ms); }; };

  function copyText(text, api, what) {
    const done = () => api && api.toast && api.toast((what || 'Text') + ' copied');
    const fallback = () => {
      const ta = h('textarea', { value: text, style: { position: 'fixed', left: '-999px' } });
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { api && api.toast && api.toast('Press Ctrl/Cmd+C to copy'); }
      ta.remove();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  }
  function download(api, text, name, type) {
    const blob = new Blob([text], { type: type || 'text/plain' });
    if (api && api.download) return api.download(blob, name);
    const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.appendChild(a); a.click(); a.remove();
  }
  async function apiGet(path, params) {
    const qs = new URLSearchParams(params).toString();
    const r = await fetch(API_BASE + '/api/' + path + '?' + qs);
    let j = null;
    try { j = await r.json(); } catch (e) { /* not json */ }
    if (!r.ok) throw new Error((j && j.error) || 'Server said ' + r.status);
    return j;
  }
  const amazonUrl = (kw, market) => `https://www.amazon.${market === 'CA' ? 'ca' : 'com'}/s?k=${encodeURIComponent(kw)}&i=stripbooks`;

  /* ---------- shared state ---------- */
  function S(api) {
    const d = api.moduleData(SID);
    if (!Array.isArray(d.favs)) d.favs = [];
    if (!d.kw) d.kw = { seed: '', market: 'US', google: true, extras: false, rows: [], g: [], meta: null };
    if (!d.snap) d.snap = { keyword: '', market: 'US', bsrToo: false, comp: [], calcBsr: '', calcPrice: '9.99', calcPages: '120' };
    while (d.snap.comp.length < 10) d.snap.comp.push({ title: '', price: '', reviews: '', bsr: '' });
    if (!d.niche) d.niche = { inputs: { name: '', results: '', avgBsr: '', avgReviews: '', price: '', pages: '120', ink: 'bw' }, saved: [] };
    if (!d.listing) d.listing = { inputs: null, f: null };
    return d;
  }
  const save = (api) => { try { api.changed(); } catch (e) { /* standalone */ } };
  const root = (kids) => h('div', { class: 'view rl' }, kids);
  const banner = (kind, html) => { const b = h('div', { class: 'rl-banner ' + (kind || '') }); b.innerHTML = html; return b; };

  function addFav(st, api, kw, hint, source) {
    kw = String(kw || '').toLowerCase().replace(/\s+/g, ' ').trim();
    if (!kw || st.favs.some((f) => f.keyword === kw)) return false;
    st.favs.push({ keyword: kw, hint: hint == null ? null : hint, source: source || 'manual', at: Date.now() });
    save(api); return true;
  }
  function removeFav(st, api, kw) { st.favs = st.favs.filter((f) => f.keyword !== kw); save(api); }

  /* =====================================================================
     1. KEYWORDS
     ===================================================================== */
  function renderKeywords(container, project, api) {
    const st = S(api), kw = st.kw;
    clear(container);
    const out = h('div');
    const favBox = h('div');
    const status = h('div');
    const seed = h('input', { type: 'text', class: 'rl-grow', placeholder: 'e.g. cozy journal, kawaii planner, frog notebook', value: kw.seed || '', maxLength: 80 });
    const market = h('select', null, h('option', { value: 'US' }, 'Amazon.com (US)'), h('option', { value: 'CA' }, 'Amazon.ca (Canada)'));
    market.value = kw.market || 'US';
    const g = h('input', { type: 'checkbox', checked: kw.google !== false });
    const ex = h('input', { type: 'checkbox', checked: !!kw.extras });
    const go = h('button', { class: 'primary', type: 'button' }, '🔍 Find keywords');
    const filter = h('input', { type: 'search', placeholder: 'Filter results…', class: 'rl-grow' });
    const sortSel = h('select', null, h('option', { value: 'hint' }, 'Sort: demand hint'), h('option', { value: 'az' }, 'Sort: A to Z'), h('option', { value: 'short' }, 'Sort: shortest first'), h('option', { value: 'long' }, 'Sort: longest first'));
    const both = h('input', { type: 'checkbox' });
    let viewSort = 'hint';

    const suggestions = ['cozy journal', 'kawaii planner', 'cozy coloring book', 'gratitude journal', 'recipe book blank', 'cottagecore notebook'];
    const chips = h('div', null, h('span', { class: 'mute' }, 'Try: '), suggestions.map((s) => h('span', { class: 'rl-chip', onclick: () => { seed.value = s; run(); } }, s)));

    function merged() {
      const m = new Map();
      (kw.rows || []).forEach((r) => m.set(r.keyword, { keyword: r.keyword, a: r }));
      (kw.g || []).forEach((r) => { const e = m.get(r.keyword); if (e) e.g = r; else m.set(r.keyword, { keyword: r.keyword, g: r }); });
      return [...m.values()];
    }
    function drawResults() {
      clear(out);
      const rows = merged();
      if (!rows.length) {
        out.append(h('div', { class: 'rl-empty' }, kw.meta ? 'No suggestions came back. Try a broader seed.' : 'Type a seed keyword above and press Find keywords. I will try the seed plus a to z and show what Amazon suggests.'));
        return;
      }
      const q = filter.value.trim().toLowerCase();
      let list = rows.filter((r) => (!q || r.keyword.includes(q)) && (!both.checked || (r.a && r.g)));
      const A = (r) => (r.a ? r.a.hint : -1);
      if (viewSort === 'hint') list.sort((x, y) => A(y) - A(x) || x.keyword.localeCompare(y.keyword));
      else if (viewSort === 'az') list.sort((x, y) => x.keyword.localeCompare(y.keyword));
      else if (viewSort === 'short') list.sort((x, y) => x.keyword.length - y.keyword.length);
      else list.sort((x, y) => y.keyword.length - x.keyword.length);
      const m = kw.meta || {};
      out.append(h('div', { class: 'mute', style: { margin: '4px 0 8px' } },
        `${list.length} of ${rows.length} phrases · seed “${m.seed || kw.seed}” · ${m.market === 'CA' ? 'Amazon.ca' : 'Amazon.com'}` +
        (m.queries ? ` · ${m.succeeded}/${m.queries} lookups worked` : '') + (m.gOk ? ` · Google ${m.gOk} lookups` : '')));
      const tb = h('tbody');
      list.slice(0, 400).forEach((r) => {
        const fav = st.favs.some((f) => f.keyword === r.keyword);
        const a = r.a;
        const star = h('button', { class: 'rl-star' + (fav ? ' on' : ''), type: 'button', title: fav ? 'Remove from favourites' : 'Add to favourites', onclick: () => {
          if (st.favs.some((f) => f.keyword === r.keyword)) removeFav(st, api, r.keyword); else addFav(st, api, r.keyword, a ? a.hint : null, a && r.g ? 'A+G' : a ? 'amazon' : 'google');
          drawResults(); drawFavs();
        } }, '★');
        const badges = [];
        if (a && r.g) badges.push(h('span', { class: 'rl-badge g', title: 'Both Amazon and Google suggest this' }, 'A+G'));
        if (!a) badges.push(h('span', { class: 'rl-badge warn', title: 'Only Google suggested this, Amazon shoppers may not search it' }, 'Google only'));
        if (a && a.hint >= 70) badges.push(h('span', { class: 'rl-badge fire' }, 'strong'));
        tb.append(h('tr', null,
          h('td', null, star),
          h('td', null, r.keyword, badges),
          h('td', null, a ? [h('span', { class: 'rl-meter', title: 'Estimate of relative interest, not search volume' }, h('i', { style: { width: a.hint + '%' } })), a.hint] : '–'),
          h('td', { class: 'num' }, a ? `${a.appearances}/${a.of}` : '–'),
          h('td', { class: 'num' }, a ? a.bestPos : '–'),
          h('td', null,
            h('button', { class: 'tiny', type: 'button', title: 'Look at the top results for this keyword', onclick: () => { st.snap.keyword = r.keyword; st.snap.market = kw.market; save(api); api.navigate('market-snapshot'); } }, 'Snapshot →'), ' ',
            h('button', { class: 'tiny ghost', type: 'button', onclick: () => copyText(r.keyword, api, 'Keyword') }, 'Copy'))));
      });
      out.append(h('div', { class: 'rl-scroll' }, h('table', { class: 'rl-table' },
        h('thead', null, h('tr', null, h('th'), h('th', null, 'Keyword'), h('th', null, 'Demand hint (estimate)'), h('th', { class: 'num' }, 'Seen in'), h('th', { class: 'num' }, 'Best pos.'), h('th'))), tb)));
    }
    function drawFavs() {
      clear(favBox);
      const card = h('div', { class: 'card' }, h('h3', null, '⭐ Favourite keywords (' + st.favs.length + ')'));
      if (!st.favs.length) card.append(h('p', { class: 'hint' }, 'Tap the ★ next to a keyword to keep it. Favourites feed the Listing creator.'));
      st.favs.forEach((f) => card.append(h('div', { class: 'rl-fav' }, h('span', { class: 'k' }, f.keyword), f.hint != null ? h('span', { class: 'mute' }, f.hint) : '', h('button', { class: 'ghost', type: 'button', title: 'Remove', onclick: () => { removeFav(st, api, f.keyword); drawFavs(); drawResults(); } }, '✕'))));
      const man = h('input', { type: 'text', placeholder: 'Add your own…', class: 'rl-grow' });
      const addBtn = h('button', { type: 'button', onclick: () => { man.value.split(',').forEach((v) => addFav(st, api, v, null, 'manual')); man.value = ''; drawFavs(); drawResults(); } }, 'Add');
      man.addEventListener('keydown', (e) => { if (e.key === 'Enter') addBtn.click(); });
      card.append(h('div', { class: 'rl-bar' }, man, addBtn));
      card.append(h('div', { class: 'btn-row' },
        h('button', { type: 'button', disabled: !st.favs.length, onclick: () => download(api, L.toCSV(st.favs.map((f) => ({ keyword: f.keyword, demand_hint_estimate: f.hint == null ? '' : f.hint, source: f.source })), ['keyword', 'demand_hint_estimate', 'source']), 'favourite-keywords.csv', 'text/csv') }, '⬇ CSV'),
        h('button', { type: 'button', disabled: !st.favs.length, onclick: () => copyText(st.favs.map((f) => f.keyword).join('\n'), api, 'Favourites') }, 'Copy all'),
        h('button', { class: 'primary', type: 'button', onclick: () => api.navigate('listing-creator') }, 'Use in listing →')));
      favBox.append(card);
    }
    async function run() {
      const q = seed.value.trim().toLowerCase();
      if (!q) { api.toast('Type a seed keyword first'); seed.focus(); return; }
      kw.seed = q; kw.market = market.value; kw.google = g.checked; kw.extras = ex.checked;
      go.disabled = true; clear(status);
      status.append(h('div', { class: 'rl-banner blue' }, h('span', { class: 'rl-spin' }), `Asking ${market.value === 'CA' ? 'Amazon.ca' : 'Amazon.com'}${g.checked ? ' and Google' : ''} for ${ex.checked ? '45' : '27'} variations of “${q}”… (about 5–10 seconds)`));
      try {
        const base = { q, market: market.value, mode: 'soup', extras: ex.checked ? '1' : '0' };
        const [a, gg] = await Promise.all([
          apiGet('research-suggest', { ...base, source: 'amazon' }),
          g.checked ? apiGet('research-suggest', { ...base, source: 'google' }).catch(() => null) : Promise.resolve(null),
        ]);
        kw.rows = a.results.slice(0, 250);
        kw.g = gg ? gg.results.slice(0, 250).map((r) => ({ keyword: r.keyword, hint: r.hint })) : [];
        kw.meta = { seed: q, market: market.value, queries: a.queries, succeeded: a.succeeded, gOk: gg ? gg.succeeded : 0, at: Date.now() };
        save(api); clear(status);
        if (a.failed) status.append(banner('', `${a.failed} of ${a.queries} lookups timed out, so the list may be a little shorter than usual.`));
      } catch (e) {
        clear(status);
        status.append(banner('red', '<b>Could not get suggestions.</b> ' + L.escapeHtml(e.message) + (location.protocol === 'file:' ? ' (Opened from a file? You need internet for this tab.)' : '')));
      }
      go.disabled = false; drawResults();
    }
    go.addEventListener('click', run);
    seed.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
    filter.addEventListener('input', debounce(drawResults, 120));
    both.addEventListener('change', drawResults);
    sortSel.addEventListener('change', () => { viewSort = sortSel.value; drawResults(); });

    container.append(root([
      h('div', { class: 'card' },
        h('h3', null, '🔍 Keyword research'),
        h('p', { class: 'lead' }, 'Type what a shopper might type. I ask Amazon’s own search box for suggestions after your seed plus every letter a to z (“alphabet soup”), and optionally Google’s too.'),
        h('div', { class: 'rl-bar' }, seed, market, go),
        h('div', { class: 'rl-bar' },
          h('label', null, g, ' Compare with Google'), h('label', null, ex, ' Add extras (women, kids, gift, 6x9…)')),
        chips,
        banner('', '<b>Demand hint is an estimate, NOT search volume.</b> It scores how many of the expansions a phrase shows up in and how high it ranks (0–100, relative to this search only). Amazon does not publish real search volume. Use it to compare phrases with each other, not to predict sales.'),
        status),
      h('div', { class: 'rl-split2' },
        h('div', { class: 'card' },
          h('div', { class: 'rl-bar' }, filter, sortSel, h('label', { class: 'mute' }, both, ' Only on both'),
            h('button', { type: 'button', onclick: () => {
              const rows = merged().map((r) => ({ keyword: r.keyword, demand_hint_estimate: r.a ? r.a.hint : '', seen_in: r.a ? r.a.appearances + '/' + r.a.of : '', best_position: r.a ? r.a.bestPos : '', on_google: r.g ? 'yes' : 'no', market: kw.market, seed: kw.seed }));
              if (!rows.length) return api.toast('Nothing to export yet');
              download(api, L.toCSV(rows, ['keyword', 'demand_hint_estimate', 'seen_in', 'best_position', 'on_google', 'market', 'seed']), 'keywords-' + (kw.seed || 'research').replace(/\W+/g, '-') + '.csv', 'text/csv');
            } }, '⬇ CSV')),
          out),
        favBox),
    ]));
    drawResults(); drawFavs();
  }

  /* =====================================================================
     2. MARKET SNAPSHOT  (+ manual competitor table and BSR calculator)
     ===================================================================== */
  function renderSnapshot(container, project, api) {
    const st = S(api), sn = st.snap;
    clear(container);
    const live = h('div');
    const compBox = h('div');
    const calcBox = h('div');
    const kwIn = h('input', { type: 'text', class: 'rl-grow', placeholder: 'keyword, e.g. cozy frog journal', value: sn.keyword || '' });
    const market = h('select', null, h('option', { value: 'US' }, 'Amazon.com (US)'), h('option', { value: 'CA' }, 'Amazon.ca (Canada)'));
    market.value = sn.market || 'US';
    const bsrToo = h('input', { type: 'checkbox', checked: !!sn.bsrToo });
    const go = h('button', { class: 'primary', type: 'button' }, 'Try to read Amazon');
    const openA = h('a', { class: 'btn', target: '_blank', rel: 'noopener noreferrer' }, '↗ Open on Amazon');
    const syncLink = () => { openA.href = amazonUrl(kwIn.value.trim() || 'journal', market.value); };
    kwIn.addEventListener('input', syncLink); market.addEventListener('change', syncLink); syncLink();

    function drawLive(res) {
      clear(live);
      if (!res) return;
      if (res.loading) { live.append(h('div', { class: 'rl-banner blue' }, h('span', { class: 'rl-spin' }), 'Asking Amazon… (up to 10 seconds)')); return; }
      if (res.blocked || res.error) {
        live.append(h('div', { class: 'rl-banner' },
          h('b', null, 'Amazon would not show results to the server this time. '),
          'That is normal: Amazon blocks most automatic reads. I show nothing rather than made-up numbers. ', res.message ? '(' + res.message + ')' : '', h('br'),
          h('b', null, 'Quick manual way (2 minutes): '), 'click ', h('b', null, 'Open on Amazon'), ', look at the first 5–10 books (skip “Sponsored”), and type their price and review count in the table below. Open a book and copy its “Best Sellers Rank” line into the BSR box. I will do the maths.'));
        return;
      }
      const items = res.items || [];
      const tb = h('tbody');
      items.forEach((it) => tb.append(h('tr', null,
        h('td', null, it.url ? h('a', { href: it.url, target: '_blank', rel: 'noopener noreferrer' }, it.title) : it.title, it.sponsored ? h('span', { class: 'rl-badge warn' }, 'sponsored') : ''),
        h('td', { class: 'num' }, it.price != null ? money(it.price) : '–'),
        h('td', { class: 'num' }, it.rating != null ? it.rating.toFixed(1) + ' ★' : '–'),
        h('td', { class: 'num' }, it.reviews != null ? L.fmt(it.reviews) : '–'),
        h('td', { class: 'num' }, it.bsr ? '#' + L.fmt(it.bsr) : '–'))));
      live.append(h('div', { class: 'card' }, h('h3', null, 'Live results from Amazon' + (res.resultCount ? ' · about ' + L.fmt(res.resultCount) + ' results' : '')),
        h('div', { class: 'rl-scroll' }, h('table', { class: 'rl-table' }, h('thead', null, h('tr', null, h('th', null, 'Title'), h('th', { class: 'num' }, 'Price'), h('th', { class: 'num' }, 'Rating'), h('th', { class: 'num' }, 'Reviews'), h('th', { class: 'num' }, 'BSR'))), tb)),
        h('div', { class: 'btn-row' }, h('button', { type: 'button', onclick: () => {
          const org = items.filter((i) => !i.sponsored).slice(0, 10);
          org.forEach((it, i) => { sn.comp[i] = { title: it.title.slice(0, 80), price: it.price != null ? String(it.price) : '', reviews: it.reviews != null ? String(it.reviews) : '', bsr: it.bsr ? String(it.bsr) : sn.comp[i].bsr }; });
          sn.resultCount = res.resultCount || ''; save(api); drawComp(); api.toast('Copied into the table below');
        } }, '⬇ Copy into competitor table'))));
    }
    async function run() {
      const k = kwIn.value.trim();
      if (!k) return api.toast('Type a keyword first');
      sn.keyword = k; sn.market = market.value; sn.bsrToo = bsrToo.checked; save(api);
      go.disabled = true; drawLive({ loading: true });
      try { drawLive(await apiGet('research-snapshot', { k, market: market.value, bsr: bsrToo.checked ? '1' : '0' })); }
      catch (e) { drawLive({ error: true, message: e.message }); }
      go.disabled = false;
    }
    go.addEventListener('click', run);
    kwIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });

    function compStats() {
      const rows = sn.comp.map((c) => ({ price: parseFloat(c.price), reviews: parseFloat(String(c.reviews).replace(/,/g, '')), bsr: L.parseBSR(c.bsr) }));
      const nums = (arr) => arr.filter((x) => isFinite(x) && x != null);
      const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
      const med = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
      const bsr = nums(rows.map((r) => r.bsr)), rev = nums(rows.map((r) => r.reviews)), pr = nums(rows.map((r) => r.price));
      return { rows, avgPrice: avg(pr), avgReviews: avg(rev), medBsr: med(bsr), avgBsr: avg(bsr), nBsr: bsr.length };
    }
    function drawComp() {
      clear(compBox);
      const stats = compStats();
      const tb = h('tbody');
      const sums = h('div');
      sn.comp.forEach((c, i) => {
        const r = stats.rows[i];
        const sales = r.bsr ? L.bsrToDailySales(r.bsr) : null;
        const salesCell = h('td', { class: 'num' }, sales != null ? (sales >= 1 ? sales.toFixed(1) : sales.toFixed(2)) + '/day' : '–');
        const mk = (key, ph, type) => {
          const inp = h('input', { type: type || 'text', placeholder: ph, value: c[key] || '' });
          inp.addEventListener('input', debounce(() => { c[key] = inp.value; save(api); refreshSummary(); const rr = compStats().rows[i]; const s2 = rr.bsr ? L.bsrToDailySales(rr.bsr) : null; salesCell.textContent = s2 != null ? (s2 >= 1 ? s2.toFixed(1) : s2.toFixed(2)) + '/day' : '–'; }, 250));
          return h('td', null, inp);
        };
        tb.append(h('tr', null, h('td', { class: 'num' }, i + 1), mk('title', 'book title or note'), mk('price', '9.99'), mk('reviews', '123'), mk('bsr', '#123,456 in Books…'), salesCell));
      });
      function refreshSummary() {
        const s = compStats(); clear(sums);
        sums.append(h('div', { class: 'rl-kpis' },
          kpi('Typical BSR (median)', s.medBsr != null ? '#' + L.fmt(s.medBsr) : '–', s.nBsr ? `from ${s.nBsr} books` : 'paste at least one BSR'),
          kpi('Avg reviews', s.avgReviews != null ? L.fmt(s.avgReviews) : '–'),
          kpi('Avg price', s.avgPrice != null ? money(s.avgPrice) : '–'),
          kpi('Est. sales / book', s.medBsr != null ? '~' + Math.round(L.bsrToDailySales(s.medBsr) * 30) + ' / month' : '–', 'rough estimate')));
      }
      refreshSummary();
      compBox.append(h('div', { class: 'card' },
        h('h3', null, '📋 Competitor table (type or paste from Amazon)'),
        h('p', { class: 'hint' }, 'Fill in what you can: even 5 books gives a useful picture. In the BSR box you can paste the whole “Best Sellers Rank: #123,456 in Books…” line and I will pick out the number.'),
        h('div', { class: 'rl-scroll', style: { maxHeight: 'none' } }, h('table', { class: 'rl-table' },
          h('thead', null, h('tr', null, h('th', { class: 'num' }, '#'), h('th', null, 'Title / note'), h('th', null, 'Price'), h('th', null, 'Reviews'), h('th', null, 'BSR'), h('th', { class: 'num' }, 'Est. sales'))), tb)),
        sums,
        h('div', { class: 'btn-row' },
          h('button', { class: 'primary', type: 'button', onclick: () => {
            const s = compStats(); const ni = st.niche.inputs;
            if (s.medBsr != null) ni.avgBsr = String(Math.round(s.medBsr));
            if (s.avgReviews != null) ni.avgReviews = String(Math.round(s.avgReviews));
            if (s.avgPrice != null) ni.price = s.avgPrice.toFixed(2);
            if (sn.resultCount) ni.results = String(sn.resultCount);
            if (!ni.name) ni.name = sn.keyword || '';
            save(api); api.navigate('niche-scorer');
          } }, 'Send to Niche scorer →'),
          h('button', { class: 'danger', type: 'button', onclick: () => { sn.comp = sn.comp.map(() => ({ title: '', price: '', reviews: '', bsr: '' })); save(api); drawComp(); } }, 'Clear table'))));
    }
    const kpi = (label, value, sub) => h('div', { class: 'rl-kpi' }, h('small', null, label), h('b', null, value), sub ? h('small', null, sub) : '');

    function drawCalc() {
      clear(calcBox);
      const bsrIn = h('input', { type: 'text', placeholder: '#123,456 in Books', value: sn.calcBsr || '', class: 'rl-grow' });
      const price = h('input', { type: 'number', step: '0.01', min: '0', value: sn.calcPrice || '9.99', style: { width: '90px' } });
      const pages = h('input', { type: 'number', min: '24', max: '828', value: sn.calcPages || '120', style: { width: '90px' } });
      const res = h('div');
      const upd = () => {
        sn.calcBsr = bsrIn.value; sn.calcPrice = price.value; sn.calcPages = pages.value; save(api); clear(res);
        const b = L.parseBSR(bsrIn.value);
        if (!b) { res.append(h('p', { class: 'hint' }, 'Paste a rank to see an estimate.')); return; }
        const d = L.bsrToDailySales(b), p = parseFloat(price.value), cost = L.printCost(pages.value, 'bw'), roy = isFinite(p) ? L.royalty(p, cost) : null;
        res.append(h('div', { class: 'rl-kpis' },
          kpi('BSR read as', '#' + L.fmt(b)),
          kpi('Est. sales', d >= 1 ? d.toFixed(1) + ' / day' : d.toFixed(2) + ' / day', '≈ ' + Math.round(d * 30) + ' per month'),
          kpi('Est. gross revenue', isFinite(p) ? '~' + money(d * 30 * p) + ' / mo' : '–', 'price × sales'),
          kpi('Est. your royalty', roy != null ? '~' + money(Math.max(0, d * 30 * roy)) + ' / mo' : '–', roy != null ? `${money(roy)} per sale` : '')));
      };
      [bsrIn, price, pages].forEach((i) => i.addEventListener('input', debounce(upd, 150)));
      const pts = D.BSR_CURVE.map((p) => `#${L.fmt(p[0])} → ${p[1] >= 1 ? p[1] : p[1]}/day`).join(' · ');
      calcBox.append(h('div', { class: 'card' },
        h('h3', null, '🧮 BSR → estimated sales calculator'),
        h('div', { class: 'rl-bar' }, bsrIn, h('label', { class: 'mute' }, 'List price $ ', price), h('label', { class: 'mute' }, 'Pages ', pages)),
        res,
        banner('', '<b>This is a rough estimate, not Amazon data.</b> It uses a documented rule-of-thumb curve for print books in the Amazon.com Books store, with straight lines between these points on a log scale. Real sales can be 3× higher or lower depending on season, category and day of the week. BSR also moves fast: a single sale can jump a quiet book from #900,000 to #200,000.'),
        h('details', null, h('summary', null, 'Show the curve points'), h('p', null, pts))));
      upd();
    }

    container.append(root([
      h('div', { class: 'card' },
        h('h3', null, '🛍️ Market snapshot'),
        h('p', { class: 'lead' }, 'See who you would be up against for a keyword: title, price, rating, reviews and rank of the top books.'),
        h('div', { class: 'rl-bar' }, kwIn, market, go, openA),
        h('div', { class: 'rl-bar' }, h('label', { class: 'mute' }, bsrToo, ' also try to read BSR of the first few results (slower, often blocked)')),
        h('p', { class: 'hint' }, 'I try to read Amazon from the server. If Amazon shows a robot check, you will see a clear message and the manual table below takes over. I will never invent numbers.')),
      live, compBox, calcBox,
    ]));
    drawComp(); drawCalc();
  }

  /* =====================================================================
     3. NICHE SCORER
     ===================================================================== */
  function renderNiche(container, project, api) {
    const st = S(api), ni = st.niche, inp = ni.inputs;
    clear(container);
    const out = h('div'), saved = h('div');
    const fields = {};
    const def = [
      ['name', 'Niche / keyword', 'text', 'e.g. cozy frog journal', null],
      ['results', 'Search results (competition count)', 'number', 'e.g. 4,000', 'On Amazon, search your keyword. The line under the filters says “1-48 of over 4,000 results”.'],
      ['avgBsr', 'Typical BSR of the top results', 'number', 'e.g. 120000', 'Average or median Best Sellers Rank of the first 5–10 organic results. Lower is better.'],
      ['avgReviews', 'Average reviews of the top results', 'number', 'e.g. 45', 'How many reviews/ratings the top books have.'],
      ['price', 'Typical price ($)', 'number', 'e.g. 8.99', null],
      ['pages', 'Your page count', 'number', '120', 'Used for printing cost and profit.'],
    ];
    const form = h('div');
    def.forEach(([k, label, type, ph, tip]) => {
      const i = h('input', { type: type === 'number' ? 'number' : 'text', placeholder: ph, value: inp[k] == null ? '' : inp[k], step: k === 'price' ? '0.01' : 'any', min: '0' });
      i.addEventListener('input', debounce(() => { inp[k] = i.value; save(api); draw(); }, 200));
      fields[k] = i;
      form.append(h('label', { class: 'rl-field' }, h('span', null, label), i, tip ? h('small', null, tip) : ''));
    });
    const ink = h('select', null, h('option', { value: 'bw' }, 'Black & white interior'), h('option', { value: 'color' }, 'Colour interior (estimate)'));
    ink.value = inp.ink || 'bw'; ink.addEventListener('change', () => { inp.ink = ink.value; save(api); draw(); });
    form.append(h('label', { class: 'rl-field' }, h('span', null, 'Interior'), ink));

    function draw() {
      clear(out);
      const r = L.nicheScore(inp);
      if (r.score == null) { out.append(h('div', { class: 'card' }, h('div', { class: 'rl-empty' }, r.summary))); return; }
      const card = h('div', { class: 'card' },
        h('div', { class: 'rl-bar', style: { gap: '16px' } },
          h('div', { class: 'rl-score', style: { '--p': r.score } }, h('span', null, r.score)),
          h('div', { class: 'rl-grow' }, h('div', { class: 'rl-big' }, r.label), h('div', { class: 'mute' }, r.summary))),
        h('div', { class: 'rl-parts' }, r.parts.map((p) => h('div', { class: 'rl-part' },
          h('div', { class: 'top' }, h('span', null, p.label + ' (' + p.weight + '%)'), h('span', null, Math.round(p.value * 100) + '/100')),
          h('div', { class: 'track' }, h('i', { style: { width: Math.round(p.value * 100) + '%' } })), h('p', null, p.detail)))),
        banner('blue', '<b>How this works:</b> a simple weighted score. Demand 35% (from BSR via the rough sales curve), review barrier 25%, how crowded the search is 15%, profit per sale 25%. Missing inputs are skipped and the rest re-weighted. It is a quick compass, not a prediction. Always eyeball the top results yourself: can <i>you</i> make a better-looking book?'),
        h('div', { class: 'btn-row' }, h('button', { class: 'primary', type: 'button', onclick: () => {
          ni.saved.unshift({ name: inp.name || 'Untitled niche', score: r.score, label: r.label, at: Date.now(), inputs: { ...inp } });
          ni.saved = ni.saved.slice(0, 40); save(api); drawSaved(); api.toast('Niche saved');
        } }, '💾 Save this niche'), h('button', { type: 'button', onclick: () => { if (inp.name) { addFav(st, api, inp.name, null, 'niche'); api.toast('Added to favourite keywords'); } else api.toast('Name the niche first'); } }, '⭐ Keep as keyword')));
      out.append(card);
    }
    function drawSaved() {
      clear(saved);
      if (!ni.saved.length) return;
      const tb = h('tbody');
      ni.saved.forEach((s, idx) => tb.append(h('tr', null, h('td', null, s.name), h('td', { class: 'num' }, s.score), h('td', null, s.label),
        h('td', null, h('button', { class: 'tiny', type: 'button', onclick: () => { Object.assign(inp, s.inputs); save(api); renderNiche(container, project, api); } }, 'Load'), ' ',
          h('button', { class: 'tiny ghost', type: 'button', onclick: () => { ni.saved.splice(idx, 1); save(api); drawSaved(); } }, '✕')))));
      saved.append(h('div', { class: 'card' }, h('h3', null, 'Saved niches (compare)'), h('table', { class: 'rl-table' }, h('thead', null, h('tr', null, h('th', null, 'Niche'), h('th', { class: 'num' }, 'Score'), h('th', null, 'Verdict'), h('th'))), tb)));
    }
    container.append(root([
      h('div', { class: 'card' }, h('h3', null, '🎯 Niche scorer'),
        h('p', { class: 'lead' }, 'Fill in the numbers you found (or send them over from Market snapshot) and get a simple opportunity score with the reasoning.')),
      h('div', { class: 'rl-split' }, h('div', { class: 'card' }, form, h('div', { class: 'btn-row' }, h('button', { type: 'button', onclick: () => api.navigate('market-snapshot') }, '← Get numbers from Market snapshot'))), h('div', null, out, saved)),
    ]));
    draw(); drawSaved();
  }

  window.CBB_RL.ui = { h, add, clear, money, debounce, copyText, download, S, save, addFav, amazonUrl, root, banner };

  /* registration happens at the bottom of listing.js (loaded after this file) */
  window.CBB_RL.views = { renderKeywords, renderSnapshot, renderNiche };
})();
