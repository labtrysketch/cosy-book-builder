/* Cosy Book Builder · Research & Listing module — Listing creator view + registration. */
(function () {
  'use strict';
  const RL = window.CBB_RL, L = RL.logic, D = RL.DATA;
  const { h, add, clear, money, debounce, copyText, download, S, save, root, banner } = RL.ui;

  const DEFAULT_INPUTS = { type: 'lined', niche: '', audience: 'adults', audienceCustom: '', trim: '8x10', pages: '', ink: 'bw', spelling: 'cozy', keywords: [] };

  function renderListing(container, project, api) {
    const st = S(api);
    clear(container);
    if (!st.listing.inputs) {
      st.listing.inputs = JSON.parse(JSON.stringify(DEFAULT_INPUTS));
      // pre-fill from the project: trim and page count
      try {
        if (project.trimId && D.TRIMS.some((t) => t.id === project.trimId)) st.listing.inputs.trim = project.trimId;
        const pc = window.CBB && CBB.Builder ? CBB.Builder.pageCount(project.sections) : 0;
        if (pc > 0) st.listing.inputs.pages = String(pc);
      } catch (e) { /* ignore */ }
    }
    const inp = st.listing.inputs;
    const F = () => st.listing.f;
    const pagesNum = () => Math.max(24, parseInt(inp.pages, 10) || D.TYPES[inp.type].pages);

    const outBox = h('div'), healthBox = h('div'), pickBox = h('div');
    let refs = {};   // live-updating DOM bits

    /* ----- inputs form ----- */
    const sel = (key, opts, onchg) => {
      const s = h('select', null, opts.map(([v, l]) => h('option', { value: v }, l)));
      s.value = inp[key]; s.addEventListener('change', () => { inp[key] = s.value; save(api); if (onchg) onchg(); }); return s;
    };
    const txt = (key, ph, type) => {
      const i = h('input', { type: type || 'text', placeholder: ph, value: inp[key] || '' });
      i.addEventListener('input', debounce(() => { inp[key] = i.value; save(api); }, 200)); return i;
    };
    const typeSel = sel('type', Object.keys(D.TYPES).map((k) => [k, D.TYPES[k].label]), () => { if (!inp.pages) { /* keep blank → default */ } drawPages(); });
    const nicheIn = txt('niche', 'e.g. frogs & mushrooms, winter cabin, cats');
    const audSel = sel('audience', D.AUDIENCES.map((a) => [a.id, a.label]));
    const audCustom = txt('audienceCustom', 'or type your own, e.g. cat lovers');
    const trimOpts = (window.CBB && CBB.KDP && CBB.KDP.TRIMS ? CBB.KDP.TRIMS.map((t) => ({ id: t.id, label: t.label })) : D.TRIMS.map((t) => ({ id: t.id, label: t.label })));
    const trimSel = sel('trim', trimOpts.map((t) => [t.id, t.label]), () => { });
    const pagesIn = txt('pages', 'e.g. 120', 'number');
    pagesIn.min = 24; pagesIn.max = 828;
    const pagesHint = h('small');
    const drawPages = () => { pagesHint.textContent = `Blank = ${D.TYPES[inp.type].pages} (typical for this type). Print cost: ${money(L.printCost(pagesNum(), inp.ink))}.`; };
    pagesIn.addEventListener('input', debounce(drawPages, 200));
    const inkSel = sel('ink', [['bw', 'Black & white'], ['color', 'Colour (cost is an estimate)']], drawPages);
    const spell = h('div', null,
      ['cozy', 'cosy'].map((s) => h('span', { class: 'rl-chip' + (inp.spelling === s ? ' on' : ''), onclick: (e) => { inp.spelling = s; save(api); [...e.target.parentNode.children].forEach((c) => c.classList.toggle('on', c.textContent === s)); } }, s)),
      h('small', { class: 'mute' }, ' “Cozy” is the US search spelling. The other spelling goes in the backend keywords.'));

    function drawPicks() {
      clear(pickBox);
      const all = [...new Set([...st.favs.map((f) => f.keyword), ...inp.keywords])];
      if (!all.length) pickBox.append(h('p', { class: 'hint' }, 'No keywords yet. Star some on the Keywords tab, or add your own below.'));
      all.forEach((k) => {
        const on = inp.keywords.includes(k);
        const flags = L.scanFlags(k);
        pickBox.append(h('span', { class: 'rl-chip' + (on ? ' on' : ''), title: flags.banned.length || flags.trademarks.length ? 'Contains a flagged word, it will be removed from the backend keywords' : '', onclick: () => {
          inp.keywords = on ? inp.keywords.filter((x) => x !== k) : [...inp.keywords, k]; save(api); drawPicks();
        } }, (on ? '✓ ' : '') + k + (flags.banned.length || flags.trademarks.length ? ' ⚠' : '')));
      });
      const man = h('input', { type: 'text', placeholder: 'add a keyword phrase…', class: 'rl-grow' });
      const addB = h('button', { type: 'button', onclick: () => { man.value.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean).forEach((k) => { if (!inp.keywords.includes(k)) inp.keywords.push(k); }); man.value = ''; save(api); drawPicks(); } }, 'Add');
      man.addEventListener('keydown', (e) => { if (e.key === 'Enter') addB.click(); });
      pickBox.append(h('div', { class: 'rl-bar' }, man, addB));
    }

    const gen = h('button', { class: 'primary', type: 'button', style: { width: '100%' } }, '✨ Generate listing');
    gen.addEventListener('click', () => {
      inp.niche = nicheIn.value; inp.audienceCustom = audCustom.value; inp.pages = pagesIn.value;
      if (!inp.niche.trim() && !inp.keywords.length) { api.toast('Add a niche (e.g. “frogs”) or pick a keyword first'); nicheIn.focus(); return; }
      generate(true);
    });

    /* ----- generation ----- */
    function generate(fresh) {
      const raw = { ...inp, pages: pagesNum() };
      const titles = L.genTitles(raw);
      const f = fresh || !F() ? { titleIdx: 0, kwVariant: 0, tone: 'cosy' } : F();
      f.titles = titles;
      const t = titles[f.titleIdx] || titles[0];
      f.title = t.title; f.subtitle = t.subtitle;
      refit(f, raw);
      f.description = L.genDescription(raw, f.title, f.tone);
      const p = L.priceSuggestions(raw.pages, raw.ink, raw.type);
      f.price = (p.tiers.find((x) => x.id === p.recommended) || p.tiers[1]).price;
      f.cats = L.suggestCategories(raw);
      st.listing.f = f; save(api); drawOut(); api.toast('Listing generated: edit anything, it saves automatically');
    }
    function refit(f, raw) {
      const b = L.genBackend(raw || { ...inp, pages: pagesNum() }, f.title, f.subtitle, f.kwVariant);
      f.boxes = b.boxes; f.removed = b.removed; f.dupes = b.dupes;
    }

    /* ----- output cards ----- */
    const counter = (el, n, max, softMax) => { el.textContent = `${n}/${max}`; el.className = 'rl-count' + (n > max ? ' bad' : softMax && n > softMax ? ' warn' : ''); };
    const copyBtn = (getText, label, what) => h('button', { class: 'tiny', type: 'button', onclick: () => copyText(getText(), api, what || label) }, '📋 ' + (label || 'Copy'));

    function drawOut() {
      clear(outBox); refs = {};
      const f = F();
      if (!f) { outBox.append(h('div', { class: 'card' }, h('div', { class: 'rl-empty' }, 'Fill in the form and press ✨ Generate listing. You will get a title, subtitle, 7 backend keyword boxes, a description, two categories and a price, all editable.'))); healthBox.textContent = ''; return; }
      const raw = () => ({ ...inp, pages: pagesNum() });

      // --- title & subtitle
      const titleIn = h('input', { type: 'text', value: f.title, style: { width: '100%' } });
      const subIn = h('input', { type: 'text', value: f.subtitle, style: { width: '100%' } });
      const tCount = h('span'), sCount = h('span'), totalCount = h('span');
      const upd = () => { f.title = titleIn.value; f.subtitle = subIn.value; counter(tCount, f.title.length, 200); counter(sCount, f.subtitle.length, 200); counter(totalCount, f.title.length + f.subtitle.length, 200, 150); };
      const onEdit = () => { upd(); save(api); refreshHealth(); };
      titleIn.addEventListener('input', onEdit); subIn.addEventListener('input', onEdit);
      const variantRow = h('div', null, f.titles.map((t, i) => h('span', { class: 'rl-chip' + (i === f.titleIdx ? ' on' : ''), title: t.title + ' — ' + t.subtitle, onclick: () => {
        f.titleIdx = i; f.title = t.title; f.subtitle = t.subtitle; refit(f, raw()); f.description = f.descEdited ? f.description : L.genDescription(raw(), f.title, f.tone); save(api); drawOut();
      } }, 'Option ' + (i + 1))), h('span', { class: 'rl-chip', onclick: () => { f.titles = rotate(f.titles); f.titleIdx = 0; const t = f.titles[0]; f.title = t.title; f.subtitle = t.subtitle; refit(f, raw()); save(api); drawOut(); } }, '↻ shuffle'));
      outBox.append(h('div', { class: 'card' }, h('h3', null, '📖 Title & subtitle'),
        variantRow,
        h('div', { class: 'rl-out' }, h('h4', null, 'Title', h('span', { class: 'grow' }), tCount, copyBtn(() => titleIn.value, 'Copy', 'Title')), titleIn),
        h('div', { class: 'rl-out' }, h('h4', null, 'Subtitle', h('span', { class: 'grow' }), sCount, copyBtn(() => subIn.value, 'Copy', 'Subtitle')), subIn),
        h('div', { class: 'rl-bar' }, h('b', null, 'Title + subtitle together: '), totalCount, h('span', { class: 'mute' }, ' (KDP max 200; aim under ~150, mobile shows the first 60–70)'),
          h('span', { class: 'grow' }), copyBtn(() => titleIn.value + ': ' + subIn.value, 'Copy both', 'Title and subtitle'))));
      upd();

      // --- backend keywords
      const kwBox = h('div'), kwInputs = [];
      f.boxes.forEach((b, i) => {
        const cnt = h('span');
        const inpEl = h('input', { type: 'text', value: b });
        const u = () => { f.boxes[i] = inpEl.value; counter(cnt, inpEl.value.length, 50); };
        inpEl.addEventListener('input', () => { u(); save(api); refreshHealth(); }); u();
        kwInputs.push(inpEl);
        kwBox.append(h('div', { class: 'rl-kwbox' }, h('span', { class: 'n' }, i + 1), inpEl, cnt, copyBtn(() => inpEl.value, 'Copy', 'Keyword box ' + (i + 1))));
      });
      const kwVariants = [['Balanced', 0], ['Gift & occasion led', 1], ['Niche led', 2]];
      outBox.append(h('div', { class: 'card' }, h('h3', null, '🔑 7 backend keyword boxes'),
        h('p', { class: 'hint' }, 'Max 50 characters each. Words already in your title/subtitle, and words repeated across boxes, are left out because Amazon already counts them. Brand names and promo words are removed automatically.'),
        h('div', null, kwVariants.map(([l, v]) => h('span', { class: 'rl-chip' + (f.kwVariant === v ? ' on' : ''), onclick: () => { f.kwVariant = v; refit(f, raw()); save(api); drawOut(); } }, l)),
          h('span', { class: 'rl-chip', title: 'Rebuild the boxes using the current title and subtitle', onclick: () => { refit(f, raw()); save(api); drawOut(); } }, '↻ re-fit to my title')),
        kwBox,
        h('div', { class: 'btn-row' }, copyBtn(() => f.boxes.filter(Boolean).join('\n'), 'Copy all (one per line)', 'All keyword boxes')),
        (f.removed && f.removed.length) ? h('details', { open: true }, h('summary', null, `${f.removed.length} phrase(s) removed for safety`), h('ul', null, f.removed.slice(0, 12).map((r) => h('li', null, `“${r.phrase}” (${r.reason})`)))) : ''));

      // --- description
      const ta = h('textarea', { rows: 14, value: f.description });
      const dCount = h('span'), prev = h('div', { class: 'rl-preview' });
      const updD = () => { f.description = ta.value; counter(dCount, ta.value.length, 4000, 3700); prev.innerHTML = L.sanitizeForPreview(ta.value); };
      ta.addEventListener('input', () => { f.descEdited = true; updD(); save(api); refreshHealth(); });
      const tones = [['cosy', 'Cosy'], ['kawaii', 'Kawaii & playful'], ['practical', 'Plain & practical']];
      outBox.append(h('div', { class: 'card' }, h('h3', null, '📝 Description (HTML)'),
        h('p', { class: 'hint' }, 'KDP accepts basic tags: <b> <i> <u> <br> <p> <ul> <li> <ol> <h4>–<h6>. Tags count toward the 4,000-character limit.'),
        h('div', null, tones.map(([k, l]) => h('span', { class: 'rl-chip' + (f.tone === k ? ' on' : ''), onclick: () => { f.tone = k; f.description = L.genDescription(raw(), f.title, k); f.descEdited = false; save(api); drawOut(); } }, l))),
        h('div', { class: 'rl-bar' }, h('b', null, 'Length: '), dCount, h('span', { class: 'grow' }), copyBtn(() => ta.value, 'Copy HTML', 'Description')),
        ta, h('h4', { style: { margin: '10px 0 4px', color: 'var(--indigo)' } }, 'Preview (how it will roughly look)'), prev));
      updD();

      // --- categories
      const cats = f.cats || L.suggestCategories(raw());
      outBox.append(h('div', { class: 'card' }, h('h3', null, '🗂️ Category suggestions'),
        cats.categories.map((c, i) => h('div', { class: 'rl-cat' }, h('div', { class: 'grow' }, h('b', null, `${i + 1}. ${c.path}`), h('div', { class: 'mute' }, c.reason || c.why)), copyBtn(() => c.path, 'Copy', 'Category'))),
        banner('', cats.lowContent
          ? '<b>Tick the “Low-content book” box</b> in KDP’s Categories section for this type of book. KDP rejects low-content books that skip it. Low-content books don’t need an ISBN (KDP puts a barcode box on the back cover).'
          : '<b>Heads up:</b> KDP does <b>not</b> treat puzzle, activity and colouring books as low-content, so don’t tick that box. A free KDP ISBN is available.'),
        h('p', { class: 'hint' }, 'KDP lets you choose up to 3 categories. Amazon edits its category tree often, so search the same words in KDP’s own category picker and confirm the exact path.')));

      // --- price
      const pr = L.priceSuggestions(pagesNum(), inp.ink, inp.type);
      const priceIn = h('input', { type: 'number', step: '0.01', min: '0', value: f.price, style: { width: '110px' } });
      const royEl = h('b'), tierRow = h('div', { class: 'rl-tier' });
      const updP = () => {
        f.price = parseFloat(priceIn.value); const roy = L.royalty(f.price || 0, pr.cost);
        royEl.textContent = isFinite(roy) ? `${money(roy)} per sale` : '–'; royEl.style.color = roy < 0 ? 'var(--red)' : roy < 1.5 ? '#B26A00' : 'var(--green)';
        [...tierRow.children].forEach((b, i) => b.classList.toggle('on', Math.abs(pr.tiers[i].price - f.price) < 0.005));
      };
      pr.tiers.forEach((t) => tierRow.append(h('button', { type: 'button', onclick: () => { priceIn.value = t.price; updP(); save(api); refreshHealth(); } },
        h('b', null, money(t.price)), h('small', null, t.label + (t.id === pr.recommended ? ' ★ suggested' : '')), h('small', null, 'keep ' + money(t.royalty)))));
      priceIn.addEventListener('input', () => { updP(); save(api); refreshHealth(); });
      outBox.append(h('div', { class: 'card' }, h('h3', null, '💲 Price & royalty'),
        tierRow,
        h('div', { class: 'rl-bar' }, h('label', null, 'List price $ ', priceIn), h('span', null, 'You keep ', royEl)),
        h('p', { class: 'hint' }, `Royalty = 60% × list price − printing cost. Printing for ${pagesNum()} pages, ${inp.ink === 'bw' ? 'black & white' : 'colour (estimate)'}: ${money(pr.cost)}` +
          (inp.ink === 'bw' ? (pagesNum() >= 110 ? ' ($1.00 + $0.012 × pages).' : ' (flat $2.30 under 110 pages).') : ' ($1.00 + ~$0.07 × pages, check KDP’s calculator).') +
          ` Lowest price KDP will accept: ${money(pr.minPrice)}. Typical shelf price for this type: $${pr.typical[0]}–$${pr.typical[1]}.`),
        h('p', { class: 'hint' }, 'US marketplace maths. Other marketplaces and expanded distribution differ. KDP’s own royalty calculator has the final say.')));
      updP();

      // --- export all
      const plain = () => [
        'TITLE: ' + f.title, 'SUBTITLE: ' + f.subtitle, '', 'BACKEND KEYWORDS:', ...f.boxes.map((b, i) => `${i + 1}. ${b}`), '',
        'CATEGORIES:', ...((f.cats || cats).categories.map((c) => '- ' + c.path)), '', 'PRICE: ' + (f.price != null ? '$' + Number(f.price).toFixed(2) : ''), '', 'DESCRIPTION (HTML):', f.description,
      ].join('\n');
      outBox.append(h('div', { class: 'btn-row' },
        h('button', { class: 'primary', type: 'button', onclick: () => copyText(plain(), api, 'Whole listing') }, '📋 Copy whole listing'),
        h('button', { type: 'button', onclick: () => download(api, plain(), ((f.title || 'listing').replace(/\W+/g, '-').slice(0, 40) || 'listing') + '-listing.txt') }, '⬇ Download .txt'),
        h('button', { type: 'button', onclick: () => { save(api); api.toast('Saved to your project (autosave is on too)'); } }, '💾 Save to project')));

      refs = { raw };
      refreshHealth();
    }
    const rotate = (a) => (a.length > 1 ? [...a.slice(1), a[0]] : a);

    /* ----- health check ----- */
    function refreshHealth() {
      clear(healthBox);
      const f = F(); if (!f) return;
      const hc = L.health({ title: f.title, subtitle: f.subtitle, boxes: f.boxes, description: f.description, price: f.price }, { ...inp, pages: pagesNum() });
      const icon = { ok: '✅', warn: '⚠️', bad: '⛔', info: 'ℹ️' };
      healthBox.append(h('div', { class: 'card' },
        h('div', { class: 'rl-bar', style: { gap: '14px' } }, h('div', { class: 'rl-score', style: { '--p': hc.score } }, h('span', null, hc.score)),
          h('div', null, h('h3', { style: { margin: 0 } }, '🩺 Listing health check'), h('div', { class: 'mute' }, 'Updates as you edit. Fix the ⛔ first.'))),
        h('div', { class: 'rl-health' }, hc.checks.map((c) => h('div', { class: 'rl-check ' + c.level }, h('span', { class: 'ic' }, icon[c.level]), h('div', null, h('b', null, c.label + ': '), c.detail)))),
        hc.coverage.length ? h('div', { style: { marginTop: '8px' } }, h('b', null, 'Keyword coverage'), hc.coverage.map((c) => h('div', { class: 'mute' }, (c.covered ? '✓ ' : '✗ ') + c.keyword + (c.where ? ' — ' + c.where : ' — not found yet')))) : ''));
    }

    drawPicks(); drawPages();
    container.append(root([
      h('div', { class: 'card' }, h('h3', null, '✍️ Listing creator'),
        h('p', { class: 'lead' }, 'Describe the book, pick your researched keywords, and get a ready-to-paste KDP listing. Everything is built from smart templates on your device. Nothing paid, nothing sent anywhere.')),
      h('div', { class: 'rl-split' },
        h('div', null, h('div', { class: 'card' },
          h('label', { class: 'rl-field' }, h('span', null, 'Book type'), typeSel),
          h('label', { class: 'rl-field' }, h('span', null, 'Niche / theme'), nicheIn),
          h('div', { class: 'rl-two' }, h('label', { class: 'rl-field' }, h('span', null, 'Audience'), audSel), h('label', { class: 'rl-field' }, h('span', null, 'Custom audience'), audCustom)),
          h('div', { class: 'rl-two' }, h('label', { class: 'rl-field' }, h('span', null, 'Trim size'), trimSel), h('label', { class: 'rl-field' }, h('span', null, 'Pages'), pagesIn)),
          pagesHint,
          h('label', { class: 'rl-field' }, h('span', null, 'Interior ink'), inkSel),
          h('div', { class: 'rl-field' }, h('span', null, 'Spelling in the title'), spell),
          h('div', { class: 'rl-field' }, h('span', null, 'Keywords from your research (tap to pick)'), pickBox),
          gen),
          h('div', { class: 'card' }, h('div', { class: 'hint' }, 'Tip: the title always includes your cosy + kawaii words. Pick 3–6 keywords that really describe the book, and make sure what you write is true for the interior.'))),
        h('div', null, outBox, healthBox)),
    ]));
    drawOut();
  }

  /* ---------- registration (see MODULES.md) ---------- */
  const V = RL.views;
  const reg = (def) => { if (window.CBB && CBB.registerModule) CBB.registerModule(def); else console.warn('CBB.registerModule not found; research module not registered'); };
  reg({ id: 'keyword-research', section: 'research', label: 'Keywords', icon: '🔍', order: 10, render: V.renderKeywords });
  reg({ id: 'market-snapshot', section: 'research', label: 'Market snapshot', icon: '🛍️', order: 20, render: V.renderSnapshot });
  reg({ id: 'niche-scorer', section: 'research', label: 'Niche scorer', icon: '🎯', order: 30, render: V.renderNiche });
  reg({ id: 'listing-creator', section: 'listing', label: 'Listing creator', icon: '✍️', order: 10, render: renderListing });

  /* Small helpers for the Book Wizard (and anyone else) — no UI rewrite. */
  function listingPages(inp, project) {
    const n = parseInt(inp && inp.pages, 10);
    if (n) return Math.max(24, n);
    try { const pc = window.CBB && CBB.Builder ? CBB.Builder.pageCount(project.sections) : 0; if (pc > 0) return pc; } catch (e) { /* ignore */ }
    return (inp && D.TYPES[inp.type] && D.TYPES[inp.type].pages) || 24;
  }
  function listingHealth(api, project) {
    const st = S(api), inp = st.listing.inputs || JSON.parse(JSON.stringify(DEFAULT_INPUTS)), f = st.listing.f;
    if (!f) return null;
    return L.health({ title: f.title, subtitle: f.subtitle, boxes: f.boxes, description: f.description, price: f.price }, Object.assign({}, inp, { pages: listingPages(inp, project) }));
  }
  function listingPlain(api) {
    const f = (S(api).listing || {}).f;
    if (!f) return '';
    const cats = (f.cats && f.cats.categories) || [];
    return ['TITLE: ' + (f.title || ''), 'SUBTITLE: ' + (f.subtitle || ''), '', 'BACKEND KEYWORDS:', ...(f.boxes || []).map((b, i) => (i + 1) + '. ' + b), '',
      'CATEGORIES:', ...cats.map((c) => '- ' + (c.path || c)), '', 'PRICE: ' + (f.price != null ? '$' + Number(f.price).toFixed(2) : ''), '', 'DESCRIPTION (HTML):', f.description || ''].join('\n');
  }
  const TYPE_FROM_WIZARD = { lined: 'lined', tangent: 'lined', colouring: 'coloring', puzzles: 'sudoku' };
  function prefillListing(api, project, fields) {
    const st = S(api);
    if (!st.listing.inputs) st.listing.inputs = JSON.parse(JSON.stringify(DEFAULT_INPUTS));
    const inp = st.listing.inputs, src = fields || {};
    if (src.type) inp.type = TYPE_FROM_WIZARD[src.type] || (D.TYPES[src.type] ? src.type : inp.type);
    if (src.niche != null && String(src.niche).trim()) inp.niche = String(src.niche).trim();
    if (src.trim) inp.trim = src.trim;
    if (src.pages != null && src.pages !== '') inp.pages = String(src.pages);
    if (src.keywords && src.keywords.length) inp.keywords = src.keywords.slice();
    else if ((!inp.keywords || !inp.keywords.length) && st.favs && st.favs.length) inp.keywords = st.favs.map((f) => f.keyword);
    if (src.ink) inp.ink = src.ink;
    save(api);
    return inp;
  }
  RL.prefillListing = prefillListing;
  RL.listingHealth = listingHealth;
  RL.listingPlain = listingPlain;
  RL.renderListing = renderListing;
  RL.copyListing = function (api) {
    const text = listingPlain(api);
    if (!text) return false;
    copyText(text, api, 'Whole listing');
    return true;
  };
})();
