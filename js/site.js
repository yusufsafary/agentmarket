/* AGENT MARKET · shared page behaviour: gallery filter, checkers, swap guard.
   Checkers validate input shape, then read registry state from chain and
   answer with live values. */
(function () {
  var cfg = window.AGM_CONFIG || {};
  var contracts = cfg.contracts || {};
  var live = Boolean(contracts.certificate);

  /* gallery filter */
  var filterBtns = document.querySelectorAll("[data-filter]");
  if (filterBtns.length) {
    filterBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        filterBtns.forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
        btn.setAttribute("aria-pressed", "true");
        var want = btn.getAttribute("data-filter");
        document.querySelectorAll("[data-class]").forEach(function (card) {
          var show = want === "all" || card.getAttribute("data-class") === want;
          card.classList.toggle("hide", !show);
        });
      });
    });
  }

  function looksLikeAddress(v) { return /^0x[0-9a-fA-F]{40}$/.test(v); }

  /* Live registry reads for checkers, same RPC race as board.js: every
     read races all configured endpoints in parallel with a 4s timeout
     per endpoint and takes first success, so one slow or unreachable
     endpoint cannot starve a lookup.
     Selectors: freeClaimed(address) 61c0b6a0, mintedByWallet(address)
     0d758111, totalMinted() a2309ff8, classOf(uint256) 4324aa21,
     claimedById(uint256) 4c80ee12. */
  var RPCS = (cfg.network && cfg.network.rpcs && cfg.network.rpcs.length)
    ? cfg.network.rpcs : [cfg.network && cfg.network.rpc];
  function fetchRpc(url, payload) {
    var ctrl = ("AbortController" in window) ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 4000) : null;
    function done() { if (timer) clearTimeout(timer); }
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) { return r.json(); }).then(function (j) {
      done();
      if (!j.result) throw new Error("rpc read failed");
      return BigInt(j.result);
    }).catch(function (e) { done(); throw e; });
  }
  function rpcCall(to, data) {
    var payload = JSON.stringify({
      jsonrpc: "2.0", id: 1, method: "eth_call",
      params: [{ to: to, data: data }, "latest"]
    });
    return new Promise(function (resolve, reject) {
      var left = RPCS.length, settled = false;
      RPCS.forEach(function (url) {
        fetchRpc(url, payload).then(function (v) {
          if (!settled) { settled = true; resolve(v); }
        }).catch(function () {
          left -= 1;
          if (!left && !settled) {
            settled = true;
            reject(new Error("all rpc endpoints failed"));
          }
        });
      });
    });
  }
  function padAddr(a) { return "000000000000000000000000" + a.replace(/^0x/, ""); }
  function padUint(n) {
    var s = BigInt(n).toString(16);
    while (s.length < 64) s = "0" + s;
    return s;
  }
  function setRows(result, values) {
    var cells = result.querySelectorAll(".row .v");
    for (var i = 0; i < cells.length && i < values.length; i++) {
      cells[i].textContent = values[i];
    }
  }

  function wireChecker(formId, kind) {
    var form = document.getElementById(formId);
    if (!form) return;
    var input = form.querySelector("input");
    var result = form.querySelector(".result");
    var msg = form.querySelector(".msg");
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var v = (input.value || "").trim();
      msg.textContent = "";
      msg.classList.remove("err");
      result.classList.remove("show");
      if (kind === "wallet" && !looksLikeAddress(v)) {
        msg.textContent = "Enter a full wallet address, starting 0x, 42 characters long.";
        msg.classList.add("err");
        return;
      }
      if (kind === "serial") {
        var n = Number(v);
        if (!/^\d+$/.test(v) || n < 1 || n > cfg.series.supply) {
          msg.textContent = "Enter a certificate number from 1 to " + cfg.series.supply + ".";
          msg.classList.add("err");
          return;
        }
      }
      if (!live) {
        result.classList.add("show");
        msg.textContent = "Registry lookup unavailable in this build. Series I is live on chain; reload and try again.";
        return;
      }
      result.classList.add("show");
      msg.textContent = "Reading registry…";
      var done = function () { msg.textContent = ""; };
      var fail = function () {
        result.classList.remove("show");
        msg.textContent = "Registry lookup failed. Check connection and try again.";
        msg.classList.add("err");
      };
      if (kind === "wallet") {
        Promise.all([
          rpcCall(contracts.certificate, "0x61c0b6a0" + padAddr(v)),
          rpcCall(contracts.certificate, "0x0d758111" + padAddr(v))
        ]).then(function (r) {
          var minted = Number(r[1]);
          setRows(result, [
            r[0] === BigInt(1) ? "Yes" : "No",
            String(minted),
            String(Math.max(0, cfg.series.maxPerWallet - minted))
          ]);
          done();
        }).catch(fail);
      } else {
        Promise.all([
          rpcCall(contracts.certificate, "0x4324aa21" + padUint(v)),
          rpcCall(contracts.claim, "0x4c80ee12" + padUint(v)),
          rpcCall(contracts.certificate, "0xa2309ff8")
        ]).then(function (r) {
          var cls = cfg.classes[Number(r[0])] || cfg.classes[0];
          var issued = BigInt(v) <= r[2];
          setRows(result, [
            cls.label,
            Number(cls.claim).toLocaleString("en-US") + " AGX",
            cls.feeBNB + " BNB",
            r[1] === BigInt(1) ? "Spent" : (issued ? "Open" : "Not issued yet")
          ]);
          done();
        }).catch(fail);
      }
    });
  }
  wireChecker("mint-check", "wallet");
  wireChecker("claim-check", "serial");

  /* swap console guard: AGX pairs stay closed while pool status reads soon */
  var swapForm = document.getElementById("swap-form");
  if (swapForm) {
    var fromSel = document.getElementById("swap-from");
    var toSel = document.getElementById("swap-to");
    var swapBtn = document.getElementById("swap-btn");
    var swapNote = document.getElementById("swap-note");
    function syncSwap() {
      var agxInPair = fromSel.value === "AGX" || toSel.value === "AGX";
      if (agxInPair && cfg.swap && cfg.swap.agxPool === "soon") {
        swapBtn.disabled = true;
        swapBtn.textContent = "AGX pool soon";
        swapNote.textContent = "An AGX pool opens after Series I. BNB and USDT routing activates at launch.";
      } else {
        swapBtn.disabled = true;
        swapBtn.textContent = "Trading activates at launch";
        swapNote.textContent = "Console preview only while Series I is pending. No wallet connection is requested on this page.";
      }
    }
    fromSel.addEventListener("change", syncSwap);
    toSel.addEventListener("change", syncSwap);
    swapForm.addEventListener("submit", function (ev) { ev.preventDefault(); });
    syncSwap();
  }

  /* mobile menu panel: button toggles a full-width index under header */
  var menuBtn = document.querySelector(".menu-btn");
  var menuPanel = document.getElementById("site-menu");
  if (menuBtn && menuPanel) {
    function setMenu(open) {
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
      menuBtn.setAttribute("aria-label", open ? "Close site menu" : "Open site menu");
      menuPanel.hidden = !open;
    }
    menuBtn.addEventListener("click", function () { setMenu(menuPanel.hidden); });
    document.addEventListener("click", function (ev) {
      if (!menuPanel.hidden && !ev.target.closest(".site-head")) setMenu(false);
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && !menuPanel.hidden) { setMenu(false); menuBtn.focus(); }
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth >= 900 && !menuPanel.hidden) setMenu(false);
    });
  }

  /* footer year */
  var yr = document.getElementById("yr");
  if (yr) yr.textContent = new Date().getFullYear();
})();

/* homepage flourishes: ticker tap pause and seal stamp on scroll into view.
   Scoped to body.home so shared pages keep prior behaviour. */
(function () {
  if (!document.body.classList.contains("home")) return;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var ticker = document.getElementById("ticker");
  if (ticker) {
    var track = ticker.querySelector(".ticker-track");
    function toggleTicker() {
      if (!track) return;
      var paused = track.classList.toggle("paused");
      ticker.classList.add("tapped");
      setTimeout(function () { ticker.classList.remove("tapped"); }, 450);
      ticker.setAttribute("aria-label", paused
        ? "Registry ticker, paused. Activate to resume."
        : "Registry ticker. Activate to pause or resume.");
    }
    ticker.addEventListener("click", toggleTicker);
    ticker.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); toggleTicker(); }
    });
  }

  /* scroll reveals: sections rise gently as they enter view. Hidden state is
     applied by CSS only under html.js, and every path here ends visible. */
  var rvEls = document.querySelectorAll(".rv");
  if (rvEls.length) {
    if (reduceMotion || !("IntersectionObserver" in window)) {
      rvEls.forEach(function (el) { el.classList.add("in"); });
    } else {
      var rio = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) { entry.target.classList.add("in"); rio.unobserve(entry.target); }
        });
      }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
      rvEls.forEach(function (el) { rio.observe(el); });
    }
  }

  var stamp = document.querySelector(".seal-stamp");
  if (stamp) {
    if (reduceMotion || !("IntersectionObserver" in window)) {
      stamp.classList.add("stamped");
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) { stamp.classList.add("stamped"); io.disconnect(); }
        });
      }, { threshold: 0.35 });
      io.observe(stamp.closest(".panel") || stamp);
    }
  }
})();
