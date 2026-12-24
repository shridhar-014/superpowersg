/* Jaypee Sports: the auto-sliding opening photos on the home page.
   The first photo is in index.html, so it shows at once. The others are added after the page has loaded.

   To add or change a slide, edit SLIDES:
     name   the label under the photo
     link   where the "Shop" button goes
     file   picture name in assets/hero (hero-NAME-wide-*, hero-NAME-phone-*, ball-NAME.webp)
     alt    one sentence describing the photo
     phone, wide   where the ball sits in the photo: left, top and width, in % of the photo
     size   how big the ball is when it lands, compared with a football */
(function () {
  "use strict";
  var SECONDS = 6;
  var SLIDES = [
    { name: "All sports", size: 1 },
    { name: "Cricket", link: "shop.html?c=Cricket", file: "cricket", alt: "Batter in white, seen from behind, at the top of a lofted drive", phone: [19.446, 3.239, 3.794], wide: [39.928, 3.239, 2.377], size: 0.62 },
    { name: "Football", link: "shop.html?c=Football", file: "football", alt: "Footballer in white in the middle of an overhead kick", phone: [43.282, 7.474, 9.393], wide: [55.083, 3.842, 6.337], size: 1 },
    { name: "Hockey", link: "shop.html?c=Hockey", file: "hockey", alt: "Two hockey players in white, one leaping and one reaching low with the stick", phone: [46.089, 13.139, 3.596], wide: [56.977, 6.439, 2.426], size: 0.62 },
    { name: "Basketball", link: "shop.html?c=Basketball", file: "basketball", alt: "Two basketball players in white, one leaping for the ball", phone: [31.278, 2.189, 8.558], wide: [47.888, 2.189, 5.361], size: 1.04 }
  ];

  var hero = document.querySelector(".hero"), pic = document.getElementById("heroPic"), shop = document.getElementById("heroShop"), nav = document.getElementById("heroNav");
  if (!hero || !pic || !shop || !nav) return;
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  var at = 0, moving = 0, queued = null, due = false, waiting = {}, bars = [], pause;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ---------- Where each ball lands when the page is scrolled: on the line between photo and page ---------- */
  function aim() {
    var h = hero.getBoundingClientRect(), p = pic.getBoundingClientRect(), wide = h.width >= 1024;
    SLIDES.forEach(function (s) {
      if (!s.box) return;
      var ball = s.box.querySelector(".hero-ball"), stage = ball.parentNode, w = parseFloat(getComputedStyle(ball).width);
      if (!w) return;
      var size = stage.offsetWidth * (wide ? 0.13 : 0.163) * s.size, out = Math.min(wide ? 42 : 20, size * 0.4);
      ball.style.setProperty("--end", (size / w).toFixed(3));
      ball.style.setProperty("--dx", Math.round(h.left + h.width * (wide ? 0.53 : 0.86) - p.left - stage.offsetLeft - ball.offsetLeft - w / 2) + "px");
      ball.style.setProperty("--dy", Math.round(h.bottom + out - size / 2 - p.top - stage.offsetTop - ball.offsetTop - w / 2) + "px");
    });
  }

  /* ---------- Build ---------- */
  function sources(file, type) {
    var a = "assets/hero/hero-" + file, big = document.createElement("source"), small = document.createElement("source");
    big.media = "(min-width: 64em), (min-width: 40em) and (max-height: 500px)";
    big.type = small.type = "image/" + type;
    big.sizes = "(min-width: 64em) min(62vw, 1050px), 60vw";
    small.sizes = "min(86vw, 480px)";
    big.srcset = [910, 1820].map(function (w) { return a + "-wide-" + w + "." + type + " " + w + "w"; }).join(", ");
    small.srcset = [420, 760, 1140].map(function (w) { return a + "-phone-" + w + "." + type + " " + w + "w"; }).join(", ");
    return [big, small];
  }
  function build(s) {
    var box = el("div", "hero-slide is-still"), stage = el("div", "hero-stage"), clip = el("div", "hero-clip"), picture = el("picture"), img = new Image(), ball = new Image();
    sources(s.file, "avif").concat(sources(s.file, "webp")).forEach(function (n) { picture.appendChild(n); });
    img.alt = s.alt;
    img.decoding = ball.decoding = "async";
    ball.className = "hero-ball";
    ball.alt = "";
    ["x", "y", "w"].forEach(function (k, i) {
      ball.style.setProperty("--" + k, s.phone[i] + "%");
      ball.style.setProperty("--" + k + "w", s.wide[i] + "%");
    });
    box.style.setProperty("--p", 1);
    picture.appendChild(img);
    clip.appendChild(picture);
    stage.appendChild(clip);
    stage.appendChild(ball);
    box.appendChild(stage);
    pic.appendChild(box);
    s.box = box;
    var a = el("a", "btn", "Shop ");
    a.href = s.link;
    a.appendChild(el("span", "hero-sport", s.name.toLowerCase()));
    var now = el("span", "hero-now", "now");
    now.appendChild(el("span", "sr-only", ", " + s.name.toLowerCase()));
    a.appendChild(now);
    shop.appendChild(a);
    s.btn = a;
    ball.src = "assets/hero/ball-" + s.file + ".webp";
    img.src = "assets/hero/hero-" + s.file + "-phone-760.webp";
    s.loading = true;
    return Promise.all([img.decode(), ball.decode()]).then(function () { s.loading = false; }, function () { s.loading = false; s.missing = true; }).then(advance);
  }
  function buildNav() {
    pause = el("button", "hero-pause");
    pause.type = "button";
    pause.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-pause" d="M8 5v14M16 5v14"/><path class="i-play" d="M8 5l11 7-11 7z"/></svg>';
    pause.addEventListener("click", function () { hold("button", !waiting.button); });
    nav.appendChild(pause);
    SLIDES.forEach(function (s, i) {
      var b = el("button", "hero-bar");
      b.type = "button";
      b.appendChild(el("span", "hero-bar-name", s.name));
      var line = el("span", "hero-line"), fill = el("i");
      line.appendChild(fill);
      b.appendChild(line);
      b.addEventListener("click", function () { go(i, i > at ? 1 : -1); });
      fill.addEventListener("animationend", function () { due = true; advance(); });
      nav.appendChild(b);
      bars.push(b);
    });
    hero.style.setProperty("--slide-time", SECONDS + "s");
    nav.classList.remove("is-off");
    mark();
    label();
  }
  function label() { pause.setAttribute("aria-label", waiting.button ? "Play the slides" : "Pause the slides"); }
  function mark() {
    bars.forEach(function (b, i) { if (i === at) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
    SLIDES.forEach(function (s, i) { s.btn.classList.toggle("is-off", i !== at); });
  }

  /* ---------- Move ---------- */
  function place(s, p) {
    s.box.classList.add("is-still");
    s.box.style.setProperty("--p", p);
    void s.box.offsetWidth;
    s.box.classList.remove("is-still");
  }
  function go(n, dir) {
    if (moving) { queued = [n, dir]; return; }
    if (n === at || !SLIDES[n].box) return;
    var from = SLIDES[at], to = SLIDES[n];
    if (!to.box.classList.contains("is-on")) place(to, dir);
    to.box.classList.add("is-on");
    void to.box.offsetWidth;
    pic.classList.remove("is-drag");
    pic.style.removeProperty("--drag");
    to.box.style.setProperty("--p", 0);
    from.box.style.setProperty("--p", -dir);
    at = n;
    due = false;
    mark();
    moving = setTimeout(function () {
      moving = 0;
      SLIDES.forEach(function (s, i) { if (s.box && i !== at) s.box.classList.remove("is-on"); });
      var q = queued;
      queued = null;
      if (q) go(q[0], q[1]);
    }, calm.matches ? 0 : 950);
  }
  /* The next slide in a direction. One whose photo could not be loaded is passed over. */
  function neighbour(dir) {
    var n = at;
    do n = (n + dir + SLIDES.length) % SLIDES.length; while (n !== at && SLIDES[n].missing);
    return n;
  }
  /* Time is up: move on as soon as the next photo is in and nobody has asked the slides to wait. */
  function advance() {
    if (!due || hero.classList.contains("is-waiting")) return;
    var n = neighbour(1);
    if (n !== at && !SLIDES[n].loading) go(n, 1);
  }

  /* ---------- When to wait: pause button, using the buttons, page scrolled past, another tab, finger on the photo ---------- */
  function hold(why, on) {
    if (on) waiting[why] = true; else delete waiting[why];
    hero.classList.toggle("is-waiting", Object.keys(waiting).length > 0);
    hero.classList.toggle("is-stopped", !!waiting.button);
    if (pause) label();
    advance();
  }
  [hero.querySelector(".hero-go"), nav].forEach(function (n) {
    n.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") hold("mouse", true); });
    n.addEventListener("pointerleave", function () { hold("mouse", false); });
  });
  hero.addEventListener("focusin", function (e) { if (e.target.matches(":focus-visible")) hold("keyboard", true); });
  hero.addEventListener("focusout", function () { hold("keyboard", false); });
  document.addEventListener("visibilitychange", function () { hold("tab", document.hidden); });
  if ("IntersectionObserver" in window) new IntersectionObserver(function (e) { hold("away", e[e.length - 1].intersectionRatio < 0.5); }, { threshold: [0, 0.5, 1] }).observe(hero);

  /* ---------- Swipe ---------- */
  var start = null, swiped = false;
  hero.addEventListener("pointerdown", function (e) {
    swiped = false;
    if (e.pointerType === "mouse" || !e.isPrimary || moving || !SLIDES[1].box || neighbour(1) === at) return;
    start = { x: e.clientX, y: e.clientY, t: e.timeStamp, dx: 0 };
  });
  hero.addEventListener("pointermove", function (e) {
    if (!start || !e.isPrimary) return;
    var dx = e.clientX - start.x;
    if (!start.on) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - start.y)) return;
      start.on = swiped = true;
      hold("finger", true);
      pic.classList.add("is-drag");
    }
    var dir = dx < 0 ? 1 : -1;
    if (dir !== start.dir) {
      if (start.dir) SLIDES[neighbour(start.dir)].box.classList.remove("is-on");
      start.dir = dir;
      place(SLIDES[neighbour(dir)], dir);
      SLIDES[neighbour(dir)].box.classList.add("is-on");
    }
    start.dx = dx;
    pic.style.setProperty("--drag", dx + "px");
  });
  function release(e) {
    if (!start) return;
    var s = start;
    start = null;
    if (!s.on) return;
    hold("finger", false);
    var fast = Math.abs(s.dx) / Math.max(1, e.timeStamp - s.t) > 0.35;
    if (e.type === "pointerup" && (Math.abs(s.dx) > hero.offsetWidth * 0.22 || (fast && Math.abs(s.dx) > 24))) { go(neighbour(s.dir), s.dir); return; }
    pic.classList.remove("is-drag");
    pic.style.removeProperty("--drag");
    var other = SLIDES[neighbour(s.dir)];
    moving = setTimeout(function () { moving = 0; other.box.classList.remove("is-on"); }, calm.matches ? 0 : 950);
  }
  hero.addEventListener("pointerup", release);
  hero.addEventListener("pointercancel", release);
  hero.addEventListener("click", function (e) { if (swiped) { e.preventDefault(); e.stopPropagation(); swiped = false; } }, true);

  /* ---------- Start ---------- */
  SLIDES[0].box = pic.querySelector(".hero-slide");
  SLIDES[0].btn = shop.querySelector(".btn");
  aim();
  window.addEventListener("resize", aim);
  function begin() {
    var ready = SLIDES.slice(1).map(build);
    aim();
    buildNav();
    ready[0].then(function () { hero.classList.add("is-auto"); });
  }
  if (document.readyState === "complete") begin(); else window.addEventListener("load", begin);
})();
