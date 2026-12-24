/* Cold Tape Quantitative — restrained site motion, navigation, and newsletter signup.
   Self-hosted, except the Kit form POST on pages that carry the signup. Honors prefers-reduced-motion. */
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

  var SUBSCRIBE_SUCCESS = "Check your inbox to confirm your subscription to Cold Tape Quantitative research letters.";
  var SUBSCRIBE_ERROR = "The subscription could not be completed. Please try again.";

  function setSubscribeStatus(form, message, kind) {
    var status = form.querySelector(".subscribe-status");
    if (!status) return;
    status.hidden = !message;
    status.textContent = message || "";
    status.classList.toggle("is-success", kind === "success");
    status.classList.toggle("is-error", kind === "error");
  }

  function setSubscribeBusy(form, busy) {
    var button = form.querySelector("[type='submit']");
    var input = form.querySelector("input[name='email_address']");
    form.classList.toggle("is-submitting", busy);
    if (button) {
      button.disabled = busy;
      if (busy) button.setAttribute("aria-busy", "true");
      else button.removeAttribute("aria-busy");
    }
    if (input) input.readOnly = busy;
  }

  function submitSubscribeForm(form) {
    setSubscribeBusy(form, true);
    setSubscribeStatus(form, "Sending.", "");

    fetch(form.action, {
      method: "POST",
      body: new FormData(form),
      headers: { Accept: "application/json" }
    }).then(function (response) {
      return response.json().then(function (payload) {
        return { ok: response.ok, payload: payload };
      }, function () {
        return { ok: response.ok, payload: null };
      });
    }).then(function (result) {
      var payload = result.payload || {};
      if (result.ok && payload.status === "success") {
        form.classList.add("is-complete");
        setSubscribeBusy(form, false);
        setSubscribeStatus(form, SUBSCRIBE_SUCCESS, "success");
        return;
      }
      if (result.ok && payload.status === "quarantined" && payload.url) {
        window.location.href = payload.url;
        return;
      }
      setSubscribeBusy(form, false);
      setSubscribeStatus(form, SUBSCRIBE_ERROR, "error");
    }).catch(function () {
      /* Network or CORS failure: fall back to a native form POST. */
      setSubscribeBusy(form, false);
      HTMLFormElement.prototype.submit.call(form);
    });
  }

  function setupSubscribeForms() {
    var forms = document.querySelectorAll("form.subscribe-form");
    if (!forms.length || typeof window.fetch !== "function" || typeof window.FormData !== "function") return;

    Array.prototype.forEach.call(forms, function (form) {
      form.addEventListener("submit", function (event) {
        if (typeof form.checkValidity === "function" && !form.checkValidity()) {
          if (typeof form.reportValidity === "function") form.reportValidity();
          return;
        }
        event.preventDefault();
        if (form.classList.contains("is-submitting") || form.classList.contains("is-complete")) return;
        submitSubscribeForm(form);
      });
    });

    if (window.location.hash === "#subscribe") {
      var section = document.getElementById("subscribe");
      if (section) section.classList.add("is-visible");
    }
  }

  cleanAddressBar();
  markCurrentNav();
  setupPageTransitions();
  setupScrollReveals();
  setupNavHover();
  setupSubscribeForms();
})();
