/* Jaypee Sports: the auto-sliding opening photos on the home page.
   The first photo is in index.html, so it shows at once. The others are added after the page has loaded.
   There are no buttons or names on the slides: they change by themselves, and a finger can swipe them.

   SECONDS is the time from one slide to the next. To add or change a slide, edit SLIDES:
     file   picture name in assets/hero (hero-NAME-wide-*, hero-NAME-phone-*, ball-NAME.webp)
     alt    one sentence describing the photo, for people who cannot see it
     phone, wide   where the ball sits in the photo: left, top and width, in % of the photo
     size   how big the ball is when it lands, compared with a football */
(function () {
  "use strict";
  var SECONDS = 3;
  var SLIDES = [
    { size: 1 },
    { file: "cricket", alt: "Batter in white, seen from behind, at the top of a lofted drive", phone: [19.446, 3.239, 3.794], wide: [39.928, 3.239, 2.377], size: 0.62 },
    { file: "football", alt: "Footballer in white in the middle of an overhead kick", phone: [43.282, 7.474, 9.393], wide: [55.083, 3.842, 6.337], size: 1 },
    { file: "hockey", alt: "Two hockey players in white, one leaping and one reaching low with the stick", phone: [46.089, 13.139, 3.596], wide: [56.977, 6.439, 2.426], size: 0.62 },
    { file: "basketball", alt: "Two basketball players in white, one leaping for the ball", phone: [31.278, 2.189, 8.558], wide: [47.888, 2.189, 5.361], size: 1.04 }
  ];

  var hero = document.querySelector(".hero"), pic = document.getElementById("heroPic");
  if (!hero || !pic) return;
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  var at = 0, moving = 0, timer = 0, edge = 0, due = false, waiting = {};

  function el(tag, cls) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    return n;
  }

  /* ---------- Where each ball lands when the page is scrolled: on the line between photo and page ---------- */
  function aim() {
    var h = hero.getBoundingClientRect(), p = pic.getBoundingClientRect(), wide = h.width >= 1024;
    edge = h.height * 0.15;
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
    ball.src = "assets/hero/ball-" + s.file + ".webp";
    img.src = "assets/hero/hero-" + s.file + "-phone-760.webp";
    s.loading = true;
    Promise.all([img.decode(), ball.decode()]).catch(function () { s.missing = true; }).then(function () { s.loading = false; if (due) advance(); });
  }

  /* ---------- Move ---------- */
  function place(s, p) {
    s.box.classList.add("is-still");
    s.box.style.setProperty("--p", p);
    void s.box.offsetWidth;
    s.box.classList.remove("is-still");
  }
  function go(n, dir) {
    var from = SLIDES[at], to = SLIDES[n];
    if (!to.box.classList.contains("is-on")) place(to, dir);
    to.box.classList.add("is-on");
    void to.box.offsetWidth;
    pic.classList.remove("is-drag");
    pic.style.removeProperty("--drag");
    to.box.style.setProperty("--p", 0);
    from.box.style.setProperty("--p", -dir);
    at = n;
    settle();
    count();
  }
  function settle() {
    moving = setTimeout(function () {
      moving = 0;
      SLIDES.forEach(function (s, i) { if (s.box && i !== at) s.box.classList.remove("is-on"); });
    }, calm.matches ? 0 : 950);
  }
  /* The next slide in a direction. One whose photo could not be loaded is passed over. */
  function neighbour(dir) {
    var n = at;
    do n = (n + dir + SLIDES.length) % SLIDES.length; while (n !== at && SLIDES[n].missing);
    return n;
  }
  /* Count down to the next slide, unless something asks the slides to wait. */
  function count() {
    clearTimeout(timer);
    due = false;
    if (!calm.matches && !Object.keys(waiting).length) timer = setTimeout(advance, SECONDS * 1000);
  }
  function advance() {
    var n = neighbour(1);
    if (n === at) return;
    due = SLIDES[n].loading; /* a photo still on its way slides in as soon as it arrives */
    if (!due) go(n, 1);
  }

  /* ---------- When to wait: page scrolled down (so a falling ball stays the same ball), another tab, finger on the photo, or the keyboard pause button ---------- */
  function hold(why, on) {
    if (!!waiting[why] === on) return;
    if (on) waiting[why] = true; else delete waiting[why];
    count();
  }
  /* Not seen by mouse or touch visitors: it appears only when reached with the Tab key or a screen reader. */
  function addPause() {
    var b = el("button", "hero-pause");
    b.type = "button";
    b.textContent = "Pause photos";
    b.addEventListener("click", function () { hold("button", !waiting.button); b.textContent = waiting.button ? "Play photos" : "Pause photos"; });
    hero.querySelector(".hero-copy").appendChild(b);
  }
  document.addEventListener("visibilitychange", function () { hold("tab", document.hidden); });
  function scrolled() { hold("away", window.scrollY > edge); }
  window.addEventListener("scroll", scrolled, { passive: true });

  /* ---------- Swipe ---------- */
  var start = null, swiped = false;
  hero.addEventListener("pointerdown", function (e) {
    swiped = false;
    if (e.pointerType === "mouse" || !e.isPrimary || moving || !SLIDES[1].box || neighbour(1) === at) return;
    hold("finger", true);
    start = { x: e.clientX, y: e.clientY, t: e.timeStamp, dx: 0 };
  });
  hero.addEventListener("pointermove", function (e) {
    if (!start || !e.isPrimary) return;
    var dx = e.clientX - start.x;
    if (!start.on) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - start.y)) return;
      start.on = swiped = true;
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
    hold("finger", false);
    if (!s.on) return;
    var fast = Math.abs(s.dx) / Math.max(1, e.timeStamp - s.t) > 0.35;
    if (e.type === "pointerup" && (Math.abs(s.dx) > hero.offsetWidth * 0.22 || (fast && Math.abs(s.dx) > 24))) { go(neighbour(s.dir), s.dir); return; }
    pic.classList.remove("is-drag");
    pic.style.removeProperty("--drag");
    settle();
  }
  hero.addEventListener("pointerup", release);
  hero.addEventListener("pointercancel", release);
  hero.addEventListener("click", function (e) { if (swiped) { e.preventDefault(); e.stopPropagation(); swiped = false; } }, true);

  /* ---------- Start ---------- */
  SLIDES[0].box = pic.querySelector(".hero-slide");
  aim();
  window.addEventListener("resize", aim);
  function begin() {
    SLIDES.slice(1).forEach(build);
    aim();
    if (!calm.matches) addPause();
    scrolled();
    count();
  }
  if (document.readyState === "complete") begin(); else window.addEventListener("load", begin);
})();
