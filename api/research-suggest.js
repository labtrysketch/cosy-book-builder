// Cosy Book Builder · Research module
// GET /api/research-suggest?q=cozy journal&market=US|CA&source=amazon|google&mode=soup|single&extras=0|1
// Expands a seed keyword with Amazon's PUBLIC search-box autocomplete (and Google's, for comparison).
// No API keys, nothing paid. Returns an *estimate* of relative demand — NOT search volume.

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

const MARKETS = {
  US: { lop: 'en_US', mid: 'ATVPDKIKX0DER', plain: '1', gl: 'us', hl: 'en', site: 'www.amazon.com' },
  CA: { lop: 'en_CA', mid: 'A2EUQ1WTGCTBG2', plain: '7', gl: 'ca', hl: 'en', site: 'www.amazon.ca' },
};

// Extra "modifier" prefixes that often reveal buyer-intent long-tails for books.
const EXTRAS = [
  'for women', 'for men', 'for kids', 'for girls', 'for teens', 'for adults', 'for seniors', 'for beginners',
  'gift', 'large print', 'with prompts', 'lined', 'blank', 'a5', '6x9', '8.5x11', 'cute', 'aesthetic',
];

const LETTERS = 'abcdefghijklmnopqrstuvwxyz'.split('');

function timeoutFetch(url, ms = 6000, opts = {}) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  return fetch(url, { ...opts, signal: ctl.signal, headers: { 'user-agent': UA, 'accept-language': 'en-US,en;q=0.9', ...(opts.headers || {}) } })
    .finally(() => clearTimeout(t));
}

async function amazonSuggest(prefix, market) {
  const m = MARKETS[market];
  const params = new URLSearchParams({
    limit: '11', prefix, 'suggestion-type': 'KEYWORD', 'page-type': 'Search', alias: 'aps',
    'site-variant': 'desktop', version: '3', event: 'onkeypress', lop: m.lop, mid: m.mid,
    'plain-mid': m.plain, 'client-info': 'amazon-search-ui',
  });
  const r = await timeoutFetch('https://completion.amazon.com/api/2017/suggestions?' + params);
  if (!r.ok) throw new Error('amazon ' + r.status);
  const j = await r.json();
  return (j.suggestions || []).filter((s) => s && s.value).map((s) => String(s.value));
}

async function googleSuggest(prefix, market) {
  const m = MARKETS[market];
  const params = new URLSearchParams({ client: 'firefox', q: prefix, hl: m.hl, gl: m.gl });
  const r = await timeoutFetch('https://suggestqueries.google.com/complete/search?' + params);
  if (!r.ok) throw new Error('google ' + r.status);
  const j = await r.json();
  return Array.isArray(j[1]) ? j[1].map(String) : [];
}

// run fn over items with limited concurrency
async function pool(items, size, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (i < items.length) {
        const k = i++;
        try { out[k] = { ok: true, v: await fn(items[k]) }; } catch (e) { out[k] = { ok: false, e: String(e.message || e) }; }
      }
    })
  );
  return out;
}

const norm = (s) => s.toLowerCase().replace(/\s+/g, ' ').trim();

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const q = norm(String((req.query && req.query.q) || '')).slice(0, 80);
  const market = String((req.query && req.query.market) || 'US').toUpperCase() === 'CA' ? 'CA' : 'US';
  const source = String((req.query && req.query.source) || 'amazon').toLowerCase() === 'google' ? 'google' : 'amazon';
  const mode = String((req.query && req.query.mode) || 'soup') === 'single' ? 'single' : 'soup';
  const extras = String((req.query && req.query.extras) || '0') === '1';
  if (!q) return res.status(400).json({ error: 'Add a seed keyword, e.g. ?q=cozy journal' });

  const prefixes = [{ p: q, kind: 'seed' }];
  if (mode === 'soup') LETTERS.forEach((l) => prefixes.push({ p: q + ' ' + l, kind: 'letter' }));
  if (mode === 'soup' && extras) EXTRAS.forEach((x) => prefixes.push({ p: q + ' ' + x, kind: 'extra' }));

  const fn = source === 'google' ? googleSuggest : amazonSuggest;
  const t0 = Date.now();
  const results = await pool(prefixes, 9, (x) => fn(x.p, market));

  // Aggregate: how many expansions each suggestion appears in + its positions.
  const agg = new Map();
  let ok = 0, failed = 0, firstErr = '';
  results.forEach((r, idx) => {
    if (!r || !r.ok) { failed++; if (r && !firstErr) firstErr = r.e; return; }
    ok++;
    const { kind } = prefixes[idx];
    r.v.forEach((val, pos) => {
      const key = norm(val);
      if (!key) return;
      let a = agg.get(key);
      if (!a) agg.set(key, (a = { keyword: key, appearances: 0, positions: [], inSeed: false, seedPos: null }));
      a.appearances++;
      a.positions.push(pos + 1);
      if (kind === 'seed') { a.inSeed = true; a.seedPos = pos + 1; }
    });
  });

  // Relative "demand hint" 0-100 (autocomplete strength). Heuristic, NOT search volume:
  // each appearance scores (12 - position)/11; a hit on the bare seed counts triple.
  let max = 0;
  const rows = [...agg.values()].map((a) => {
    let raw = a.positions.reduce((s, p) => s + (12 - p) / 11, 0);
    if (a.inSeed) raw += 2 * ((12 - a.seedPos) / 11);
    a.raw = raw;
    max = Math.max(max, raw);
    return a;
  });
  const total = Math.max(ok, 1);
  const out = rows
    .map((a) => ({
      keyword: a.keyword,
      appearances: a.appearances,
      of: total,
      bestPos: Math.min(...a.positions),
      avgPos: Math.round((a.positions.reduce((s, p) => s + p, 0) / a.positions.length) * 10) / 10,
      inSeed: a.inSeed,
      seedPos: a.seedPos,
      hint: Math.round((a.raw / (max || 1)) * 100),
    }))
    .filter((r) => r.keyword !== q)
    .sort((a, b) => b.hint - a.hint || a.bestPos - b.bestPos || a.keyword.localeCompare(b.keyword));

  if (ok === 0) {
    return res.status(502).json({ error: 'Could not reach ' + source + ' autocomplete from the server (' + firstErr + '). Try again in a minute.', source, market });
  }

  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.status(200).json({
    seed: q, source, market, mode, extras,
    queries: prefixes.length, succeeded: ok, failed, ms: Date.now() - t0,
    note: 'demand hint = how often a phrase shows up across autocomplete expansions and how high. It is an ESTIMATE of relative interest, not search volume.',
    results: out,
  });
};
module.exports._test = { norm };
