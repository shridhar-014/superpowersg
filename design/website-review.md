# Website build from the design handoff: review notes

Published on 24 Dec 2026 (commit a483838). The opening slides, signature and company details were published later the same day (commit f42eb2c). To go back to the version before the slides, use a483838.
25.5 Higgsfield credits used in all (see `image-style.md`). No form, order or message sent.

## Pages

| Page | What it is |
|---|---|
| `index.html` | Five opening slides, sportswear, shop by sport, equipment, custom teamwear. Large photos with movement that follows the scroll, as the owner asked: the ball drops out of the opening photo, football grows to fill the screen, volleyball and hockey break out of their frames, and the two teamwear photos slide over each other. The earlier version, all square pairs, is commit 3ff1aaa. "Inside Jaypee" was removed at the owner's request |
| `shop.html` | The existing shop and WhatsApp order, restyled. The header title and photo change with the chosen category (`SCENES` in `shop.js`) |
| `teamwear.html` | Existing process text, kit photos and enquiry form. Large title over the real squad photo |
| `about.html` | Opens on a real squad photo. Existing story, large event photos and 15 client logos |
| `stores.html` | Three stores and contact details. The header shows equipment, not a store, until real store photos arrive |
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

- The opening photo was remade at higher quality from the handoff's reference. Two small sleeve marks were painted out.
- The home page photos are made with AI and show no real event, client or product. The real squad photo stays on `teamwear.html`.
- Left out: four event pictures with TV or newspaper marks on them, and the ISO 9001:2008 claim.
- "Jacket + lowers" and "Training & matches" come from the wireframe.

## Opening slides, signature and company details

- `slides.js` slides the five opening photos by itself, one every 3 seconds (`SECONDS` at the top of the file). The owner asked for no sport names and no slide controls, so none are shown. A finger can swipe the photos.
- One "Shop now" button, the same on every slide, goes to the sportswear section.
- The slides wait while a finger is on the photo, the page is scrolled down, or another tab is open. Visitors who asked for less movement get no automatic sliding. Without scripts the first photo shows.
- A pause button exists for keyboard and screen reader visitors only. It is invisible until reached with the Tab key.
- The first photo loads as before. The other four load after the page is ready (about 190 KB on a phone). A photo that fails to load is passed over.
- `assets/brand/signature.svg` is redrawn from the letterhead: the original letter shapes, set to the letterhead's slant, with its red brush stroke. Used in the opening section, the footer and Our story.
- Footer: registered office and factory, GSTIN, CIN and MSME number, copied from the letterhead. The GSTIN's check letter is correct. NSIC and EIC registration are not mentioned, because current certificates were not seen.
- Checked: 2,382 automatic checks, including slide timing, swipe, keyboard, 22 screen sizes and where each ball lands.

## Tested (Chromium, local copy, outside traffic blocked)

- All seven pages at 320, 390, 430, 768, 1024, 1440 and 1920 px, and short landscape 667 and 844 px. Text at 200% at 390 and 1440 px.
- Every home page product link opens exactly one matching product. All five filters, all sport links, 36 internal links, old bookmarks.
- Size needed before adding, order kept after reload and shared with the home page, pick-up hides the address, WhatsApp message content. The message was built but not sent.
- Product list not loading, item missing, price missing, empty search.
- Keyboard menu, search and order with Escape and focus return, reduced motion, automated WCAG 2.2 AA scan.
- Large photos and movement: 12 screen sizes from 320 to 2560 px. Cut-outs sit exactly on their photos, no sideways scroll at any point, text contrast over photos 6:1 or better, and the button shows when reached by keyboard.
- The page is complete without movement: checked with reduced motion on, and with a browser that does not support scroll movement.
- Scrolling: no frame slower than 50 ms on a simulated phone with a 4x slower processor.
- Speed, simulated: phone on slow 4G with a 4x slower processor, main picture in 1.7 s, no layout shift. Real phones not tested.

- Other pages: headers and titles at seven sizes, text contrast over photos 4.5:1 or better for text and 3:1 or better for large titles, every shop category shows its own title and photo, wrong category names fall back to the full shop.
- Speed of the other pages, simulated slow phone: main picture in 1.4 to 2.2 s, no layout shift. Tapping a shop category answers in under 0.2 s.

Not tested: Safari and Firefox, real devices, screen readers, and a real enquiry reaching the inbox.
