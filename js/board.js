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

  /* Chain reads land here at launch. Return a map of board keys to strings.
     Keys used across pages: issued, remaining, claims, agxClaimed,
     poolRemaining, listings, statusText. */
  function readBoard() {
    return Promise.resolve(null);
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
