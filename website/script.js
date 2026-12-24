/* Jaypee Sports: shared by every page. Header, menu, search, order count, forms, photo viewer. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  function track(name, params) {
    if (typeof window.gtag === "function") window.gtag("event", name, params || {});
  }

  /* ---------- Footer year ---------- */
  var year = $("#year");
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- Header: glass over the campaign photo, solid navy over white ---------- */
  var header = $(".hdr"), hero = $(".hero");
  if (header && hero) {
    var waiting = false;
    var setHeader = function () {
      waiting = false;
      header.classList.toggle("is-glass", window.scrollY < hero.offsetHeight - header.offsetHeight - 4);
    };
    var onMove = function () { if (!waiting) { waiting = true; requestAnimationFrame(setHeader); } };
    window.addEventListener("scroll", onMove, { passive: true });
    window.addEventListener("resize", onMove);
    setHeader();
  }

  /* ---------- Menu and search. Native dialogs handle Escape and focus return. ---------- */
  function wireDialog(openers, dialog) {
    if (!dialog || typeof dialog.showModal !== "function") return;
    openers.forEach(function (b) {
      if (!b) return;
      b.addEventListener("click", function () {
        dialog.showModal();
        b.setAttribute("aria-expanded", "true");
        dialog.addEventListener("close", function () { b.setAttribute("aria-expanded", "false"); b.focus(); }, { once: true });
      });
    });
    dialog.addEventListener("click", function (e) {
      if (e.target === dialog || e.target.closest("[data-close]")) dialog.close();
    });
  }
  wireDialog([$("#menuBtn")], $("#menu"));
  $$("#menu a").forEach(function (a) { a.addEventListener("click", function () { $("#menu").close(); }); });

  var searchBtn = $("#searchBtn"), shopSearch = $("#q");
  if (searchBtn && shopSearch) {
    searchBtn.addEventListener("click", function () { shopSearch.focus(); shopSearch.select(); });
  } else {
    wireDialog([searchBtn], $("#search"));
  }

  /* ---------- Order count ---------- */
  function showCount() {
    var n = window.JP ? JP.orderCount() : 0;
    $$("[data-order-count]").forEach(function (el) {
      el.textContent = String(n);
      el.classList.toggle("is-zero", n === 0);
      var link = el.closest("a, button");
      if (link) link.setAttribute("aria-label", "Your order, " + n + (n === 1 ? " item" : " items"));
    });
  }
  showCount();
  window.addEventListener("pageshow", showCount);
  window.addEventListener("storage", showCount);

  /* ---------- Toast ---------- */
  var toastEl = $("#toast"), toastTimer;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 4200);
  }
  window.jpToast = toast;

  /* ---------- Team enquiry form ---------- */
  var form = $("#enquiryForm");
  if (form) {
    form.addEventListener("submit", function () { track("enquiry_submit"); });
    var next = $("#formNext");
    if (next) next.value = location.origin + location.pathname + "?submitted=1#quote";
    /* A reward won in the Keep-Up game travels with the enquiry until the month ends. */
    var read = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
    var months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"], now = new Date();
    var code = read("jp-reward-claimed"), reward = read("jp-reward-label");
    if (code && read("jp-reward-month") === months[now.getMonth()] + String(now.getFullYear() % 100)) {
      $("#rewardCode").value = code + " (" + reward + ")";
      $("#rewardNote").hidden = false;
      $("#rewardNote span").textContent = code + ", " + reward;
    }
  }
  if (/[?&]submitted=1/.test(location.search)) {
    var done = $("#enquiryDone");
    if (done) done.hidden = false;
    toast("Thank you. Your enquiry has been sent.");
    if (history.replaceState) history.replaceState(null, "", location.pathname + location.hash);
  }

  /* ---------- Photo viewer ---------- */
  var viewer = $("#viewer");
  if (viewer) {
    var big = $("#viewerImg"), cap = $("#viewerCap"), from = null;
    $$("[data-photo]").forEach(function (b) {
      b.addEventListener("click", function () {
        from = b;
        big.src = b.getAttribute("data-photo");
        big.alt = b.querySelector("img").alt;
        cap.textContent = b.getAttribute("data-caption") || "";
        viewer.showModal();
      });
    });
    viewer.addEventListener("click", function (e) { if (e.target !== big) viewer.close(); });
    viewer.addEventListener("close", function () { if (from) from.focus(); });
  }
})();
