/* Jaypee Sports — Shop page
   Products come from website/data/shop.csv (edit it like a spreadsheet).
   Customers build an order here and send it to the shop on WhatsApp.
   No payments or personal data are handled by this page. */
(function () {
  "use strict";

  var WHATSAPP = "919155142770";
  var STORE_KEY = "jp-shop-order";
  var MAX_LINES = 30;
  var MAX_QTY = 99;
  var IMG_OK = /^[\w.-]+\.(jpe?g|png|webp|avif)$/i;

  function $(s) { return document.querySelector(s); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function rupees(n) { return "₹" + Math.round(n).toLocaleString("en-IN"); }
  function track(name, params) { try { if (typeof window.gtag === "function") window.gtag("event", name, params || {}); } catch (e) { /* ignore */ } }

  /* ---------- CSV (same format as the B2B data files) ---------- */
  function parseCSV(text) {
    var rows = [], row = [], field = "", inQ = false;
    text = text.replace(/^﻿/, "");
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

  /* ---------- Icons for products without a photo (static markup) ---------- */
  var ICONS = {
    football: '<circle cx="12" cy="12" r="9"/><path d="M12 7.6l3.5 2.5-1.3 4.1H9.8l-1.3-4.1z"/><path d="M12 7.6V3M15.5 10.1l4.3-1.4M14.2 14.2l2.7 3.7M9.8 14.2l-2.7 3.7M8.5 10.1 4.2 8.7"/>',
    basketball: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c2.7 2.9 2.7 9.9 0 12.8M18.4 5.6c-2.7 2.9-2.7 9.9 0 12.8"/>',
    volleyball: '<circle cx="12" cy="12" r="9"/><path d="M12 12c0-3.2 1-6.2 3.2-8.4M12 12c2.8 1.6 6 2 8.8 1.1M12 12c-2.8 1.6-4.8 4.1-5.7 7.2"/>',
    cricket: '<path d="M14.8 3.2l6 6-8.4 8.4-6-6z"/><path d="M6.4 17.6 3 21"/><circle cx="6" cy="6" r="2.2"/>',
    hockey: '<path d="M17.5 3 9 16.6c-.9 1.4-2.6 1.9-4 1.1-1.3-.7-1.8-2.2-1.2-3.5"/><circle cx="17.5" cy="18" r="2.2"/>',
    shirt: '<path d="M8 3 4 5l1.5 3.5 2-.7V21h9V7.8l2 .7L20 5l-4-2c0 1.2-1.5 2.2-4 2.2S8 4.2 8 3Z"/>',
    gear: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8M12 8v8"/>',
  };
  function iconFor(category) {
    var c = category.toLowerCase();
    if (c.indexOf("football") > -1 || c.indexOf("soccer") > -1) return ICONS.football;
    if (c.indexOf("basket") > -1) return ICONS.basketball;
    if (c.indexOf("volley") > -1) return ICONS.volleyball;
    if (c.indexOf("cricket") > -1) return ICONS.cricket;
    if (c.indexOf("hockey") > -1) return ICONS.hockey;
    if (/wear|uniform|jersey|shirt|apparel|track/.test(c)) return ICONS.shirt;
    return ICONS.gear;
  }
  function placeholder(p) {
    var ph = el("div", "shop-ph");
    ph.setAttribute("aria-hidden", "true");
    ph.innerHTML = '<svg viewBox="0 0 24 24">' + iconFor(p.category) + "</svg>";
    ph.appendChild(el("span", null, p.category));
    return ph;
  }

  /* ---------- State ---------- */
  var badImages = {};
  var products = [];
  var byId = {};
  var state = { cat: "All", q: "", sort: "featured" };
  var order = [];

  var params = new URLSearchParams(location.search);
  if (params.get("c")) state.cat = params.get("c");
  if (params.get("q")) state.q = params.get("q").slice(0, 60);

  function syncURL() {
    var p = new URLSearchParams();
    if (state.cat !== "All") p.set("c", state.cat);
    if (state.q) p.set("q", state.q);
    var qs = p.toString();
    try { history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + location.hash); } catch (e) { /* ignore */ }
  }

  /* ---------- Order (saved on this device only) ---------- */
  function loadOrder() {
    var raw = [];
    try { raw = JSON.parse(localStorage.getItem(STORE_KEY) || "[]"); } catch (e) { raw = []; }
    if (!Array.isArray(raw)) raw = [];
    order = raw.filter(function (l) {
      var p = l && byId[l.id];
      if (!p || !p.inStock) return false;
      if (p.sizes.length ? p.sizes.indexOf(l.size) === -1 : l.size) return false;
      l.qty = Math.min(MAX_QTY, Math.max(1, parseInt(l.qty, 10) || 1));
      return true;
    }).slice(0, MAX_LINES);
    saveOrder();
  }
  function saveOrder() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(order)); } catch (e) { /* private mode: order lasts for this visit */ }
  }
  function orderTotals() {
    var items = 0, total = 0;
    order.forEach(function (l) { var p = byId[l.id]; items += l.qty; total += p.price * l.qty; });
    return { items: items, total: total };
  }
  function addToOrder(p, size) {
    var line = order.filter(function (l) { return l.id === p.id && l.size === size; })[0];
    if (line) line.qty = Math.min(MAX_QTY, line.qty + 1);
    else {
      if (order.length >= MAX_LINES) { toast("Your order is full — send it, then start another."); return false; }
      order.push({ id: p.id, size: size, qty: 1 });
    }
    saveOrder();
    updateCounts(true);
    track("add_to_cart", { currency: "INR", value: p.price, items: [{ item_name: p.name, item_category: p.category, price: p.price, quantity: 1 }] });
    return true;
  }

  /* ---------- Rendering: chips, grid ---------- */
  var grid = $("#grid"), chips = $("#chips"), resultLine = $("#resultLine"), empty = $("#empty");

  function categories() {
    var seen = {}, list = [];
    products.forEach(function (p) {
      if (!seen[p.category]) { seen[p.category] = 0; list.push(p.category); }
      seen[p.category]++;
    });
    return { list: list, count: seen };
  }

  function renderChips() {
    var cats = categories();
    if (state.cat !== "All" && cats.list.indexOf(state.cat) === -1) state.cat = "All";
    chips.textContent = "";
    [["All", products.length]].concat(cats.list.map(function (c) { return [c, cats.count[c]]; })).forEach(function (pair) {
      var b = el("button", "shop-chip");
      b.type = "button";
      b.setAttribute("aria-pressed", String(state.cat === pair[0]));
      b.appendChild(document.createTextNode(pair[0] + " "));
      b.appendChild(el("span", "shop-chip-n", String(pair[1])));
      b.addEventListener("click", function () {
        state.cat = pair[0];
        renderChips();
        renderGrid();
        syncURL();
      });
      chips.appendChild(b);
    });
  }

  function visibleProducts() {
    var words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
    var list = products.filter(function (p) {
      if (state.cat !== "All" && p.category !== state.cat) return false;
      if (!words.length) return true;
      var hay = (p.name + " " + p.brand + " " + p.category + " " + p.desc + " " + p.tag).toLowerCase();
      return words.every(function (w) { return hay.indexOf(w) > -1; });
    });
    var stockFirst = function (a, b) { return (b.inStock ? 1 : 0) - (a.inStock ? 1 : 0); };
    list.sort(function (a, b) {
      var s = stockFirst(a, b);
      if (s) return s;
      if (state.sort === "price-asc") return a.price - b.price || a.order - b.order;
      if (state.sort === "price-desc") return b.price - a.price || a.order - b.order;
      if (state.sort === "name") return a.name.localeCompare(b.name);
      return a.order - b.order;
    });
    return list;
  }

  function card(p) {
    var art = el("article", "glass shop-card" + (p.inStock ? "" : " is-out"));

    var media = el("div", "shop-media");
    if (p.image && !badImages[p.image]) {
      var img = new Image();
      img.src = p.image;
      img.alt = p.name;
      img.loading = "lazy";
      img.decoding = "async";
      img.width = 600; img.height = 450;
      img.addEventListener("error", function () { badImages[p.image] = true; media.replaceChild(placeholder(p), img); });
      media.appendChild(img);
    } else {
      media.appendChild(placeholder(p));
    }
    if (!p.inStock) media.appendChild(el("span", "shop-badge is-muted", "Out of stock"));
    else if (p.tag) media.appendChild(el("span", "shop-badge", p.tag));
    art.appendChild(media);

    var body = el("div", "shop-body");
    if (p.brand) body.appendChild(el("p", "shop-brand", p.brand));
    body.appendChild(el("h3", "shop-name", p.name));
    if (p.desc) body.appendChild(el("p", "shop-desc", p.desc));

    var price = el("p", "shop-price");
    price.appendChild(el("strong", null, rupees(p.price)));
    if (p.mrp) {
      var mrp = el("s", null, rupees(p.mrp));
      mrp.setAttribute("aria-label", "MRP " + rupees(p.mrp));
      price.appendChild(mrp);
      price.appendChild(el("span", "shop-off", Math.round((1 - p.price / p.mrp) * 100) + "% off"));
    }
    body.appendChild(price);

    var actions = el("div", "shop-actions");
    if (p.inStock) {
      var select = null;
      if (p.sizes.length) {
        select = el("select", "field shop-size");
        select.setAttribute("aria-label", "Size for " + p.name);
        var first = el("option", null, "Size");
        first.value = "";
        select.appendChild(first);
        p.sizes.forEach(function (s) { var o = el("option", null, s); o.value = s; select.appendChild(o); });
        select.addEventListener("change", function () { select.classList.remove("is-invalid"); });
        actions.appendChild(select);
      }
      var add = el("button", "btn btn-primary shop-add", "Add");
      add.type = "button";
      add.setAttribute("aria-label", "Add " + p.name + " to order");
      add.addEventListener("click", function () {
        var size = select ? select.value : "";
        if (select && !size) {
          select.classList.add("is-invalid");
          select.focus();
          toast("Please choose a size first.");
          return;
        }
        if (!addToOrder(p, size)) return;
        toast("Added to your order" + (size ? " — size " + size : ""));
        add.textContent = "Added ✓";
        add.classList.add("is-done");
        clearTimeout(add._t);
        add._t = setTimeout(function () { add.textContent = "Add"; add.classList.remove("is-done"); }, 1400);
      });
      actions.appendChild(add);
    } else {
      var ask = el("a", "btn btn-ghost shop-add", "Ask on WhatsApp");
      ask.href = waLink("Hello Jaypee Sports! Is this available? " + p.name);
      ask.target = "_blank";
      ask.rel = "noopener";
      actions.appendChild(ask);
    }
    body.appendChild(actions);
    art.appendChild(body);
    return art;
  }

  function renderGrid() {
    var list = visibleProducts();
    grid.textContent = "";
    var frag = document.createDocumentFragment();
    list.forEach(function (p) { frag.appendChild(card(p)); });
    grid.appendChild(frag);
    grid.setAttribute("aria-busy", "false");
    empty.hidden = list.length > 0;
    if (!list.length) $("#askLink").href = waLink("Hello Jaypee Sports! Do you have " + (state.q || state.cat) + "?");
    var where = state.cat === "All" ? "" : " in " + state.cat;
    resultLine.textContent = list.length
      ? list.length + (list.length === 1 ? " product" : " products") + where + (state.q ? " for “" + state.q + "”" : "")
      : "";
  }

  /* ---------- Counts, floating bar ---------- */
  var orderBtn = $("#orderBtn"), orderCount = $("#orderCount"), bar = $("#orderBar"), barText = $("#orderBarText");
  function updateCounts(bump) {
    var t = orderTotals();
    orderCount.textContent = String(t.items);
    orderBtn.setAttribute("aria-label", "Your order, " + t.items + (t.items === 1 ? " item" : " items"));
    bar.hidden = t.items === 0;
    barText.textContent = "View order · " + t.items + (t.items === 1 ? " item" : " items") + " · " + rupees(t.total);
    if (bump) {
      orderCount.classList.remove("is-bump");
      void orderCount.offsetWidth;
      orderCount.classList.add("is-bump");
    }
  }

  /* ---------- Drawer ---------- */
  var drawer = $("#drawer"), lines = $("#lines"), form = $("#orderForm");
  var fName = $("#fName"), fDelivery = $("#fDelivery"), fAddress = $("#fAddress"), fNote = $("#fNote");
  var addressWrap = $("#addressWrap"), formError = $("#formError");

  function stepper(line) {
    var wrap = el("div", "shop-stepper");
    var minus = el("button", null, "−");
    minus.type = "button";
    minus.setAttribute("aria-label", "Decrease quantity");
    var qty = el("span", "shop-qty", String(line.qty));
    qty.setAttribute("aria-live", "polite");
    var plus = el("button", null, "+");
    plus.type = "button";
    plus.setAttribute("aria-label", "Increase quantity");
    plus.disabled = line.qty >= MAX_QTY;
    minus.addEventListener("click", function () {
      if (line.qty > 1) { line.qty--; saveOrder(); renderDrawer(); updateCounts(); }
      else removeLine(line);
    });
    plus.addEventListener("click", function () {
      if (line.qty < MAX_QTY) { line.qty++; saveOrder(); renderDrawer(); updateCounts(); }
    });
    wrap.appendChild(minus); wrap.appendChild(qty); wrap.appendChild(plus);
    return wrap;
  }
  function removeLine(line) {
    order = order.filter(function (l) { return l !== line; });
    saveOrder(); renderDrawer(); updateCounts();
  }

  function renderDrawer() {
    lines.textContent = "";
    order.forEach(function (l) {
      var p = byId[l.id];
      var li = el("li", "shop-line");
      var info = el("div", "shop-line-info");
      info.appendChild(el("p", "shop-line-name", p.name));
      info.appendChild(el("p", "shop-line-meta", (l.size ? "Size " + l.size + " · " : "") + rupees(p.price) + " each"));
      li.appendChild(info);
      var right = el("div", "shop-line-right");
      right.appendChild(el("strong", null, rupees(p.price * l.qty)));
      right.appendChild(stepper(l));
      var rm = el("button", "shop-link-btn", "Remove");
      rm.type = "button";
      rm.setAttribute("aria-label", "Remove " + p.name);
      rm.addEventListener("click", function () { removeLine(l); });
      right.appendChild(rm);
      li.appendChild(right);
      lines.appendChild(li);
    });
    var has = order.length > 0;
    $("#drawerEmpty").hidden = has;
    $("#totalRow").hidden = !has;
    $("#totalNote").hidden = !has;
    form.hidden = !has;
    $("#total").textContent = rupees(orderTotals().total);
  }

  function openDrawer() {
    renderDrawer();
    if (typeof drawer.showModal === "function") drawer.showModal();
    else drawer.setAttribute("open", "");
    track("view_cart", { currency: "INR", value: orderTotals().total });
  }
  function closeDrawer() {
    if (typeof drawer.close === "function") drawer.close();
    else drawer.removeAttribute("open");
  }

  function syncAddress() {
    var home = fDelivery.value === "Home delivery";
    addressWrap.hidden = !home;
    fAddress.required = home;
  }

  function waLink(text) { return "https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(text); }

  function buildMessage() {
    var msg = ["Hello Jaypee Sports! I'd like to order:", ""];
    order.forEach(function (l, i) {
      var p = byId[l.id];
      msg.push((i + 1) + ". " + p.name + (l.size ? " (Size " + l.size + ")" : ""));
      msg.push("   " + l.qty + " × " + rupees(p.price) + " = " + rupees(p.price * l.qty));
    });
    msg.push("");
    msg.push("*Items total: " + rupees(orderTotals().total) + "*");
    msg.push("(Please confirm the final price, stock and delivery charge.)");
    msg.push("");
    msg.push("Name: " + fName.value.trim());
    msg.push("Delivery: " + fDelivery.value);
    if (fDelivery.value === "Home delivery") msg.push("Address: " + fAddress.value.trim().replace(/\s*\n\s*/g, ", "));
    if (fNote.value.trim()) msg.push("Note: " + fNote.value.trim());
    msg.push("");
    msg.push("— sent from jaypeesports.in/shop");
    return msg.join("\n");
  }

  function showError(text, field) {
    formError.textContent = text;
    formError.hidden = false;
    if (field) { field.classList.add("is-invalid"); field.focus(); }
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    formError.hidden = true;
    [fName, fAddress].forEach(function (f) { f.classList.remove("is-invalid"); });
    if (!order.length) return;
    if (fName.value.trim().length < 2) return showError("Please enter your name.", fName);
    if (fDelivery.value === "Home delivery" && fAddress.value.trim().length < 10) {
      return showError("Please enter your full delivery address with PIN code.", fAddress);
    }
    var a = document.createElement("a");
    a.href = waLink(buildMessage());
    a.target = "_blank";
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    var t = orderTotals();
    track("whatsapp_order", { currency: "INR", value: t.total, items: t.items, delivery: fDelivery.value });
    toast("WhatsApp is opening — press Send to place your order.");
  });

  $("#clearOrder").addEventListener("click", function () {
    if (!window.confirm("Remove all items from your order?")) return;
    order = [];
    saveOrder(); renderDrawer(); updateCounts();
  });
  fDelivery.addEventListener("change", syncAddress);
  [fName, fAddress].forEach(function (f) { f.addEventListener("input", function () { f.classList.remove("is-invalid"); }); });
  orderBtn.addEventListener("click", openDrawer);
  bar.addEventListener("click", openDrawer);
  $("#drawerClose").addEventListener("click", closeDrawer);
  drawer.addEventListener("click", function (e) { if (e.target === drawer) closeDrawer(); });
  syncAddress();

  /* ---------- Toolbar ---------- */
  var qInput = $("#q"), sortSel = $("#sort");
  qInput.value = state.q;
  var qTimer;
  qInput.addEventListener("input", function () {
    clearTimeout(qTimer);
    qTimer = setTimeout(function () { state.q = qInput.value.trim().slice(0, 60); renderGrid(); syncURL(); }, 150);
  });
  sortSel.addEventListener("change", function () { state.sort = sortSel.value; renderGrid(); });
  $("#clearFilters").addEventListener("click", function () {
    state.cat = "All"; state.q = ""; qInput.value = "";
    renderChips(); renderGrid(); syncURL();
  });

  /* ---------- Toast ---------- */
  var toastEl = $("#toast"), toastTimer;
  function toast(text) {
    toastEl.textContent = text;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 2600);
  }

  /* ---------- Footer year ---------- */
  var year = $("#year");
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- Load products ---------- */
  fetch("data/shop.csv?t=" + Date.now(), { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
    .then(function (text) {
      var seen = {};
      products = toObjects(parseCSV(text)).map(toProduct).filter(function (p) {
        if (!p || seen[p.id]) return false;
        seen[p.id] = true;
        return true;
      });
      products.forEach(function (p) { byId[p.id] = p; });
      if (!products.length) throw new Error("empty");
      loadOrder();
      renderChips();
      renderGrid();
      updateCounts();
    })
    .catch(function () {
      grid.textContent = "";
      grid.setAttribute("aria-busy", "false");
      chips.textContent = "";
      var box = el("div", "glass shop-empty");
      box.appendChild(el("h3", null, "We couldn't load the products just now"));
      box.appendChild(el("p", null, "Please refresh the page, or send us your order on WhatsApp."));
      var a = el("a", "btn btn-primary", "Order on WhatsApp");
      a.href = waLink("Hello Jaypee Sports! I'd like to place an order.");
      a.target = "_blank"; a.rel = "noopener";
      box.appendChild(a);
      grid.appendChild(box);
    });
})();
