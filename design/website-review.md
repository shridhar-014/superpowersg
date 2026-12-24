# Website build from the design handoff: review notes

Draft branch only. Not published. No Higgsfield credits used. No form, order or message sent.

## Pages

| Page | What it is |
|---|---|
| `index.html` | The seven sections of the wireframe |
| `shop.html` | The existing shop and WhatsApp order, restyled |
| `teamwear.html` | Existing process text, kit photos and enquiry form |
| `about.html` | Existing story, event photos and 15 client logos |
| `stores.html` | Three stores and contact details |
| `play.html` | Existing Keep-Up game and rewards |
| `404.html` | Page not found |

Old links (`#about`, `#clients`, `#world-stage`, `#products`, `#teamwear`, `#store`, `#locations`,
`#contact`, `b2b.html`, `?submitted=1`) lead to the matching new place.

## Unchanged

Product list and prices (`data/shop.csv`), saved orders on customers' phones, WhatsApp number and
message, form destination and field names, analytics ID, domain and hosting.

## Files

- New: `catalogue.js` (product list and drawings), `home.js`, `game.js` (moved out of `script.js`), five pages, fonts, hero pictures, small photo copies.
- Rewritten: `index.html`, `shop.html`, `styles.css`, `shop.css`, `script.js`.
- Edited: `shop.js` (uses `catalogue.js`, opens on `#order`, offers matches from other categories), `b2b.html`, `sitemap.xml`, guides. Stray marks cleaned from three client logos.
- Removed: `bg-athletes.webp`, `gear-art.svg`, `IMAGE-PLAN.md` (old design).

## Choices made (please correct any that are wrong)

- The handoff's reference picture is used as the hero. A flag-like sleeve badge was painted out.
- The teamwear section uses the squad photo already on the live site.
- Left out: four event pictures with TV or newspaper marks on them, and the ISO 9001:2008 claim.
- "Jacket + lowers" and "Training & matches" come from the wireframe.

## Tested (Chromium, local copy, outside traffic blocked)

- All seven pages at 320, 390, 430, 768, 1024, 1440 and 1920 px, and short landscape 667 and 844 px. Text at 200% at 390 and 1440 px.
- Every home page product link opens exactly one matching product. All five filters, all sport links, 36 internal links, old bookmarks.
- Size needed before adding, order kept after reload and shared with the home page, pick-up hides the address, WhatsApp message content. The message was built but not sent.
- Product list not loading, item missing, price missing, empty search.
- Keyboard menu, search and order with Escape and focus return, reduced motion, automated WCAG 2.2 AA scan.
- Speed, simulated: phone on slow 4G with a 4x slower processor, main picture in 1.3 s, no layout shift, taps answered in 32 to 112 ms. Real phones not tested.

Not tested: Safari and Firefox, real devices, screen readers, and a real enquiry reaching the inbox.
