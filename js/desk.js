/* The Desk diagram: select a founder or AI desk to show its coverage. */
(function () {
  "use strict";

  var diagram = document.getElementById("desk-diagram");
  if (!diagram) return;

  var DESKS = {
    founder: {
      role: "Founder",
      name: "Adrian Myers",
      copy: "Sets the mandate, the risk limits, and the publishing standard, and reviews letters before they are published."
    },
    robert: {
      role: "COO, AI desk",
      name: "Robert",
      copy: "Runs day-to-day desk operations and model-portfolio decisions inside the mandate."
    },
    marcus: {
      role: "Macro & Energy Policy, AI desk",
      name: "Marcus",
      copy: "Tracks macroeconomic conditions, interest rates, energy policy, and power markets, and sets the macro context for the desk."
    },
    claire: {
      role: "Fundamentals & Dividends, AI desk",
      name: "Claire",
      copy: "Studies company fundamentals and dividends, with a focus on energy, power and infrastructure, and industrials."
    },
    elena: {
      role: "Options & Volatility, AI desk",
      name: "Elena",
      copy: "Studies options and volatility and prepares cash-only options ideas for the hypothetical paper model."
    },
    devon: {
      role: "Digital Assets, AI desk",
      name: "Devon",
      copy: "Studies liquid spot digital assets and prepares allocation ideas for the small spot-crypto sleeve."
    },
    gabe: {
      role: "Retail Flow & Meme, AI desk",
      name: "Gabe",
      copy: "Watches retail flow and meme-stock activity inside a small, ring-fenced sub-sleeve."
    },
    arthur: {
      role: "Risk & Bear, AI desk",
      name: "Arthur",
      copy: "Challenges trade theses and checks the model portfolio against the risk limits."
    },
    margaret: {
      role: "Chief Compliance Officer, AI desk",
      name: "Margaret",
      copy: "Checks research and publications against the publishing standard, including percentages-only reporting and the required disclaimers."
    },
    hannah: {
      role: "Performance & Reporting, AI desk",
      name: "Hannah",
      copy: "Prepares performance reports from the desk record and checks that figures are verified."
    },
    julian: {
      role: "Editorial & Social, AI desk",
      name: "Julian",
      copy: "Edits research letters and prepares editorial and social drafts."
    },
    nadia: {
      role: "Creative & Data Viz, AI desk",
      name: "Nadia",
      copy: "Designs the visual identity and prepares charts and publication graphics."
    },
    victor: {
      role: "Software Engineering, AI desk",
      name: "Victor",
      copy: "Builds and maintains the website and the internal engineering and data systems."
    },
    priya: {
      role: "Audience Growth, AI desk",
      name: "Priya",
      copy: "Studies how readers find and use the research and recommends how to reach them."
    },
    simon: {
      role: "Strategy, AI desk",
      name: "Simon",
      copy: "Designs and reviews the desk's overall portfolio strategy, including when and how to hedge existing positions. Proposes strategy only and does not place orders."
    }
  };

  var nodes = Array.prototype.slice.call(diagram.querySelectorAll(".desk-node"));
  var roleEl = document.getElementById("desk-detail-role");
  var nameEl = document.getElementById("desk-detail-name");
  var copyEl = document.getElementById("desk-detail-copy");

  function selectDesk(id, focus) {
    var desk = DESKS[id];
    if (!desk) return;
    nodes.forEach(function (node) {
      var selected = node.getAttribute("data-desk") === id;
      node.setAttribute("aria-pressed", selected ? "true" : "false");
      node.classList.toggle("is-selected", selected);
    });
    if (roleEl) roleEl.textContent = desk.role;
    if (nameEl) nameEl.textContent = desk.name;
    if (copyEl) copyEl.textContent = desk.copy;
    if (focus) {
      var active = diagram.querySelector('.desk-node[data-desk="' + id + '"]');
      if (active) active.focus();
    }
  }

  nodes.forEach(function (node, index) {
    node.addEventListener("click", function () {
      selectDesk(node.getAttribute("data-desk"), false);
    });
    node.addEventListener("keydown", function (event) {
      var next = index;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % nodes.length;
      else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + nodes.length) % nodes.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = nodes.length - 1;
      else return;
      event.preventDefault();
      selectDesk(nodes[next].getAttribute("data-desk"), true);
    });
  });

  selectDesk("founder", false);
})();
