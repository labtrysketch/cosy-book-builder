# Research + Listing module

Four views (registered in `listing.js`): Keywords, Market snapshot, Niche scorer (Research) and Listing creator (Listing).
State lives in `project.data.research` (favourites, last keyword run, competitor table, saved niches, listing draft).

- `data.js` banned words, brand list, KDP-style categories, BSR curve, book types
- `logic.js` pure logic (royalty, BSR to sales, niche score, titles, backend keywords, description, health check). Test: `node modules/research/test/logic.test.js`
- `research.js` / `listing.js` the UI
- `/api/research-suggest` Amazon (US/CA) and Google autocomplete, alphabet soup + demand hint
- `/api/research-snapshot` best-effort Amazon search read (title/price/rating/reviews/BSR); returns `blocked:true` when Amazon shows a bot check

Demand hint and BSR sales are estimates, never real search volume or sales.
