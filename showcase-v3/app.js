(function () {
  var root = document.documentElement;
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* reveal */
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { threshold: 0.2 });
  document.querySelectorAll(".rv").forEach(function (el) { io.observe(el); });

  /* videos */
  var vids = document.querySelectorAll("video.clip");
  if (reduce) { vids.forEach(function (v) { v.controls = true; }); }
  else {
    var vo = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) { if (v.preload === "none") v.preload = "auto"; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
        else v.pause();
      });
    }, { threshold: 0.35 });
    vids.forEach(function (v) { vo.observe(v); });
  }


  /* feature slider */
  var sl = document.getElementById("slider");
  var feats = Array.prototype.slice.call(sl.children);
  var numBtns = document.querySelectorAll("#snav .nums button");
  var sprev = document.getElementById("sprev"), snext = document.getElementById("snext"), scap = document.getElementById("scap");
  var sIdx = -1, sTick = false;
  function fit() { if (sIdx >= 0) sl.style.height = feats[sIdx].offsetHeight + "px"; }
  function show(i, instant) {
    if (i === sIdx) return;
    sIdx = i;
    numBtns.forEach(function (b, k) { b.setAttribute("aria-current", k === i); });
    feats.forEach(function (f, k) { f.classList.toggle("in", k === i); f.setAttribute("aria-hidden", k !== i); });
    fit();
    sprev.disabled = i === 0; snext.disabled = i === feats.length - 1;
    scap.textContent = "Feature " + (i + 1) + " of " + feats.length;
  }
  function go(i) {
    i = Math.max(0, Math.min(feats.length - 1, i));
    sl.scrollTo({ left: i * sl.clientWidth, behavior: reduce ? "auto" : "smooth" });
    show(i);
  }
  sl.addEventListener("scroll", function () {
    if (sTick) return; sTick = true;
    requestAnimationFrame(function () { sTick = false; show(Math.round(sl.scrollLeft / sl.clientWidth)); });
  });
  numBtns.forEach(function (b) { b.addEventListener("click", function () { go(+b.dataset.i); }); });
  sprev.addEventListener("click", function () { go(sIdx - 1); });
  snext.addEventListener("click", function () { go(sIdx + 1); });
  document.getElementById("features").addEventListener("keydown", function (e) {
    if (e.target.closest(".slider, #snav") && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { e.preventDefault(); go(sIdx + (e.key === "ArrowRight" ? 1 : -1)); }
  });
  addEventListener("resize", function () { fit(); sl.scrollTo({ left: Math.max(sIdx, 0) * sl.clientWidth, behavior: "auto" }); });
  if (window.ResizeObserver) { var ro = new ResizeObserver(fit); feats.forEach(function (f) { ro.observe(f); }); }
  show(0);


  /* owner steps: play in order while visible */
  var trio = document.getElementById("trio");
  if (trio && !reduce) {
    var ts = Array.prototype.slice.call(trio.children), tk = -1, tt = null;
    trio.classList.add("anim");
    var mark = function (n) { ts.forEach(function (s, i) { s.classList.toggle("on", i === n); s.classList.toggle("done", i < n); }); };
    var tick = function () {
      tk++;
      if (tk >= ts.length) {
        tt = setTimeout(function () {
          trio.classList.add("reset"); tk = -1; mark(-1); void trio.offsetWidth; trio.classList.remove("reset");
          tt = setTimeout(tick, 700);
        }, 3200);
        return;
      }
      mark(tk); tt = setTimeout(tick, 3200);
    };
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        clearTimeout(tt);
        if (e.isIntersecting) { trio.classList.add("reset"); tk = -1; mark(-1); void trio.offsetWidth; trio.classList.remove("reset"); tt = setTimeout(tick, 400); }
      });
    }, { threshold: 0.5 }).observe(trio);
  }


  /* theme toggle: follows the system until the visitor picks */
  var tb = document.getElementById("theme"), root = document.documentElement;
  if (tb) {
    var sysDark = matchMedia("(prefers-color-scheme: dark)");
    var isDark = function () { return root.dataset.theme ? root.dataset.theme === "dark" : sysDark.matches; };
    var sync = function () {
      tb.setAttribute("aria-label", isDark() ? "Switch to light mode" : "Switch to dark mode");
      var m = document.querySelectorAll('meta[name="theme-color"]');
      for (var i = 0; i < m.length; i++) m[i].setAttribute("content", isDark() ? "#0b0614" : "#ffffff");
    };
    tb.addEventListener("click", function () {
      var next = isDark() ? "light" : "dark";
      root.dataset.theme = next;
      try { localStorage.setItem("theme", next); } catch (e) {}
      sync();
    });
    sync();
  }

  /* open faq-demo when linked */
  function openHash() {
    var el = location.hash && document.querySelector(location.hash);
    if (el && el.tagName === "DETAILS") el.open = true;
  }
  addEventListener("hashchange", openHash); openHash();
  document.querySelectorAll('a[href="#faq-demo"]').forEach(function (a) {
    a.addEventListener("click", function () { var d = document.getElementById("faq-demo"); if (d) d.open = true; });
  });

  /* live board */
  var names = ["W1", "W2", "W3", "W4", "D1", "D2", "D3", "D4"];
  var board = document.getElementById("board");
  var T = names.map(function (n, i) {
    var el = document.createElement("div");
    el.className = "tile free";
    el.innerHTML = "<b>" + n + ' <span class="st">Free</span></b><span class="who"></span><div class="bar"><i></i></div>';
    board.appendChild(el);
    return { el: el, name: n, left: 0, total: 0, wait: i % 3 };
  });
  var who = ["Maria S.", "Jun R.", "Liza C.", "Ben A.", "Tess M.", "Rey D."];
  function start(t) {
    t.total = t.name[0] === "W" ? 28 + Math.floor(Math.random() * 20) : 36 + Math.floor(Math.random() * 20);
    t.left = t.total;
    t.el.querySelector(".who").textContent = who[Math.floor(Math.random() * who.length)];
  }
  function render(t) {
    var st = t.el.querySelector(".st"), bar = t.el.querySelector(".bar i");
    if (t.left > 0) {
      t.el.className = "tile run";
      var m = Math.floor(t.left / 60), s = t.left % 60;
      st.textContent = m + ":" + (s < 10 ? "0" : "") + s;
      bar.style.transform = "scaleX(" + (1 - t.left / t.total) + ")";
    } else if (t.left === 0 && t.total) {
      t.el.className = "tile done"; st.textContent = "Done";
    } else {
      t.el.className = "tile free"; st.textContent = "Free"; t.el.querySelector(".who").textContent = ""; bar.style.transform = "scaleX(0)";
    }
  }
  T.forEach(function (t) { if (t.wait !== 2) { start(t); t.left = Math.floor(t.total * (0.2 + Math.random() * 0.6)); } render(t); });
  if (!reduce) {
    setInterval(function () {
      T.forEach(function (t) {
        if (t.left > 0) t.left--;
        else if (t.total && t.left === 0) { t.hold = (t.hold || 0) + 1; if (t.hold > 4) { t.hold = 0; t.total = 0; t.left = -1; t.idle = 0; } }
        else { t.idle = (t.idle || 0) + 1; if (t.idle > 3) start(t); }
        render(t);
      });
    }, 1000);
  }

  /* how-it-works switcher */
  var tabs = [document.getElementById("tab-owner"), document.getElementById("tab-hood")];
  var panels = [document.getElementById("panel-owner"), document.getElementById("panel-hood")];
  function pick(i, focus) {
    tabs.forEach(function (t, j) { t.setAttribute("aria-selected", j === i); t.tabIndex = j === i ? 0 : -1; panels[j].hidden = j !== i; });
    document.getElementById("switch").setAttribute("data-on", i);
    if (focus) tabs[i].focus();
    if (i === 1) { flow.visible = true; if (!flow.ran) { flow.ran = true; flow.go(); } } else flow.stop();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { pick(i); });
    t.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); pick(1 - i, true); }
    });
  });

  /* flowchart */
  var NS = "http://www.w3.org/2000/svg";
  var S = {
    a: [
      { n: ["app"], t: "The attendant taps Start dryer on Maria's finished wash." },
      { e: "app-gate", n: ["gate"], t: "The screen calls one database function. It has no direct write access to the tables." },
      { n: ["gate", "rls"], t: "The function checks the role, the state of the ticket, and that dryer D1 is free." },
      { e: "gate-core", n: ["core"], t: "It writes the dryer job and clears washer W1. A trigger recomputes the end time." },
      { e: "core-audit", n: ["audit"], t: "An audit row records who did it and when." },
      { e: "core-app", n: ["app"], t: "The board updates. The ticket stays open until Maria pays." }
    ],
    b: [
      { n: ["app"], t: "The attendant taps Start on W4, which is still running." },
      { e: "app-gate", n: ["gate"], t: "The same function runs the same checks." },
      { n: ["gate"], bad: true, t: "Machine W4 is busy until 6:11 PM. The function refuses." },
      { e: "app-gate", rev: true, n: ["app"], bad: true, t: "Nothing was written. The attendant sees the reason, and the books are untouched." }
    ],
    c: [
      { n: ["app"], t: "The owner opens Trends." },
      { n: ["rls", "mart"], t: "The page reads marts only. Row-level security confirms the caller is an admin." },
      { e: "stg-mart", rev: true, n: ["stg"], t: "Every mart row is built from staging views: money typed, business days set, test runs excluded." },
      { e: "core-stg", rev: true, n: ["core"], t: "And staging is built from the tickets themselves, so each figure traces to real rows." },
      { n: ["dq"], t: "Data checks run beside it and flag anything that looks wrong." },
      { e: "mart-app", n: ["app"], t: "The numbers return to the screen, each chart with a table view." }
    ]
  };
  var svg = document.getElementById("flow"), dot = document.getElementById("dot");
  var capEl = document.getElementById("cap"), list = document.getElementById("steps");
  var playBtn = document.getElementById("play"), nextBtn = document.getElementById("next");
  var cur = "a", idx = -1, playing = !reduce, timer = null, raf = null, tok = 0;
  var flow = { visible: false, ran: false };

  function $(id) { return document.getElementById(id); }
  function clearMarks() {
    svg.querySelectorAll(".node").forEach(function (n) { n.classList.remove("on", "bad"); });
    svg.querySelectorAll(".edge").forEach(function (e) { e.classList.remove("on", "bad"); });
    dot.style.opacity = 0;
  }
  function fillList() {
    list.innerHTML = "";
    S[cur].forEach(function (s) { var li = document.createElement("li"); li.textContent = s.t; list.appendChild(li); });
  }
  function mark(i) {
    var s = S[cur][i];
    clearMarks();
    s.n.forEach(function (id) { $("n-" + id).classList.add(s.bad ? "bad" : "on"); });
    Array.prototype.forEach.call(list.children, function (li, j) { li.classList.toggle("cur", j === i); });
    capEl.textContent = s.t;
  }
  function travel(s, done) {
    var path = $("e-" + s.e);
    path.classList.add(s.bad ? "bad" : "on");
    if (reduce) { done(); return; }
    var len = path.getTotalLength(), t0 = performance.now(), dur = 800, my = tok;
    dot.style.opacity = 1;
    (function f(t) {
      if (my !== tok) return;
      var p = Math.min(1, (t - t0) / dur), d = s.rev ? len * (1 - p) : len * p;
      var pt = path.getPointAtLength(d);
      dot.setAttribute("cx", pt.x); dot.setAttribute("cy", pt.y);
      if (p < 1) raf = requestAnimationFrame(f); else { dot.style.opacity = 0; done(); }
    })(t0);
  }
  function step(i, after) {
    var s = S[cur][i], my = ++tok;
    mark(i);
    function finish() { if (my === tok && after) after(); }
    if (s.e) {
      // light the edge and its source while the dot travels, then reveal the target
      travel(s, function () { if (my === tok) { finish(); } });
    } else finish();
  }
  function advance() {
    idx = (idx + 1) % S[cur].length;
    step(idx, function () {
      if (playing) timer = setTimeout(advance, 1700);
    });
  }
  flow.go = function () { clearTimeout(timer); idx = -1; advance(); };
  flow.stop = function () { clearTimeout(timer); tok++; cancelAnimationFrame(raf); };
  function setPlaying(p) {
    playing = p; playBtn.textContent = p ? "Pause" : "Play";
    clearTimeout(timer);
    if (p && flow.visible) timer = setTimeout(advance, 400);
  }
  playBtn.addEventListener("click", function () { setPlaying(!playing); });
  nextBtn.addEventListener("click", function () { setPlaying(false); clearTimeout(timer); advance(); });
  document.querySelectorAll(".scen button").forEach(function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll(".scen button").forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
      cur = b.dataset.s; flow.stop(); fillList(); idx = -1; clearMarks();
      if (playing) flow.go(); else advance();
    });
  });
  playBtn.textContent = playing ? "Pause" : "Play";
  fillList();
  // initial static state so the chart is meaningful before play
  mark(0); idx = 0;
})();
