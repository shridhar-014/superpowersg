/* Jaypee Sports: shop page.
   Products come from data/shop.csv through catalogue.js.
   Customers build an order here and send it to the shop on WhatsApp.
   No payments or personal data are handled by this page. */
(function () {
  "use strict";

  var WHATSAPP = "919155142770";
  var STORE_KEY = JP.ORDER_KEY;
  var MAX_LINES = 30;
  var MAX_QTY = 99;

  function $(s) { return document.querySelector(s); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  var rupees = JP.rupees;
  function track(name, params) { try { if (typeof window.gtag === "function") window.gtag("event", name, params || {}); } catch (e) { /* ignore */ } }

  /* ---------- State ---------- */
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
      if (order.length >= MAX_LINES) { toast("Your order is full. Send it, then start another."); return false; }
      order.push({ id: p.id, size: size, qty: 1 });
    }
    saveOrder();
    updateCounts(true);
    track("add_to_cart", { currency: "INR", value: p.price, items: [{ item_name: p.name, item_category: p.category, price: p.price, quantity: 1 }] });
    return true;
  }

  /* ---------- Header: the title and photo follow the chosen category ----------
     name in the product list: [photo in assets/look, the part of the photo to show] */
  var SCENES = {
    All: ["all-sports", "50% 46%"],
    Football: ["sport-football", "50% 34%"],
    Cricket: ["sport-cricket", "50% 38%"],
    Basketball: ["sport-basketball", "50% 14%"],
    Volleyball: ["sport-volleyball", "50% 18%"],
    Hockey: ["sport-hockey", "50% 48%"],
    Sportswear: ["teamwear-huddle", "50% 50%"],
    "School Uniforms": ["teamwear-stitch", "50% 34%"]
  };
  var scene = "", sceneBox = $("#shopPhoto"), sceneTitle = $("#shopTitle");
  function showScene() {
    var known = Object.prototype.hasOwnProperty.call(SCENES, state.cat), pick = known ? SCENES[state.cat] : SCENES.All, at = "assets/look/" + pick[0];
    sceneTitle.textContent = known && state.cat !== "All" ? state.cat : "Shop";
    if (scene === pick[0]) return;
    scene = pick[0];
    var img = new Image(1600, 1600), old = sceneBox.querySelectorAll("img");
    img.alt = "";
    img.decoding = "async";
    img.fetchPriority = "high";
    img.style.objectPosition = pick[1];
    img.sizes = "(min-width: 48em) 62vw, 100vw";
    img.srcset = at + "-720.webp 720w, " + at + "-1080.webp 1080w, " + at + "-1600.webp 1600w";
    img.src = at + "-1080.webp";
    /* the old photo stays until the new one is ready, so the header never goes blank */
    img.onload = function () { old.forEach(function (o) { o.remove(); }); };
    sceneBox.appendChild(img);
  }
  showScene();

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
    showScene();
    var hadFocus = chips.contains(document.activeElement), at = chips.scrollLeft, on;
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
      if (state.cat === pair[0]) on = b;
    });
    /* keep the chosen category in view, and keep keyboard focus on it */
    chips.scrollLeft = at;
    if (on.offsetLeft < at || on.offsetLeft + on.offsetWidth > at + chips.clientWidth) chips.scrollLeft = on.offsetLeft - 60;
    if (hadFocus) on.focus({ preventScroll: true });
  }

  function visibleProducts() {
    var list = products.filter(function (p) { return JP.matches(p, state.cat, state.q); });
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
    var art = el("article", "shop-card" + (p.inStock ? "" : " is-out"));

    var media = el("div", "well shop-media");
    JP.fillWell(media, p, p.name);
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
      var add = el("button", "btn btn-ink shop-add", "Add");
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
        toast("Added to your order" + (size ? ", size " + size : ""));
        add.textContent = "Added";
        add.classList.add("is-done");
        clearTimeout(add._t);
        add._t = setTimeout(function () { add.textContent = "Add"; add.classList.remove("is-done"); }, 1400);
      });
      actions.appendChild(add);
    } else {
      var ask = el("a", "btn btn-line shop-add", "Ask on WhatsApp");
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
    if (!list.length) {
      $("#askLink").href = waLink("Hello Jaypee Sports! Do you have " + (state.q || state.cat) + "?");
      var other = state.cat === "All" ? 0 : products.filter(function (p) { return JP.matches(p, "All", state.q); }).length;
      $("#clearFilters").textContent = other ? "Show " + other + (other === 1 ? " match" : " matches") + " in all products" : "Show all products";
    }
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
    orderCount.classList.toggle("is-zero", t.items === 0);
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
  /* shop.html#order opens the order straight away, for links from other pages */
  function openFromLink() { if (location.hash === "#order" && !drawer.open) openDrawer(); }
  drawer.addEventListener("close", function () {
    if (location.hash === "#order") try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { /* ignore */ }
  });
  window.addEventListener("hashchange", openFromLink);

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
    toast("WhatsApp is opening. Press Send there to place your order.");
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
    var elsewhere = state.cat !== "All" && products.some(function (p) { return JP.matches(p, "All", state.q); });
    state.cat = "All";
    if (!elsewhere) { state.q = ""; qInput.value = ""; }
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

  /* ---------- Load products ---------- */
  JP.load()
    .then(function (list) {
      products = list;
      products.forEach(function (p) { byId[p.id] = p; });
      loadOrder();
      renderChips();
      renderGrid();
      updateCounts();
      openFromLink();
    })
    .catch(function () {
      grid.textContent = "";
      grid.setAttribute("aria-busy", "false");
      chips.textContent = "";
      var box = el("div", "shop-empty");
      box.appendChild(el("h3", null, "We couldn't load the products just now"));
      box.appendChild(el("p", null, "Please refresh the page, or send us your order on WhatsApp."));
      var a = el("a", "btn btn-wa", "Order on WhatsApp");
      a.href = waLink("Hello Jaypee Sports! I'd like to place an order.");
      a.target = "_blank"; a.rel = "noopener";
      box.appendChild(a);
      grid.appendChild(box);
    });
})();
