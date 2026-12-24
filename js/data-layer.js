/* CTQ data layer — prototype (Nadia, Creative & Data Viz). Draft only.
   Reads same-origin sanitized files only:
     data/holdings.json     schema ctq-public-holdings  v1
     data/performance.json  schema ctq-public-performance v1 (optional)
   Never calls a brokerage API. Never reads prices, dollars, balances, or counts.
   Charts are drawn as SVG by this code. Unknown keys in a data file make that file invalid. */
(function () {
  "use strict";

  var SVG_NS = "http://www.w3.org/2000/svg";
  var BOOKS = ["Core", "Tactical", "Meme"];
  var BOOK_OK = { Core: true, Tactical: true, Meme: true };
  var UNAVAILABLE = "Data unavailable";
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- small helpers ---------- */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function svg(tag, attrs) {
    var n = document.createElementNS(SVG_NS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    return n;
  }
  function isNum(v) { return typeof v === "number" && Number.isFinite(v); }
  function isObj(v) { return v !== null && typeof v === "object" && !Array.isArray(v); }
  function onlyKeys(obj, allowed) {
    return Object.keys(obj).every(function (k) { return allowed.indexOf(k) !== -1; });
  }
  function fmt(v, d) {
    return v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function fmtWeight(v) { return fmt(v, 2) + "%"; }
  function fmtReturn(v) {
    var r = Math.round(v * 100) / 100;
    if (r === 0) return "0.00%";
    return (r > 0 ? "+" : "\u2212") + fmt(Math.abs(r), 2) + "%";
  }
  function fmtAxis(v, step) {
    var d = step < 1 ? (step < 0.1 ? 2 : 1) : (Math.abs(step - Math.round(step)) > 1e-9 ? 1 : 0);
    var r = Math.round(v * 1000) / 1000;
    if (r === 0) return "0%";
    return (r > 0 ? "+" : "\u2212") + fmt(Math.abs(r), d) + "%";
  }
  function round2(v) { return Math.round(v * 100) / 100; }
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function parseDate(s) {
    if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    var p = s.split("-").map(Number);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    if (d.getUTCFullYear() !== p[0] || d.getUTCMonth() !== p[1] - 1 || d.getUTCDate() !== p[2]) return null;
    return d;
  }
  function shortDate(d) { return MONTHS[d.getUTCMonth()] + " " + d.getUTCDate(); }
  function longDate(d) { return MONTHS_LONG[d.getUTCMonth()] + " " + d.getUTCDate() + ", " + d.getUTCFullYear(); }

  function niceStep(range, target) {
    var raw = range / target;
    var mag = Math.pow(10, Math.floor(Math.log10(raw)));
    var n = raw / mag;
    var m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
    return m * mag;
  }

  /* Same-origin JSON only. Missing or unreadable -> null. */
  function loadJSON(path) {
    return fetch(path, { cache: "no-store" })
      .then(function (r) { if (!r.ok) return null; return r.json(); })
      .catch(function () { return null; });
  }

  /* ---------- holdings snapshot contract ---------- */
  var HOLD_TOP = ["schema", "version", "status", "as_of", "as_of_label", "model", "holdings"];
  var HOLD_KEYS = ["ticker", "book", "weight_pct", "return_pct"];

  function readHoldings(data) {
    var out = { state: "unavailable", label: "", holdings: [], cash: null, cashState: "unavailable" };
    if (!isObj(data) || !onlyKeys(data, HOLD_TOP)) return out;
    if (data.schema !== "ctq-public-holdings" || data.version !== 1) return out;
    if (data.status !== "available" && data.status !== "unavailable") return out;
    if (data.model !== "Hypothetical paper model portfolio" || !Array.isArray(data.holdings)) return out;
    out.label = typeof data.as_of_label === "string" && data.as_of_label.trim()
      ? data.as_of_label.trim() : (typeof data.as_of === "string" ? data.as_of : "");
    if (data.status !== "available") return out;
    var seen = {};
    var list = [];
    for (var i = 0; i < data.holdings.length; i++) {
      var h = data.holdings[i];
      if (!isObj(h) || !onlyKeys(h, HOLD_KEYS)) return out;
      var t = typeof h.ticker === "string" ? h.ticker.trim() : "";
      if (!t || !/^[A-Z0-9][A-Z0-9.\/\-]{0,24}$/.test(t) || !BOOK_OK[h.book]) return out;
      if (!isNum(h.weight_pct) || h.weight_pct < 0 || !isNum(h.return_pct)) return out;
      if (seen[t]) return out;
      seen[t] = true;
      list.push({ ticker: t, book: h.book, weight_pct: h.weight_pct, return_pct: h.return_pct, index: i });
    }
    out.holdings = list;
    out.state = list.length ? "available" : "empty";
    var sum = list.reduce(function (a, h) { return a + h.weight_pct; }, 0);
    var residual = round2(100 - sum);
    if (residual < 0) { out.cash = null; out.cashState = "negative"; }
    else { out.cash = residual; out.cashState = "derived"; }
    return out;
  }

  /* ---------- performance series contract ----------
     v1 with two total-return benchmarks:
       benchmark            "SPY (Total Return)"        -> benchmark_cumulative_pct
       benchmark_secondary  "S&P 500 (Total Return)"    -> benchmark_secondary_cumulative_pct
     return_basis must be "total_return"; methodology is the published basis note. */
  var PERF_TOP = ["schema", "version", "status", "as_of", "as_of_label", "model", "benchmark",
    "benchmark_secondary", "return_basis", "methodology", "period", "summary", "series"];
  var PERF_SUMMARY = ["model_return_pct", "benchmark_return_pct", "relative_return_pp",
    "benchmark_secondary_return_pct", "relative_secondary_return_pp", "max_drawdown_pct"];
  var PERF_POINT = ["date", "model_cumulative_pct", "benchmark_cumulative_pct", "benchmark_secondary_cumulative_pct"];
  var PERF_PERIOD = ["start", "end"];
  var BENCH_NAME = "SPY (Total Return)";
  var BENCH2_NAME = "S&P 500 (Total Return)";

  function readPerformance(data) {
    var out = { state: "unavailable", label: "", benchmark: null, benchmark2: null, methodology: "",
      period: null, summary: null, series: [] };
    if (!isObj(data) || !onlyKeys(data, PERF_TOP)) return out;
    if (data.schema !== "ctq-public-performance" || data.version !== 1) return out;
    if (data.status !== "available" && data.status !== "unavailable") return out;
    if (data.model !== "Hypothetical paper model portfolio") return out;
    out.label = typeof data.as_of_label === "string" ? data.as_of_label.trim() : "";
    out.methodology = typeof data.methodology === "string" ? data.methodology.trim() : "";
    if (data.summary != null) {
      if (!isObj(data.summary) || !onlyKeys(data.summary, PERF_SUMMARY)) return out;
      for (var k = 0; k < PERF_SUMMARY.length; k++) {
        var v = data.summary[PERF_SUMMARY[k]];
        if (v != null && !isNum(v)) return out;
      }
    }
    if (data.status !== "available") return out;
    if (data.benchmark !== BENCH_NAME || data.benchmark_secondary !== BENCH2_NAME) return out;
    if (data.return_basis !== "total_return") return out;
    if (!Array.isArray(data.series) || data.series.length < 2) return out;
    var pts = [];
    var prev = null;
    for (var i = 0; i < data.series.length; i++) {
      var p = data.series[i];
      if (!isObj(p) || !onlyKeys(p, PERF_POINT)) return out;
      var d = parseDate(p.date);
      if (!d || !isNum(p.model_cumulative_pct)) return out;
      if (!isNum(p.benchmark_cumulative_pct) || !isNum(p.benchmark_secondary_cumulative_pct)) return out;
      if (prev && d <= prev) return out;
      prev = d;
      pts.push({ date: d, key: p.date, model: p.model_cumulative_pct,
        bench: p.benchmark_cumulative_pct, bench2: p.benchmark_secondary_cumulative_pct });
    }
    if (Math.abs(pts[0].model) > 1e-9 || Math.abs(pts[0].bench) > 1e-9 || Math.abs(pts[0].bench2) > 1e-9) return out;
    var period = null;
    if (data.period != null) {
      if (!isObj(data.period) || !onlyKeys(data.period, PERF_PERIOD)) return out;
      var s0 = parseDate(data.period.start), e0 = parseDate(data.period.end);
      if (!s0 || !e0 || s0 > e0) return out;
      period = { start: s0, end: e0 };
    }
    if (data.summary && data.summary.max_drawdown_pct != null && data.summary.max_drawdown_pct > 0) return out;
    out.state = "available";
    out.benchmark = BENCH_NAME;
    out.benchmark2 = BENCH2_NAME;
    out.period = period;
    out.summary = data.summary || null;
    out.series = pts;
    return out;
  }

  /* ---------- shared selection state (performance page) ---------- */
  var state = {
    holdings: null,
    perf: null,
    book: "All",
    selected: null,
    sortKey: "weight",
    sortDir: "desc",
    period: "ALL",
    listeners: []
  };
  function onChange(fn) { state.listeners.push(fn); }
  function changed() { state.listeners.forEach(function (fn) { fn(); }); }

  /* =====================================================================
     1. Cumulative-return panel
     ===================================================================== */
  function initPanel() {
    var chart = document.getElementById("dl-chart");
    if (!chart) return;
    var controls = document.getElementById("dl-periods");
    var readouts = document.getElementById("dl-readouts");
    var asof = document.getElementById("dl-panel-asof");
    var legend = document.getElementById("dl-chart-legend");
    var tip = document.getElementById("dl-tip");
    var note = document.getElementById("dl-panel-note");

    var PERIODS = [
      { key: "1W", label: "1W", days: 7 },
      { key: "1M", label: "1M", months: 1 },
      { key: "3M", label: "3M", months: 3 },
      { key: "YTD", label: "YTD" },
      { key: "ALL", label: "Since launch" }
    ];

    function setControls(enabled) {
      controls.replaceChildren();
      PERIODS.forEach(function (p) {
        var b = el("button", "dl-period", p.label);
        b.type = "button";
        b.dataset.period = p.key;
        if (!enabled) {
          b.disabled = true;
          b.setAttribute("aria-disabled", "true");
        } else {
          b.setAttribute("aria-pressed", state.period === p.key ? "true" : "false");
          b.addEventListener("click", function () { state.period = p.key; render(); });
        }
        controls.appendChild(b);
      });
      controls.setAttribute("aria-label", enabled ? "Chart period" : "Chart period (inactive: no verified series)");
    }

    function periodSlice(series, key) {
      var last = series[series.length - 1].date;
      var start = null;
      var def = PERIODS.filter(function (p) { return p.key === key; })[0];
      if (key === "1W") start = new Date(last.getTime() - def.days * 864e5);
      else if (key === "1M" || key === "3M") {
        start = new Date(last.getTime());
        start.setUTCMonth(start.getUTCMonth() - def.months);
      } else if (key === "YTD") start = new Date(Date.UTC(last.getUTCFullYear(), 0, 1));
      if (!start) return series.slice();
      var idx = 0;
      for (var i = 0; i < series.length; i++) { if (series[i].date <= start) idx = i; }
      return series.slice(idx);
    }

    /* Rebase cumulative percent to the first point of the visible window:
       r' = ((1 + r/100) / (1 + r0/100) - 1) * 100 */
    function rebase(slice) {
      var m0 = 1 + slice[0].model / 100;
      var b0 = 1 + slice[0].bench / 100;
      var c0 = 1 + slice[0].bench2 / 100;
      return slice.map(function (p) {
        return {
          date: p.date,
          model: ((1 + p.model / 100) / m0 - 1) * 100,
          bench: ((1 + p.bench / 100) / b0 - 1) * 100,
          bench2: ((1 + p.bench2 / 100) / c0 - 1) * 100
        };
      });
    }

    function readout(label, value, sub) {
      var d = el("div", "dl-readout");
      d.appendChild(el("p", "dl-readout-label", label));
      var v = el("p", "dl-readout-value" + (value == null ? " is-unavailable" : ""), value == null ? UNAVAILABLE : value);
      d.appendChild(v);
      if (sub) d.appendChild(el("p", "dl-readout-sub", sub));
      return d;
    }

    function fmtPP(v) {
      var r = Math.round(v * 100) / 100;
      return (r === 0 ? "0.00" : (r > 0 ? "+" : "\u2212") + fmt(Math.abs(r), 2)) + " pp";
    }


    function frame(w, h) {
      var s = svg("svg", { viewBox: "0 0 " + w + " " + h, width: w, height: h, role: "img", "aria-hidden": "false" });
      return s;
    }

    function renderEmpty(w, h) {
      var narrow = w < 560;
      var m = { l: narrow ? 44 : 64, r: narrow ? 12 : 28, t: 22, b: 40 };
      var s = frame(w, h);
      s.setAttribute("aria-label", "Cumulative return chart. Data unavailable: no verified performance series has been published.");
      var pw = w - m.l - m.r, ph = h - m.t - m.b;
      /* Empty frame: horizontal rules only, no numeric axis labels, no points. */
      for (var i = 0; i <= 4; i++) {
        var y = m.t + (ph * i) / 4;
        s.appendChild(svg("line", { x1: m.l, x2: m.l + pw, y1: y, y2: y, class: i === 4 ? "dl-axis" : "dl-grid dl-grid-empty" }));
      }
      s.appendChild(svg("line", { x1: m.l, x2: m.l, y1: m.t, y2: m.t + ph, class: "dl-axis" }));
      /* Restrained tape ticks along the baseline: a motif, not data. */
      var ticks = Math.floor(pw / 14);
      for (var t = 0; t <= ticks; t++) {
        var x = m.l + (pw * t) / ticks;
        s.appendChild(svg("line", { x1: x, x2: x, y1: m.t + ph, y2: m.t + ph + (t % 5 === 0 ? 8 : 4), class: "dl-tape-tick" }));
      }
      var cx = m.l + pw / 2, cy = m.t + ph / 2;
      var g = svg("g", { class: "dl-empty-label" });
      g.appendChild(svg("line", { x1: cx - (narrow ? 70 : 110), x2: cx - (narrow ? 52 : 86), y1: cy, y2: cy, class: "dl-empty-rule" }));
      g.appendChild(svg("line", { x1: cx + (narrow ? 52 : 86), x2: cx + (narrow ? 70 : 110), y1: cy, y2: cy, class: "dl-empty-rule" }));
      var txt = svg("text", { x: cx, y: cy + (narrow ? 8 : 11), "text-anchor": "middle", class: "dl-empty-text" });
      txt.textContent = UNAVAILABLE;
      if (narrow) txt.setAttribute("font-size", "26");
      g.appendChild(txt);
      var sub = svg("text", { x: cx, y: cy + (narrow ? 32 : 40), "text-anchor": "middle", class: "dl-empty-sub" });
      sub.textContent = narrow ? "No verified series" : "No verified performance series";
      g.appendChild(sub);
      s.appendChild(g);
      chart.replaceChildren(s);
    }

    /* Date ticks: one label per distinct data point, never more labels than points.
       The old fixed 3/5 tick loop repeated the same date whenever the series was short,
       which printed "Dec 22" and "Dec 23" on top of themselves.
       Label positions are computed arithmetically (no DOM measurement, so the result does
       not depend on reveal animations or font loading). Interior labels that would come
       within 18px of a neighbour or an end label are dropped. */
    function textWidth(str, narrow) {
      /* Conservative estimate for the 12px sans tick font, tabular digits. */
      return str.length * (narrow ? 6.9 : 6.9) + 2;
    }

    function dateTicks(s, pts, X, w, h, narrow, plotRight) {
      var n = pts.length;
      var want = Math.min(n, narrow ? 3 : w < 900 ? 4 : 6);
      var idx = [];
      for (var i = 0; i < want; i++) {
        var j = Math.round((n - 1) * i / Math.max(1, want - 1));
        if (idx.indexOf(j) === -1) idx.push(j);
      }
      if (idx.indexOf(n - 1) === -1) idx.push(n - 1);
      var yearSpan = pts[0].date.getUTCFullYear() !== pts[n - 1].date.getUTCFullYear();
      function label(j) {
        var d = pts[j].date;
        return shortDate(d) + (yearSpan ? " '" + String(d.getUTCFullYear()).slice(2) : "");
      }
      var gap = 18;
      var items = [];
      idx.forEach(function (j, q) {
        var anchor = idx.length === 1 ? "middle" : q === 0 ? "start" : q === idx.length - 1 ? "end" : "middle";
        var x = X(pts[j].date);
        var tw = textWidth(label(j), narrow);
        var l = anchor === "start" ? x : anchor === "end" ? x - tw : x - tw / 2;
        items.push({ j: j, anchor: anchor, x: x, text: label(j), l: l, r: l + tw, end: q === 0 || q === idx.length - 1 });
      });
      var keep = [];
      var first = items[0], last = items[items.length - 1];
      if (items.length === 1) keep.push(first);
      else if (first.r + gap <= last.l) { keep.push(first); keep.push(last); }
      else keep.push(last); /* cannot fit both end dates: show the latest */
      items.forEach(function (it) {
        if (it.end) return;
        var ok = keep.every(function (o) { return it.l >= o.r + gap || it.r <= o.l - gap; });
        if (ok) keep.push(it);
      });
      keep.forEach(function (it) {
        var t = svg("text", { x: it.x.toFixed(2), y: h - 16, "text-anchor": it.anchor, class: "dl-tick dl-tick-x" });
        t.textContent = it.text;
        s.appendChild(t);
      });
    }

    function renderSeries(w, h, perf) {
      var narrow = w < 560;
      var m = { l: narrow ? 52 : 70, r: narrow ? 16 : 30, t: 24, b: 46 };
      var pts = rebase(periodSlice(perf.series, state.period));
      var vals = [0];
      pts.forEach(function (p) { vals.push(p.model, p.bench, p.bench2); });
      var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
      if (hi - lo < 1e-9) { hi += 1; lo -= 1; }
      var pad = (hi - lo) * 0.10;
      var step = niceStep(hi - lo + 2 * pad, narrow ? 4 : 5);
      var yMin = Math.floor((lo - pad) / step) * step;
      var yMax = Math.ceil((hi + pad) / step) * step;
      var pw = w - m.l - m.r, ph = h - m.t - m.b;
      var t0 = pts[0].date.getTime(), t1 = pts[pts.length - 1].date.getTime();
      function X(d) { return m.l + (t1 === t0 ? 0 : ((d.getTime() - t0) / (t1 - t0)) * pw); }
      function Y(v) { return m.t + ((yMax - v) / (yMax - yMin)) * ph; }

      var s = frame(w, h);
      s.setAttribute("role", "img");
      var nSteps = Math.round((yMax - yMin) / step);
      /* Thin y ticks if rows would sit closer than ~26px (labels need clear space). */
      var stride = Math.max(1, Math.ceil(26 / (ph / Math.max(1, nSteps))));
      for (var k = 0; k <= nSteps; k++) {
        var v = yMin + k * step;
        if (Math.abs(v) < step * 1e-6) v = 0;
        var y = Y(v);
        s.appendChild(svg("line", { x1: m.l, x2: m.l + pw, y1: y, y2: y, class: v === 0 ? "dl-zero" : "dl-grid" }));
        if (k % stride !== 0 && v !== 0) continue;
        var lab = svg("text", { x: m.l - 12, y: (y + 4).toFixed(2), "text-anchor": "end", class: "dl-tick dl-tick-y" });
        lab.textContent = fmtAxis(v, step);
        s.appendChild(lab);
      }
      dateTicks(s, pts, X, w, h, narrow, m.l + pw);

      function path(key) {
        return pts.map(function (p, j) { return (j ? "L" : "M") + X(p.date).toFixed(2) + " " + Y(p[key]).toFixed(2); }).join(" ");
      }
      /* Draw order: S&P 500 (dashed) first, SPY (solid) above it, model on top, so that
         when SPY and the S&P 500 track within basis points the dashes stay visible
         between the solid segments and neither line hides the model. */
      s.appendChild(svg("path", { d: path("bench2"), class: "dl-line-bench2" }));
      s.appendChild(svg("path", { d: path("bench"), class: "dl-line-bench" }));
      s.appendChild(svg("path", { d: path("model"), class: "dl-line-model" }));
      var last = pts[pts.length - 1];
      s.appendChild(svg("circle", { cx: X(last.date), cy: Y(last.bench2), r: 3, class: "dl-dot-bench2" }));
      s.appendChild(svg("circle", { cx: X(last.date), cy: Y(last.bench), r: 3, class: "dl-dot-bench" }));
      s.appendChild(svg("circle", { cx: X(last.date), cy: Y(last.model), r: 4.5, class: "dl-dot-model" }));

      /* Hover / keyboard crosshair */
      var cross = svg("line", { y1: m.t, y2: m.t + ph, class: "dl-cross" });
      cross.style.display = "none";
      var cDot = svg("circle", { r: 4.5, class: "dl-dot-model" });
      cDot.style.display = "none";
      s.appendChild(cross); s.appendChild(cDot);
      var hit = svg("rect", { x: m.l, y: m.t, width: pw, height: ph, class: "dl-hit", tabindex: "0" });
      hit.setAttribute("aria-label", "Chart values. Use left and right arrow keys to read each date.");
      s.appendChild(hit);
      var cursor = pts.length - 1;
      function showAt(i) {
        cursor = Math.max(0, Math.min(pts.length - 1, i));
        var p = pts[cursor];
        var x = X(p.date);
        cross.setAttribute("x1", x); cross.setAttribute("x2", x); cross.style.display = "";
        cDot.setAttribute("cx", x); cDot.setAttribute("cy", Y(p.model)); cDot.style.display = "";
        tip.replaceChildren();
        tip.appendChild(el("p", "dl-tip-date", longDate(p.date)));
        tip.appendChild(el("p", "dl-tip-row", "Model portfolio " + fmtReturn(p.model)));
        tip.appendChild(el("p", "dl-tip-row", perf.benchmark + " " + fmtReturn(p.bench)));
        tip.appendChild(el("p", "dl-tip-row", perf.benchmark2 + " " + fmtReturn(p.bench2)));
        tip.hidden = false;
        var box = chart.getBoundingClientRect();
        var px = (x / w) * box.width;
        tip.style.left = Math.max(8, Math.min(box.width - tip.offsetWidth - 8, px + 12)) + "px";
        tip.style.top = Math.max(8, (Y(p.model) / h) * box.height - tip.offsetHeight - 12) + "px";
      }
      function hide() { cross.style.display = "none"; cDot.style.display = "none"; tip.hidden = true; }
      hit.addEventListener("pointermove", function (ev) {
        var r = s.getBoundingClientRect();
        var sx = ((ev.clientX - r.left) / r.width) * w;
        var best = 0, bd = Infinity;
        pts.forEach(function (p, j) { var d = Math.abs(X(p.date) - sx); if (d < bd) { bd = d; best = j; } });
        showAt(best);
      });
      hit.addEventListener("pointerleave", hide);
      hit.addEventListener("focus", function () { showAt(cursor); });
      hit.addEventListener("blur", hide);
      hit.addEventListener("keydown", function (ev) {
        if (ev.key === "ArrowLeft") { showAt(cursor - 1); ev.preventDefault(); }
        if (ev.key === "ArrowRight") { showAt(cursor + 1); ev.preventDefault(); }
        if (ev.key === "Home") { showAt(0); ev.preventDefault(); }
        if (ev.key === "End") { showAt(pts.length - 1); ev.preventDefault(); }
        if (ev.key === "Escape") hide();
      });
      var desc = "Cumulative total return, " + longDate(pts[0].date) + " to " + longDate(last.date) +
        ". Model portfolio " + fmtReturn(last.model) + ". " + perf.benchmark + " " + fmtReturn(last.bench) +
        ". " + perf.benchmark2 + " " + fmtReturn(last.bench2) + ".";
      s.setAttribute("aria-label", desc);
      chart.replaceChildren(s);
      return { pts: pts };
    }

    function render() {
      var perf = state.perf;
      var w = Math.max(280, Math.round(chart.clientWidth));
      var h = Math.round(Math.max(260, Math.min(440, w * 0.42)));
      tip.hidden = true;
      readouts.replaceChildren();
      legend.replaceChildren();
      if (!perf || perf.state !== "available") {
        setControls(false);
        renderEmpty(w, h);
        asof.textContent = perf && perf.label ? "Series as of " + perf.label : "No verified series published";
        readouts.appendChild(readout("Model portfolio return", null));
        readouts.appendChild(readout(BENCH_NAME, null));
        readouts.appendChild(readout(BENCH2_NAME, null));
        readouts.appendChild(readout("Maximum drawdown", null));
        note.textContent = "The cumulative-return chart is drawn only from a verified performance series. None has been published, so no curve is shown. Period controls stay inactive until a verified series exists.";
        return;
      }
      setControls(true);
      var res = renderSeries(w, h, perf);
      var pts = res.pts;
      asof.textContent = (perf.label ? "Series as of " + perf.label + " · " : "") + longDate(pts[0].date) + " to " + longDate(pts[pts.length - 1].date);
      var last = pts[pts.length - 1];
      var sm = perf.summary || {};
      var full = state.period === "ALL";
      var modelEnd = full && isNum(sm.model_return_pct) ? sm.model_return_pct : last.model;
      readouts.appendChild(readout("Model portfolio return", fmtReturn(modelEnd), "Total return"));
      var benchEnd = full && isNum(sm.benchmark_return_pct) ? sm.benchmark_return_pct : last.bench;
      var rel = full && isNum(sm.relative_return_pp) ? sm.relative_return_pp : modelEnd - benchEnd;
      readouts.appendChild(readout(perf.benchmark, fmtReturn(benchEnd), "Model vs SPY " + fmtPP(rel)));
      var bench2End = full && isNum(sm.benchmark_secondary_return_pct) ? sm.benchmark_secondary_return_pct : last.bench2;
      var rel2 = full && isNum(sm.relative_secondary_return_pp) ? sm.relative_secondary_return_pp : modelEnd - bench2End;
      readouts.appendChild(readout(perf.benchmark2, fmtReturn(bench2End), "Model vs S&P 500 " + fmtPP(rel2)));
      readouts.appendChild(readout("Maximum drawdown", full && isNum(sm.max_drawdown_pct) ? fmtReturn(sm.max_drawdown_pct) : null, full ? "" : "Reported for the full period only"));
      [["dl-swatch-model", "Model portfolio"], ["dl-swatch-bench", perf.benchmark], ["dl-swatch-bench2", perf.benchmark2]].forEach(function (pair) {
        var li = el("li", "dl-legend-item");
        li.appendChild(el("span", "dl-swatch " + pair[0]));
        li.appendChild(document.createTextNode(pair[1]));
        legend.appendChild(li);
      });
      note.textContent = (perf.methodology ? perf.methodology + " " : "") +
        "The chart shows cumulative percent change from the first date of the selected period. Hypothetical simulated model portfolio, run alongside real-money trading.";
    }

    onChange(render);
    var rt;
    window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(render, 120); });
    render.initial = render;
    initPanel.render = render;
  }

  /* =====================================================================
     2. Allocation composition
     ===================================================================== */
  function initAllocation() {
    var root = document.getElementById("dl-alloc");
    if (!root) return;
    var bar = document.getElementById("dl-alloc-bar");
    var axis = document.getElementById("dl-alloc-axis");
    var legend = document.getElementById("dl-alloc-legend");
    var filters = document.getElementById("dl-book-filters");
    var status = document.getElementById("dl-alloc-status");
    var detail = document.getElementById("dl-alloc-detail");
    var booksEl = document.getElementById("dl-book-totals");
    var asof = document.getElementById("dl-alloc-asof");

    [0, 25, 50, 75, 100].forEach(function (v) {
      var t = el("span", "dl-alloc-tick", v + "%");
      t.style.left = v + "%";
      axis.appendChild(t);
    });

    function setDetail(text) { detail.textContent = text; }

    function renderFilters(enabled) {
      filters.replaceChildren();
      ["All"].concat(BOOKS).forEach(function (b) {
        var btn = el("button", "dl-filter", b);
        btn.type = "button";
        btn.dataset.book = b;
        btn.setAttribute("aria-pressed", state.book === b ? "true" : "false");
        if (!enabled) { btn.disabled = true; }
        btn.addEventListener("click", function () { state.book = b; changed(); });
        filters.appendChild(btn);
      });
    }

    function inBook(h) { return state.book === "All" || h.book === state.book; }

    function render() {
      var H = state.holdings;
      bar.replaceChildren();
      legend.replaceChildren();
      booksEl.replaceChildren();
      root.classList.toggle("has-selection", !!state.selected);

      if (!H || H.state === "unavailable") {
        renderFilters(false);
        status.textContent = UNAVAILABLE;
        status.classList.add("unavailable");
        asof.textContent = H && H.label ? "As of " + H.label : "";
        var na = el("div", "dl-alloc-empty", UNAVAILABLE);
        bar.appendChild(na);
        bar.setAttribute("aria-label", "Allocation. Data unavailable.");
        setDetail("");
        return;
      }
      renderFilters(true);
      status.classList.remove("unavailable");
      asof.textContent = H.label ? "As of " + H.label : "";

      var hs = H.holdings;
      var shown = hs.filter(inBook);
      var shownSum = shown.reduce(function (a, h) { return a + h.weight_pct; }, 0);
      if (H.state === "empty") {
        status.textContent = "No open model holdings in this snapshot.";
      } else if (state.book === "All") {
        status.textContent = hs.length + (hs.length === 1 ? " holding" : " holdings") + " · " + fmtWeight(shownSum) + " of the model portfolio";
      } else if (!shown.length) {
        status.textContent = "No " + state.book + " holdings in this snapshot.";
      } else {
        status.textContent = state.book + " · " + shown.length + (shown.length === 1 ? " holding" : " holdings") + " · " + fmtWeight(shownSum) + " of the model portfolio";
      }

      var callouts = [];
      if (H.cashState === "negative") {
        /* Weights exceed 100% of equity: a 0-100% bar cannot show them truthfully. */
        bar.appendChild(el("div", "dl-alloc-empty unavailable", "Data unavailable · holding weights exceed 100%"));
        bar.setAttribute("aria-label", "Allocation bar. Data unavailable: holding weights exceed 100%.");
        finishLegend(H, hs);
        return;
      }
      hs.forEach(function (h) {
        var seg = el("button", "dl-seg dl-seg-" + h.book.toLowerCase());
        seg.type = "button";
        seg.dataset.ticker = h.ticker;
        seg.style.width = h.weight_pct + "%";
        seg.setAttribute("aria-label", h.ticker + ", " + h.book + ", weight " + fmtWeight(h.weight_pct) + ", return " + fmtReturn(h.return_pct));
        seg.setAttribute("aria-pressed", state.selected === h.ticker ? "true" : "false");
        if (!inBook(h)) seg.classList.add("is-filtered");
        if (state.selected === h.ticker) seg.classList.add("is-selected");
        if (h.weight_pct >= 7) seg.appendChild(el("span", "dl-seg-label", h.ticker));
        else {
          var call = el("span", "dl-seg-callout", h.ticker);
          call.setAttribute("aria-hidden", "true");
          seg.appendChild(call);
          callouts.push({ node: call, seg: seg });
        }
        var text = h.ticker + " · " + h.book + " · " + fmtWeight(h.weight_pct) + " · return " + fmtReturn(h.return_pct);
        ["pointerenter", "focus"].forEach(function (evt) {
          seg.addEventListener(evt, function () { preview(h.ticker, text); });
        });
        ["pointerleave", "blur"].forEach(function (evt) {
          seg.addEventListener(evt, function () { clearPreview(h.ticker); });
        });
        seg.addEventListener("click", function () {
          state.selected = state.selected === h.ticker ? null : h.ticker;
          changed();
        });
        bar.appendChild(seg);
      });

      if (H.cashState === "negative") {
        bar.classList.add("is-over");
      } else {
        bar.classList.remove("is-over");
      }
      if (H.cashState === "derived") {
        var cash = el("div", "dl-seg dl-seg-cash");
        cash.style.width = H.cash + "%";
        cash.setAttribute("role", "img");
        cash.setAttribute("aria-label", "Cash " + fmtWeight(H.cash) + ", derived as 100% minus the sum of holding weights");
        if (H.cash >= 7) cash.appendChild(el("span", "dl-seg-label", "Cash " + fmtWeight(H.cash)));
        cash.addEventListener("pointerenter", function () {
          setDetail("Cash · " + fmtWeight(H.cash) + " · derived as 100% minus the sum of holding weights");
        });
        cash.addEventListener("pointerleave", function () { setDetail(selectionText()); });
        bar.appendChild(cash);
      }
      bar.setAttribute("aria-label", "Model portfolio allocation, 0 to 100 percent");
      /* Place narrow-segment labels above the bar, kept inside the bar's width, without overlaps. */
      var prevRight = -Infinity;
      callouts.forEach(function (c) {
        var w = c.node.offsetWidth;
        var left = c.seg.offsetLeft + c.seg.offsetWidth / 2 - w / 2;
        left = Math.max(prevRight + 8, left);
        left = Math.max(0, Math.min(bar.clientWidth - w, left));
        prevRight = left + w;
        c.node.style.left = (left - c.seg.offsetLeft) + "px";
      });

      finishLegend(H, hs);
    }

    function finishLegend(H, hs) {
      /* Legend */
      hs.forEach(function (h) {
        var li = el("li");
        var b = el("button", "dl-legend-btn");
        b.type = "button";
        b.dataset.ticker = h.ticker;
        b.setAttribute("aria-pressed", state.selected === h.ticker ? "true" : "false");
        if (!inBook(h)) b.classList.add("is-filtered");
        b.appendChild(el("span", "dl-swatch dl-seg-" + h.book.toLowerCase()));
        b.appendChild(el("span", "dl-legend-ticker", h.ticker));
        b.appendChild(el("span", "dl-legend-book", h.book));
        b.appendChild(el("span", "dl-legend-val", fmtWeight(h.weight_pct)));
        b.addEventListener("click", function () { state.selected = state.selected === h.ticker ? null : h.ticker; changed(); });
        b.addEventListener("pointerenter", function () { preview(h.ticker, h.ticker + " · " + h.book + " · " + fmtWeight(h.weight_pct) + " · return " + fmtReturn(h.return_pct)); });
        b.addEventListener("pointerleave", function () { clearPreview(h.ticker); });
        li.appendChild(b);
        legend.appendChild(li);
      });
      var lc = el("li");
      var cashItem = el("span", "dl-legend-btn dl-legend-static");
      cashItem.appendChild(el("span", "dl-swatch dl-seg-cash"));
      cashItem.appendChild(el("span", "dl-legend-ticker", "Cash"));
      cashItem.appendChild(el("span", "dl-legend-book", H.cashState === "derived" ? "Derived" : ""));
      cashItem.appendChild(el("span", "dl-legend-val" + (H.cashState === "derived" ? "" : " unavailable"), H.cashState === "derived" ? fmtWeight(H.cash) : UNAVAILABLE));
      lc.appendChild(cashItem);
      legend.appendChild(lc);

      /* Book totals, derived from snapshot weights */
      BOOKS.forEach(function (b) {
        var list = hs.filter(function (h) { return h.book === b; });
        var sum = list.reduce(function (a, h) { return a + h.weight_pct; }, 0);
        var d = el("div", "dl-book-total" + (state.book === b ? " is-active" : ""));
        d.appendChild(el("p", "dl-book-name", b));
        d.appendChild(el("p", "dl-book-value", fmtWeight(sum)));
        d.appendChild(el("p", "dl-book-count", list.length + (list.length === 1 ? " holding" : " holdings")));
        booksEl.appendChild(d);
      });
      setDetail(selectionText());
    }

    function selectionText() {
      if (!state.selected || !state.holdings) return "Hover, focus, or select a segment to see the holding.";
      var h = state.holdings.holdings.filter(function (x) { return x.ticker === state.selected; })[0];
      if (!h) return "";
      return "Selected: " + h.ticker + " · " + h.book + " · weight " + fmtWeight(h.weight_pct) + " · return " + fmtReturn(h.return_pct);
    }
    function preview(ticker, text) {
      setDetail(text);
      document.querySelectorAll("[data-ticker]").forEach(function (n) { n.classList.toggle("is-preview", n.dataset.ticker === ticker); });
    }
    function clearPreview() {
      setDetail(selectionText());
      document.querySelectorAll(".is-preview").forEach(function (n) { n.classList.remove("is-preview"); });
    }
    onChange(render);
  }

  /* =====================================================================
     3. Holdings list
     ===================================================================== */
  function initHoldings() {
    var root = document.getElementById("dl-holdings");
    if (!root) return;
    var list = document.getElementById("dl-holding-list");
    var status = document.getElementById("dl-holdings-status");
    var asof = document.getElementById("dl-holdings-asof");
    var sortBtns = root.querySelectorAll("[data-sort]");
    var open = {};

    sortBtns.forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.dataset.sort;
        if (state.sortKey === k) state.sortDir = state.sortDir === "desc" ? "asc" : "desc";
        else { state.sortKey = k; state.sortDir = "desc"; }
        changed();
      });
    });

    function sorted(hs) {
      var key = state.sortKey === "return" ? "return_pct" : "weight_pct";
      var dir = state.sortDir === "desc" ? -1 : 1;
      return hs.slice().sort(function (a, b) {
        if (a[key] !== b[key]) return (a[key] - b[key]) * dir;
        return a.ticker < b.ticker ? -1 : 1;
      });
    }

    function render() {
      var H = state.holdings;
      sortBtns.forEach(function (b) {
        var active = b.dataset.sort === state.sortKey;
        b.setAttribute("aria-pressed", active ? "true" : "false");
        b.querySelector(".dl-sort-dir").textContent = active ? (state.sortDir === "desc" ? "\u2193" : "\u2191") : "";
        b.disabled = !H || H.state !== "available";
      });
      if (!H || H.state === "unavailable") {
        status.textContent = UNAVAILABLE;
        status.classList.add("unavailable");
        asof.textContent = H && H.label ? "As of " + H.label : "";
        list.replaceChildren();
        return;
      }
      status.classList.remove("unavailable");
      asof.textContent = H.label ? "As of " + H.label : "";
      if (H.state === "empty") {
        status.textContent = "No open model holdings in this snapshot.";
        list.replaceChildren();
        return;
      }
      var maxW = Math.max.apply(null, H.holdings.map(function (h) { return h.weight_pct; }));
      status.textContent = "Weight bars are drawn from zero on a 0 to 100% scale. Return markers are placed around a true zero.";
      var frag = document.createDocumentFragment();
      sorted(H.holdings).forEach(function (h, i) {
        frag.appendChild(row(h, i, maxW));
      });
      list.replaceChildren(frag);
    }

    function row(h, i) {
      var art = el("article", "dl-holding");
      art.dataset.ticker = h.ticker;
      if (state.book !== "All" && h.book !== state.book) art.classList.add("is-filtered");
      if (state.selected === h.ticker) art.classList.add("is-selected");

      var btn = el("button", "dl-holding-toggle");
      btn.type = "button";
      btn.id = "dl-holding-btn-" + h.ticker;
      var detailId = "dl-holding-detail-" + h.ticker;
      btn.setAttribute("aria-controls", detailId);
      btn.setAttribute("aria-expanded", open[h.ticker] ? "true" : "false");

      var id = el("span", "dl-h-id");
      id.appendChild(el("span", "dl-h-ticker", h.ticker));
      id.appendChild(el("span", "dl-h-book", h.book));
      btn.appendChild(id);

      var w = el("span", "dl-h-weight");
      w.appendChild(el("span", "dl-h-label", "Weight"));
      var track = el("span", "dl-h-track");
      var fill = el("span", "dl-h-fill");
      fill.style.width = Math.min(100, h.weight_pct) + "%";
      track.appendChild(fill);
      w.appendChild(track);
      w.appendChild(el("span", "dl-h-num", fmtWeight(h.weight_pct)));
      btn.appendChild(w);

      var r = el("span", "dl-h-return");
      r.appendChild(el("span", "dl-h-label", "Return"));
      var rtrack = el("span", "dl-h-rtrack");
      rtrack.appendChild(el("span", "dl-h-rzero"));
      r.appendChild(rtrack);
      var rn = el("span", "dl-h-num " + (h.return_pct > 0 ? "is-pos" : h.return_pct < 0 ? "is-neg" : ""));
      rn.textContent = fmtReturn(h.return_pct);
      r.appendChild(rn);
      btn.appendChild(r);

      var hint = el("span", "dl-h-hint", open[h.ticker] ? "Hide" : "Details");
      hint.setAttribute("aria-hidden", "true");
      btn.appendChild(hint);

      var det = el("div", "dl-holding-detail");
      det.id = detailId;
      det.hidden = !open[h.ticker];
      det.setAttribute("role", "region");
      det.setAttribute("aria-labelledby", btn.id);
      var dl = el("dl");
      [["Ticker", h.ticker], ["Book", h.book], ["Weight", fmtWeight(h.weight_pct) + " of total model equity"],
       ["Return since entry", fmtReturn(h.return_pct) + " (unrealized)"],
       ["As of", state.holdings.label || UNAVAILABLE]].forEach(function (pair) {
        var d = el("div", "dl-detail-row");
        d.appendChild(el("dt", null, pair[0]));
        d.appendChild(el("dd", null, pair[1]));
        dl.appendChild(d);
      });
      det.appendChild(dl);
      var link = el("button", "dl-link-btn", state.selected === h.ticker ? "Clear selection in allocation" : "Show in allocation");
      link.type = "button";
      link.addEventListener("click", function () {
        state.selected = state.selected === h.ticker ? null : h.ticker;
        if (state.selected && state.book !== "All" && state.book !== h.book) state.book = "All";
        changed();
        var seg = document.querySelector('.dl-seg[data-ticker="' + h.ticker + '"]');
        if (seg && state.selected) seg.focus({ preventScroll: true });
      });
      det.appendChild(link);

      function setOpen(o) {
        open[h.ticker] = o;
        btn.setAttribute("aria-expanded", o ? "true" : "false");
        det.hidden = !o;
        art.classList.toggle("is-open", o);
        hint.textContent = o ? "Hide" : "Details";
      }
      art.classList.toggle("is-open", !!open[h.ticker]);
      btn.addEventListener("click", function () {
        var o = btn.getAttribute("aria-expanded") !== "true";
        setOpen(o);
        if (o && state.selected !== h.ticker) { state.selected = h.ticker; if (state.book !== "All" && state.book !== h.book) state.book = "All"; changed(); refocus(h.ticker); }
        else if (!o && state.selected === h.ticker) { state.selected = null; changed(); refocus(h.ticker); }
      });
      btn.addEventListener("keydown", function (ev) {
        if (ev.key === "Escape") { setOpen(false); btn.focus(); }
      });
      ["pointerenter", "focus"].forEach(function (evt) {
        btn.addEventListener(evt, function () {
          document.querySelectorAll('[data-ticker="' + h.ticker + '"]').forEach(function (n) { n.classList.add("is-preview"); });
        });
      });
      ["pointerleave", "blur"].forEach(function (evt) {
        btn.addEventListener(evt, function () {
          document.querySelectorAll(".is-preview").forEach(function (n) { n.classList.remove("is-preview"); });
        });
      });

      art.appendChild(btn);
      art.appendChild(det);
      return art;
    }

    function refocus(ticker) {
      var b = document.getElementById("dl-holding-btn-" + ticker);
      if (b) b.focus({ preventScroll: true });
    }

    /* place return markers after layout, scaled to the largest absolute return */
    function placeMarkers() {
      var H = state.holdings;
      if (!H || H.state !== "available") return;
      var maxAbs = Math.max.apply(null, H.holdings.map(function (h) { return Math.abs(h.return_pct); }).concat([0.0001]));
      H.holdings.forEach(function (h) {
        var art = list.querySelector('[data-ticker="' + h.ticker + '"]');
        if (!art) return;
        var track = art.querySelector(".dl-h-rtrack");
        var old = track.querySelector(".dl-h-rmark");
        if (old) old.remove();
        var mk = el("span", "dl-h-rmark");
        var half = 46; /* percent of track width on each side of zero */
        var pos = 50 + (h.return_pct / maxAbs) * half;
        mk.style.left = pos + "%";
        var bar = el("span", "dl-h-rbar");
        var left = Math.min(50, pos), width = Math.abs(pos - 50);
        bar.style.left = left + "%";
        bar.style.width = width + "%";
        track.appendChild(bar);
        track.appendChild(mk);
      });
    }
    function focusedKey() {
      var a = document.activeElement;
      if (!a || !root.contains(a)) return null;
      if (a.classList.contains("dl-holding-toggle")) return { sel: "#" + CSS.escape(a.id) };
      if (a.classList.contains("dl-link-btn")) { var art = a.closest(".dl-holding"); return art ? { sel: '[data-ticker="' + art.dataset.ticker + '"] .dl-link-btn' } : null; }
      if (a.dataset && a.dataset.sort) return { sel: '[data-sort="' + a.dataset.sort + '"]' };
      return null;
    }
    onChange(function () {
      var fk = focusedKey();
      render();
      placeMarkers();
      if (fk) { var n = root.querySelector(fk.sel); if (n) n.focus({ preventScroll: true }); }
    });
  }

  /* =====================================================================
     4. Holdings-return comparison (horizontal bars around zero)
     ===================================================================== */
  function initCompare() {
    var host = document.getElementById("dl-compare");
    if (!host) return;
    var status = document.getElementById("dl-compare-status");

    function render() {
      var H = state.holdings;
      host.replaceChildren();
      if (!H || H.state === "unavailable") {
        status.textContent = UNAVAILABLE;
        status.classList.add("unavailable");
        host.appendChild(el("p", "dl-chart-empty unavailable", UNAVAILABLE));
        return;
      }
      status.classList.remove("unavailable");
      var hs = H.holdings.filter(function (h) { return state.book === "All" || h.book === state.book; });
      if (!hs.length) {
        status.textContent = H.state === "empty" ? "No open model holdings in this snapshot." : "No " + state.book + " holdings in this snapshot.";
        host.appendChild(el("p", "dl-chart-empty unavailable", status.textContent));
        return;
      }
      status.textContent = "Unrealized return since entry, percent. Bars start at zero.";
      hs = hs.slice().sort(function (a, b) { return b.return_pct - a.return_pct || (a.ticker < b.ticker ? -1 : 1); });
      var w = Math.max(280, Math.round(host.clientWidth));
      var narrow = w < 560;
      var rowH = narrow ? 46 : 52;
      var m = { l: narrow ? 64 : 96, r: narrow ? 62 : 84, t: 30, b: 34 };
      var h = m.t + m.b + rowH * hs.length;
      var pw = w - m.l - m.r;
      var maxAbs = Math.max.apply(null, hs.map(function (x) { return Math.abs(x.return_pct); }));
      var step = niceStep(Math.max(maxAbs * 2, 0.5) * 1.15, 4);
      var lim = Math.ceil((Math.max(maxAbs, step / 2) * 1.15) / step) * step;
      function X(v) { return m.l + ((v + lim) / (2 * lim)) * pw; }

      var s = svg("svg", { viewBox: "0 0 " + w + " " + h, width: w, height: h, role: "img" });
      s.setAttribute("aria-label", "Holdings return comparison. " + hs.map(function (x) { return x.ticker + " " + fmtReturn(x.return_pct); }).join(", ") + ".");
      for (var v = -lim; v <= lim + 1e-9; v += step) {
        var x = X(v);
        s.appendChild(svg("line", { x1: x, x2: x, y1: m.t - 8, y2: h - m.b + 4, class: Math.abs(v) < 1e-9 ? "dl-cmp-zero" : "dl-cmp-grid" }));
        var t = svg("text", { x: x, y: h - 10, "text-anchor": "middle", class: "dl-cmp-tick" });
        t.textContent = fmtAxis(v, step);
        s.appendChild(t);
      }
      hs.forEach(function (d, i) {
        var cy = m.t + rowH * i + rowH / 2;
        var g = svg("g", { class: "dl-cmp-row", tabindex: "0", role: "button" });
        g.dataset.ticker = d.ticker;
        g.setAttribute("aria-label", d.ticker + ", " + d.book + ", return " + fmtReturn(d.return_pct) + ", weight " + fmtWeight(d.weight_pct));
        g.setAttribute("aria-pressed", state.selected === d.ticker ? "true" : "false");
        if (state.selected === d.ticker) g.classList.add("is-selected");
        g.appendChild(svg("rect", { x: 0, y: cy - rowH / 2, width: w, height: rowH, class: "dl-cmp-hit" }));
        var tk = svg("text", { x: m.l - 16, y: cy + 7, "text-anchor": "end", class: "dl-cmp-ticker" });
        tk.textContent = d.ticker;
        g.appendChild(tk);
        var x0 = X(0), x1 = X(d.return_pct);
        var bh = narrow ? 14 : 18;
        if (Math.abs(x1 - x0) < 0.5) {
          g.appendChild(svg("line", { x1: x0, x2: x0, y1: cy - bh / 2 - 2, y2: cy + bh / 2 + 2, class: "dl-cmp-flat" }));
        } else {
          g.appendChild(svg("rect", { x: Math.min(x0, x1), y: cy - bh / 2, width: Math.abs(x1 - x0), height: bh, class: "dl-cmp-bar dl-seg-" + d.book.toLowerCase() }));
        }
        var lab = svg("text", { x: d.return_pct >= 0 ? x1 + 10 : x1 - 10, y: cy + 5, "text-anchor": d.return_pct >= 0 ? "start" : "end", class: "dl-cmp-val" });
        lab.textContent = fmtReturn(d.return_pct);
        g.appendChild(lab);
        function toggle() { state.selected = state.selected === d.ticker ? null : d.ticker; changed(); }
        g.addEventListener("click", toggle);
        g.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); toggle(); } });
        ["pointerenter", "focus"].forEach(function (evt) {
          g.addEventListener(evt, function () {
            document.querySelectorAll('[data-ticker="' + d.ticker + '"]').forEach(function (n) { n.classList.add("is-preview"); });
          });
        });
        ["pointerleave", "blur"].forEach(function (evt) {
          g.addEventListener(evt, function () {
            document.querySelectorAll(".is-preview").forEach(function (n) { n.classList.remove("is-preview"); });
          });
        });
        s.appendChild(g);
      });
      host.appendChild(s);

      /* Accessible table equivalent */
      var tbl = el("table", "dl-sr-table");
      var cap = el("caption", null, "Holdings returns, percent");
      tbl.appendChild(cap);
      var tb = el("tbody");
      hs.forEach(function (d) {
        var tr = el("tr");
        tr.appendChild(el("th", null, d.ticker + " (" + d.book + ")"));
        tr.appendChild(el("td", null, fmtReturn(d.return_pct)));
        tb.appendChild(tr);
      });
      tbl.appendChild(tb);
      host.appendChild(tbl);
    }
    onChange(render);
    var rt;
    window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(render, 120); });
  }

  /* =====================================================================
     Summary table: filled only from verified performance.json summary
     ===================================================================== */
  function initSummary() {
    var tbl = document.getElementById("dl-summary");
    if (!tbl) return;
    function set(id, text, ok) {
      var c = document.getElementById(id);
      if (!c) return;
      c.textContent = text;
      c.classList.toggle("unavailable", !ok);
    }
    function render() {
      var P = state.perf;
      var ok = P && P.state === "available";
      var sm = ok && P.summary ? P.summary : {};
      if (ok && P.period) set("sum-period", longDate(P.period.start) + " to " + longDate(P.period.end), true);
      else if (ok) set("sum-period", longDate(P.series[0].date) + " to " + longDate(P.series[P.series.length - 1].date), true);
      else set("sum-period", UNAVAILABLE, false);
      set("sum-model", ok && isNum(sm.model_return_pct) ? fmtReturn(sm.model_return_pct) : UNAVAILABLE, ok && isNum(sm.model_return_pct));
      function pp(v) { var r = Math.round(v * 100) / 100; return (r === 0 ? "0.00" : (r > 0 ? "+" : "\u2212") + fmt(Math.abs(r), 2)) + " pp"; }
      var bOk = ok && !!P.benchmark && isNum(sm.benchmark_return_pct);
      set("sum-bench", bOk ? fmtReturn(sm.benchmark_return_pct) : UNAVAILABLE, bOk);
      var rOk = ok && !!P.benchmark && isNum(sm.relative_return_pp);
      set("sum-rel", rOk ? pp(sm.relative_return_pp) : UNAVAILABLE, rOk);
      var b2Ok = ok && !!P.benchmark2 && isNum(sm.benchmark_secondary_return_pct);
      set("sum-bench2", b2Ok ? fmtReturn(sm.benchmark_secondary_return_pct) : UNAVAILABLE, b2Ok);
      var r2Ok = ok && !!P.benchmark2 && isNum(sm.relative_secondary_return_pp);
      set("sum-rel2", r2Ok ? pp(sm.relative_secondary_return_pp) : UNAVAILABLE, r2Ok);
      set("sum-dd", ok && isNum(sm.max_drawdown_pct) ? fmtReturn(sm.max_drawdown_pct) : UNAVAILABLE, ok && isNum(sm.max_drawdown_pct));
      var H = state.holdings;
      var cell = document.getElementById("sum-alloc");
      if (cell) {
        if (H && H.state !== "unavailable") {
          var parts = BOOKS.map(function (b) {
            var sum = H.holdings.filter(function (x) { return x.book === b; }).reduce(function (a, x) { return a + x.weight_pct; }, 0);
            return b + " " + fmtWeight(sum);
          });
          parts.push("Cash " + (H.cashState === "derived" ? fmtWeight(H.cash) : UNAVAILABLE));
          cell.textContent = parts.join(" · ");
          cell.classList.remove("unavailable");
        } else {
          cell.textContent = UNAVAILABLE;
          cell.classList.add("unavailable");
        }
      }
    }
    onChange(render);
  }

  /* =====================================================================
     Home data strip
     ===================================================================== */
  function initStrip() {
    var root = document.getElementById("dl-strip");
    if (!root) return null;
    var asof = document.getElementById("dl-strip-asof");
    var items = document.getElementById("dl-strip-items");
    return function (H) {
      items.replaceChildren();
      function item(label, value, sub, cls) {
        var li = el("li", "dl-strip-item" + (cls ? " " + cls : ""));
        li.appendChild(el("span", "dl-strip-label", label));
        li.appendChild(el("span", "dl-strip-value" + (value === UNAVAILABLE ? " is-unavailable" : ""), value));
        if (sub) li.appendChild(el("span", "dl-strip-sub", sub));
        return li;
      }
      if (!H || H.state === "unavailable") {
        asof.textContent = H && H.label ? "As of " + H.label : "";
        items.appendChild(item("Model portfolio holdings", UNAVAILABLE));
        root.classList.add("is-unavailable");
        return;
      }
      asof.textContent = H.label ? "As of " + H.label : "";
      if (H.state === "empty") items.appendChild(item("Model portfolio holdings", "None open", "No open model holdings"));
      H.holdings.forEach(function (h) {
        items.appendChild(item(h.ticker + " · " + h.book, fmtWeight(h.weight_pct), "Weight · return " + fmtReturn(h.return_pct)));
      });
      items.appendChild(item("Cash", H.cashState === "derived" ? fmtWeight(H.cash) : UNAVAILABLE, H.cashState === "derived" ? "Derived: 100% minus holding weights" : "Not derived: weights exceed 100%"));
    };
  }

  if (!reduceMotion.matches) document.documentElement.classList.add("dl-motion");

  /* ---------- boot ---------- */
  var isPerf = !!document.getElementById("dl-chart");
  var stripRender = initStrip();
  if (isPerf) {
    initPanel();
    initAllocation();
    initHoldings();
    initCompare();
    initSummary();
    Promise.all([loadJSON("data/holdings.json"), loadJSON("data/performance.json")]).then(function (res) {
      state.holdings = readHoldings(res[0]);
      state.perf = readPerformance(res[1]);
      changed();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { changed(); });
    });
  } else if (stripRender) {
    loadJSON("data/holdings.json").then(function (d) { stripRender(readHoldings(d)); });
  }
})();
