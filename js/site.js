/* Cold Tape Quantitative — restrained site motion and navigation.
   Self-hosted. No third-party requests. Honors prefers-reduced-motion. */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  document.documentElement.classList.add("js");

  function motionAllowed() {
    return !reduceMotion.matches;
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
    if (url.pathname === window.location.pathname && url.search === window.location.search) {
      return false;
    }
    return /\.html?$/.test(url.pathname) || url.pathname.endsWith("/");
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

  setupPageTransitions();
  setupScrollReveals();
  setupNavHover();
})();
