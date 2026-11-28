// Cosy Book Builder · Research module
// GET /api/research-snapshot?k=cozy journal&market=US|CA[&bsr=1]
// Tries to read Amazon search results server-side (title, price, rating, reviews, and — only when it
// can — BSR from each product page). Amazon often serves a bot-check page instead; when that happens
// we say so honestly (blocked:true) and the UI falls back to "open on Amazon" + manual entry.
// We never fake numbers and we do not try to get around Amazon's bot check.

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const SITES = { US: 'www.amazon.com', CA: 'www.amazon.ca' };

function get(url, ms = 7000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  return fetch(url, {
    signal: ctl.signal,
    redirect: 'follow',
    headers: { 'user-agent': UA, 'accept-language': 'en-US,en;q=0.9', accept: 'text/html,application/xhtml+xml' },
  }).finally(() => clearTimeout(t));
}

const decode = (s) =>
  String(s || '')
    .replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d)).replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
    .replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const num = (s) => { const n = parseFloat(String(s || '').replace(/[^0-9.]/g, '')); return Number.isFinite(n) ? n : null; };

function isChallenge(html, status) {
  if (status === 503 || status === 429 || status === 403) return true;
  return /bm-verify|\/_sec\/verify|captcha|Robot Check|api-services-support@amazon|Enter the characters you see/i.test(html) &&
    !/data-component-type="s-search-result"/.test(html);
}

function parseSearch(html, site) {
  const items = [];
  const re = /<div[^>]*data-component-type="s-search-result"[^>]*>/g;
  const starts = [];
  let m;
  while ((m = re.exec(html))) {
    const asin = (/data-asin="([A-Z0-9]{10})"/.exec(m[0]) || [])[1] || null;
    starts.push({ i: m.index, asin });
  }
  starts.forEach((st, n) => {
    const chunk = html.slice(st.i, n + 1 < starts.length ? starts[n + 1].i : st.i + 12000);
    const title = decode((/<h2[^>]*>[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>/.exec(chunk) || [])[1]);
    if (!title) return;
    const price = num((/class="a-offscreen">([^<]+)</.exec(chunk) || [])[1]);
    const rating = num((/([0-9.]+) out of 5 stars/.exec(chunk) || [])[1]);
    let reviews = (/aria-label="([0-9,]+) ratings?"/.exec(chunk) || [])[1];
    if (!reviews) reviews = (/class="a-size-base s-underline-text">([0-9,.KkMm]+)</.exec(chunk) || [])[1];
    let rv = null;
    if (reviews) { rv = num(reviews); if (/k$/i.test(reviews)) rv = Math.round(rv * 1000); }
    items.push({
      asin: st.asin, title, price, rating, reviews: rv,
      sponsored: /Sponsored/.test(chunk.slice(0, 2500)),
      url: st.asin ? `https://${site}/dp/${st.asin}` : null,
    });
  });
  return items;
}

function parseBSR(html) {
  // "Best Sellers Rank: #123,456 in Books (See Top 100 in Books) #12 in ..."
  const flat = decode(html.replace(/<\/(li|tr|th|td|div|span)>/g, ' '));
  const m = /Best Sellers Rank:?\s*#\s*([0-9,]+)\s+in\s+([A-Za-z&,' ]+?)(?:\s*\(|\s+#|$)/.exec(flat);
  return m ? { bsr: parseInt(m[1].replace(/,/g, ''), 10), category: m[2].trim() } : null;
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const k = String((req.query && req.query.k) || '').replace(/\s+/g, ' ').trim().slice(0, 100);
  const market = String((req.query && req.query.market) || 'US').toUpperCase() === 'CA' ? 'CA' : 'US';
  const wantBsr = String((req.query && req.query.bsr) || '0') === '1';
  if (!k) return res.status(400).json({ error: 'Add a keyword, e.g. ?k=cozy journal' });
  const site = SITES[market];
  const openUrl = `https://${site}/s?k=${encodeURIComponent(k)}&i=stripbooks`;
  const base = { keyword: k, market, openUrl, source: 'amazon-search-html' };
  try {
    const r = await get(openUrl);
    const html = await r.text();
    if (isChallenge(html, r.status)) {
      return res.status(200).json({
        ...base, blocked: true, status: r.status,
        message: 'Amazon showed a bot-check page instead of results, so nothing was read. No data is shown rather than made-up data.',
      });
    }
    const seen = new Map();
    parseSearch(html, site).forEach((it) => {
      const k = it.asin || it.title;
      const prev = seen.get(k);
      if (!prev || (prev.sponsored && !it.sponsored)) seen.set(k, it);
    });
    const items = [...seen.values()].slice(0, 16);
    if (!items.length) {
      return res.status(200).json({ ...base, blocked: true, status: r.status, message: 'Amazon returned a page without readable results (layout change or soft block).' });
    }
    if (wantBsr) {
      const top = items.filter((i) => i.asin && !i.sponsored).slice(0, 4);
      await Promise.all(top.map(async (it) => {
        try {
          const pr = await get(`https://${site}/dp/${it.asin}`, 5000);
          const ph = await pr.text();
          if (!isChallenge(ph, pr.status)) { const b = parseBSR(ph); if (b) { it.bsr = b.bsr; it.bsrCategory = b.category; } }
        } catch (e) { /* leave bsr undefined */ }
      }));
    }
    const m = /([0-9,]+)\s+results?\s+for|1-\d+ of (?:over )?([0-9,]+) results/i.exec(html);
    const resultCount = m ? parseInt((m[1] || m[2]).replace(/,/g, ''), 10) : null;
    res.setHeader('Cache-Control', 'public, s-maxage=1800');
    return res.status(200).json({ ...base, blocked: false, resultCount, items, bsrNote: wantBsr ? 'BSR is only read for the first few organic results, and only when the product page loads.' : undefined });
  } catch (e) {
    return res.status(200).json({ ...base, blocked: true, message: 'Could not reach Amazon from the server (' + String(e.message || e) + ').' });
  }
};
module.exports._test = { parseSearch, parseBSR, isChallenge };
