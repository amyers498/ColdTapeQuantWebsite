/* Cold Tape Quantitative — restrained site motion and navigation.
   Self-hosted. No third-party requests. Honors prefers-reduced-motion. */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  document.documentElement.classList.add("js");

  function motionAllowed() {
    return !reduceMotion.matches;
  }

  /* Clean URLs: normalize "/performance.html" and "/performance" (and "/index.html" -> "/") to one key. */
  var CLEAN_PAGES = ["research", "performance", "about", "disclosures"];

  function normalizePath(pathname) {
    var path = pathname.replace(/\.html?$/i, "");
    if (path === "/index" || path === "") return "/";
    if (path.length > 1 && path.charAt(path.length - 1) === "/") path = path.slice(0, -1);
    return path;
  }

  function cleanAddressBar() {
    var host = window.location.hostname;
    if (host !== "coldtapequant.com" && host !== "www.coldtapequant.com") return;
    if (!window.history || typeof window.history.replaceState !== "function") return;
    var m = window.location.pathname.match(/^\/(index|research|performance|about|disclosures)\.html$/i);
    if (!m) return;
    var clean = m[1].toLowerCase() === "index" ? "/" : "/" + m[1].toLowerCase();
    try {
      window.history.replaceState(window.history.state, "", clean + window.location.search + window.location.hash);
    } catch (err) { /* leave the address unchanged */ }
  }

  function markCurrentNav() {
    var here = normalizePath(window.location.pathname);
    /* Only public top-level pages drive the highlight; other pages keep their static markup. */
    if (here !== "/" && CLEAN_PAGES.indexOf(here.slice(1)) === -1) return;
    document.querySelectorAll(".nav a").forEach(function (link) {
      var target;
      try { target = normalizePath(new URL(link.href, window.location.href).pathname); } catch (err) { return; }
      if (target === here) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  function sameOriginPage(anchor) {
    if (!anchor || !anchor.href) return false;
    if (anchor.target && anchor.target !== "_self") return false;
    if (anchor.hasAttribute("download")) return false;
    var url;
    try {
      url = new URL(anchor.href, window.location.href);
    } catch (err) {
      return false;
    }
    if (url.origin !== window.location.origin) return false;
    if (normalizePath(url.pathname) === normalizePath(window.location.pathname) && url.search === window.location.search) {
      return false;
    }
    var seg = normalizePath(url.pathname).slice(1);
    return /\.html?$/.test(url.pathname) || url.pathname.endsWith("/") || CLEAN_PAGES.indexOf(seg) !== -1;
  }

  function setupPageTransitions() {
    if (!motionAllowed()) return;
    document.documentElement.classList.add("motion-ok");
    document.body.classList.add("page-enter");

    document.addEventListener("click", function (event) {
      if (event.defaultPrevented) return;
      if (event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      var anchor = event.target.closest("a");
      if (!sameOriginPage(anchor)) return;
      event.preventDefault();
      document.body.classList.add("page-leave");
      window.setTimeout(function () {
        window.location.href = anchor.href;
      }, 180);
    });
  }

  function setupScrollReveals() {
    var nodes = document.querySelectorAll(".reveal");
    if (!nodes.length) return;
    if (!motionAllowed() || !("IntersectionObserver" in window)) {
      nodes.forEach(function (node) {
        node.classList.add("is-visible");
      });
      return;
    }
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
    );
    nodes.forEach(function (node) {
      observer.observe(node);
    });
  }

  function setupNavHover() {
    var links = document.querySelectorAll(".nav a, .footer-nav a");
    links.forEach(function (link) {
      link.addEventListener("pointerenter", function () {
        link.classList.add("is-hover");
      });
      link.addEventListener("pointerleave", function () {
        link.classList.remove("is-hover");
      });
    });
  }

  cleanAddressBar();
  markCurrentNav();
  setupPageTransitions();
  setupScrollReveals();
  setupNavHover();
})();
