/* Reads the sanitized public holdings snapshot. Never calls a brokerage API. */
(function () {
  "use strict";

  var root = document.getElementById("holdings-view");
  if (!root) return;

  var statusEl = document.getElementById("holdings-status");
  var asOfEl = document.getElementById("holdings-asof");
  var listEl = document.getElementById("holdings-list");
  var BOOKS = { Core: true, Tactical: true, Meme: true };

  function setStatus(message) {
    if (statusEl) statusEl.textContent = message;
  }

  function setAsOf(label) {
    if (!asOfEl) return;
    if (label) {
      asOfEl.hidden = false;
      asOfEl.textContent = "As of " + label;
    } else {
      asOfEl.hidden = true;
      asOfEl.textContent = "";
    }
  }

  function unavailable() {
    setAsOf("");
    setStatus("Data unavailable");
    root.classList.remove("has-holdings");
    if (listEl) listEl.replaceChildren();
  }

  function formatPct(value) {
    return value.toLocaleString("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }) + "%";
  }

  function isFiniteNumber(value) {
    return typeof value === "number" && Number.isFinite(value);
  }

  function sanitizeHolding(raw) {
    if (!raw || typeof raw !== "object") return null;
    var ticker = typeof raw.ticker === "string" ? raw.ticker.trim() : "";
    var book = raw.book;
    if (!ticker || !BOOKS[book]) return null;
    if (!isFiniteNumber(raw.weight_pct) || !isFiniteNumber(raw.return_pct)) return null;
    return {
      ticker: ticker,
      book: book,
      weight_pct: raw.weight_pct,
      return_pct: raw.return_pct
    };
  }

  function validSnapshot(data) {
    return (
      data &&
      data.schema === "ctq-public-holdings" &&
      data.version === 1 &&
      (data.status === "available" || data.status === "unavailable") &&
      data.model === "Hypothetical paper model portfolio" &&
      Array.isArray(data.holdings)
    );
  }

  function detailRow(label, value) {
    var wrap = document.createElement("div");
    wrap.className = "holding-detail-row";
    var dt = document.createElement("dt");
    dt.textContent = label;
    var dd = document.createElement("dd");
    dd.textContent = value;
    wrap.appendChild(dt);
    wrap.appendChild(dd);
    return wrap;
  }

  function renderHolding(holding, index) {
    var item = document.createElement("article");
    item.className = "holding";

    var button = document.createElement("button");
    button.type = "button";
    button.className = "holding-toggle";
    button.id = "holding-toggle-" + index;
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", "holding-detail-" + index);

    var summary = document.createElement("span");
    summary.className = "holding-summary";

    function cell(className, text) {
      var span = document.createElement("span");
      span.className = className;
      span.textContent = text;
      return span;
    }

    summary.appendChild(cell("holding-ticker", holding.ticker));
    summary.appendChild(cell("holding-book", holding.book));
    summary.appendChild(cell("holding-weight", formatPct(holding.weight_pct)));
    summary.appendChild(cell("holding-return", formatPct(holding.return_pct)));

    var hint = document.createElement("span");
    hint.className = "holding-hint";
    hint.textContent = "Details";

    button.appendChild(summary);
    button.appendChild(hint);

    var detail = document.createElement("div");
    detail.className = "holding-detail";
    detail.id = "holding-detail-" + index;
    detail.hidden = true;
    detail.setAttribute("role", "region");
    detail.setAttribute("aria-labelledby", button.id);

    var dl = document.createElement("dl");
    dl.appendChild(detailRow("Ticker", holding.ticker));
    dl.appendChild(detailRow("Book", holding.book));
    dl.appendChild(detailRow("Weight", formatPct(holding.weight_pct)));
    dl.appendChild(detailRow("Return", formatPct(holding.return_pct)));
    detail.appendChild(dl);

    function setOpen(open) {
      button.setAttribute("aria-expanded", open ? "true" : "false");
      detail.hidden = !open;
      item.classList.toggle("is-open", open);
    }

    button.addEventListener("click", function () {
      setOpen(button.getAttribute("aria-expanded") !== "true");
    });

    button.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        setOpen(false);
        button.focus();
      }
    });

    item.appendChild(button);
    item.appendChild(detail);
    return item;
  }

  function renderAvailable(data) {
    var label = typeof data.as_of_label === "string" && data.as_of_label.trim()
      ? data.as_of_label.trim()
      : (typeof data.as_of === "string" ? data.as_of : "");
    setAsOf(label);

    if (!data.holdings.length) {
      setStatus(
        label
          ? "There are no open model holdings as of " + label + "."
          : "There are no open model holdings as of this snapshot."
      );
      root.classList.remove("has-holdings");
      if (listEl) listEl.replaceChildren();
      return;
    }

    var holdings = data.holdings.map(sanitizeHolding).filter(Boolean);
    if (holdings.length !== data.holdings.length) {
      unavailable();
      return;
    }

    setStatus("Hypothetical paper model portfolio. Percentages only.");
    root.classList.add("has-holdings");
    if (!listEl) return;
    var frag = document.createDocumentFragment();
    holdings.forEach(function (holding, index) {
      frag.appendChild(renderHolding(holding, index));
    });
    listEl.replaceChildren(frag);
  }

  fetch("data/holdings.json", { cache: "no-store" })
    .then(function (response) {
      if (!response.ok) throw new Error("unreadable");
      return response.json();
    })
    .then(function (data) {
      if (!validSnapshot(data) || data.status === "unavailable") {
        if (validSnapshot(data) && typeof data.as_of_label === "string" && data.as_of_label.trim()) {
          setAsOf(data.as_of_label.trim());
        } else {
          setAsOf("");
        }
        setStatus("Data unavailable");
        root.classList.remove("has-holdings");
        if (listEl) listEl.replaceChildren();
        return;
      }
      renderAvailable(data);
    })
    .catch(function () {
      unavailable();
    });
})();
