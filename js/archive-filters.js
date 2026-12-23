/* Research archive with cadence filters (prototype).
   Reads data/archive.json (schema ctq-research-archive, version 1) only.
   An empty archive stays empty. No editions are invented. */
(function () {
  "use strict";

  var root = document.getElementById("archive-view");
  if (!root) return;

  var statusEl = document.getElementById("archive-status");
  var listEl = document.getElementById("archive-list");
  var filtersEl = document.getElementById("archive-filters");
  var TYPES = { weekly: "Weekly report", monthly: "Monthly letter", quarterly: "Quarterly letter", annual: "Annual letter" };
  var FILTERS = [["all", "All"], ["weekly", "Weekly"], ["monthly", "Monthly"], ["quarterly", "Quarterly"], ["annual", "Annual"]];
  var EMPTY_PRELAUNCH = "No editions published. No editions are posted before January 4, 2027.";
  var editions = [];
  var loaded = false;
  var failed = false;
  var current = "all";

  function setStatus(message) { if (statusEl) statusEl.textContent = message; }

  function safePath(path, prefix) {
    return typeof path === "string" && path.indexOf(prefix) === 0 && path.indexOf("..") === -1;
  }
  function validEdition(item) {
    if (!item || typeof item !== "object") return false;
    if (typeof item.id !== "string" || !item.id.trim()) return false;
    if (!TYPES[item.type]) return false;
    if (typeof item.title !== "string" || !item.title.trim()) return false;
    if (typeof item.published !== "string" || !item.published.trim()) return false;
    if (!safePath(item.html, "research/editions/")) return false;
    if (!safePath(item.pdf, "research/pdf/")) return false;
    return true;
  }

  function rewriteRelativeUrls(container, editionUrl) {
    var base = new URL(editionUrl, window.location.href);
    container.querySelectorAll("[href], [src]").forEach(function (node) {
      ["href", "src"].forEach(function (attr) {
        var value = node.getAttribute(attr);
        if (!value || value.charAt(0) === "#" || /^[a-z][a-z0-9+.-]*:/i.test(value)) return;
        try { node.setAttribute(attr, new URL(value, base).pathname); } catch (err) { node.removeAttribute(attr); }
      });
    });
  }
  function extractEditionMain(html, editionUrl) {
    var doc = new DOMParser().parseFromString(html, "text/html");
    doc.querySelectorAll("script").forEach(function (s) { s.remove(); });
    var source = doc.getElementById("main") || doc.body;
    var fragment = document.createDocumentFragment();
    Array.prototype.forEach.call(source.childNodes, function (node) { fragment.appendChild(document.importNode(node, true)); });
    var holder = document.createElement("div");
    holder.appendChild(fragment);
    rewriteRelativeUrls(holder, editionUrl);
    return holder;
  }

  var STANDING_LINE = "Prepared by CTQ's AI research desks under the Founder's mandate. Reviewed by the Founder before publication.";

  function standingLine() {
    var line = document.createElement("p");
    line.className = "edition-standing";
    line.textContent = STANDING_LINE;
    return line;
  }

  function ensureStandingLine(container) {
    var existing = container.querySelector(".edition-standing");
    if (existing) { existing.textContent = STANDING_LINE; return; }
    container.insertBefore(standingLine(), container.firstChild);
  }

  function renderEdition(edition, index) {
    var item = document.createElement("article");
    item.className = "archive-item card";
    item.dataset.type = edition.type;
    var kicker = document.createElement("p"); kicker.className = "num"; kicker.textContent = TYPES[edition.type];
    var title = document.createElement("h3"); title.textContent = edition.title;
    var meta = document.createElement("p"); meta.className = "muted small"; meta.textContent = "Published " + edition.published;
    var links = document.createElement("p"); links.className = "archive-links";
    var toggle = document.createElement("button");
    toggle.type = "button"; toggle.className = "archive-toggle"; toggle.id = "archive-toggle-" + index;
    toggle.setAttribute("aria-expanded", "false"); toggle.setAttribute("aria-controls", "archive-inline-" + index);
    toggle.textContent = "Read edition";
    var pdfLink = document.createElement("a"); pdfLink.href = edition.pdf; pdfLink.textContent = "PDF";
    links.appendChild(toggle); links.appendChild(document.createTextNode(" · ")); links.appendChild(pdfLink);
    var inline = document.createElement("div");
    inline.className = "archive-inline"; inline.id = "archive-inline-" + index; inline.hidden = true;
    inline.setAttribute("role", "region"); inline.setAttribute("aria-labelledby", toggle.id);
    var didLoad = false;
    function setOpen(open) {
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      inline.hidden = !open;
      item.classList.toggle("is-open", open);
      toggle.textContent = open ? "Hide edition" : "Read edition";
    }
    function loadInline() {
      if (didLoad) return Promise.resolve();
      return fetch(edition.html, { cache: "no-store" })
        .then(function (r) { if (!r.ok) throw new Error("unreadable"); return r.text(); })
        .then(function (html) { var content = extractEditionMain(html, edition.html); ensureStandingLine(content); inline.replaceChildren(content); didLoad = true; })
        .catch(function () {
          inline.replaceChildren();
          var m = document.createElement("p"); m.className = "unavailable"; m.textContent = "This edition could not be read on this page.";
          inline.appendChild(m);
        });
    }
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") !== "true";
      if (!open) { setOpen(false); return; }
      loadInline().then(function () { setOpen(true); });
    });
    toggle.addEventListener("keydown", function (e) { if (e.key === "Escape") { setOpen(false); toggle.focus(); } });
    item.appendChild(kicker); item.appendChild(standingLine()); item.appendChild(title); item.appendChild(meta); item.appendChild(links); item.appendChild(inline);
    return item;
  }

  function renderFilters() {
    if (!filtersEl) return;
    filtersEl.replaceChildren();
    FILTERS.forEach(function (f) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "dl-filter"; b.dataset.filter = f[0];
      var n = f[0] === "all" ? editions.length : editions.filter(function (e) { return e.type === f[0]; }).length;
      b.textContent = f[1];
      var c = document.createElement("span");
      c.className = "dl-filter-count";
      c.textContent = loaded && !failed ? " " + n : "";
      b.appendChild(c);
      b.setAttribute("aria-pressed", current === f[0] ? "true" : "false");
      b.addEventListener("click", function () { current = f[0]; render(); });
      filtersEl.appendChild(b);
    });
  }

  function render() {
    renderFilters();
    if (!listEl) return;
    if (failed) { setStatus("No editions published. The archive index could not be read."); listEl.replaceChildren(); return; }
    if (!loaded) return;
    if (!editions.length) { setStatus(EMPTY_PRELAUNCH); listEl.replaceChildren(); return; }
    var shown = current === "all" ? editions : editions.filter(function (e) { return e.type === current; });
    if (!shown.length) {
      var label = FILTERS.filter(function (f) { return f[0] === current; })[0][1].toLowerCase();
      setStatus("No " + label + " editions published.");
      listEl.replaceChildren();
      return;
    }
    setStatus(shown.length + (shown.length === 1 ? " edition" : " editions") + (current === "all" ? "" : " in this cadence"));
    var frag = document.createDocumentFragment();
    shown.forEach(function (e, i) { frag.appendChild(renderEdition(e, i)); });
    listEl.replaceChildren(frag);
  }

  renderFilters();
  fetch("data/archive.json", { cache: "no-store" })
    .then(function (r) { if (!r.ok) throw new Error("unreadable"); return r.json(); })
    .then(function (data) {
      if (!data || data.schema !== "ctq-research-archive" || data.version !== 1 || !Array.isArray(data.editions)) throw new Error("invalid");
      editions = data.editions.filter(validEdition);
      loaded = true;
      render();
    })
    .catch(function () { failed = true; loaded = true; render(); });
})();
