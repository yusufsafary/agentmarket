/* AGENT MARKET · board wiring
   Pages mark live values with data-board="key". readBoard() reads chain
   state through eth_call reads per key; markup never changes. Static
   fallback text in markup reads Live, matching an open Series I, and
   renderPlaceholders() only fires if every chain read fails.
   Every read races all configured RPC endpoints in parallel with a 4s
   timeout per endpoint; first successful answer wins, so one slow or
   unreachable endpoint can no longer starve a board. Each board field
   settles on its own: a failed field keeps its placeholder while fields
   that read fine still render. */
(function () {
  var cfg = window.AGM_CONFIG || {};
  var contracts = cfg.contracts || {};
  var PLACEHOLDER = "···";
  var configured = Boolean(contracts.certificate && contracts.token && contracts.claim);
  var RPCS = (cfg.network && cfg.network.rpcs && cfg.network.rpcs.length)
    ? cfg.network.rpcs : [cfg.network && cfg.network.rpc];

  function fill(key, value) {
    var nodes = document.querySelectorAll('[data-board="' + key + '"]');
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = value;
  }

  function fmt(n) {
    return Number(n).toLocaleString("en-US");
  }

  /* Chain reads. Selectors: totalMinted() a2309ff8, mintOpen() 24bbd049,
     totalClaimed() d54ad2a1, totalAgxClaimed() ed8b04c5,
     balanceOf(address) 70a08231, totalListings() c78b616c. */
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

  /* Race every endpoint in parallel; first successful answer wins. A
     read only fails when all endpoints have failed or timed out. */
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

  function padAddr(a) {
    return "000000000000000000000000" + a.replace(/^0x/, "");
  }

  /* Raw 18-decimal wei value to a whole-token locale string. */
  function wholeTokens(raw) {
    var s = raw.toString();
    if (s.length <= 18) return "0";
    return fmt(s.slice(0, s.length - 18));
  }

  function renderPlaceholders() {
    var keys = ["issued", "remaining", "claims", "agxClaimed", "poolRemaining", "listings"];
    for (var i = 0; i < keys.length; i++) fill(keys[i], PLACEHOLDER);
    fill("statusText", "Live");
  }

  function renderLive(values) {
    if (!values) { renderPlaceholders(); return; }
    for (var k in values) fill(k, values[k]);
  }

  /* Each field reads and renders independently. readBoard() resolves with
     whatever fields succeeded; it rejects only when no field read at all,
     so placeholders appear solely on a total outage. */
  function readBoard() {
    var c = contracts;
    var values = {};
    function track(promise, apply) {
      return promise.then(function (v) {
        apply(v);
        renderLive(values);
      }, function () { /* field keeps its placeholder */ });
    }
    var jobs = [
      track(rpcCall(c.certificate, "0xa2309ff8"), function (v) {
        var issued = Number(v);
        values.issued = fmt(issued);
        values.remaining = fmt(cfg.series.supply - issued);
      }),
      track(rpcCall(c.certificate, "0x24bbd049"), function (v) {
        values.statusText = v === BigInt(1) ? "Live" : "Opens soon";
      }),
      track(rpcCall(c.claim, "0xd54ad2a1"), function (v) {
        values.claims = fmt(Number(v));
      }),
      track(rpcCall(c.claim, "0xed8b04c5"), function (v) {
        values.agxClaimed = wholeTokens(v);
      }),
      track(rpcCall(c.token, "0x70a08231" + padAddr(c.claim)), function (v) {
        values.poolRemaining = wholeTokens(v);
      }),
      track(rpcCall(c.market, "0xc78b616c"), function (v) {
        values.listings = fmt(Number(v));
      })
    ];
    return Promise.all(jobs).then(function () {
      if (!Object.keys(values).length) throw new Error("board read failed");
      return values;
    });
  }

  window.AGM_FMT = fmt;

  if (!configured) { renderPlaceholders(); return; }
  readBoard().then(renderLive).catch(renderPlaceholders);
})();
