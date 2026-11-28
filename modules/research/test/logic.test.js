const L = require('../logic.js');
const assert = require('assert');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok -', name); };

t('print cost per brief', () => {
  assert.strictEqual(L.printCost(120, 'bw'), 2.44);   // 1 + .012*120
  assert.strictEqual(L.printCost(110, 'bw'), 2.32);
  assert.strictEqual(L.printCost(100, 'bw'), 2.3);    // flat under 110
  assert.strictEqual(L.printCost(24, 'bw'), 2.3);
});
t('royalty math', () => {
  assert.strictEqual(L.royalty(9.99, 2.44), 3.55);   // .6*9.99 = 5.994 - 2.44
  const p = L.priceFor(2.44, 2.5); assert.ok(p.toString().endsWith('.99')); assert.ok(L.royalty(p, 2.44) >= 2.5);
  assert.ok(L.minPrice(2.44) * 0.6 - 2.44 >= -0.01);
});
t('bsr curve monotonic', () => {
  let prev = Infinity;
  [1, 5, 50, 500, 5000, 50000, 500000, 2e6].forEach((b) => { const s = L.bsrToDailySales(b); assert.ok(s < prev); prev = s; });
  assert.ok(Math.abs(L.bsrToDailySales(1000) - 40) < 0.01);
  assert.strictEqual(L.parseBSR('Best Sellers Rank: #123,456 in Books (See Top 100)'), 123456);
  assert.strictEqual(L.parseBSR('98765'), 98765);
});
const inp = { type: 'lined', niche: 'Frogs & Mushrooms Journal', audience: 'women', trim: '6x9', pages: 120, spelling: 'cozy', keywords: ['cozy frog journal', 'mushroom notebook', 'kawaii journal for women'] };
t('titles ≤200 total, never repeat', () => {
  const ts = L.genTitles(inp);
  assert.ok(ts.length >= 5);
  ts.forEach((x) => { assert.ok(x.title.length + x.subtitle.length <= 200, JSON.stringify(x)); assert.ok(!/(\b\w+\b) \1\b/i.test(x.title), x.title); });
  console.log('   e.g.', ts[0].title, '//', ts[0].subtitle);
});
t('long input still capped at 200', () => {
  const ts = L.genTitles({ ...inp, niche: 'x'.repeat(40) + ' very long niche name that keeps going '.repeat(4), keywords: ['a '.repeat(30) + 'long keyword'] });
  ts.forEach((x) => assert.ok(x.title.length + x.subtitle.length <= 200, x.title.length + x.subtitle.length));
});
t('backend: 7 boxes ≤50, no title words, no banned/brand', () => {
  [0, 1, 2].forEach((v) => {
    const ti = L.genTitles(inp)[0];
    const b = L.genBackend({ ...inp, keywords: [...inp.keywords, 'free bestseller journal', 'hello kitty notebook'] }, ti.title, ti.subtitle, v);
    assert.strictEqual(b.boxes.length, 7);
    b.boxes.forEach((x) => assert.ok(x.length <= 50, x));
    const tw = new Set(L.sigTokens(ti.title + ' ' + ti.subtitle).map(L.stem));
    b.boxes.forEach((x) => L.sigTokens(x).forEach((w) => assert.ok(!tw.has(L.stem(w)), 'dup title word ' + w)));
    const all = b.boxes.join(' ');
    const f = L.scanFlags(all); assert.deepStrictEqual(f.banned, []); assert.deepStrictEqual(f.trademarks, []);
    assert.ok(b.removed.length >= 2);
    const ws = L.sigTokens(all).map(L.stem); assert.strictEqual(ws.length, new Set(ws).size, 'repeat across boxes');
  });
});
t('description ≤4000, safe html', () => {
  ['cosy', 'kawaii', 'practical'].forEach((tone) => {
    const ti = L.genTitles(inp)[0];
    const d = L.genDescription(inp, ti.title, tone); assert.ok(d.length <= 4000 && d.length > 400, tone + d.length);
    assert.deepStrictEqual(L.badTags(d), []);
  });
  const evil = L.genDescription({ ...inp, niche: '<script>alert(1)</script>', keywords: ['<img src=x onerror=1>'] }, 'x', 'cosy');
  assert.ok(!/<script|<img/i.test(evil)); 
  assert.ok(L.badTags('<p>x</p><script>1</script><div>').includes('script'));
  assert.ok(!/script|<div/.test(L.sanitizeForPreview('<p>x</p><script>1</script><div onclick=1>')));
});
t('scanFlags', () => {
  const f = L.scanFlags('The Free Bestseller for Hello Kitty fans — new!');
  assert.ok(f.banned.includes('free') && f.banned.includes('bestseller') && f.banned.includes('new'));
  assert.ok(f.trademarks.includes('hello kitty'));
  assert.deepStrictEqual(L.scanFlags('freedom freely newspaper').banned, []);
});
t('health over-limit detection', () => {
  const h = L.health({ title: 'a'.repeat(150), subtitle: 'b'.repeat(80), boxes: ['x'.repeat(51), '', '', '', '', '', ''], description: 'z'.repeat(4100) + ' free', price: 4 }, inp);
  const lv = Object.fromEntries(h.checks.map((c) => [c.label, c.level]));
  assert.strictEqual(lv['Title + subtitle length'], 'bad');
  assert.strictEqual(lv['Backend keyword length'], 'bad');
  assert.strictEqual(lv['Description length'], 'bad');
  assert.strictEqual(lv['Banned / promo words'], 'bad');
  assert.strictEqual(lv['Price'], 'bad');
});
t('health good listing', () => {
  const ti = L.genTitles(inp)[0], b = L.genBackend(inp, ti.title, ti.subtitle, 0);
  const h = L.health({ title: ti.title, subtitle: ti.subtitle, boxes: b.boxes, description: L.genDescription(inp, ti.title, 'cosy'), price: 9.99 }, inp);
  console.log('   score', h.score, h.checks.filter((c) => c.level !== 'ok').map((c) => c.level + ':' + c.label + ' — ' + c.detail).join('\n   '));
  assert.ok(h.score >= 80);
});
t('categories', () => {
  const c = L.suggestCategories({ ...inp, niche: 'cat garden' });
  assert.strictEqual(c.categories.length, 2);
  console.log('   ', c.categories.map((x) => x.path).join(' | '));
  assert.strictEqual(L.suggestCategories({ ...inp, type: 'sudoku' }).lowContent, false);
});
t('niche score', () => {
  const a = L.nicheScore({ results: 3000, avgBsr: 80000, avgReviews: 40, price: 8.99, pages: 120 });
  const b = L.nicheScore({ results: 90000, avgBsr: 900000, avgReviews: 2500, price: 5.99, pages: 120 });
  console.log('   good', a.score, a.label, '| bad', b.score, b.label);
  assert.ok(a.score > 60 && b.score < 30);
  assert.strictEqual(L.nicheScore({}).score, null);
});
console.log(n + ' tests passed');
