/* Jaypee Sports: home page product rows and sport rail. Prices always come from data/shop.csv. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };

  /* The four editor picks. "find" is the exact Item Name in the product list, "q" the shop search it opens. */
  var PICKS = [
    { find: "Sublimation Sports Polo - Blue Wave", q: "blue wave" },
    { find: "Club Jersey - Dry-Fit", q: "club jersey" },
    { find: "Polyester Tracksuit Set", q: "tracksuit", sub: "Jacket + lowers" },
    { find: "Sports Shorts", q: "sports shorts", sub: "Training & matches" }
  ];
  var GEAR = [
    { find: "NIVIA Shining Star Football (Size 5)", q: "shining star" },
    { find: "Cosco Cricket Tennis Balls (Light / Heavy Weight - Pack of 6)", q: "cosco tennis balls" },
    { find: "NIVIA Graffiti Basketball (Size 7)", q: "graffiti" },
    { find: "NIVIA G-2020 Volleyball (Size 4)", q: "g-2020" }
  ];
  var FILTERS = {
    Jerseys: /\bjersey\b/i,
    Polos: /\bpolo\b/i,
    Sets: /\bset\b/i,
    Shorts: /\bshorts\b/i
  };
  var SPORTS = ["Football", "Cricket", "Basketball", "Volleyball", "Hockey"];
  var ARROW = '<svg viewBox="0 0 22 16" aria-hidden="true"><path d="M1 8h19M14 2l6 6-6 6"/></svg>';

  var products = [];
  var wear = $("#wearGrid"), gear = $("#gearGrid"), status = $("#wearStatus");
  var buttons = Array.prototype.slice.call(document.querySelectorAll("[data-filter]"));

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function config(p) { return PICKS.concat(GEAR).filter(function (c) { return c.find === p.name; })[0] || {}; }

  function tile(p) {
    var c = config(p), l = JP.label(p);
    var li = el("li"), a = el("a", "tile"), well = el("span", "well");
    a.href = JP.link(p, products, c.q);
    JP.fillWell(well, p);
    a.appendChild(well);
    a.appendChild(el("span", "tile-name", l.title));
    a.appendChild(el("span", "tile-sub", c.sub || l.sub || p.brand));
    a.appendChild(el("span", "tile-price", JP.rupees(p.price)));
    var go = el("span", "tile-go", "View in shop");
    go.insertAdjacentHTML("beforeend", ARROW);
    a.appendChild(go);
    li.appendChild(a);
    return li;
  }
  function fill(grid, list) {
    grid.textContent = "";
    list.forEach(function (p) { grid.appendChild(tile(p)); });
    grid.setAttribute("aria-busy", "false");
  }

  /* Featured items that are listed and in stock. A missing one is replaced by the next in-stock item. */
  function featured(picks, pool) {
    var list = picks.map(function (c) { return products.filter(function (p) { return p.name === c.find && p.inStock; })[0]; }).filter(Boolean);
    pool.forEach(function (p) { if (list.length < 4 && p.inStock && list.indexOf(p) < 0) list.push(p); });
    return list;
  }
  function sportswear() { return products.filter(function (p) { return p.category === "Sportswear"; }); }

  function show(name) {
    buttons.forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-filter") === name)); });
    if (!products.length) return;
    var list = name === "All" ? featured(PICKS, sportswear()) : sportswear().filter(function (p) { return FILTERS[name].test(p.name) && p.inStock; });
    fill(wear, list);
    if (!list.length) {
      var li = el("li", "row-note", "Nothing in stock here right now. ");
      var a = el("a", "text-link", "See all sportswear");
      a.href = "shop.html?c=Sportswear";
      li.appendChild(a);
      wear.appendChild(li);
    }
    status.textContent = list.length + (list.length === 1 ? " product" : " products") + (name === "All" ? " featured" : " in " + name);
  }
  buttons.forEach(function (b) { b.addEventListener("click", function () { show(b.getAttribute("data-filter")); }); });

  function failed(grid, shopLink) {
    grid.textContent = "";
    grid.setAttribute("aria-busy", "false");
    var li = el("li", "row-note", "Prices did not load. ");
    var again = el("button", "btn btn-ink", "Try again");
    again.type = "button";
    again.addEventListener("click", start);
    var a = el("a", "text-link", "Open the shop");
    a.href = shopLink;
    li.appendChild(again);
    li.appendChild(a);
    grid.appendChild(li);
  }
  function start() {
    JP.load().then(function (list) {
      products = list;
      var on = buttons.filter(function (b) { return b.getAttribute("aria-pressed") === "true"; })[0];
      show(on ? on.getAttribute("data-filter") : "All");
      fill(gear, featured(GEAR, products.filter(function (p) { return SPORTS.indexOf(p.category) > -1; })));
    }).catch(function () {
      failed(wear, "shop.html?c=Sportswear");
      failed(gear, "shop.html");
    });
  }
  start();

  /* ---------- Sport rail: native scrolling, with buttons that stop at each end ---------- */
  var rail = $("#rail"), prev = $("#railPrev"), next = $("#railNext");
  function ends() {
    var max = rail.scrollWidth - rail.clientWidth;
    prev.disabled = rail.scrollLeft <= 4;
    next.disabled = rail.scrollLeft >= max - 4;
  }
  function move(dir) {
    var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var a = rail.children[0].getBoundingClientRect(), b = rail.children[1].getBoundingClientRect();
    rail.scrollBy({ left: dir * (b.left - a.left), behavior: calm ? "auto" : "smooth" });
  }
  prev.addEventListener("click", function () { move(-1); });
  next.addEventListener("click", function () { move(1); });
  rail.addEventListener("scroll", ends, { passive: true });
  window.addEventListener("resize", ends);
  ends();
})();
