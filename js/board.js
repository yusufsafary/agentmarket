/* AGENT MARKET · board wiring
   Pages mark live values with data-board="key". While config.js carries no
   contract address, every key renders a placeholder and every status pill
   reads Opens Soon. Once addresses exist, readBoard() is a single place to
   add eth_call reads per key; markup never changes. */
(function () {
  var cfg = window.AGM_CONFIG || {};
  var contracts = cfg.contracts || {};
  var PLACEHOLDER = "···";
  var configured = Boolean(contracts.certificate && contracts.token && contracts.claim);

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
  function rpcCall(to, data) {
    return fetch(cfg.network.rpc, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0", id: 1, method: "eth_call",
        params: [{ to: to, data: data }, "latest"]
      })
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j.result) throw new Error("rpc read failed");
      return BigInt(j.result);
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

  function readBoard() {
    var c = contracts;
    return Promise.all([
      rpcCall(c.certificate, "0xa2309ff8"),
      rpcCall(c.certificate, "0x24bbd049"),
      rpcCall(c.claim, "0xd54ad2a1"),
      rpcCall(c.claim, "0xed8b04c5"),
      rpcCall(c.token, "0x70a08231" + padAddr(c.claim)),
      rpcCall(c.market, "0xc78b616c")
    ]).then(function (v) {
      var issued = Number(v[0]);
      return {
        issued: fmt(issued),
        remaining: fmt(cfg.series.supply - issued),
        claims: fmt(Number(v[2])),
        agxClaimed: wholeTokens(v[3]),
        poolRemaining: wholeTokens(v[4]),
        listings: fmt(Number(v[5])),
        statusText: v[1] === BigInt(1) ? "Live" : "Opens soon"
      };
    });
  }

  function renderPlaceholders() {
    var keys = ["issued", "remaining", "claims", "agxClaimed", "poolRemaining", "listings"];
    for (var i = 0; i < keys.length; i++) fill(keys[i], PLACEHOLDER);
    fill("statusText", "Opens soon");
  }

  function renderLive(values) {
    if (!values) { renderPlaceholders(); return; }
    for (var k in values) fill(k, values[k]);
  }

  window.AGM_FMT = fmt;

  if (!configured) { renderPlaceholders(); return; }
  readBoard().then(renderLive).catch(renderPlaceholders);
})();
