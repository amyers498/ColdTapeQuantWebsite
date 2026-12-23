/* Reads the research archive index. Does not load report bodies onto this page. */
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

  function renderEdition(edition) {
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

    var htmlLink = document.createElement("a");
    htmlLink.href = edition.html;
    htmlLink.textContent = "Read edition";

    var pdfLink = document.createElement("a");
    pdfLink.href = edition.pdf;
    pdfLink.textContent = "PDF";

    links.appendChild(htmlLink);
    links.appendChild(document.createTextNode(" · "));
    links.appendChild(pdfLink);

    item.appendChild(kicker);
    item.appendChild(title);
    item.appendChild(meta);
    item.appendChild(links);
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
      editions.forEach(function (edition) {
        frag.appendChild(renderEdition(edition));
      });
      listEl.replaceChildren(frag);
    })
    .catch(function () {
      setStatus("No editions published. The archive index could not be read.");
      if (listEl) listEl.replaceChildren();
    });
})();
