/* Layout draft. DATA, LOGO, IMG are injected by build.py */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rs = n => '₹' + Number(n).toLocaleString('en-IN');

const COLORS = [['Red', '#cf2030'], ['Maroon', '#6f1329'], ['Orange', '#ee6c1a'], ['Yellow', '#f6c21c'], ['Green', '#1d8a47'], ['Bottle green', '#0f4634'], ['Sky blue', '#55b4e8'], ['Royal blue', '#1c4fc4'], ['Navy', '#141f42'], ['Black', '#17181c'], ['White', '#ffffff']];
const KITS = [['Cricket', 'cricket'], ['Football', 'football'], ['Hockey', 'hockey'], ['Kabaddi', 'kabaddi'], ['Basketball', 'basketball'], ['Volleyball', 'volleyball'], ['Athletics', 'athletics']];
const CATS = [['Sportswear', 'wear', 1], ['Cricket', 'cricket', 2], ['Football', 'football', 3], ['Hockey', 'hockey', 4], ['Basketball', 'basketball', 5], ['Volleyball', 'volleyball', 6], ['School Uniforms', 'school', 7]];
/* the product that leads each sport on the first screen: search text, short headline */
const LEAD = { Sportswear: ['Pro Match', 'Pro match jersey'], Cricket: ['Leather-Ball Bat', 'Willow cricket bat'], Football: ['Storm', 'Nivia Storm football'], Hockey: ['Alfa', 'Alfa composite stick'], Basketball: ['Graffiti', 'Nivia Graffiti basketball'], Volleyball: ['Mikasa', 'Mikasa match volleyball'], 'School Uniforms': ['House T-shirt', 'School house T-shirt'] };
const BANDS = [['Under ₹300', 0, 299], ['₹300 to ₹500', 300, 500], ['₹501 to ₹1,000', 501, 1000], ['Above ₹1,000', 1001, 1e9]];
const PATTERNS = ['Plain', 'Sash', 'Hoops', 'Stripes', 'Halves'];
const S = { page: 'home', lead: 'Sportswear', cart: [], brand: '', band: '', sport: 'Hockey', main: 0, second: 3, pattern: 'Sash', name: '', num: '', cat: 'All', q: '', item: 4, size: 'M', squad: [['', '', 'M'], ['', '', 'L'], ['', '', 'M']] };

/* ---- pitch markings, drawn to look like each sport's own ground ---- */
const P = 'pathLength="1"';
const MARKS = {
  hockey: `<path ${P} d="M1180-100V1100M300-100V1100"/><path ${P} d="M1180-20A460 460 0 0 0 720 440V560A460 460 0 0 0 1180 1020"/><path class="soft" d="M1180-130A570 570 0 0 0 610 440V560A570 570 0 0 0 1180 1130"/><path ${P} d="M1180 440h56v120h-56"/><circle ${P} cx="960" cy="500" r="7"/>`,
  football: `<path ${P} d="M800-100V1100"/><circle ${P} cx="800" cy="500" r="300"/><circle ${P} cx="800" cy="500" r="7"/><path ${P} d="M60-100V1100M60 170h250v660H60M60 350h100v300H60M310 390a150 150 0 0 1 0 220"/><path ${P} d="M1540-100V1100M1540 170h-250v660h250M1290 390a150 150 0 0 0 0 220"/>`,
  cricket: `<rect x="230" y="395" width="1140" height="210" fill="#c39a5b" stroke="none"/><path ${P} d="M330 395v210M1270 395v210M400 370v260M1200 370v260M230 430h170M230 570h170M1200 430h170M1200 570h170"/><path class="soft" d="M480 110h640a390 390 0 0 1 0 780H480a390 390 0 0 1 0-780z"/>`,
  basketball: `<path ${P} d="M1300-100V1100M240-100V1100"/><path ${P} d="M1300 370H820v260h480"/><circle ${P} cx="820" cy="500" r="130"/><path ${P} d="M1300 50h-150a450 450 0 0 0 0 900h150"/><circle ${P} cx="1215" cy="500" r="24"/><circle ${P} cx="240" cy="500" r="130"/>`,
  volleyball: `<rect ${P} x="250" y="215" width="1100" height="570"/><path ${P} d="M800 150V850"/><path ${P} d="M617 215V785M983 215V785"/><path class="soft" d="M617 215V60M983 215V60M617 785V940M983 785V940"/>`,
  kabaddi: `<rect ${P} x="230" y="190" width="1140" height="620"/><path ${P} d="M800 190V810M230 270h1140M230 730h1140"/><path ${P} d="M530 190V810M1070 190V810"/><path class="soft" d="M420 270V730M1180 270V730"/>`,
  athletics: [0, 1, 2, 3, 4, 5, 6].map(i => `<rect ${P} x="${120 + i * 52}" y="${40 + i * 52}" width="${1360 - i * 104}" height="${920 - i * 104}" rx="${460 - i * 52}"/>`).join(''),
  school: `<rect ${P} x="180" y="230" width="1240" height="540"/><path ${P} d="M180 482h1240M180 518h1240"/><path ${P} d="${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `M${342 + i * 128} 230V770m24 0V230`).join('')}"/><circle ${P} cx="250" cy="500" r="16"/><circle ${P} cx="1350" cy="500" r="16"/>`,

};
MARKS.wear = MARKS.athletics;
const marks = k => `<span class="mk"><svg class="marks" viewBox="0 0 1600 1000" aria-hidden="true">${MARKS[k]}</svg></span>`;

/* ---- the jersey ---- */
const BODY = 'M150 38C168 60 232 60 250 38L312 64C342 78 364 122 388 172L330 206L302 162C299 232 304 330 307 420C240 431 160 431 93 420C96 330 101 232 98 162L70 206L12 172C36 122 58 78 88 64Z';
const FRONT = BODY.replace('C168 60 232 60 250 38', 'C162 82 238 82 250 38');
let uid = 0;
function shirt({ main, second, pattern, name, num, view, cls = '' }) {
  const id = 'j' + (++uid), d = view === 'front' ? FRONT : BODY;
  const lum = h => { const n = parseInt(h.slice(1), 16); return (.299 * (n >> 16) + .587 * (n >> 8 & 255) + .114 * (n & 255)); };
  let txt = pattern === 'Plain' ? second : (lum(main) > 150 ? '#10182b' : '#ffffff');
  if (Math.abs(lum(txt) - lum(main)) < 60) txt = lum(main) > 128 ? '#10182b' : '#ffffff';
  const edge = lum(txt) > 128 ? 'rgba(0,0,0,.5)' : 'rgba(255,255,255,.75)';
  const pat = {
    Plain: '', Sash: `<path d="M70 40L160 40L340 440L230 440Z" fill="${second}"/>`,
    Hoops: [110, 190, 270, 350].map(y => `<rect x="0" y="${y}" width="400" height="40" fill="${second}"/>`).join(''),
    Stripes: [104, 164, 224, 284].map(x => `<rect x="${x - 4}" y="0" width="28" height="440" fill="${second}"/>`).join(''),
    Halves: `<rect x="200" y="0" width="200" height="440" fill="${second}"/>`
  }[pattern];
  const nm = (name || 'YOUR TEAM').toUpperCase().slice(0, 14), n = num === '' || num == null ? '10' : num;
  const art = view === 'front'
    ? `<g transform="translate(112 126) scale(.12)" fill="${txt}">${LOGO_PATHS}</g>`
    : `<text x="200" y="136" text-anchor="middle" font-size="${nm.length > 10 ? 27 : 34}" font-weight="750" letter-spacing="1" fill="${txt}" stroke="${edge}" stroke-width="2" paint-order="stroke">${esc(nm)}</text><text x="200" y="326" text-anchor="middle" font-size="218" font-weight="800" style="font-stretch:78%" fill="${txt}" stroke="${edge}" stroke-width="4" paint-order="stroke">${esc(n)}</text>`;
  const neck = view === 'front' ? 'M147 37C160 88 240 88 253 37' : 'M147 37C166 64 234 64 253 37';
  return `<svg class="shirt ${cls}" viewBox="0 0 400 440" role="img" aria-label="${view} of a ${esc(nm)} jersey"><defs><clipPath id="${id}"><path d="${d}"/></clipPath><linearGradient id="${id}s" x1="0" x2="1"><stop offset=".2" stop-color="#000" stop-opacity=".3"/><stop offset=".36" stop-color="#000" stop-opacity="0"/><stop offset=".6" stop-color="#fff" stop-opacity=".13"/><stop offset=".68" stop-color="#000" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity=".28"/></linearGradient><pattern id="${id}m" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1.3" cy="1.3" r=".75" fill="#000" opacity=".13"/><circle cx="3.8" cy="3.8" r=".75" fill="#000" opacity=".13"/></pattern></defs>
  <g clip-path="url(#${id})"><rect width="400" height="440" fill="${main}"/>${pat}
  <path d="M0 158L72 214L84 200L10 144ZM400 158L328 214L316 200L390 144Z" fill="${second}"/>
  <rect width="400" height="440" fill="url(#${id}m)"/><rect width="400" height="440" fill="url(#${id}s)"/>
  <path d="M98 162C104 130 100 96 88 64M302 162C296 130 300 96 312 64" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="2.5"/>
  <path d="M106 420C122 340 118 300 104 246M294 420C280 350 286 310 298 262M150 424C156 392 152 372 146 352" fill="none" stroke="#000" stroke-opacity=".07" stroke-width="10" stroke-linecap="round"/></g>
  ${view === 'back' ? '' : '<path d="M150 38C166 52 234 52 250 38C238 82 162 82 150 38Z" fill="#000" opacity=".42"/>'}
  <path d="${neck}" fill="none" stroke="${second}" stroke-width="13" stroke-linecap="round"/>${art}</svg>`;
}
const kitOpts = view => ({ main: COLORS[S.main][1], second: COLORS[S.second][1], pattern: S.pattern, name: S.name, num: S.num, view });
const kitHTML = () => shirt({ ...kitOpts('front'), cls: 'front' }) + shirt({ ...kitOpts('back'), cls: 'back' });
const gkey = () => KITS.find(k => k[0] === S.sport)[1];

/* ---- small parts ---- */
const waIco = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2zm5.3 14.2c-.2.6-1.300 1.200-1.800 1.200-.5.100-1 .2-3.300-.700-2.800-1.100-4.500-3.900-4.700-4.100-.1-.2-1.100-1.500-1.100-2.800s.7-2 1-2.300c.2-.3.5-.3.700-.3h.500c.2 0 .4 0 .6.500l.8 2c.1.100.1.300 0 .500l-.8 1c-.1.200-.3.300-.1.600.2.300.8 1.200 1.600 2 1.100 1 2 1.300 2.300 1.400.3.100.4.100.6-.100l.9-1c.2-.300.4-.200.6-.1l1.900.9c.3.100.5.200.5.300.1.100.1.700-.2 1z"/></svg>';
const slot = (n, t) => `<span class="slot">Photo ${n}${t ? ': ' + t : ''}</span>`;
const own = t => `<span class="slot own">${t || 'Your photo'}</span>`;
const search = ph => `<label class="find"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><input data-q type="search" placeholder="${ph}" aria-label="Search products" value="${esc(S.q)}"></label>`;
const JERSEYS = { 'Club Jersey - Dry-Fit': [7, 10, 'Sash'], 'Pro Match Jersey - Dot-Knit': [8, 3, 'Hoops'], 'Sublimation Sports Polo - Blue Wave': [6, 8, 'Halves'], 'Round-Neck Sports Tee': [0, 10, 'Plain'], 'House T-shirt (School)': [3, 4, 'Plain'], 'Polo T-shirt': [5, 10, 'Plain'] };
const POLO = '<path d="M150 38L200 74L250 38L262 58L222 104L200 78L178 104L138 58Z" fill="#fff" stroke="#8d96a8" stroke-width="3"/><path d="M200 78v84" stroke="#8d96a8" stroke-width="4"/>';
const pic = p => { const j = JERSEYS[p.n];
  if (j) return shirt({ main: COLORS[j[0]][1], second: COLORS[j[1]][1], pattern: j[2], view: 'plain' }).replace(/<text[\s\S]*?<\/text>/g, '').replace(/<\/svg>$/, /Polo/.test(p.n) ? POLO + '</svg>' : '</svg>');
  const l = LOOK.find(x => x[0].test(p.n)); return `<svg class="art" viewBox="0 0 200 200" aria-hidden="true">${A[l[1]](l[2], l[3])}</svg>`; };
const inCat = c => DATA.filter(p => p.c === c);
const act = p => p.s.length ? `<button class="add" data-item="${p.i}">Choose size</button>` : `<button class="add" data-add="${p.i}">Add</button>`;
const good = p => `<article class="good"><a href="#" class="box" data-item="${p.i}" aria-label="${esc(p.n)}">${pic(p)}</a><a href="#" data-item="${p.i}">${esc(p.n)}</a><span class="by">${esc(p.b || 'Unbranded')}</span><div class="buy"><span class="price">${rs(p.p)}</span>${act(p)}</div></article>`;

const swatches = (key, label) => `<fieldset><legend>${label} <span data-cn="${key}">${COLORS[S[key]][0]}</span></legend><div class="sw">${COLORS.map((c, i) => `<button type="button" data-sw="${key}" data-i="${i}" aria-label="${c[0]}" aria-pressed="${S[key] === i}"><i style="background:${c[1]}"></i></button>`).join('')}</div></fieldset>`;
const builder = full => `<div class="panel">
  <fieldset><legend>Sport</legend><div class="chips">${KITS.map(k => `<button type="button" class="chip" data-sport="${k[0]}" aria-pressed="${S.sport === k[0]}">${k[0]}</button>`).join('')}</div></fieldset>
  <div class="${full ? 'two' : ''}" style="${full ? '' : 'display:grid;gap:16px'}">${swatches('main', 'Main colour')}${swatches('second', 'Second colour')}</div>
  ${full ? `<fieldset><legend>Pattern</legend><div class="chips">${PATTERNS.map(p => `<button type="button" class="chip" data-pat="${p}" aria-pressed="${S.pattern === p}">${p}</button>`).join('')}</div></fieldset>` : ''}
  <div class="namerow"><label><span class="lab">Team name</span><input class="inp" data-kn maxlength="14" placeholder="Your team" value="${esc(S.name)}"></label><label><span class="lab">Number</span><input class="inp" data-kx inputmode="numeric" maxlength="2" placeholder="10" value="${esc(S.num)}"></label></div>
  <button class="btn wa wide" data-wa="kit">${waIco}Get a price on WhatsApp</button>
  ${full ? '' : '<p class="hint">Sizes, patterns and player names come next, on the <a class="lnk" href="#" data-go="kits">Team kits</a> page.</p>'}</div>`;

const LANES = [['Consult', 'Tell us your sport, squad size and budget.'], ['Design', 'Our designers turn your identity into kit artwork.'], ['Sample', 'Approve fabric, fit and print on a real sample.'], ['Deliver', 'Full squad kits, numbered and named.']];
const lanes = () => `<ol class="lanes ground">${LANES.map((l, i) => `<li class="lane"><b aria-hidden="true">${i + 1}</b><h3>${l[0]}</h3><p>${l[1]}</p></li>`).join('')}</ol>`;
const STORES = [['Doranda, Ranchi', 'C/O Jaypee Sports, Bharti Compound, South Kusai, Doranda, Ranchi 834002'], ['Lalpur, Ranchi', 'G-7, Kali Tower, near Lalpur Thana, HV Road, Lalpur, Ranchi 834001'], ['Gopalpur, Kolkata', 'Siddha Pines, Natunpara, Bablatala, Gopalpur 1, Kolkata 700136']];
const stores = () => STORES.map(s => `<div class="store"><h3>${s[0]}</h3><p>${s[1]}<br><span class="need">Opening hours needed</span></p><div class="btns"><a class="btn line" href="#" data-no>Directions</a><a class="btn line" href="#" data-no>Call</a></div></div>`).join('');

/* ---- pages ---- */
const PAGES = {
  home: () => `
  <div data-stage>${stage()}</div>
  <section class="sec bands"><h2>Shop by budget</h2><div class="band">${BANDS.map((b, i) => `<a href="#" data-band="${i}"><b>${b[0]}</b><span>${DATA.filter(p => p.p >= b[1] && p.p <= b[2]).length} products</span></a>`).join('')}</div></section>
  ${shelf('Sportswear', 'Made in our Ranchi unit')}${shelf('Cricket')}${shelf('Football')}${shelf('Hockey')}
  <section class="pair">${['Basketball', 'Volleyball', 'School Uniforms'].map(c => { const k = CATS.find(x => x[0] === c); return `<a href="#" class="sport ground g-${k[1]}" data-cat="${c}">${marks(k[1])}<b>${c}<small>${inCat(c).length} products from ${rs(Math.min(...inCat(c).map(p => p.p)))}</small></b>${slot(k[2])}</a>`; }).join('')}</section>
  <section class="sec brands"><h2>Brands on our shelves</h2><ul>${brands().map(b => `<li><a href="#" data-brand="${esc(b[0])}">${esc(b[0])}<sup>${b[1]}</sup></a></li>`).join('')}</ul></section>
  <section class="steps ground g-wear"><h2>Order in three steps</h2><ol>${[['Add items', 'Prices are on every product.'], ['Send the list on WhatsApp', 'No account or password needed.'], ['We confirm, then you pay', 'Collect from a store or have it delivered.']].map((l, i) => `<li><b aria-hidden="true">${i + 1}</b><div><h3>${l[0]}</h3><p>${l[1]}</p></div></li>`).join('')}</ol></section>
  <section class="sec" style="padding-bottom:0"><div class="head"><h2>Three stores you can walk into</h2></div>${stores()}</section>
  <section class="sec trust"><figure><img src="${IMG['international-1']}" alt="Jharkhand hockey squad in Jaypee kit"></figure><div><h2>Ordering for a team or a school?</h2><p class="sub">State squads, schools and companies buy from us in bulk, with names, numbers and logos. Tell us what you need and we send a price.</p><div class="btns"><button class="btn wa" data-wa="school">${waIco}Ask for a price</button><button class="btn line" data-go="kits">See team orders</button></div></div></section>
  <section class="sec" style="padding-top:0"><h2 class="mid">Trusted by</h2><ul class="logos ten">${LOGOS.map(l => `<li><img src="${l[1]}" alt="${l[0]}"></li>`).join('')}</ul></section>`,

  kits: () => `<section class="hero ground draw g-${gkey()}" data-ground><div class="hero-l"><h1>Team kits</h1><p>Try your colours here. Add your squad below. We confirm the price before anything is made.</p>${builder(true)}</div>
    <div class="hero-r"><span data-marks>${marks(gkey())}</span><div class="kit" data-kit>${kitHTML()}</div></div></section>
  <section class="sec"><div class="head"><h2>Add your squad</h2><p class="sub">Names, numbers and sizes in one list, so nothing gets lost in a chat.</p></div>
    <div class="squad"><div><div class="rows" data-rows></div><button class="btn line" style="margin-top:14px" data-addrow>Add a player</button></div>
    <div class="tot"><h3>Size count</h3><dl data-tot></dl><label class="consent"><input type="checkbox"><span>Use my number to reply about this order. We do not use it for anything else. <a href="#" data-no>Privacy notice</a></span></label><button class="btn wa wide" data-wa="squad">${waIco}Send kit and squad list</button></div></div></section>
  <section class="ground g-football" style="min-height:clamp(260px,38vw,520px);padding:20px var(--padx);display:flex;align-items:end">${marks('football')}${slot(8, 'a full squad of plain kits laid out on grass, seen from above')}</section>
  <section class="sec" style="padding-bottom:clamp(24px,3vw,40px)"><h2>How a team order runs</h2></section>${lanes()}
  <section class="sec"><div class="head"><h2>Kits we have made</h2></div><div class="more">${[['showcase-1', 'Hockey, red and yellow sash'], ['international-1', 'Jharkhand hockey, black and yellow'], ['international-2', 'Hockey squad, red']].map(x => `<figure><img src="${IMG[x[0]]}" alt="${x[1]}"><figcaption>${x[1]}</figcaption></figure>`).join('')}</div></section>`,

  shop: () => `<div class="shoptop"><h1>Shop</h1><div class="bar"><div class="chips">${['All', ...CATS.map(c => c[0])].map(c => `<button class="chip" data-filter="${c}" aria-pressed="${S.cat === c}">${c}</button>`).join('')}</div>
    <div class="sels"><select class="sel" data-fb aria-label="Brand"><option value="">All brands</option>${brands().map(b => `<option ${S.brand === b[0] ? 'selected' : ''}>${esc(b[0])}</option>`).join('')}</select><select class="sel" data-fp aria-label="Price"><option value="">Any price</option>${BANDS.map((b, i) => `<option value="${i}" ${S.band === String(i) ? 'selected' : ''}>${b[0]}</option>`).join('')}</select><select class="sel" data-sort aria-label="Sort"><option value="">Sort</option><option value="1">Low to high</option><option value="-1">High to low</option></select></div></div></div>
    <section class="sec" style="padding-top:20px"><p class="hint" data-count style="margin-bottom:16px"></p><div class="goods" data-goods></div></section>`,

  product: () => { const p = DATA[S.item]; return `<p class="crumb"><a href="#" data-go="shop">Shop</a> / <a href="#" data-cat="${p.c}">${p.c}</a></p>
    <section class="pdp"><div class="pics"><div class="box">${pic(p)}${own('Your photo: whole product')}</div><div class="box">${pic(p)}${own('Close-up')}</div><div class="box">${pic(p)}${own('In the hand')}</div></div>
    <div class="info"><h1>${esc(p.n)}</h1><p>${esc(p.d)}</p><div><span class="price">${rs(p.p)}</span><p class="hint">We confirm stock and delivery charge on WhatsApp before you pay.</p></div>
    ${p.s.length ? `<div><span class="lab">Size</span><div class="sizes">${p.s.map(s => `<button data-size="${s}" aria-pressed="${s === S.size}">${s}</button>`).join('')}</div></div>` : ''}
    <button class="btn wide" data-add="${p.i}">Add to order</button><button class="btn wa wide" data-wa="item">${waIco}Ask about this item</button>
    ${p.b === 'Jaypee Sports' && p.s.length ? '<p>Ordering for a team? <a class="lnk" href="#" data-go="kits">Make it a team order</a></p>' : ''}
    <dl class="facts"><div><dt>Brand</dt><dd>${esc(p.b || 'Unbranded')}</dd></div><div><dt>Made in</dt><dd>${p.b === 'Jaypee Sports' ? 'India (Ranchi)' : '<span class="need">Country of origin needed</span>'}</dd></div><div><dt>Pick up</dt><dd>Doranda, Lalpur or Gopalpur store</dd></div><div><dt>Returns</dt><dd><span class="need">Your return rule needed</span></dd></div></dl></div></section>
    <div class="stick"><span class="price">${rs(p.p)}</span><button class="btn" data-add="${p.i}">Add to order</button></div>
    <section class="sec" style="padding-top:0"><div class="head"><h2>More in ${p.c.toLowerCase()}</h2></div><div class="goods">${DATA.filter(x => x.c === p.c && x.i !== p.i).slice(0, 4).map(good).join('')}</div></section>`; },

  plan: () => `<div class="plan"><section class="sec"><h1>The plan behind this layout</h1><p class="sub">The shop is the website. A visitor sees a product, its price and an order button before anything else. Each sport stands on its own real ground: blue track, grass, hockey turf, wooden court.</p></section>
  <section class="sec"><h2>Pages</h2><p class="sub">Any product is at most two taps from the home page.</p>
    <div class="map"><div style="--c:#1560b5"><h3>Shop</h3><p>The heart of the site</p><ul><li>One page per sport</li><li>One page per brand</li><li>One page per product, so Google can find each one</li><li>Search, price and brand filters</li></ul></div>
    <div style="--c:var(--leaf)"><h3>Order</h3><p>From list to payment</p><ul><li>Order list with quantities and total</li><li>Sent on WhatsApp</li><li>UPI payment on the site, when you are ready</li></ul></div>
    <div style="--c:var(--track)"><h3>Team orders</h3><p>One page, not the front door</p><ul><li>Bulk price request</li><li>Colour preview and squad list</li><li>Schools and institutions</li></ul></div>
    <div><h3>Help and trust</h3><p>Expected in 2027</p><ul><li>Three stores with map and hours</li><li>About, teams and clients</li><li>Returns, privacy, complaints contact</li></ul></div></div></section>
  <section class="sec"><h2>What each home section does</h2><div class="tbl"><table><thead><tr><th>Section</th><th>Its job</th></tr></thead><tbody>
    <tr><td>Product stage</td><td>One product large, more beside it, all with prices. Seven sport buttons swap the whole stage.</td></tr>
    <tr><td>Shop by budget</td><td>A quick way in for price-led buyers.</td></tr>
    <tr><td>Four sport shelves</td><td>Four products each, sportswear first because it is your own label.</td></tr>
    <tr><td>Three more sports, then brands</td><td>Every remaining product is one tap away.</td></tr>
    <tr><td>Three order steps, then stores</td><td>Answers “how do I buy?” and “are they real?”</td></tr>
    <tr><td>Team orders and client logos</td><td>Bulk buyers get one clear door. The logos reassure everyone.</td></tr></tbody></table></div></section>
  <section class="sec"><h2>2027 checklist for India</h2><div class="tbl"><table><thead><tr><th>Standard</th><th>What it asks</th><th>How this layout handles it</th></tr></thead><tbody>
    <tr><td>Data protection (DPDP Rules)</td><td>Clear notice and consent, main duties from 13 May 2027</td><td>Consent line on forms, privacy page, visitor tracking only after a yes</td></tr>
    <tr><td>E-commerce Rules</td><td>Legal name, address, complaints officer, country of origin, returns</td><td>Slots in the footer and on each product page</td></tr>
    <tr><td>Google speed scores</td><td>Main content in 2.5 s, taps answered in 0.2 s, layout does not jump</td><td>One product image in the first screen, the rest load as you scroll</td></tr>
    <tr><td>Accessibility (WCAG 2.2 AA)</td><td>Readable contrast, large tap areas, works by keyboard</td><td>Main buttons at least 44 px tall, white text only on deep colours</td></tr>
    <tr><td>Phone first</td><td>One-handed use</td><td>Bottom menu, and an order button that stays on screen on product pages</td></tr>
    <tr><td>Local languages</td><td>Hindi, later Bengali</td><td>Anek, an Indian type family, has matching Hindi and Bengali letters</td></tr></tbody></table></div></section>
  <section class="sec"><h2>Photos and credits</h2><p class="sub">No faces in any generated photo. Three options each, at up to 0.75 credits per option. You have 995.</p><div class="tbl"><table><thead><tr><th>No.</th><th>Photo</th><th>Where</th><th class="n">Credits, at most</th></tr></thead><tbody>
    ${['Folded plain jersey, shorts and shoes on a blue running track', 'Bat, ball and stumps on a cricket pitch, from above', 'Football on the centre spot, cut grass, from above', 'Stick and ball on wet blue turf beside a white line', 'Basketball on a wooden court, long shadow', 'Volleyball on a teal court at the net line', 'Folded house T-shirts in four colours on a school ground', 'A full squad of plain kits laid out on grass, from above'].map((r, i) => `<tr><td>${i + 1}</td><td>${r}</td><td>${i < 7 ? 'Sport shelf and sport page' : 'Team orders page'}</td><td class="n">2.25</td></tr>`).join('')}
    </tbody><tfoot><tr><td></td><td>Total</td><td></td><td class="n">18.00</td></tr></tfoot></table></div>
    <p class="sub">The 36 products need your real photos. A generated picture of something you sell would mislead buyers. Phone photos are fine. Higgsfield can cut out the background so they all match, and I will quote that before spending.</p></section>
  <section class="sec"><h2>What I need from you</h2><ol class="asks">
    <li><b>Product photos:</b> all 36 in the end. Start with the seven that lead each sport on the first screen.</li>
    <li><b>Shop rules:</b> returns, exchange, delivery areas and charge, how people pay.</li>
    <li><b>Prices:</b> check the 36 prices, and add MRP where you sell below it.</li>
    <li><b>Exact items:</b> nine listings name two brands, such as “SG / Cosco” or “Adidas / PUMA”. A buyer needs to know which one arrives, so each should become one exact product.</li>
    <li><b>Country of origin</b> for the brands you resell.</li>
    <li><b>Legal details:</b> GST number, and the name of the person who handles complaints.</li>
    <li><b>ISO certificate:</b> the site says ISO 9001:2008. That version has been replaced by ISO 9001:2015. Send the current certificate, or I leave the claim out.</li>
    <li><b>Stores:</b> opening hours and one photo of each shop front.</li></ol></section></div>`
};
const brands = () => Object.entries(DATA.reduce((m, p) => (p.b && (m[p.b] = (m[p.b] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);
const lead = c => inCat(c).find(p => p.n.includes(LEAD[c][0]));
const stage = () => { const c = S.lead, k = CATS.find(x => x[0] === c)[1], p = lead(c), rest = inCat(c).filter(x => x !== p).slice(0, 3);
  return `<section class="stage ground draw g-${k}">${marks(k)}
    <div class="tabs" role="group" aria-label="Choose a sport">${CATS.map(x => `<button data-lead="${x[0]}" aria-pressed="${x[0] === c}"><i>${pic(lead(x[0]))}</i>${x[0].replace(' Uniforms', '')}</button>`).join('')}</div>
    <div class="lead"><div class="say"><h1>Sports gear and sportswear from Ranchi, since 1997</h1><h2>${LEAD[c][1]}</h2><p>${esc(p.d)}</p>
      <div class="go"><span class="price">${rs(p.p)}</span>${p.s.length ? `<button class="btn white" data-item="${p.i}">Choose size</button>` : `<button class="btn white" data-add="${p.i}">Add to order</button>`}</div></div>
    <a href="#" class="big" data-item="${p.i}" aria-label="${esc(p.n)}">${pic(p)}</a>
    <div class="also">${rest.map(r => `<a href="#" data-item="${r.i}"><i>${pic(r)}</i><span>${esc(r.n.replace(/ \(.*\)/, ''))}<b>${rs(r.p)}</b></span></a>`).join('')}<button class="all" data-cat="${c}">See all ${inCat(c).length} in ${c.toLowerCase()}</button></div></div></section>`; };
const shelf = (c, note) => { const [, k, n] = CATS.find(x => x[0] === c); return `<section class="shelf"><a href="#" class="sport ground g-${k}" data-cat="${c}">${marks(k)}<b>${c}<small>${note || inCat(c).length + ' products'}</small></b>${slot(n)}</a><div class="row">${inCat(c).slice(0, 4).map(good).join('')}</div></section>`; };


const TAB = [['Home', 'home', '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>'], ['Shop', 'shop', '<path d="M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0"/>'], ['Stores', '', '<path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.4"/>'], ['Teams', 'kits', '<path d="M8 4L3 7l2 5 2-1v9h10v-9l2 1 2-5-5-3c-1 3-7 3-8 0z"/>'], ['Order', 'order', '<path d="M6 4h12v16l-3-2-3 2-3-2-3 2zM9 9h6M9 13h6"/>']];
const go = p => `href="#" ${p ? `data-go="${p}"` : 'data-no'}`;
const bag = () => S.cart.reduce((n, l) => n + l.q, 0);
function shell() {
  return `<header class="hdr"><a class="logo" href="#" data-go="home" aria-label="Jaypee Sports home">${LOGO}</a>${search('Search bats, balls, jerseys')}<nav aria-label="More"><a ${go('shop')}>All products</a><a ${go('kits')}>Team orders</a><a ${go()}>Stores</a></nav><button class="bag" data-order>Order<i data-bag>${bag()}</i></button></header>
  ${S.page === 'home' || S.page === 'shop' ? '' : `<nav class="cats" aria-label="Sports">${CATS.map(c => `<a href="#" data-cat="${c[0]}" ${S.page === 'shop' && S.cat === c[0] ? 'aria-current="true"' : ''}>${c[0]}</a>`).join('')}</nav>`}
  <main>${PAGES[S.page]()}</main>
  <footer class="ft"><div class="in"><div><a class="logo" href="#" data-go="home" aria-label="Jaypee Sports home">${LOGO}</a><p style="margin-top:14px">Quality Par Excellence, since 1997.</p></div>
  <div><h3>Buy</h3><a ${go('shop')}>All products</a><a href="#" data-cat="Sportswear">Sportswear</a><a ${go('kits')}>Team orders</a></div><div><h3>Help</h3><a ${go()}>Stores</a><a ${go()}>Returns and delivery</a><a ${go()}>Privacy notice</a></div>
  <div><h3>Jaypee Sports Sales Pvt. Ltd.</h3><p>Bharti Compound, South Kusai, Doranda, Ranchi 834002<br>+91 91551 42770<br>Jaypeesports@gmail.com</p><p class="need" style="margin-top:8px">GST number and complaints contact needed</p></div></div></footer>
  <nav class="tabbar" aria-label="Quick menu">${TAB.map(t => `<a ${t[1] === 'order' ? 'href="#" data-order' : go(t[1])} aria-current="${t[1] === S.page}"><svg viewBox="0 0 24 24" aria-hidden="true">${t[2]}</svg><span>${t[0]}${t[1] === 'order' ? ` <em data-bag>${bag()}</em>` : ''}</span></a>`).join('')}</nav>`;
}

/* ---- behaviour ---- */
const clear = () => { S.q = S.brand = S.band = ''; };
function render(top = true) {
  $('#app').innerHTML = S.page === 'plan' ? PAGES.plan() : shell();
  document.body.style.paddingBottom = S.page === 'plan' ? '0' : '';
  $$('.review button').forEach(b => b.setAttribute('aria-current', b.dataset.go === S.page));
  if (S.page === 'shop') goods(); if (S.page === 'kits') rows();
  if (top) scrollTo({ top: 0, behavior: 'instant' });
}
const kit = () => { const k = $('[data-kit]'); if (k) k.innerHTML = kitHTML(); };
function goods() {
  const s = +($('[data-sort]').value || 0), q = S.q.trim().toLowerCase();
  let l = DATA.filter(p => (S.cat === 'All' || p.c === S.cat) && (!S.brand || p.b === S.brand) && (S.band === '' || (p.p >= BANDS[S.band][1] && p.p <= BANDS[S.band][2])) && (!q || (p.n + p.b + p.c).toLowerCase().includes(q)));
  if (s) l = [...l].sort((a, b) => s * (a.p - b.p));
  $('[data-goods]').innerHTML = l.map(good).join('') || '<p>No match. Try a sport name, or ask us on WhatsApp.</p>';
  $('[data-count]').textContent = l.length === 1 ? '1 product' : `${l.length} products`;
}
function rows() {
  $('[data-rows]').innerHTML = S.squad.map((r, i) => `<div class="r"><input class="inp" data-r="${i}" data-f="0" placeholder="Player ${i + 1}" aria-label="Name of player ${i + 1}" value="${esc(r[0])}"><input class="inp" data-r="${i}" data-f="1" inputmode="numeric" maxlength="2" placeholder="No." aria-label="Number" value="${esc(r[1])}"><select class="inp" data-r="${i}" data-f="2" aria-label="Size">${['S', 'M', 'L', 'XL', 'XXL'].map(s => `<option ${s === r[2] ? 'selected' : ''}>${s}</option>`).join('')}</select><button data-del="${i}" aria-label="Remove player ${i + 1}">×</button></div>`).join('');
  totals();
}
const count = () => ['S', 'M', 'L', 'XL', 'XXL'].map(s => [s, S.squad.filter(r => r[2] === s).length]);
const totals = () => $('[data-tot]').innerHTML = count().map(c => `<div><dt>${c[0]}</dt><dd>${c[1]}</dd></div>`).join('');
function add(i) {
  const p = DATA[i], z = p.s.length ? S.size : '', l = S.cart.find(x => x.i === i && x.z === z);
  l ? l.q++ : S.cart.push({ i, z, q: 1 }); $$('[data-bag]').forEach(b => b.textContent = bag());
}
function order() {
  const t = S.cart.reduce((n, l) => n + l.q * DATA[l.i].p, 0);
  $('#order .ob').innerHTML = S.cart.length ? `<ul>${S.cart.map((l, n) => `<li><i>${pic(DATA[l.i])}</i><div><b>${esc(DATA[l.i].n)}</b><span>${l.z ? 'Size ' + l.z + ', ' : ''}${rs(DATA[l.i].p)} each</span></div><div class="qty"><button data-q="-1" data-l="${n}" aria-label="One less">−</button><output>${l.q}</output><button data-q="1" data-l="${n}" aria-label="One more">+</button></div></li>`).join('')}</ul><p class="sum"><span>Total</span><span class="price">${rs(t)}</span></p><p class="hint">Delivery is confirmed in the chat before you pay.</p><button class="btn wa wide" data-wa="cart">${waIco}Send order on WhatsApp</button>` : '<p>Your order is empty. Add a product to start.</p><button class="btn wide" data-close data-go="shop">See all products</button>';
  if (!$('#order').open) $('#order').showModal();
}
function wa(kind) {
  const k = `Sport: ${S.sport}\nColours: ${COLORS[S.main][0]} and ${COLORS[S.second][0]}\nPattern: ${S.pattern}\nTeam name: ${S.name || 'not decided'}`;
  const p = DATA[S.item];
  const t = { cart: `Hi Jaypee Sports, I want to order:\n\n${S.cart.map(l => `${l.q} x ${DATA[l.i].n}${l.z ? ' (' + l.z + ')' : ''} - ${rs(l.q * DATA[l.i].p)}`).join('\n')}\n\nTotal: ${rs(S.cart.reduce((n, l) => n + l.q * DATA[l.i].p, 0))}\nCollect from store or deliver to: `, kit: `Hi Jaypee Sports, I want a price for a team kit.\n\n${k}`, school: 'Hi Jaypee Sports, I need a quotation for our school or organisation.', item: `Hi Jaypee Sports, is this in stock?\n\n${p.n}\n${rs(p.p)}${p.s.length ? '\nSize: ' + S.size : ''}`,
    squad: `Hi Jaypee Sports, here is our team order.\n\n${k}\n\nPlayers: ${S.squad.length}\n${S.squad.map((r, i) => `${i + 1}. ${r[0] || 'Name'} / ${r[1] || 'No.'} / ${r[2]}`).join('\n')}\n\n${count().filter(c => c[1]).map(c => c[0] + ' x ' + c[1]).join(', ')}` }[kind];
  $('#wa pre').textContent = t; $('#wa').showModal();
}
document.addEventListener('click', e => {
  const b = e.target.closest('button,a'); if (!b) return; const d = b.dataset;
  if (b.tagName === 'A') e.preventDefault();
  if (d.go) { $$('dialog[open]').forEach(x => x.close()); S.page = d.go; clear(); if (d.go === 'shop') S.cat = 'All'; render(); }
  else if (d.lead) { S.lead = d.lead; const x = $('.tabs').scrollLeft; $('[data-stage]').innerHTML = stage(); $('.tabs').scrollLeft = x; $(`[data-lead="${d.lead}"]`).focus({ preventScroll: true }); }
  else if (d.q) { const l = S.cart[+d.l]; l.q += +d.q; if (l.q < 1) S.cart.splice(+d.l, 1); $$('[data-bag]').forEach(x => x.textContent = bag()); order(); }
  else if (d.band) { clear(); S.page = 'shop'; S.cat = 'All'; S.band = d.band; render(); }
  else if (d.brand) { clear(); S.page = 'shop'; S.cat = 'All'; S.brand = d.brand; render(); }
  else if ('order' in d) order();
  else if (d.sport) { S.sport = d.sport; $$('[data-sport]').forEach(x => x.setAttribute('aria-pressed', x === b)); const g = $('[data-ground]'); g.className = `hero ground draw g-${gkey()}`; $('[data-marks]').innerHTML = marks(gkey()); }
  else if (d.sw) { S[d.sw] = +d.i; $$(`[data-sw=${d.sw}]`).forEach(x => x.setAttribute('aria-pressed', x === b)); $(`[data-cn=${d.sw}]`).textContent = COLORS[d.i][0]; kit(); }
  else if (d.pat) { S.pattern = d.pat; $$('[data-pat]').forEach(x => x.setAttribute('aria-pressed', x === b)); kit(); }
  else if (d.cat) { clear(); S.page = 'shop'; S.cat = d.cat; render(); }
  else if (d.filter) { S.cat = d.filter; $$('[data-filter]').forEach(x => x.setAttribute('aria-pressed', x === b)); goods(); }
  else if (d.item) { S.item = +d.item; S.page = 'product'; render(); }
  else if (d.size) { S.size = d.size; $$('[data-size]').forEach(x => x.setAttribute('aria-pressed', x === b)); }
  else if (d.add) { add(+d.add); b.textContent = 'Added'; }
  else if ('addrow' in d) { S.squad.push(['', '', 'M']); rows(); }
  else if (d.del) { S.squad.splice(+d.del, 1); rows(); }
  else if (d.wa) wa(d.wa);
  else if ('close' in d) b.closest('dialog').close();
});
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if ('kn' in d) { S.name = t.value; kit(); } else if ('kx' in d) { t.value = S.num = t.value.replace(/\D/g, ''); kit(); }
  else if (d.r) { S.squad[+d.r][+d.f] = t.value; if (d.f === '2') totals(); }
  else if ('sort' in d) goods(); else if ('fb' in d) { S.brand = t.value; goods(); } else if ('fp' in d) { S.band = t.value; goods(); }
  else if ('q' in d) { S.q = t.value; if (S.page === 'shop') goods(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && 'q' in e.target.dataset && S.page !== 'shop') { S.page = 'shop'; S.cat = 'All'; render(); } });
render();
