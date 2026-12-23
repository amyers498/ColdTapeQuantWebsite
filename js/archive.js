/* Reads the research archive index and renders each edition inline on this page. */
(function () {
  "use strict";

  var root = document.getElementById("archive-view");
  if (!root) return;

  var statusEl = document.getElementById("archive-status");
  var listEl = document.getElementById("archive-list");
  var TYPES = {
    weekly: "Weekly report",
    monthly: "Monthly letter",
    quarterly: "Quarterly letter",
    annual: "Annual letter"
  };

  function setStatus(message) {
    if (statusEl) statusEl.textContent = message;
  }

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
        try {
          node.setAttribute(attr, new URL(value, base).pathname);
        } catch (err) {
          node.removeAttribute(attr);
        }
      });
    });
  }

  function extractEditionMain(html, editionUrl) {
    var doc = new DOMParser().parseFromString(html, "text/html");
    doc.querySelectorAll("script").forEach(function (script) {
      script.remove();
    });
    var source = doc.getElementById("main") || doc.body;
    var fragment = document.createDocumentFragment();
    Array.prototype.forEach.call(source.childNodes, function (node) {
      fragment.appendChild(document.importNode(node, true));
    });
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
    if (existing) {
      existing.textContent = STANDING_LINE;
      return;
    }
    container.insertBefore(standingLine(), container.firstChild);
  }

  function renderEdition(edition, index) {
    var item = document.createElement("article");
    item.className = "archive-item card";

    var kicker = document.createElement("p");
    kicker.className = "num";
    kicker.textContent = TYPES[edition.type];

    var title = document.createElement("h3");
    title.textContent = edition.title;

    var meta = document.createElement("p");
    meta.className = "muted small";
    meta.textContent = "Published " + edition.published;

    var links = document.createElement("p");
    links.className = "archive-links";

    var toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "archive-toggle";
    toggle.id = "archive-toggle-" + index;
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", "archive-inline-" + index);
    toggle.textContent = "Read edition";

    var pdfLink = document.createElement("a");
    pdfLink.href = edition.pdf;
    pdfLink.textContent = "PDF";

    links.appendChild(toggle);
    links.appendChild(document.createTextNode(" · "));
    links.appendChild(pdfLink);

    var inline = document.createElement("div");
    inline.className = "archive-inline";
    inline.id = "archive-inline-" + index;
    inline.hidden = true;
    inline.setAttribute("role", "region");
    inline.setAttribute("aria-labelledby", toggle.id);

    var loaded = false;

    function setOpen(open) {
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      inline.hidden = !open;
      item.classList.toggle("is-open", open);
      toggle.textContent = open ? "Hide edition" : "Read edition";
    }

    function showUnavailable() {
      inline.replaceChildren();
      var message = document.createElement("p");
      message.className = "unavailable";
      message.textContent = "This edition could not be read on this page.";
      inline.appendChild(message);
    }

    function loadInline() {
      if (loaded) return Promise.resolve();
      return fetch(edition.html, { cache: "no-store" })
        .then(function (response) {
          if (!response.ok) throw new Error("unreadable");
          return response.text();
        })
        .then(function (html) {
          var content = extractEditionMain(html, edition.html);
          ensureStandingLine(content);
          inline.replaceChildren(content);
          loaded = true;
        })
        .catch(function () {
          showUnavailable();
        });
    }

    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") !== "true";
      if (!open) {
        setOpen(false);
        return;
      }
      loadInline().then(function () {
        setOpen(true);
      });
    });

    toggle.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.focus();
      }
    });

    item.appendChild(kicker);
    item.appendChild(title);
    item.appendChild(meta);
    item.appendChild(standingLine());
    item.appendChild(links);
    item.appendChild(inline);
    return item;
  }

  fetch("data/archive.json", { cache: "no-store" })
    .then(function (response) {
      if (!response.ok) throw new Error("unreadable");
      return response.json();
    })
    .then(function (data) {
      if (!data || data.schema !== "ctq-research-archive" || data.version !== 1 || !Array.isArray(data.editions)) {
        throw new Error("invalid");
      }
      var editions = data.editions.filter(validEdition);
      if (!editions.length) {
        setStatus("No editions published. Reports are not posted until after the January 4, 2027 launch.");
        if (listEl) listEl.replaceChildren();
        return;
      }
      setStatus("");
      if (!listEl) return;
      var frag = document.createDocumentFragment();
      editions.forEach(function (edition, index) {
        frag.appendChild(renderEdition(edition, index));
      });
      listEl.replaceChildren(frag);
    })
    .catch(function () {
      setStatus("No editions published. The archive index could not be read.");
      if (listEl) listEl.replaceChildren();
    });
})();
