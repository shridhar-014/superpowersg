/* Jaypee Sports: product list and drawings, shared by the home page and the shop.
   Products come from data/shop.csv (edit it like a spreadsheet). */
window.JP = (function () {
  "use strict";

  var ORDER_KEY = "jp-shop-order";
  var IMG_OK = /^[\w.-]+\.(jpe?g|png|webp|avif)$/i;

  function rupees(n) { return "₹" + Math.round(n).toLocaleString("en-IN"); }

  /* ---------- CSV (plain spreadsheet format) ---------- */
  function parseCSV(text) {
    var rows = [], row = [], field = "", inQ = false;
    text = text.replace(/^\uFEFF/, "");
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (inQ) {
        if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false; }
        else field += c;
      } else if (c === '"') { inQ = true; }
      else if (c === ",") { row.push(field); field = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field); field = "";
        if (row.length > 1 || row[0] !== "") rows.push(row);
        row = [];
      } else field += c;
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    return rows;
  }
  function key(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""); }
  function toObjects(rows) {
    if (!rows.length) return [];
    var h = rows[0].map(key);
    return rows.slice(1)
      .filter(function (r) { return r.some(function (c) { return String(c).trim() !== ""; }); })
      .map(function (r) { var o = {}; h.forEach(function (k, i) { o[k] = (r[i] || "").trim(); }); return o; });
  }
  function num(s) { var n = parseFloat(String(s || "").replace(/[^0-9.]/g, "")); return isNaN(n) ? 0 : n; }
  function pipeList(s) { return String(s || "").split("|").map(function (x) { return x.trim(); }).filter(Boolean); }

  /* A row without a name or a price is skipped, so a missing price never shows as free. */
  function toProduct(r, i) {
    var name = r.item_name;
    var price = num(r.price_inr || r.price);
    if (!name || !(price > 0)) return null;
    var mrp = num(r.mrp_inr || r.mrp);
    var stock = String(r.in_stock || "yes").toLowerCase();
    var img = (r.image_file || "").trim();
    return {
      id: key(name),
      order: i,
      name: name,
      category: r.category || "Other",
      brand: r.brand || "",
      price: price,
      mrp: mrp > price ? mrp : 0,
      sizes: pipeList(r.sizes),
      desc: r.description || "",
      image: IMG_OK.test(img) ? "assets/products/" + img : "",
      inStock: !(stock === "no" || stock === "n" || stock === "0" || stock === "false"),
      tag: r.tag || "",
    };
  }

  function load() {
    return fetch("data/shop.csv?t=" + Date.now(), { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
      .then(function (text) {
        var seen = {};
        var list = toObjects(parseCSV(text)).map(toProduct).filter(function (p) {
          if (!p || seen[p.id]) return false;
          seen[p.id] = true;
          return true;
        });
        if (!list.length) throw new Error("empty");
        return list;
      });
  }

  /* ---------- Search, used by the shop and to check home page links ---------- */
  function matches(p, cat, q) {
    if (cat && cat !== "All" && p.category !== cat) return false;
    var words = String(q || "").toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return true;
    var hay = (p.name + " " + p.brand + " " + p.category + " " + p.desc + " " + p.tag).toLowerCase();
    return words.every(function (w) { return hay.indexOf(w) > -1; });
  }

  /* "NIVIA Graffiti Basketball (Size 7)" becomes "Graffiti Basketball" + "NIVIA / Size 7" */
  function label(p) {
    var m = p.name.match(/^(.*?)\s*(?:\(([^)]*)\))?$/), title = m[1], extra = (m[2] || "").split(" - ").pop();
    var own = p.brand === "Jaypee Sports";
    if (own) {
      var i = title.indexOf(" - ");
      if (i > -1) { extra = title.slice(i + 3); title = title.slice(0, i); }
      return { title: title, sub: extra };
    }
    var brand = p.brand;
    if (brand && title.toLowerCase().indexOf(brand.toLowerCase() + " ") === 0) {
      brand = title.slice(0, brand.length);
      title = title.slice(brand.length + 1);
    }
    return { title: title, sub: [brand, extra].filter(Boolean).join(" / ") };
  }

  /* A shop link that opens exactly this product: the shortest search that finds it alone. */
  function link(p, list, preferred) {
    var l = label(p);
    var q = [preferred, l.title.toLowerCase(), p.name].filter(Boolean).filter(function (s) {
      var hit = list.filter(function (x) { return matches(x, p.category, s); });
      return hit.length === 1 && hit[0] === p;
    })[0] || p.name;
    return "shop.html?" + new URLSearchParams({ c: p.category, q: q }).toString();
  }

  /* ---------- Order count (the order itself lives in the shop) ---------- */
  function orderCount() {
    try {
      var o = JSON.parse(localStorage.getItem(ORDER_KEY) || "[]");
      return Array.isArray(o) ? o.reduce(function (n, l) { return n + (Math.max(0, parseInt(l && l.qty, 10)) || 0); }, 0) : 0;
    } catch (e) { return 0; }
  }

  /* ---------- Line drawings, shown until a real photo is added ---------- */
  var BODY = '<path class="f" d="M38 12Q50 16 62 12L79 19Q82 21 84 26L94 44L76 52L72 43L74 89Q50 92 26 89L28 43L24 52L6 44L16 25Q18 21 21 19Z"/>';
  var NECK = '<path class="d" d="M38 12Q50 28 62 12Q51 37 38 12Z"/>';
  var SEAMS = '<path class="h" d="M23 19Q33 36 28 43M77 19Q67 36 72 43M8 41L25 49M92 41L75 49M27 86Q50 89 73 86M28 43L34 63M72 43L67 56M68 73L73 83M26 81L31 71"/>';
  var COLLAR = '<path class="w" d="M37 13L41 9L50 21L41 26ZM63 13L59 9L50 21L59 26ZM49 21V34H51V21"/>';
  function balls(at, r, inner) {
    return at.map(function (p) { return '<g transform="translate(' + p[0] + " " + p[1] + ") rotate(" + p[2] + ')"><circle class="f" r="' + r + '"/>' + inner + "</g>"; }).join("");
  }
  var DRAW = {
    polo: BODY + NECK + SEAMS + COLLAR,
    polowave: BODY + NECK + SEAMS + COLLAR + '<path d="M27 60Q50 45 73 52M27 65Q50 50 73 57M27 72Q50 57 73 64"/>',
    jersey: '<g class="lt">' + BODY + "</g>" + NECK + SEAMS,
    match: BODY + NECK + SEAMS + '<path d="M28 48L50 59L72 48M28 53L50 64L72 53M28 58L50 69L72 58"/>',
    suit: BODY + NECK + SEAMS + '<path class="f" d="M39 14V7H61V14L50 22ZM50 21V90M31 57L39 67M69 57L61 67M15 28L2 77L14 81L26 49L7 44M85 28L98 77L86 81L74 49L93 44"/><path d="M37 15L27 29M63 15L73 29"/>',
    shorts: '<path class="f" d="M21 22H79L91 77L56 82L50 54L44 82L9 77Z"/><path d="M21 28H79M23 22L16 77M77 22L84 77M50 28L48 37M50 28L52 40M20 32L28 44M80 32L72 44M10 74L44 79M90 74L56 79"/>',
    lowers: '<path class="f" d="M31 8H69L77 92H57L50 38L43 92H23Z"/><path d="M31 14H69M35 14L28 92M65 14L72 92M50 14L48 24M50 14L52 26M24 88H43M57 88H77"/>',
    cap: '<path class="f" d="M16 60C15 36 31 23 50 23S83 36 82 58Z"/><path d="M50 23C40 32 36 44 36 56M50 23C61 32 66 44 67 55"/><circle class="f" cx="50" cy="22" r="2.2"/><path class="d" d="M16 60C36 53 64 53 82 58C91 61 97 66 95 73C76 63 42 62 14 69Z"/>',
    uniform: '<path class="f" d="M30 55H70L76 94H57L50 72L43 94H24Z"/><g class="lt"><path class="f" d="M38 8L50 14L62 8L76 15L87 37L76 43L71 34V57H29V34L24 43L13 37L24 15Z"/></g><path class="d" d="M38 8L50 14L62 8L64 13L55 22L50 15L45 22L36 13Z"/><path d="M50 16V57M56 30H64V38H56Z"/>',
    football: '<circle class="f" cx="50" cy="50" r="37"/><path d="M50 30L67 43L61 63H39L33 43ZM50 30V19M33 43L21 38M67 43L80 38M39 63L33 73M61 63L69 73"/><path class="d" d="M40 15L50 20L60 15M14 44L22 38L23 25M86 44L79 38L77 25M24 76L33 72L40 85M76 76L68 72L60 85"/>',
    basketball: '<g class="lt"><circle class="f" cx="50" cy="50" r="37"/></g><path d="M14 56Q50 41 86 44M43 14Q55 49 57 86M15 37Q43 44 41 86M59 14Q53 52 85 62"/>',
    volleyball: '<circle class="f" cx="50" cy="50" r="37"/><path d="M50 50Q38 29 59 14M50 50Q72 53 80 71M50 50Q40 67 17 65M31 19Q18 48 36 61M23 24Q16 43 26 64M46 38Q70 34 86 56M49 28Q70 24 86 44M39 61Q55 80 78 74M29 65Q42 84 67 83"/>',
    tennis: balls([[25, 31, 0], [50, 31, 50], [75, 31, 110], [25, 67, 200], [50, 67, 20], [75, 67, 300]], 12.2, '<path d="M-10 -6Q3 -9 4 11"/>'),
    season: '<g class="lt"><circle class="f" cx="50" cy="50" r="33"/></g><path d="M43 18C34 38 34 62 43 82M57 18C66 38 66 62 57 82"/><path stroke-dasharray="2.4 2.4" d="M47 17C38 38 38 62 47 83M53 17C62 38 62 62 53 83"/>',
    bat: '<g transform="translate(50 50) rotate(32)"><path class="f" d="M-3 -43H3V-18L10 -11V41Q0 44 -10 41V-11L-3 -18Z"/><path d="M-3 -33H3M-3 -30H3M-3 -27H3M-9 -5L0 6L9 -5M0 6V41"/></g><circle class="f" cx="71" cy="77" r="10"/><path d="M66 68Q73 77 79 83M65 70Q71 79 77 85"/>',
    stumps: '<path class="f" d="M27 22Q30 18 33 22V86H27ZM47 22Q50 18 53 22V86H47ZM67 22Q70 18 73 22V86H67Z"/><path d="M29 17H49M51 17H71M27 38H33M47 38H53M67 38H73"/><path class="d" d="M20 86H80V90H20Z"/>',
    pads: [0, 40].map(function (x) { return '<g transform="translate(' + x + ' 0)"><path class="f" d="M17 26Q17 12 30 12T43 26V78Q43 90 30 90T17 78Z"/><path d="M24 18V48M30 14V48M36 18V48M24 62V86M30 62V88M36 62V86"/><path class="d" d="M15 48H45V62H15Z"/></g>'; }).join(""),
    stick: '<path class="f" d="M74 6L81 9L46 78C39 92 18 94 13 80C12 74 19 72 21 77C23 83 32 81 36 74Z"/><path d="M71 12L78 16M69 17L76 20M66 22L73 26M63 28L70 32"/><g class="lt"><circle class="f" cx="73" cy="80" r="8"/></g>',
    hockeyballs: balls([[34, 40, 0], [66, 40, 40], [50, 67, 80]], 15.5, '<path stroke-dasharray=".1 4.5" stroke-width="1.6" d="M-9 -7Q0 -12 9 -7M-12 0H12M-9 7Q0 12 9 7"/>'),
    keeper: '<path class="f" d="M18 50C18 24 33 11 50 11S82 24 82 50V66Q69 88 50 88T18 66Z"/><path class="w" d="M29 46Q50 35 71 46V64Q61 77 50 77T29 64Z"/><path d="M38 42V72M46 40V77M54 40V77M62 42V72M29 54H71M29 63H71M26 26Q50 10 74 26"/>',
    kit: '<path class="f" d="M22 34H78V84H22ZM38 34V26Q38 20 44 20H56Q62 20 62 26V34"/><path d="M22 48H78M50 44V54"/>'
  };
  var RULES = [
    [/blue wave/i, "polowave"], [/polo/i, "polo"], [/pro match/i, "match"], [/track\s?suit/i, "suit"], [/shorts/i, "shorts"], [/lowers|track pant/i, "lowers"], [/\bcap\b/i, "cap"],
    [/uniform set/i, "uniform"], [/jersey|tee\b|t-shirt/i, "jersey"], [/gloves|pads/i, "pads"], [/stumps/i, "stumps"], [/tennis balls/i, "tennis"], [/leather cricket ball|season/i, "season"], [/bat\b/i, "bat"],
    [/hockey ball/i, "hockeyballs"], [/goalkeeper/i, "keeper"], [/stick/i, "stick"], [/football/i, "football"], [/basketball/i, "basketball"], [/volleyball/i, "volleyball"]
  ];
  function draw(name) { return '<svg class="art" viewBox="0 0 100 100" aria-hidden="true" focusable="false">' + (DRAW[name] || DRAW.kit) + "</svg>"; }
  function drawingFor(p) {
    var hit = RULES.filter(function (r) { return r[0].test(p.name); })[0] || RULES.filter(function (r) { return r[0].test(p.category); })[0];
    return draw(hit ? hit[1] : "kit");
  }

  /* Fills a square well with the product photo, or a labelled drawing if there is none. */
  function fillWell(well, p, alt) {
    function drawing() {
      well.innerHTML = drawingFor(p);
      var n = document.createElement("span");
      n.className = "well-note";
      n.textContent = "Drawing";
      well.appendChild(n);
    }
    if (!p.image || fillWell.bad[p.image]) return drawing();
    var img = new Image();
    img.alt = alt || "";
    img.loading = "lazy";
    img.decoding = "async";
    img.width = img.height = 600;
    img.addEventListener("error", function () { fillWell.bad[p.image] = true; drawing(); });
    img.src = p.image;
    well.appendChild(img);
  }
  fillWell.bad = {};

  return { ORDER_KEY: ORDER_KEY, rupees: rupees, load: load, matches: matches, label: label, link: link, orderCount: orderCount, draw: draw, fillWell: fillWell };
})();
