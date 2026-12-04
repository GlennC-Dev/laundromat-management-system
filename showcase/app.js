(function () {
  var root = document.documentElement;
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Theme toggle
  var btn = document.getElementById("theme");
  function paint() {
    var dark = root.classList.contains("dark");
    btn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", dark ? "#0b0614" : "#f2f0fa");
  }
  btn.addEventListener("click", function () {
    var dark = root.classList.toggle("dark");
    try { localStorage.setItem("showcase-theme", dark ? "dark" : "light"); } catch (e) {}
    paint();
  });
  paint();

  // Counters
  function fmt(n) { return Math.round(n).toLocaleString("en-US"); }
  function count(el) {
    var end = +el.dataset.count;
    if (reduce) { el.textContent = fmt(end); return; }
    var t0 = performance.now(), dur = 1400;
    (function tick(t) {
      var p = Math.min(1, (t - t0) / dur);
      el.textContent = fmt(end * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
  }
  var counted = new WeakSet();
  function countWithin(node) {
    node.querySelectorAll("[data-count]").forEach(function (el) {
      if (!counted.has(el)) { counted.add(el); count(el); }
    });
  }

  // Reveal + counters
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      countWithin(e.target);
      io.unobserve(e.target);
    });
  }, { threshold: 0.18 });
  document.querySelectorAll(".reveal, .chips, .stats").forEach(function (el) { io.observe(el); });
  // Counters not inside observed blocks (e.g. hero chips handled above)
  document.querySelectorAll(".chips [data-count]").forEach(function () {});

  // Videos: play only while visible, never under reduced motion
  var vids = document.querySelectorAll("video.clip");
  if (reduce) {
    vids.forEach(function (v) { v.removeAttribute("autoplay"); v.controls = true; });
  } else {
    var vo = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) { if (v.preload === "none") v.preload = "auto"; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
        else v.pause();
      });
    }, { threshold: 0.35 });
    vids.forEach(function (v) { vo.observe(v); });
  }

  // Active act in nav
  var links = document.querySelectorAll(".acts a");
  var so = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      links.forEach(function (a) { a.classList.toggle("on", a.dataset.act === e.target.dataset.actSection); });
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  document.querySelectorAll("[data-act-section]").forEach(function (s) { so.observe(s); });

  // Data-flow detail panel
  var D = {
    floor: ["Floor and admin pages", "React and TypeScript. The attendant works on one board: tap a machine, pick a service, take payment. The same app holds the admin reports. Every screen reads from and writes to the database through the API, and nothing else."],
    rpc: ["Security-definer functions", "The only way to change a ticket, payment, void or machine status. Each one checks the caller's role, the current state and the business rule, then writes an audit row. The API role has no direct write access to the tables."],
    core: ["Tickets, orders, payments", "The source of truth. A trigger recomputes each job's end time, the start functions refuse a machine that's still busy, and prices are copied onto the ticket so history stays fixed."],
    stg: ["Staging views", "<code>stg_tickets</code> and <code>stg_machine_runs</code> clean and type the raw rows once: money in pesos, local business day, test runs excluded. Everything downstream builds on these, so a rule is fixed in one place."],
    mart: ["Marts", "<code>mart_daily_ops</code>, <code>mart_daily_finance</code>, <code>mart_machine_daily</code> and the end-of-day view. One row per day or machine-day, shaped for reporting, admin-only by security-invoker views."],
    reports: ["End of day and Trends", "The owner's pages read marts only. Every figure on screen can be traced to a view you can query, and each chart has a table view so the numbers are never trapped in a picture."],
    dq: ["Data-quality views", "<code>dq_</code> views flag what looks wrong: a job with no payment, a void with no reason, a machine that ran long. They surface problems on a report instead of blocking the attendant mid-shift."],
    rls: ["Roles and row-level security", "Admin and staff roles, enforced by 15 policies in the database; staff see open work, admins see the reports. Even a leaked front-end key can't read the reports or write a ticket."]
  };
  var detail = document.getElementById("detail");
  function show(key) {
    var d = D[key];
    if (!d) return;
    detail.innerHTML = "<h4></h4><p>" + d[1] + "</p>";
    detail.querySelector("h4").textContent = d[0];
    document.querySelectorAll(".node").forEach(function (n) { n.classList.toggle("active", n.dataset.node === key); });
  }
  document.querySelectorAll(".node").forEach(function (n) {
    n.addEventListener("click", function () { show(n.dataset.node); });
  });
  show("floor");
})();
