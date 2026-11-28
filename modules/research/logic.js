/* Cosy Book Builder · Research & Listing — pure logic (runs in browser and node, no network). */
(function (root) {
  const D = root.CBB_RL && root.CBB_RL.DATA ? root.CBB_RL.DATA : require('./data.js');
  const L = {};

  /* ---------- text helpers ---------- */
  const SMALL = ['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with'];
  L.titleCase = function (s) {
    return String(s || '').trim().split(/\s+/).filter(Boolean).map((w, i) => {
      const lw = w.toLowerCase();
      if (i > 0 && SMALL.includes(lw)) return lw;
      if (/^[0-9]/.test(w)) return lw;
      return lw.charAt(0).toUpperCase() + lw.slice(1);
    }).join(' ');
  };
  L.escapeHtml = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  L.tokens = (s) => (String(s || '').toLowerCase().match(/[a-z0-9]+(?:[.'][a-z0-9]+)*/g) || []);
  const stem = (w) => w.replace(/'s$/, '').replace(/(ies)$/, 'y').replace(/([^s])s$/, '$1');
  L.stem = stem;
  const isStop = (w) => D.STOP.includes(w);
  L.sigTokens = (s) => L.tokens(s).filter((w) => !isStop(w));
  const clean = (s) => String(s || '').replace(/\s+/g, ' ').replace(/\s+([,:;])/g, '$1').replace(/^[\s,:;|–-]+|[\s,:;|–-]+$/g, '').trim();
  function dedupeAdjacent(s) {
    const parts = s.split(' ');
    return parts.filter((w, i) => !(i > 0 && w.toLowerCase() === parts[i - 1].toLowerCase())).join(' ');
  }
  const hasPhrase = (text, phrase) => {
    const esc = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('(^|[^a-z0-9])' + esc + '([^a-z0-9]|$)', 'i').test(text);
  };
  L.hasPhrase = hasPhrase;

  /** Flags banned words and brand/trademark terms found in some text. */
  L.scanFlags = function (text) {
    const t = String(text || '').toLowerCase();
    const banned = [], trademarks = [];
    D.BANNED.forEach((w) => { if (hasPhrase(t, w)) banned.push(w); });
    D.TRADEMARKS.forEach((w) => { if (hasPhrase(t, w)) trademarks.push(w); });
    // 'bestselling' etc. already matched; avoid reporting 'best seller' twice
    return { banned: [...new Set(banned)], trademarks: [...new Set(trademarks)] };
  };

  /* ---------- KDP royalty maths ---------- */
  /** Printing cost (US, paperback). B&W: $1.00 + $0.012/page at 110+ pages, else $2.30 flat (per brief).
   *  Colour is an ESTIMATE ($1.00 + $0.07/page) — check KDP's own calculator before pricing. */
  L.printCost = function (pages, ink) {
    pages = Math.max(24, Math.round(Number(pages) || 0));
    if (ink === 'color') return round2(1.0 + 0.07 * pages);
    return pages >= 110 ? round2(1.0 + 0.012 * pages) : 2.3;
  };
  const round2 = (n) => Math.round(n * 100) / 100;
  L.royalty = (price, cost) => round2(0.6 * price - cost);
  L.minPrice = (cost) => Math.ceil((cost / 0.6) * 100) / 100;
  /** next price ending in .99 (or .95) that gives at least `target` royalty */
  L.priceFor = function (cost, target) {
    const raw = (cost + target) / 0.6;
    let p = Math.ceil(raw) - 0.01;
    if (p < raw) p += 1;
    return round2(p);
  };
  L.priceSuggestions = function (pages, ink, typeKey) {
    const cost = L.printCost(pages, ink);
    const range = (D.TYPES[typeKey] || D.TYPES.lined).price;
    const tiers = [
      { id: 'competitive', label: 'Competitive', target: 1.5 },
      { id: 'balanced', label: 'Balanced', target: 2.5 },
      { id: 'premium', label: 'Premium', target: 3.5 },
    ].map((t) => {
      const price = L.priceFor(cost, t.target);
      return { ...t, price, royalty: L.royalty(price, cost), aboveTypical: price > range[1] + 2 };
    });
    // recommended: Balanced, unless it lands far above the typical shelf price → fall back to the cheapest tier above min
    let rec = tiers[1];
    if (rec.aboveTypical) rec = tiers[0];
    return { cost, minPrice: L.minPrice(cost), tiers, recommended: rec.id, typical: range };
  };

  /* ---------- BSR → estimated sales ---------- */
  L.bsrToDailySales = function (bsr) {
    bsr = Number(bsr);
    if (!(bsr >= 1)) return null;
    const c = D.BSR_CURVE;
    if (bsr <= c[0][0]) return c[0][1];
    const last = c[c.length - 1];
    if (bsr >= last[0]) return last[1];
    for (let i = 1; i < c.length; i++) {
      if (bsr <= c[i][0]) {
        const [x0, y0] = c[i - 1], [x1, y1] = c[i];
        const f = (Math.log(bsr) - Math.log(x0)) / (Math.log(x1) - Math.log(x0));
        return Math.exp(Math.log(y0) + f * (Math.log(y1) - Math.log(y0)));
      }
    }
    return null;
  };
  /** Pull a BSR number from pasted text like "Best Sellers Rank: #123,456 in Books" or just "123456". */
  L.parseBSR = function (text) {
    const s = String(text || '');
    const m = /#\s*([0-9][0-9,\.]*)/.exec(s) || /([0-9][0-9,]*)/.exec(s);
    if (!m) return null;
    const n = parseInt(m[1].replace(/[,\.]/g, ''), 10);
    return n >= 1 ? n : null;
  };

  /* ---------- Niche scorer ---------- */
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  L.nicheScore = function (inp) {
    const out = { parts: [], score: null, label: '', summary: '', used: 0 };
    const num = (v) => (v === '' || v == null || !isFinite(Number(v)) ? null : Number(v));
    const results = num(inp.results), bsr = num(inp.avgBsr), reviews = num(inp.avgReviews), price = num(inp.price);
    const pages = num(inp.pages) || 120;
    const cost = L.printCost(pages, inp.ink || 'bw');
    let earned = 0, possible = 0;

    if (bsr != null && bsr >= 1) {
      const s = L.bsrToDailySales(bsr);
      const v = clamp01(Math.log10(s / 0.2) / Math.log10(5 / 0.2));
      const per = s * 30;
      out.parts.push({ id: 'demand', label: 'Demand', weight: 35, value: v, detail:
        `Average BSR ${fmt(bsr)} ≈ ${s >= 1 ? s.toFixed(1) : s.toFixed(2)} sales/day (~${Math.round(per)}/month per book, rough estimate). ` +
        (v >= 0.75 ? 'Shoppers are clearly buying here.' : v >= 0.4 ? 'There is real but modest demand.' : 'Very few sales per book. Demand looks thin.') });
      earned += 35 * v; possible += 35;
    }
    if (reviews != null && reviews >= 0) {
      const v = clamp01(1 - Math.log10(Math.max(reviews, 20) / 20) / Math.log10(50));
      out.parts.push({ id: 'competition', label: 'Review barrier', weight: 25, value: v, detail:
        `Average ${fmt(reviews)} reviews per top result. ` +
        (v >= 0.75 ? 'Few reviews means a new book can compete.' : v >= 0.4 ? 'Mid-sized review counts: you need a strong cover and title.' : 'Top books have lots of social proof. Hard to catch.') });
      earned += 25 * v; possible += 25;
    }
    if (results != null && results >= 0) {
      const v = clamp01(1 - Math.log10(Math.max(results, 1000) / 1000) / 2);
      out.parts.push({ id: 'saturation', label: 'Crowdedness', weight: 15, value: v, detail:
        `About ${fmt(results)} search results. ` +
        (v >= 0.75 ? 'A small shelf, easier to be seen.' : v >= 0.4 ? 'A fair number of books share this search.' : 'A very crowded search. Niche down with a more specific phrase.') });
      earned += 15 * v; possible += 15;
    }
    if (price != null && price > 0) {
      const roy = L.royalty(price, cost);
      const v = clamp01((roy - 0.5) / 3.5);
      out.parts.push({ id: 'profit', label: 'Profit per sale', weight: 25, value: v, detail:
        `At $${price.toFixed(2)} and ${pages} pages you keep about $${roy.toFixed(2)} per sale (printing $${cost.toFixed(2)}). ` +
        (v >= 0.75 ? 'Healthy margin.' : v >= 0.4 ? 'Okay margin. Fine if volume is good.' : 'Thin margin. You would need lots of sales.') });
      earned += 25 * v; possible += 25;
    }
    out.used = out.parts.length;
    if (!possible) { out.summary = 'Add at least one number (average BSR is the most useful) to get a score.'; return out; }
    out.score = Math.round((earned / possible) * 100);
    out.confidence = out.used >= 4 ? 'high' : out.used >= 3 ? 'medium' : 'low';
    out.label = out.score >= 75 ? 'Sweet spot' : out.score >= 55 ? 'Promising' : out.score >= 35 ? 'Tricky' : 'Crowded / skip';
    const best = [...out.parts].sort((a, b) => b.value - a.value)[0];
    const worst = [...out.parts].sort((a, b) => a.value - b.value)[0];
    out.summary = `Score ${out.score}/100, ${out.label}. Strongest: ${best.label.toLowerCase()}. Weakest: ${worst.label.toLowerCase()}.` +
      (out.used < 4 ? ` Based on ${out.used} of 4 inputs, so fill in the rest for a firmer read.` : '');
    return out;
  };
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  L.fmt = fmt;

  /* ---------- Listing generation ---------- */
  function normInputs(i) {
    const type = D.TYPES[i.type] ? i.type : 'lined';
    const T = D.TYPES[type];
    const aud = D.AUDIENCES.find((a) => a.id === i.audience) || null;
    const customAud = clean(i.audienceCustom || '');
    const trim = D.TRIMS.find((t) => t.id === i.trim) || D.TRIMS[0];
    const spelling = i.spelling === 'cosy' ? 'cosy' : 'cozy';
    // clean niche: strip style words and a trailing type word so we don't repeat ourselves
    let nTok = clean(i.niche || '').split(' ').filter(Boolean).filter((w) => !['cozy', 'cosy', 'kawaii', 'cute'].includes(w.toLowerCase()));
    const typeWords = [T.short.toLowerCase(), ...T.noun.toLowerCase().split(' ')];
    while (nTok.length && typeWords.includes(nTok[nTok.length - 1].toLowerCase())) nTok.pop();
    const niche = L.titleCase(nTok.join(' '));
    let A = aud ? aud.title : '';
    if (customAud) A = 'for ' + L.titleCase(customAud.replace(/^for\s+/i, ''));
    const audPlural = customAud ? customAud.replace(/^for\s+/i, '').toLowerCase() : aud ? aud.plural : 'anyone';
    return {
      type, T, niche, nicheLower: niche.toLowerCase(), A, audPlural, trim, spelling,
      alt: spelling === 'cozy' ? 'cosy' : 'cozy',
      C: spelling === 'cozy' ? 'Cozy' : 'Cosy',
      pages: Math.max(24, Math.round(Number(i.pages) || T.pages)),
      ink: i.ink === 'color' ? 'color' : 'bw',
      keywords: (i.keywords || []).map((k) => clean(k)).filter(Boolean),
    };
  }
  L.normInputs = normInputs;

  const join = (...p) => clean(dedupeAdjacent(p.filter(Boolean).join(' ')));

  function capLength(title, sub, max = 200) {
    let t = title, s = sub;
    const total = () => t.length + s.length;
    if (total() <= max) return { title: t, subtitle: s };
    // drop trailing segments of the subtitle first
    while (total() > max && /[|,]/.test(s)) s = clean(s.replace(/\s*[|,][^|,]*$/, ''));
    if (total() > max) s = clean(s.slice(0, Math.max(0, max - t.length)).replace(/\s+\S*$/, ''));
    if (total() > max) t = clean(t.slice(0, max).replace(/\s+\S*$/, ''));
    return { title: t, subtitle: s };
  }

  L.genTitles = function (raw) {
    const n = normInputs(raw);
    const { T, C, niche, A } = n;
    const K = 'Kawaii';
    const S = n.trim.words + ' Inch';
    const P = n.pages;
    const verbT = L.titleCase(T.verb);
    const top = n.keywords[0] ? L.titleCase(n.keywords[0]) : '';
    const v = [
      [join(C, K, niche, T.noun), join(T.benefit.replace(/^Write Down /, ''), A, '|', P + ' Pages,', S)],
      [join(K, niche, T.noun, A), join('A', C, 'Book to', verbT, '|', P + ' Pages,', S)],
      [join(C, niche, T.noun, A), join(P + ' Pages of', K, T.thing, 'to', verbT)],
      [top ? join(top, A && !/for /i.test(top) ? A : '') : join(K, C, T.noun, A), join(C, K, T.short, 'with', T.thing, '|', S + ',', P + ' Pages')],
      [join(niche, T.noun, A), join(C, K, T.benefit, '|', P + ' Pages |', S, 'Paperback')],
      [join(C, K, niche, T.noun), join('Cute Gift', A || 'for Anyone', '|', T.benefit, '|', P + ' Pages')],
    ];
    const seen = new Set();
    return v.map(([t, s]) => capLength(clean(t.replace(/\s*:\s*$/, '')), clean(s)))
      .filter((x) => { const k = x.title + '|' + x.subtitle; if (seen.has(k)) return false; seen.add(k); return !!x.title; });
  };

  /** 7 backend keyword boxes (≤50 chars each). Words already in the title/subtitle or used earlier are dropped. */
  L.genBackend = function (raw, title, subtitle, variant) {
    const n = normInputs(raw);
    variant = variant || 0;
    const { T } = n;
    const nl = n.nicheLower;
    const aud = n.audPlural;
    const syn = T.syn;
    const picks = n.keywords.map((p) => ({ p, src: 'pick' }));
    const nicheCombos = [];
    syn.slice(0, 5).forEach((s) => {
      if (nl) { nicheCombos.push(`${nl} ${s}`); nicheCombos.push(`${n.alt} ${nl} ${s}`); }
      nicheCombos.push(`${n.alt} ${s}`);
      nicheCombos.push(`kawaii ${s}`);
      nicheCombos.push(`cute ${s}`);
    });
    if (nl) nicheCombos.push(`${nl} lover gift`, `${nl} lovers`, `${nl} theme`);
    const synonyms = syn.map((s) => `${s} ${aud !== 'anyone' ? aud : ''}`.trim());
    const gift = [`gift for ${aud === 'anyone' ? 'friends' : aud}`, 'birthday christmas gift', 'stocking stuffer', 'thank you gift', 'self care gift', `${nl || T.short.toLowerCase()} gift idea`];
    const attrs = ['hygge', 'cottagecore', 'aesthetic', 'pastel', 'japanese style', 'minimalist', n.trim.words, 'paperback', 'soft cover', 'self care', 'mindfulness'];
    const fillers = ['soft sweet adorable whimsical', 'girly pretty dreamy charming', 'relaxing calming comforting wholesome', 'daily notes writing prompts thoughts', 'diary ideas memories reflection', 'birthday christmas holiday valentines', 'teacher appreciation present', 'woodland nature floral botanical', 'creative hobby travel home office school'];
    const order = variant === 1 ? [gift, synonyms, nicheCombos, attrs] : variant === 2 ? [nicheCombos, attrs, synonyms, gift] : [nicheCombos, synonyms, gift, attrs];
    const cands = [...picks, ...order.flat().map((p) => ({ p, src: 'gen' })), ...fillers.map((p) => ({ p, src: 'fill' }))];

    const used = new Set(L.sigTokens(title + ' ' + subtitle).map(stem));
    const boxes = [];
    const removed = [];
    let dupes = 0;
    const MAX = 50;
    const place = (str) => {
      for (let b = 0; b < boxes.length; b++) if ((boxes[b] + ' ' + str).length <= MAX) { boxes[b] += ' ' + str; return true; }
      if (boxes.length < 7) { boxes.push(str); return true; }
      return false;
    };
    for (const c of cands) {
      const flags = L.scanFlags(c.p);
      if (flags.banned.length || flags.trademarks.length) {
        removed.push({ phrase: c.p, reason: flags.banned.length ? 'banned word: ' + flags.banned.join(', ') : 'brand/trademark: ' + flags.trademarks.join(', ') });
        continue;
      }
      const toks = [];
      for (const w of L.sigTokens(c.p)) {
        const s = stem(w);
        if (used.has(s)) { dupes++; continue; }
        used.add(s);
        toks.push(w);
      }
      if (!toks.length) continue;
      let str = toks.join(' ');
      if (str.length > MAX) { // very long phrase: place word by word
        for (const w of toks) { if (!place(w)) break; }
      } else if (!place(str)) {
        // box set full; release tokens so later shorter phrases can still use them
        toks.forEach((w) => used.delete(stem(w)));
      }
      if (boxes.length >= 7 && boxes.every((b) => b.length >= MAX - 3)) break;
    }
    while (boxes.length < 7) boxes.push('');
    return { boxes, removed, dupes };
  };

  /** Basic KDP-safe HTML description. Variants: cosy | kawaii | practical */
  L.genDescription = function (raw, title, tone) {
    const n = normInputs(raw);
    const e = L.escapeHtml;
    const { T, C, niche, A } = n;
    const nicheTxt = niche ? niche.toLowerCase() : '';
    const label = [nicheTxt, T.short.toLowerCase()].filter(Boolean).join(' ');
    const audTxt = n.audPlural && n.audPlural !== 'anyone' ? n.audPlural : '';
    const picks = n.keywords.slice(0, 4);
    const size = n.trim.words.replace('x', ' x ') + ' inches';
    const detail =
      `<p><b>Book details</b><br>Size: ${e(size)}<br>Pages: ${n.pages}<br>Inside: ${e(T.inside)}<br>Paperback, ready to use</p>`;
    const gift = `<p><b>Lovely for</b> birthdays, holidays, stocking stuffers, thank-you gifts${audTxt ? ', or a treat for yourself' : ' or a treat for yourself'}.</p>`;
    const seo = picks.length
      ? `<p>Looking for ${picks.map((k, i) => (i === picks.length - 1 && picks.length > 1 ? 'or ' : '') + e(k)).join(', ')}? This one is made for you.</p>`
      : '';
    const li = (arr) => `<ul>${arr.map((b) => `<li>${e(b)}</li>`).join('')}</ul>`;
    const bullets = li(T.bullets);
    let parts;
    if (tone === 'kawaii') {
      parts = [
        [10, `<h4>${e(C)} ${e('Kawaii')} ${e(niche ? niche + ' ' : '')}${e(T.short)}!</h4>`],
        [10, `<p>Hello, tiny joys! Get ready to ${e(T.verb)} with the cutest ${e(label)} on the shelf. Every page is made to feel like a little hug: soft, sweet and super easy to love.</p>`],
        [9, `<p><b>What you get</b></p>${bullets}`],
        [8, `<p><b>Why you will love it</b></p>${li(['Kawaii-inspired charm that makes every page a joy to open', `Made for ${audTxt || 'everyone who loves cute things'}, from first page to last`, 'A small treat for your desk, bag or nightstand'])}`],
        [6, seo], [7, detail], [5, gift],
        [9, '<p>Tap <b>Add to Cart</b> and bring a little sparkle home today!</p>'],
      ];
    } else if (tone === 'practical') {
      parts = [
        [10, `<h4>${e(title)}</h4>`],
        [10, `<p>A clean, simple ${e(label)} ${A ? e(A.toLowerCase()) : ''} with ${n.pages} pages. It is designed to ${e(T.verb)}, with a ${e(C.toLowerCase())}, ${'kawaii'}-style look that stays out of your way.</p>`.replace(/\s+,/g, ',').replace(/\s{2,}/g, ' ')],
        [9, `<p><b>Features</b></p>${bullets}`],
        [8, detail], [6, seo], [5, gift],
        [9, '<p>Scroll up and click <b>Add to Cart</b> to get yours.</p>'],
      ];
    } else {
      parts = [
        [10, `<h4>${e(C)} ${e(niche ? niche + ' ' : '')}${e(T.noun)} ${e(A)}</h4>`.replace(/\s+<\/h4>/, '</h4>')],
        [10, `<p>Curl up, pour something warm and ${e(T.verb)}. This ${e(C.toLowerCase())} ${e(label)} brings a gentle, kawaii-inspired charm to your day, a quiet little corner that is just yours.</p>`],
        [9, `<p><b>Inside you will find</b></p>${bullets}`],
        [7, `<p>Whether you are winding down in the evening or starting the morning slowly, it makes a calm, cheerful habit${audTxt ? ' for ' + e(audTxt) : ''}.</p>`],
        [6, seo], [8, detail], [5, gift],
        [9, '<p>Scroll up and tap <b>Add to Cart</b> to bring a little cosy joy home today.</p>'],
      ];
    }
    // keep within 4000 chars by dropping the lowest-priority sections first
    const build = (ps) => ps.map((p) => p[1]).filter(Boolean).join('\n');
    let keep = parts.filter((p) => p[1]);
    while (build(keep).length > 4000 && keep.length > 1) {
      const lowest = Math.min(...keep.map((p) => p[0]));
      const idx = keep.findIndex((p) => p[0] === lowest);
      keep.splice(idx, 1);
    }
    return build(keep);
  };

  L.ALLOWED_TAGS = ['p', 'b', 'i', 'u', 'em', 'strong', 'br', 'ul', 'ol', 'li', 'h4', 'h5', 'h6'];
  L.badTags = function (html) {
    const bad = new Set();
    (String(html || '').match(/<\/?\s*([a-z0-9]+)[^>]*>/gi) || []).forEach((t) => {
      const name = /<\/?\s*([a-z0-9]+)/i.exec(t)[1].toLowerCase();
      if (!L.ALLOWED_TAGS.includes(name)) bad.add(name);
    });
    return [...bad];
  };
  /** Safe preview: strips every tag not on the KDP allow-list and all attributes. */
  L.sanitizeForPreview = function (html) {
    return String(html || '').replace(/<\/?\s*([a-z0-9]+)[^>]*>/gi, (m, name) => {
      name = name.toLowerCase();
      if (!L.ALLOWED_TAGS.includes(name)) return '';
      return m.startsWith('</') ? `</${name}>` : `<${name}>`;
    }).replace(/<\s*script/gi, '&lt;script');
  };

  L.suggestCategories = function (raw) {
    const n = normInputs(raw);
    const blob = (n.nicheLower + ' ' + n.keywords.join(' ')).toLowerCase();
    const scored = D.CATEGORIES.map((c) => {
      let s = 0;
      const why = [];
      if (c.types.includes(n.type)) { s += 10; why.push('fits a ' + n.T.label.toLowerCase()); }
      else s -= 8;
      const aud = (D.AUDIENCES.find((a) => a.plural === n.audPlural) || {}).id;
      if (c.aud) { if (aud && c.aud.includes(aud)) { s += 3; why.push('matches the audience'); } else s -= 4; }
      if (c.niche) {
        const hit = c.niche.find((w) => blob.includes(w));
        if (hit) { s += 7; why.push('matches your niche ("' + hit + '")'); } else s -= 12;
      }
      return { ...c, score: s, reason: why.join(', ') || c.why };
    }).filter((c) => c.score > 0).sort((a, b) => b.score - a.score);
    const out = scored.slice(0, 2);
    if (out.length < 2) D.CATEGORIES.filter((c) => c.id === 'journal-writing' && !out.find((o) => o.id === c.id)).forEach((c) => out.push({ ...c, score: 1, reason: c.why }));
    return { categories: out, lowContent: n.T.low };
  };

  /* ---------- Health check ---------- */
  L.health = function (listing, raw) {
    const n = normInputs(raw || {});
    const checks = [];
    const add = (level, label, detail) => checks.push({ level, label, detail });
    const title = listing.title || '', sub = listing.subtitle || '';
    const total = title.length + sub.length;
    const boxes = listing.boxes || [];
    const desc = listing.description || '';

    if (!title) add('bad', 'Title', 'Title is empty.');
    else if (total > 200) add('bad', 'Title + subtitle length', `${total}/200 characters. Shorten it, KDP will reject longer.`);
    else if (total > 150) add('warn', 'Title + subtitle length', `${total}/200 characters. Fine for KDP, but shoppers on mobile only see the first ~60–70 characters, so put your best words first.`);
    else add('ok', 'Title + subtitle length', `${total}/200 characters.`);
    if (title && title.length > 100) add('warn', 'Title alone', `${title.length} characters. Keep the main title short and let the subtitle carry detail.`);

    const styleBlob = (title + ' ' + sub).toLowerCase();
    const hasStyle = /coz[yi]|cosy|kawaii/.test(styleBlob);
    add(hasStyle ? 'ok' : 'warn', 'Cosy / kawaii words', hasStyle ? 'Your cosy/kawaii style is in the title.' : 'No cosy or kawaii word in the title or subtitle. It is your brand, so consider adding one.');

    const over = boxes.map((b, i) => ({ i, len: b.length })).filter((b) => b.len > 50);
    if (over.length) add('bad', 'Backend keyword length', 'Box ' + over.map((o) => `${o.i + 1} (${o.len}/50)`).join(', ') + ' is over 50 characters.');
    const filled = boxes.filter((b) => b.trim()).length;
    if (filled < 7) add('warn', 'Backend keyword boxes', `${filled} of 7 boxes filled. Free slots are free visibility.`);
    else add('ok', 'Backend keyword boxes', 'All 7 boxes filled.');
    if (boxes.some((b) => /[^\x20-\x7e]/.test(b))) add('warn', 'Special characters', 'Some keyword boxes contain non-ASCII characters. KDP counts bytes, so keep to plain letters.');

    // repeated words across title + boxes
    const seen = new Map();
    const rep = new Set();
    L.sigTokens(title + ' ' + sub).forEach((w) => seen.set(stem(w), 'title'));
    boxes.forEach((b) => L.sigTokens(b).forEach((w) => { const s = stem(w); if (seen.has(s)) rep.add(w); else seen.set(s, 'box'); }));
    if (rep.size) add('warn', 'Repeated words', `Already covered elsewhere (wasted space): ${[...rep].slice(0, 12).join(', ')}.`);
    else add('ok', 'Repeated words', 'No word is repeated between the title and the backend keywords.');

    // banned / trademark across all fields
    const fields = { title, subtitle: sub, description: desc.replace(/<[^>]+>/g, ' '), keywords: boxes.join(' | ') };
    const bannedHits = [], tmHits = [];
    Object.entries(fields).forEach(([k, v]) => {
      const f = L.scanFlags(v);
      f.banned.forEach((w) => bannedHits.push(`"${w}" in ${k}`));
      f.trademarks.forEach((w) => tmHits.push(`"${w}" in ${k}`));
    });
    if (bannedHits.length) add('bad', 'Banned / promo words', bannedHits.join('; ') + '. KDP can reject listings with these.');
    else add('ok', 'Banned / promo words', 'None found (bestseller, free, new, sale…).');
    if (tmHits.length) add('bad', 'Brand / trademark terms', tmHits.join('; ') + '. Remove them to protect your account.');
    else add('ok', 'Brand / trademark terms', 'None found from the built-in list (not exhaustive. Check the trademark database for anything you are unsure of).');

    // description
    const dl = desc.length;
    if (dl > 4000) add('bad', 'Description length', `${dl}/4000 characters (HTML tags count).`);
    else if (dl < 400) add('warn', 'Description length', `${dl}/4000 characters. A little short, add the benefits and who it is for.`);
    else add('ok', 'Description length', `${dl}/4000 characters.`);
    const bt = L.badTags(desc);
    if (bt.length) add('warn', 'Description HTML', 'KDP ignores or strips these tags: ' + bt.map((t) => `<${t}>`).join(' ') + '. Allowed: ' + L.ALLOWED_TAGS.join(', ') + '.');

    // keyword coverage
    const all = { title: new Set(L.sigTokens(title).map(stem)), sub: new Set(L.sigTokens(sub).map(stem)), box: new Set(L.sigTokens(boxes.join(' ')).map(stem)), desc: new Set(L.sigTokens(desc.replace(/<[^>]+>/g, ' ')).map(stem)) };
    const coverage = n.keywords.map((kw) => {
      const toks = L.sigTokens(kw).map(stem);
      const where = [];
      if (toks.every((t) => all.title.has(t) || all.sub.has(t))) where.push('title');
      else if (toks.every((t) => all.title.has(t) || all.sub.has(t) || all.box.has(t))) where.push('title+backend');
      else if (toks.every((t) => all.title.has(t) || all.sub.has(t) || all.box.has(t) || all.desc.has(t))) where.push('backend/description');
      return { keyword: kw, covered: where.length > 0, where: where[0] || null };
    });
    if (coverage.length) {
      const c = coverage.filter((x) => x.covered).length;
      add(c === coverage.length ? 'ok' : 'warn', 'Keyword coverage', `${c} of ${coverage.length} picked keywords are covered by your listing${c < coverage.length ? ': ' + coverage.filter((x) => !x.covered).map((x) => `"${x.keyword}"`).join(', ') + ' missing' : ''}.`);
    } else add('warn', 'Keyword coverage', 'No keywords picked from research yet. Star some on the Keywords tab, then pick them here.');

    // price
    if (listing.price != null && listing.price !== '') {
      const cost = L.printCost(n.pages, n.ink), pr = Number(listing.price), roy = L.royalty(pr, cost);
      if (pr < L.minPrice(cost)) add('bad', 'Price', `$${pr.toFixed(2)} is below KDP's minimum for this book ($${L.minPrice(cost).toFixed(2)}).`);
      else if (roy < 1.5) add('warn', 'Royalty', `You keep $${roy.toFixed(2)} per sale. That is thin.`);
      else add('ok', 'Royalty', `You keep about $${roy.toFixed(2)} per sale at $${pr.toFixed(2)}.`);
    }
    add('info', 'Check the claims', 'Make sure every bullet is true for your actual interior (e.g. "solutions included", "single-sided pages") before you publish.');

    let score = 100;
    checks.forEach((c) => { if (c.level === 'bad') score -= 15; else if (c.level === 'warn') score -= 5; });
    return { score: Math.max(0, score), checks, coverage, totalTitleLen: total };
  };

  L.toCSV = function (rows, cols) {
    const q = (v) => { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    return [cols.join(','), ...rows.map((r) => cols.map((c) => q(r[c])).join(','))].join('\n');
  };

  root.CBB_RL = root.CBB_RL || {};
  root.CBB_RL.logic = L;
  if (typeof module !== 'undefined' && module.exports) module.exports = L;
})(typeof window !== 'undefined' ? window : globalThis);
