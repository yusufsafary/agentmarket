"use strict";
var API_BASES=[
 "https://agentmarket-api.web3magz.workers.dev",
 "https://api.agentmarket.exchange",
 "https://agentmarket-api.pages.dev",
 "https://agentmarket-api.houseartbase.workers.dev"
];
var apiBase=null;
function scalar(v){
 if(v==null||typeof v==="object"||typeof v==="boolean")return null;
 if(typeof v==="number"&&!isFinite(v))return null;
 var s=String(v).trim();
 return s===""||s==="undefined"||s==="null"||s==="[object Object]"?null:s;
}
function esc(s){
 var v=scalar(s); if(v==null)return "";
 return v.replace(/[&<>"']/g,function(c){
 return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});
}
function errText(e){
 var v=e&&typeof e==="object"?scalar(e.message):scalar(e);
 return v||"Request failed. Retry in a moment.";
}
function summary(d){
 if(!d||typeof d!=="object"||Array.isArray(d))return "Response received. Check status in docs before paying anything.";
 var lines=[];
 var msg=scalar(d.message)||scalar(d.error);
 if(msg)lines.push(msg);
 var st=scalar(d.status)||scalar(d.state);
 if(st)lines.push("Status: "+st.replace(/_/g," "));
 var fields=[["collection","Collection"],["slug","Collection"],["ticker","Ticker"],["listing_id","Listing"],["inscription_id","Plate"],["plate","Plate"],["order_id","Order"],["service_id","Service"],["strategy_id","Strategy"],["guard_id","Guard"],["allocation","Allocation"],["units","Units"]];
 fields.forEach(function(f){
  var v=d[f[0]];
  if(v&&typeof v==="object")v=scalar(v.slug)||scalar(v.ticker)||scalar(v.id);
  v=scalar(v);
  if(v!=null)lines.push(f[1]+": "+v);
 });
 if(d.ok===true&&!lines.length)lines.push("Done. Record verified by API.");
 if(!lines.length)lines.push("Response received. Check status in docs before paying anything.");
 return lines.join("\n");
}
function num(v){
 if(v==null||v===""||typeof v==="object"||typeof v==="boolean")return null;
 var n=Number(v); if(!isFinite(n))return null;
 return n.toLocaleString("en-US");
}
function pickNum(o,keys){
 if(!o)return null;
 for(var i=0;i<keys.length;i++){var v=o[keys[i]];if(v!=null&&v!==""&&typeof v!=="object"&&typeof v!=="boolean"&&isFinite(Number(v)))return Number(v);}
 return null;
}
function pick(o,keys){
 if(!o||typeof o!=="object")return null;
 for(var i=0;i<keys.length;i++){var v=scalar(o[keys[i]]);if(v!=null)return v;}
 return null;
}
function shortAddr(a){
 a=scalar(a); if(a==null)return "·";
 if(a.length<14)return a;
 return a.slice(0,6)+"…"+a.slice(-4);
}
function eth(v){
 if(v==null||v===""||typeof v==="object"||typeof v==="boolean")return "·";
 var n=Number(v); if(!isFinite(n))return "·";
 return (Math.round(n*1000000)/1000000).toString()+" ETH";
}
function when(ts){
 if(ts==null||ts===""||typeof ts==="object"||typeof ts==="boolean")return "·";
 if(typeof ts==="string"&&/^\d+$/.test(ts.trim()))ts=Number(ts.trim());
 var d=new Date(typeof ts==="number"&&ts<1e12?ts*1000:ts);
 if(isNaN(d))return "·";
 return d.toISOString().slice(0,16).replace("T"," ")+" UTC";
}
async function api(path,opts){
 opts=opts||{};
 var isPost=!!(opts.method&&opts.method!=="GET");
 var bases=isPost?[apiBase||API_BASES[0]]:(apiBase?[apiBase].concat(API_BASES.filter(function(b){return b!==apiBase;})):API_BASES);
 var lastErr=null;
 for(var i=0;i<bases.length;i++){
  try{
   var ctl=new AbortController();
   var timer=setTimeout(function(){ctl.abort();},isPost?25000:7000);
   var res=await fetch(bases[i]+path,{
    method:opts.method||"GET",
    headers:opts.body?{"Content-Type":"application/json"}:undefined,
    body:opts.body?JSON.stringify(opts.body):undefined,
    signal:ctl.signal
   });
   clearTimeout(timer);
   var data=null;
   try{data=await res.json();}catch(e){}
   if(res.ok&&data){apiBase=bases[i];return data;}
   if(data&&(data.error||data.status)){apiBase=bases[i];return data;}
   lastErr=new Error("HTTP "+res.status);
  }catch(e){lastErr=e;}
 }
 throw lastErr||new Error("API unreachable");
}
function setAll(sel,text){
 document.querySelectorAll(sel).forEach(function(el){el.textContent=text;});
}
function apiState(live,label){
 document.querySelectorAll("[data-api-state]").forEach(function(el){
  el.innerHTML='<span class="api-dot'+(live?" live":"")+'"></span>'+esc(label);
 });
}
var STATUS=null;
var AGX20_LAUNCH_AT=Date.UTC(2026,11,24,5,0,0); /* 2026-12-24 05:00 UTC */
var mintOpen=false, launchAt=AGX20_LAUNCH_AT, serverOffset=0, launchPollFast=0;
var freeAvailable=null, mintBusy=false;
function fmtCountdown(ms){
 if(ms<=0)return "00:00:00";
 var t=Math.ceil(ms/1000),h=Math.floor(t/3600),m=Math.floor(t%3600/60),sec=t%60;
 function z(n){return String(n).padStart(2,"0");}
 return z(h)+":"+z(m)+":"+z(sec);
}
function applyMintState(){
 var remain=launchAt-(Date.now()+serverOffset);
 setAll("[data-mint-state]",mintOpen?"Mint open · Live":"Mint opens 05:00 UTC");
 setAll("[data-countdown]",mintOpen?"Live now":"Opens in "+fmtCountdown(remain)+" · 05:00 UTC");
 document.querySelectorAll("[data-mint-cta]").forEach(function(el){
  var label=mintOpen?el.getAttribute("data-label-open"):el.getAttribute("data-label-closed");
  if(label)el.textContent=label;
  el.classList.toggle("disabled",!mintOpen);
  el.setAttribute("aria-disabled",mintOpen?"false":"true");
  if(el.tagName==="A"){ if(mintOpen)el.setAttribute("href","/mint"); else el.removeAttribute("href"); }
 });
 document.querySelectorAll("[data-mint-wallet-btn]").forEach(function(el){
  el.disabled=!mintOpen||mintBusy;
  el.setAttribute("aria-disabled",mintOpen&&!mintBusy?"false":"true");
  el.textContent=!mintOpen?"Mint with Wallet · Opens 05:00 UTC"
   :mintBusy?"Minting… keep this page open"
   :freeAvailable===0?"Mint with Wallet · 0.0005 ETH"
   :freeAvailable!=null?"Mint with Wallet · Free plate"
   :"Mint with Wallet";
 });
 document.querySelectorAll("[data-act-state]").forEach(function(el){
  var k=el.getAttribute("data-act-state");
  el.textContent=mintOpen?(k==="mint"?"Mint now":"Open"):"Opens 05:00 UTC";
  var act=el.closest(".act"); if(act)act.classList.toggle("off",!mintOpen&&k==="mint");
 });
 document.querySelectorAll("[data-spec-status]").forEach(function(el){el.textContent=!mintOpen?"Opens 05:00 UTC":freeAvailable===0?"Mint open · Paid 0.0005 ETH":"Mint open";});
 if(!mintOpen&&remain<=0&&launchPollFast<12){launchPollFast++;loadStatus();}
}
setInterval(applyMintState,1000);
async function loadStatus(){
 try{
  var s=await api("/api/status");
  STATUS=s;
  var st=s.totals||s.stats||s;
  var cols=pickNum(st,["collections","collection_count","total_collections"]);
  if(cols==null&&Array.isArray(s.collections))cols=s.collections.length;
  var minted=pickNum(st,["inscriptions","plates_minted","minted","total_minted"]);
  if(minted==null)minted=pickNum(s,["minted_inscriptions"]);
  var listings=pickNum(st,["open_listings","listings","active_listings"]);
  if(listings==null)listings=pickNum(s,["open_listings"]);
  var holders=pickNum(st,["holders","holder_count","wallets"]);
  if(holders==null)holders=pickNum(s,["holders"]);
  setAll('[data-st="collections"]',num(cols==null?0:cols));
  setAll('[data-st="minted"]',num(minted==null?0:minted));
  var legacyListings=pickNum((s.agx20||{}).legacy,["open_listings"])||0;
  setAll('[data-st="listings"]',num((listings==null?0:listings)+legacyListings));
  setAll('[data-st="holders"]',num(holders==null?0:holders));
  var agx=s.agx20||s.collection||{};
  var agxMinted=pickNum(agx,["minted_inscriptions","minted","plates_minted"]);
  if(agxMinted==null)agxMinted=pickNum(s,["minted_inscriptions"]);
  if(agxMinted!=null)setAll('[data-st="agx20-minted"]',num(agxMinted));
  var price=pick(agx,["mint_price_eth","price_eth","mint_price"])||pick(st,["mint_price_eth"]);
  if(price!=null)setAll('[data-st="mint-price"]',eth(price));
  /* Footer platform wallets stay static and copyable. Verify against status before paying. */
  mintOpen=s.mint_open===true||agx.mint_open===true;
  var fa=pickNum(agx,["free_available"]);
  if(fa==null)fa=pickNum(agx,["free_remaining"]);
  if(fa!=null)freeAvailable=fa;
  launchAt=pickNum(s,["launch_at"])||pickNum(agx,["launch_at"])||AGX20_LAUNCH_AT;
  if(s.server_time)serverOffset=Number(s.server_time)-Date.now();
  applyMintState();
  apiState(true,mintOpen?"API live · AGX20 mint open":"API live · AGX20 opens 05:00 UTC");
  return s;
 }catch(e){
  setAll('[data-st="collections"]',"1");
  setAll('[data-st="minted"]',"0");
  setAll('[data-st="listings"]',"0");
  setAll('[data-st="holders"]',"0");
  setAll('[data-st="agx20-minted"]',"0");
  applyMintState();
  apiState(false,"Opens 05:00 UTC · API warming up");
  return null;
 }
}
function collectionCard(c){
 var tick=String(pick(c,["ticker","tick","symbol"])||"AGX20").toUpperCase();
 var half=Math.ceil(tick.length/2);
 var tickHtml=esc(tick.slice(0,half))+"<span>"+esc(tick.slice(half))+"</span>";
 var name=pick(c,["name","title"])||tick;
 var slug=pick(c,["slug","id"])||tick.toLowerCase();
 var href=slug==="agx20"?"/collection":"/collection?c="+encodeURIComponent(slug);
 var minted=pickNum(c,["minted_inscriptions","minted","plates_minted","minted_count"]);
 var supply=pickNum(c,["supply_plates","plates","supply","max_plates"]);
 var floor=pick(c,["floor_eth","floor","floor_price_eth"]);
 var price=pick(c,["mint_price_eth","price_eth","mint_price"]);
 var phase=pick(c,["phase"]); var state=phase==="live"?"Mint open":phase==="sold_out"?"Sold out":phase==="opening_soon"?"Opens 05:00 UTC":(pick(c,["state","status"])||"Opens 05:00 UTC");
 return '<a class="card" href="'+href+'">'
  +'<div class="card-plate"><div class="cp-top"><span>Specimen plate</span><span>'+esc(state)+'</span></div>'
  +'<div class="cp-tick">'+tickHtml+'</div>'
  +'<div class="cp-sub">'+esc(num(pick(c,["amt_per_plate","amount_per_plate"])||1000))+' '+esc(tick)+' per plate</div></div>'
  +'<div class="card-body"><h3>'+esc(name)+'</h3>'
  +'<p>'+esc(pick(c,["description","desc"])||"Numbered inscription plates on Base. Mint, list, sell. No custody.")+'</p>'
  +'<div class="kv"><span>Minted</span><b>'+(minted==null?"0":num(minted))+(supply!=null?" / "+num(supply):"")+'</b></div>'
  +'<div class="kv"><span>Mint price</span><b>'+(price==null?"At opening":eth(price))+'</b></div>'
  +'<div class="kv"><span>Floor</span><b>'+(floor==null?"No listings yet":eth(floor))+'</b></div>'
  +'</div></a>';
}
var AGX20_FALLBACK={
 slug:"agx20",ticker:"AGX20",name:"AGX20",
 description:"First Agent Market collection. Numbered plates, seven epochs, wallet to wallet sales on Base. Mint opens 2026-12-24 05:00 UTC: first 250 plates free, max 1 free plate per wallet, then 0.0005 ETH.",
 minted:0,supply_plates:21000,amt_per_plate:1000,mint_price_eth:0.0005,phase:"opening_soon",state:"Opens 05:00 UTC"
};
async function loadCollections(elId,limit){
 var el=document.getElementById(elId); if(!el)return;
 skeleton(el,3);
 try{
  var d=await api("/api/collections");
  var list=Array.isArray(d)?d:(d.collections||d.items||[]);
  if(!list.length)list=[AGX20_FALLBACK];
  if(limit)list=list.slice(0,limit);
  el.innerHTML=list.map(collectionCard).join("");
 }catch(e){
  el.innerHTML=collectionCard(AGX20_FALLBACK);
 }
}
function activityRow(a){
 var kind=String(pick(a,["type","kind","event","op"])||"activity").toUpperCase();
 var tick=pick(a,["ticker","tick","collection"])||"AGX20";
 var no=pick(a,["inscription_number","plate","number","inscription_id","token_id"]);
 var price=pick(a,["price_eth","price","amount_eth"]);
 var who=pick(a,["from_wallet","to_wallet","wallet","from","seller","buyer","owner"]);
 return "<tr><td class='mono'>"+esc(kind)+"</td>"
  +"<td><b>"+esc(String(tick).toUpperCase())+"</b>"+(no!=null?" · Nº "+esc(String(no).padStart(4,"0")):"")+"</td>"
  +"<td class='mono'>"+(price==null?"·":eth(price))+"</td>"
  +"<td class='mono'>"+esc(shortAddr(who))+"</td>"
  +"<td class='mono'>"+esc(when(pick(a,["ts","time","created_at","timestamp"])))+"</td></tr>";
}
async function loadActivity(elId,limit){
 var el=document.getElementById(elId); if(!el)return;
 skeleton(el,3);
 try{
  var d=await api("/api/market/activity?limit="+(limit||12));
  var list=Array.isArray(d)?d:(d.activity||d.items||d.events||[]);
  if(!list.length)throw new Error("empty");
  el.innerHTML='<div class="ledger-wrap"><table class="ledger"><thead><tr><th>Move</th><th>Plate</th><th>Price</th><th>Wallet</th><th>Time</th></tr></thead><tbody>'
   +list.map(activityRow).join("")+"</tbody></table></div>";
 }catch(e){
  el.innerHTML='<div class="empty"><b>Ledger opens with AGX20</b>First mint, first listing and first sale land here, verified on Base. Nothing is shown before it happens.</div>';
 }
}
async function loadTape(){
 var el=document.getElementById("tapeTrack"); if(!el)return;
 var items=[mintOpen?"AGX20 mint live":"AGX20 opens 05:00 UTC","21,000 plates · 7 epochs","1,000 AGX20 per plate","Seller keeps 97.5%","Base · wallet to wallet","No custody"];
 try{
  var d=await api("/api/market/activity?limit=10");
  var list=Array.isArray(d)?d:(d.activity||d.items||[]);
  if(list.length){
   items=list.map(function(a){
    var kind=String(pick(a,["type","kind","event"])||"move").toUpperCase();
    var no=pick(a,["inscription_id","plate","number","id"]);
    var price=pick(a,["price_eth","price"]);
    return kind+" "+String(pick(a,["ticker","tick"])||"AGX20").toUpperCase()
     +(no!=null?" Nº "+String(no).padStart(4,"0"):"")+(price!=null?" · "+eth(price):"");
   });
  }
 }catch(e){}
 var half=items.map(function(t){return "<span>"+esc(t)+"&nbsp;&nbsp;·</span>";}).join("");
 el.innerHTML=half+half;
}
function listingCard(l){
 var tick=String(pick(l,["ticker","tick","collection"])||"AGX20").toUpperCase();
 var no=pick(l,["inscription_number","plate","number","token_id"]);
 var price=pick(l,["price_eth","price"]);
 var seller=pick(l,["seller","wallet","owner"]);
 var id=pick(l,["listing_id","id"]);
 return '<div class="card"><div class="card-plate"><div class="cp-top"><span>'+esc(tick)+'</span><span>Listed</span></div>'
  +'<div class="cp-tick" style="font-size:44px">Nº '+esc(String(no==null?"·":no).padStart(4,"0"))+'</div>'
  +'<div class="cp-sub">1,000 '+esc(tick)+' · one plate</div></div>'
  +'<div class="card-body">'
  +'<div class="kv"><span>Price</span><b>'+eth(price)+'</b></div>'
  +'<div class="kv"><span>Seller</span><b class="mono">'+esc(shortAddr(seller))+'</b></div>'
  +'<div class="kv"><span>Seller receives</span><b>'+esc(pick(l,["seller_eth"])||"·")+(pick(l,["seller_eth"])?" ETH":"")+'</b></div>'
  +'<div class="kv"><span>Market fee</span><b>'+esc(pick(l,["fee_eth"])||"·")+(pick(l,["fee_eth"])?" ETH":"")+'</b></div>'
  +'<p style="margin-top:16px"><button class="pill solid small" data-buy="'+esc(id==null?"":id)
  +'" data-price="'+esc(price==null?"":price)+'" data-seller="'+esc(seller||"")
  +'" data-seller-eth="'+esc(pick(l,["seller_eth"])||"")+'" data-fee-eth="'+esc(pick(l,["fee_eth"])||"")
  +'" data-seller-wei="'+esc(pick(l,["seller_wei"])||"")+'" data-fee-wei="'+esc(pick(l,["fee_wei"])||"")+'">Buy plate</button></p>'
  +'</div></div>';
}
function renderDepth(list){
 var rows=document.getElementById("depthRows"),floor=document.getElementById("floorVal");
 if(!rows)return;
 var priced=list.map(function(l){return pickNum(l,["price_eth","price"]);}).filter(function(v){return v!=null&&v>0;}).sort(function(a,b){return a-b;});
 if(!priced.length){
  rows.innerHTML='<div class="depth-row" style="--w:0%"><span class="dp">No asks yet</span><span class="dq">0 plates</span><span class="dt">opens 05:00 UTC</span></div>';
  if(floor)floor.textContent="Forms at first listing";
  return;
 }
 var byPrice={};
 priced.forEach(function(v){var k=String(v);byPrice[k]=(byPrice[k]||0)+1;});
 var keys=Object.keys(byPrice).sort(function(a,b){return Number(a)-Number(b);}).slice(0,8);
 var cum=0,total=priced.length;
 rows.innerHTML=keys.map(function(k){
  cum+=byPrice[k];
  var w=Math.round(cum/total*100);
  return '<div class="depth-row" style="--w:'+w+'%"><span class="dp">'+esc(eth(Number(k)))+'</span><span class="dq">'+byPrice[k]+(byPrice[k]===1?" plate":" plates")+'</span><span class="dt">'+cum+" / "+total+"</span></div>";
 }).join("");
 if(floor)floor.textContent=eth(priced[0])+" · "+total+(total===1?" ask":" asks");
}
async function loadListings(elId){
 var el=document.getElementById(elId); if(!el)return;
 skeleton(el,3);
 try{
  var d=await api("/api/market/listings?limit=60");
  var list=Array.isArray(d)?d:(d.listings||d.items||[]);
  renderDepth(list);
  if(!list.length)throw new Error("empty");
  el.innerHTML=list.map(listingCard).join("");
 }catch(e){
  renderDepth([]);
  el.innerHTML='<div class="empty" style="grid-column:1/-1"><b>No open listings yet</b>AGX20 mint and market open 05:00 UTC on 2026-12-24. Listings appear here after holders sign a sale price. Seller keeps 97.5%, market fee is 2.5%.</div>';
 }
}
function out(el,html,show){
 if(!el)return;
 el.innerHTML=html;
 el.classList.toggle("show",show!==false);
 var s=String(html||"");
 el.classList.toggle("err",/class="bad"|rejected|failed|invalid/i.test(s));
 el.classList.toggle("ok",/class="ok"/.test(s));
 el.classList.toggle("busy",/…/.test(s)&&!/class="ok"|class="bad"/.test(s));
}
function skeleton(el,n){
 if(el)el.innerHTML='<div class="skeleton" aria-label="Loading">'+Array(n||3).fill("<i></i>").join("")+"</div>";
}
function walletErr(e,action){
 var code=e&&e.code, msg=String((e&&e.message)||e||"");
 if(code===4001||/user rejected|rejected request|denied/i.test(msg))return new Error(action+" cancelled in wallet. Nothing was sent. Retry when ready.");
 if(code===-32002||/already pending/i.test(msg))return new Error("Wallet request already pending. Open wallet, finish or reject pending request, then retry.");
 if(/insufficient funds/i.test(msg))return new Error("Insufficient ETH on Base for price plus gas. Top up Base ETH, then retry. Session stays reserved; do not pay a leg twice.");
 return e instanceof Error?e:new Error(msg||"Wallet request failed. Retry in a moment.");
}
async function connectWallet(){
 if(!window.ethereum)throw new Error("No browser wallet found. Install a Base compatible wallet, or send a prompt to your agent instead.");
 try{
  var accounts=await window.ethereum.request({method:"eth_requestAccounts"});
  if(!accounts||!accounts[0])throw new Error("Wallet returned no account. Unlock wallet, then retry.");
  return accounts[0];
 }catch(e){throw walletErr(e,"Wallet connection");}
}
async function signMessage(wallet,message){
 var hex="0x"+Array.from(new TextEncoder().encode(message)).map(function(b){
  return b.toString(16).padStart(2,"0");}).join("");
 try{return await window.ethereum.request({method:"personal_sign",params:[hex,wallet]});}
 catch(e){throw walletErr(e,"Signature");}
}
function validWallet(w){return /^0x[0-9a-fA-F]{40}$/.test(String(w||"").trim());}

/* creator studio: product per chain, live plate preview, signed publish */
var CREATE_CHAINS={
 base:{key:"base",name:"Base",logo:"/img/base.png?v=24",product:"Base Public Inscription",currency:"ETH",type:"public",
  result:"Public collection, numbered plates, mint and market live",
  live:"Mint, market, explorer, ETH split 95 / 5",planned:"ERC-20 bridge after mint out; create fee planned",
  feeNow:"0 ETH to create",next:"Sign terms. Collection publishes as draft or scheduled, mint opens at opening time.",
  walletLabel:"Creator wallet · Base",walletHint:"Signature proves creator control and costs no gas.",placeholder:"0x…",
  priceHint:"Paid mint split: creator 95%, platform 5%.",publish:"Sign and publish",connect:"Connect Base wallet"},
 bnb:{key:"bnb",name:"BNB Chain",logo:"/img/bnbchain.png?v=24",product:"BNB Private Launch",currency:"BNB",type:"private",
  result:"Private sale window, hidden demand until reveal",
  live:"Commit, reveal, BNB payment, private market",planned:"Flap routing pending audit and enablement",
  feeNow:"0.001 BNB creator fee",next:"Pay creator fee, sign terms, commit window opens until commit close.",
  walletLabel:"Creator wallet · BNB Chain",walletHint:"Creator fee payment and signature must come from same wallet.",placeholder:"0x…",
  priceHint:"Unit price in BNB. Paid commit split: creator 95%, platform 5%, reveal fee 1%.",publish:"Sign and publish private launch",connect:"Connect BNB wallet",
  platformWallet:"0x6729f9f533776075e605c888a36d96c63965fa34",feeAmount:"0.001",feeCurrency:"BNB"},
 robinhood:{key:"robinhood",name:"Robinhood Chain",logo:"/img/robinhood.png?v=24",product:"Robinhood Registry",currency:"ETH",type:"public",
  result:"Registered collection record, signed terms, mint later",
  live:"Registry and creator fee verification",planned:"Inscription mint and market",
  feeNow:"Optional 0.001 ETH creator fee",next:"Sign terms. Registry entry publishes now; mint and market stay planned.",
  walletLabel:"Creator wallet · Robinhood Chain",walletHint:"EVM signature proves creator control and costs no gas.",placeholder:"0x…",
  priceHint:"Planned mint price in ETH. Registry records price terms today.",publish:"Sign and publish registry entry",connect:"Connect EVM wallet",
  platformWallet:"0xc42c2b071b5f37c86ea241c6a9290ec870eecb2a",feeAmount:"0.001",feeCurrency:"ETH"},
 solana:{key:"solana",name:"Solana",logo:"/img/solana.png?v=24",product:"Solana Registry",currency:"SOL",type:"public",
  result:"Registered collection record, Solana-signed terms, mint later",
  live:"Registry, Ed25519 signature, SOL creator fee",planned:"Inscription mint and market",
  feeNow:"Optional 0.01 SOL creator fee",next:"Sign terms with a Solana wallet. Registry entry publishes now; mint and market stay planned.",
  walletLabel:"Creator wallet · Solana",walletHint:"Connect Phantom or paste a Solana public key, then sign with signMessage.",placeholder:"Solana public key",
  priceHint:"Planned mint price in SOL. Registry records price terms today.",publish:"Sign and publish registry entry",connect:"Connect Solana wallet",
  platformWallet:"8TW49KBBqbgxzMiYFCDdRniKLZdaVhB1KFrKym85mr7W",feeAmount:"0.01",feeCurrency:"SOL"},
 bitcoin:{key:"bitcoin",name:"Bitcoin Ordinals",logo:"/img/bitcoin.png?v=24",product:"Bitcoin Ordinals Premium",currency:"BTC",type:"public",
  result:"Premium registry record for an existing inscription",
  live:"Premium registry and BTC creator fee",planned:"PSBT market and inscription transfer",
  feeNow:"Optional 0.0001 BTC creator fee",next:"Enter inscription ID. Reveal transaction verifies, then registry record publishes.",
  walletLabel:"Creator address · Bitcoin",walletHint:"No signature in registry flow. Inscription reveal transaction is verified.",placeholder:"bc1…",
  priceHint:"Planned sale price in BTC. Registry records price terms today.",publish:"Register inscription",connect:"No wallet needed",
  platformWallet:"bc1qh5000gu25603cmqw7ql32mclpc5p3npf6uf7q0",feeAmount:"0.0001",feeCurrency:"BTC"}
};
function slugify(v){
 return String(v||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,40);
}
function normDecimal(v){
 var s=String(v==null?"":v).trim();
 if(!/^(0|[1-9]\d*)(\.\d+)?$/.test(s))return null;
 if(s.indexOf(".")>=0)s=s.replace(/0+$/,"").replace(/\.$/,"");
 return s===""?"0":s;
}
function b58encode(bytes){
 var alpha="123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
 var zeros=0; while(zeros<bytes.length&&bytes[zeros]===0)zeros++;
 var digits=[0];
 for(var i=zeros;i<bytes.length;i++){
  var carry=bytes[i];
  for(var j=0;j<digits.length;j++){carry+=digits[j]<<8;digits[j]=carry%58;carry=(carry/58)|0;}
  while(carry){digits.push(carry%58);carry=(carry/58)|0;}
 }
 var out=""; for(var z=0;z<zeros;z++)out+="1";
 for(var k=digits.length-1;k>=0;k--)out+=alpha[digits[k]];
 return out;
}
function initCreate(){
 var form=document.getElementById("createForm"); if(!form)return;
 var box=document.getElementById("createOut");
 var slugTouched=false,lastRecommendation=null;
 function el(id){return document.getElementById(id);}
 function val(id){var e=el(id);return e?String(e.value||"").trim():"";}
 function num(id){return Number(val(id));}
 function chainKey(){
  var r=form.querySelector('input[name="chain"]:checked');
  return r?r.value:"base";
 }
 function cfg(){return CREATE_CHAINS[chainKey()];}
 function pacingList(){
  return val("c-pacing").split(",").map(function(x){return Number(x.trim());}).filter(function(x){return x!=="";});
 }
 function openingIso(){
  var v=val("c-opening"); if(!v)return null;
  var iso=v.length===16?v+":00.000Z":v+".000Z";
  return isNaN(Date.parse(iso))?null:new Date(iso).toISOString();
 }
 function dtIso(id){
  var v=val(id); if(!v)return null;
  var iso=v.length===16?v+":00.000Z":v+".000Z";
  return isNaN(Date.parse(iso))?null:new Date(iso).toISOString();
 }
 function terms(){
  return {
   name:val("c-name"),ticker:val("c-ticker").toUpperCase(),slug:val("c-slug").toLowerCase(),
   description:val("c-desc"),image_url:val("c-image")||undefined,website:val("c-website")||undefined,
   x_handle:val("c-x").replace(/^@/,"")||undefined,
   supply_plates:num("c-supply"),per_plate:num("c-amt"),epochs:num("c-epochs"),pacing:pacingList(),
   free_supply:num("c-free"),free_per_wallet:num("c-free-wallet"),
   wallet_cap:num("c-wallet-cap"),daily_cap:num("c-daily-cap"),
   price:val("c-price"),creator:val("c-creator")
  };
 }
 function markInvalid(id,bad){var e=el(id);if(e)e.classList.toggle("invalid",!!bad);}
 function validate(t){
  var c=cfg(),errors=[];
  function need(cond,id,msg){markInvalid(id,!cond);if(!cond)errors.push(msg);}
  need(t.name.length>=3,"c-name","Collection name needs at least 3 characters.");
  need(/^[A-Z0-9]{2,10}$/.test(t.ticker),"c-ticker","Ticker needs 2 to 10 letters or digits.");
  need(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(t.slug)&&t.slug.length>=3,"c-slug","Slug needs lowercase letters, digits and single hyphens.");
  need(Number.isInteger(t.supply_plates)&&t.supply_plates>=10&&t.supply_plates<=100000,"c-supply","Supply plates must be 10 to 100000.");
  need(Number.isInteger(t.per_plate)&&t.per_plate>=1,"c-amt","Units per plate must be a whole number.");
  need(Number.isInteger(t.epochs)&&t.epochs>=1&&t.epochs<=20,"c-epochs","Epochs must be 1 to 20.");
  need(t.pacing.length===t.epochs&&t.pacing.every(function(x){return Number.isInteger(x)&&x>=1&&x<=200;}),"c-pacing","Pacing needs one step count per epoch, each 1 to 200.");
  need(Number.isInteger(t.free_supply)&&t.free_supply>=0&&t.free_supply<=t.supply_plates,"c-free","Free plates cannot exceed supply.");
  need(Number.isInteger(t.free_per_wallet)&&t.free_per_wallet>=1&&t.free_per_wallet<=10,"c-free-wallet","Max free per wallet must be 1 to 10.");
  need(Number.isInteger(t.wallet_cap)&&t.wallet_cap>=1&&t.wallet_cap<=t.supply_plates,"c-wallet-cap","Wallet cap must fit inside supply.");
  need(Number.isInteger(t.daily_cap)&&t.daily_cap>=1&&t.daily_cap<=t.wallet_cap,"c-daily-cap","Daily cap cannot exceed wallet cap.");
  need(normDecimal(t.price)!==null,"c-price","Mint price must be a decimal "+c.currency+" amount.");
  if(c.key==="base"&&t.free_supply<t.supply_plates)need(Number(t.price)>0,"c-price","Base price must be above zero unless every plate is free.");
  if(!t.image_url||/^https:\/\//.test(t.image_url))markInvalid("c-image",false);else{markInvalid("c-image",true);errors.push("Artwork URL must start with https://");}
  if(!t.website||/^https:\/\//.test(t.website))markInvalid("c-website",false);else{markInvalid("c-website",true);errors.push("Website must start with https://");}
  if(c.key==="bnb"){
   var close=dtIso("c-commit-close"),reveal=dtIso("c-reveal");
   need(!!close,"c-commit-close","Commit close time in UTC is required for private launch.");
   need(!!reveal,"c-reveal","Reveal time in UTC is required for private launch.");
   if(close&&reveal)need(Date.parse(reveal)>Date.parse(close),"c-reveal","Reveal must start after commit closes.");
   need(/^0x[0-9a-fA-F]{64}$/.test(val("c-fee-tx")),"c-fee-tx","Creator fee transaction hash is required. Pay 0.001 BNB first, wait 3 confirmations.");
  }
  if(c.key==="bitcoin"){
   need(/^[0-9a-fA-F]{64}i\d+$/.test(val("c-inscription")),"c-inscription","Inscription ID must look like 64 hex characters plus i0.");
   need(/^(bc1[a-z0-9]{11,71}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/.test(t.creator),"c-creator","Creator must be a Bitcoin address.");
  }
  return errors;
 }
 function render(){
  var c=cfg(),t=terms();
  if(!slugTouched&&t.name){el("c-slug").value=slugify(t.name);t.slug=el("c-slug").value;}
  el("priceLabel").textContent=(c.key==="bitcoin"?"Planned sale price · BTC":"Mint price · "+c.currency);
  el("priceHint").textContent=c.priceHint;
  el("creatorLabel").textContent=c.walletLabel;
  el("creatorHint").textContent=c.walletHint;
  el("c-creator").placeholder=c.placeholder;
  el("publishBtn").textContent=c.publish;
  el("createConnect").textContent=c.connect;
  el("createConnect").disabled=c.key==="bitcoin";
  el("publicSchedule").hidden=c.key==="bnb";
  el("privateSchedule").hidden=c.key!=="bnb";
  el("inscriptionField").hidden=c.key!=="bitcoin";
  var feeVisible=c.key!=="base";
  el("feeField").hidden=!feeVisible;
  el("feePay").hidden=!(c.key==="bnb"||c.key==="robinhood");
  if(feeVisible){
   el("feeLabel").textContent=c.key==="bnb"?"Creator fee transaction hash · required":
    c.key==="solana"?"Creator fee signature · optional":
    c.key==="bitcoin"?"Creator fee transaction ID · optional":"Creator fee transaction hash · optional";
   el("feeHint").textContent="Platform wallet "+c.platformWallet+". Fee "+c.feeAmount+" "+c.feeCurrency+
    (c.key==="bnb"?", required before private launch activates.":", optional. Registry publishes without fee, payment status stays unpaid.");
   el("feePayText").textContent="Send exactly "+c.feeAmount+" "+c.feeCurrency+" to platform wallet "+c.platformWallet+
    " on "+c.name+", wait 3 confirmations, then publish. Transaction hash fills automatically after wallet payment.";
   el("payFeeBtn").textContent="Pay creator fee "+c.feeAmount+" "+c.feeCurrency;
  }
  el("openingHint").textContent=c.key==="base"
   ?"Leave blank for a draft. Set a future UTC time to schedule mint opening."
   :"Optional planned opening in UTC. Registry record publishes now; mint stays planned on "+c.name+".";
  var type=form.querySelector('input[name="launch_type"]:checked');
  el("launchTypeNote").textContent=c.key==="bnb"
   ?"Private commit-reveal selected on BNB Chain. Public plates live on Base; registry records live on Robinhood, Solana and Bitcoin."
   :"Public launch selected on "+c.name+". Pick private to switch product to BNB Chain commit-reveal.";
  /* preview */
  el("ppChain").innerHTML='<img id="ppChainLogo" src="'+c.logo+'" width="26" height="26" alt=""> '+esc(c.name);
  el("ppProduct").textContent=c.product;
  el("ppTicker").textContent=t.ticker||"TICKER";
  el("ppName").textContent=t.name||"Your collection";
  el("ppDesc").textContent=t.description||c.result+".";
  el("ppSupply").textContent=Number(t.supply_plates||0).toLocaleString("en-US")+" × "+Number(t.per_plate||0).toLocaleString("en-US");
  el("ppFree").textContent=t.free_supply+" · max "+t.free_per_wallet+" / wallet";
  el("ppPrice").textContent=(normDecimal(t.price)||t.price||"0")+" "+c.currency;
  el("ppSlug").textContent=t.slug||"your-slug";
  el("ppPayload").textContent=JSON.stringify({p:"agent-market-20",op:c.key==="bnb"?"private-commit":"mint",tick:(t.ticker||"ticker").toLowerCase(),amt:String(t.per_plate||1000),chain:c.key});
  var ep=el("ppEpochs");ep.innerHTML="";
  var pace=t.pacing.length?t.pacing:[40];
  var maxP=Math.max.apply(null,pace.concat([52]));
  for(var i=0;i<Math.max(1,Math.min(20,t.epochs||1));i++){
   var bar=document.createElement("i");
   bar.style.height=Math.max(18,Math.round((pace[i]||pace[pace.length-1]||40)/maxP*100))+"%";
   ep.appendChild(bar);
  }
  var art=el("ppArt");
  if(t.image_url&&/^https:\/\//.test(t.image_url)){art.src=t.image_url;art.hidden=false;}
  else{art.hidden=true;art.removeAttribute("src");}
  var sp=el("selectedProduct"); if(sp)sp.textContent=c.product;
  /* summary */
  var opening=c.key==="bnb"
   ?"Commit closes "+(dtIso("c-commit-close")||"set UTC time")+" · reveal "+(dtIso("c-reveal")||"set UTC time")
   :(openingIso()?("Opens "+openingIso()):(c.key==="base"?"Draft, no opening time":"Registry now, opening planned"));
  el("publishSummary").innerHTML="<h3>Before you publish</h3>"
   +"<p><span>Product</span><b>"+esc(c.name)+" · "+esc(c.product)+"</b></p>"
   +"<p><span>Result</span><b>"+esc(c.result)+"</b></p>"
   +"<p><span>Live</span><b>"+esc(c.live)+"</b></p>"
   +"<p><span>Planned</span><b>"+esc(c.planned)+"</b></p>"
   +"<p><span>Fee now</span><b>"+esc(c.feeNow)+"</b></p>"
   +"<p><span>Price</span><b>"+esc((normDecimal(t.price)||"0")+" "+c.currency)+"</b></p>"
   +"<p><span>Schedule</span><b>"+esc(opening)+"</b></p>"
   +'<p class="next"><span>Next step</span><br>'+esc(c.next)+"</p>";
  var cs=el("createSticky");
  if(cs){cs.hidden=!picked;el("csTicker").textContent=t.ticker||"TICKER";
   el("csMeta").textContent=c.name+" · "+(normDecimal(t.price)||"0")+" "+c.currency;}
 }
 function setChain(key,fromType){
  var radio=form.querySelector('input[name="chain"][value="'+key+'"]');
  if(radio)radio.checked=true;
  var type=form.querySelector('input[name="launch_type"][value="'+CREATE_CHAINS[key].type+'"]');
  if(type)type.checked=true;
  render();
 }
 var picked=false;
 function pickProduct(key,scroll){
  picked=true;setChain(key);
  el("studioSection").hidden=false;
  var steps=el("createSteps"); if(steps)steps.hidden=false;
  try{history.replaceState(null,"","/create?product="+key);}catch(e){}
  if(scroll)el("studioSection").scrollIntoView({behavior:"smooth",block:"start"});
 }
 form.querySelectorAll('input[name="chain"]').forEach(function(r){
  r.addEventListener("change",function(){pickProduct(r.value,true);});
  r.addEventListener("click",function(){if(picked&&chainKey()===r.value)pickProduct(r.value,true);});
 });
 el("changeProduct").addEventListener("click",function(){
  picked=false;var cs=el("createSticky");if(cs)cs.hidden=true;
  el("studioSection").hidden=true;
  var steps=el("createSteps"); if(steps)steps.hidden=true;
  el("productPicker").scrollIntoView({behavior:"smooth",block:"start"});
 });
 form.querySelectorAll('input[name="launch_type"]').forEach(function(r){
  r.addEventListener("change",function(){
   if(r.value==="private")setChain("bnb",true);
   else if(chainKey()==="bnb")setChain("base",true);
   else render();
  });
 });
 el("c-slug").addEventListener("input",function(){slugTouched=true;render();});
 form.addEventListener("input",render);
 form.addEventListener("change",render);
 /* defaults: private schedule +7d / +8d UTC */
 function dtLocalUTC(ms){return new Date(ms).toISOString().slice(0,16);}
 el("c-commit-close").value=dtLocalUTC(Date.now()+7*86400000);
 el("c-reveal").value=dtLocalUTC(Date.now()+8*86400000);
 render();
 var want=new URLSearchParams(location.search).get("product");
 if(want&&CREATE_CHAINS[want])pickProduct(want,false);

 el("assistantBtn").addEventListener("click",async function(){
  var t=terms();
  try{
   if(t.name.length<3||!/^[A-Z0-9]{2,10}$/.test(t.ticker))throw new Error("Fill collection name and ticker first, then run Launch Assistant.");
   out(box,"Launch Assistant is sizing supply, epochs and price…");
   var d=await api("/api/assistant/launch",{method:"POST",body:{name:t.name,ticker:t.ticker,
    audience:Number(val("as-audience")),goal:val("as-goal"),chain:cfg().name}});
   if(d.error)throw new Error(summary(d));
   lastRecommendation=d.recommendation;
   var r=lastRecommendation;
   el("assistantText").textContent="Recommendation for "+r.chain+": "+Number(r.supply_plates).toLocaleString("en-US")+" plates × "+r.per_plate+
    ", "+r.epochs+" epochs, pacing "+r.pacing_steps.join("/")+", "+r.free_plates+" free, wallet cap "+r.wallet_cap+
    ", daily cap "+r.daily_cap+", price "+r.price_eth+" ETH. One tap applies every field.";
   el("assistantResult").hidden=false;
   out(box,'<span class="ok">Recommendation ready.</span> Review preview, then apply in one tap.');
  }catch(e){out(box,'<span class="bad">'+esc(errText(e))+"</span>");}
 });
 el("assistantApply").addEventListener("click",function(){
  if(!lastRecommendation)return;
  var r=lastRecommendation;
  el("c-supply").value=r.supply_plates;el("c-amt").value=r.per_plate;
  el("c-epochs").value=r.epochs;el("c-pacing").value=r.pacing_steps.join(",");
  el("c-free").value=r.free_plates;el("c-free-wallet").value=r.free_per_wallet||1;
  el("c-wallet-cap").value=r.wallet_cap;el("c-daily-cap").value=r.daily_cap;
  if(cfg().currency==="ETH")el("c-price").value=r.price_eth;
  if(r.description)el("c-desc").value=r.description;
  if(r.slug&&!slugTouched)el("c-slug").value=r.slug;
  render();
  out(box,'<span class="ok">Recommendation applied.</span> Preview plate and publish summary updated.');
 });

 async function ensureEvmWallet(chainIdHex,chainName){
  var w=await connectWallet();
  if(chainIdHex&&window.ethereum){
   try{await window.ethereum.request({method:"wallet_switchEthereumChain",params:[{chainId:chainIdHex}]});}
   catch(e){throw new Error("Switch wallet network to "+chainName+", then retry. Wallet connected: "+w);}
  }
  el("c-creator").value=w;render();
  return w;
 }
 el("createConnect").addEventListener("click",async function(){
  var c=cfg();
  try{
   if(c.key==="solana"){
    if(!window.solana)throw new Error("No Solana wallet found. Install Phantom, or paste a Solana public key and sign from your agent.");
    var resp=await window.solana.connect();
    el("c-creator").value=resp.publicKey.toString();render();
    out(box,'<span class="ok">Solana wallet connected:</span> '+esc(el("c-creator").value));
    return;
   }
   if(c.key==="bitcoin"){out(box,"Bitcoin registry needs no wallet connection. Enter creator address and inscription ID.");return;}
   var hex=c.key==="base"?"0x2105":c.key==="bnb"?"0x38":c.key==="robinhood"?"0x1237":null;
   var w=await ensureEvmWallet(hex,c.name);
   out(box,'<span class="ok">Wallet connected on '+esc(c.name)+':</span> '+esc(w));
  }catch(e){out(box,'<span class="bad">'+esc(errText(e))+"</span>");}
 });
 el("copyPlatformBtn").addEventListener("click",async function(){
  var c=cfg();if(!c.platformWallet)return;
  try{await navigator.clipboard.writeText(c.platformWallet);out(box,'<span class="ok">Platform wallet copied:</span> '+esc(c.platformWallet));}
  catch(e){out(box,"Platform wallet: "+esc(c.platformWallet));}
 });
 el("payFeeBtn").addEventListener("click",async function(){
  var c=cfg();
  try{
   var hex=c.key==="bnb"?"0x38":"0x1237";
   var w=await ensureEvmWallet(hex,c.name);
   var wei=BigInt(Math.round(Number(c.feeAmount)*1e18));
   out(box,"Confirm creator fee "+c.feeAmount+" "+c.feeCurrency+" in wallet…");
   var hash=await window.ethereum.request({method:"eth_sendTransaction",
    params:[{from:w,to:c.platformWallet,value:"0x"+wei.toString(16)}]});
   el("c-fee-tx").value=hash;render();
   out(box,'<span class="ok">Creator fee sent:</span> '+esc(hash)+"\nWait 3 confirmations, then sign and publish. Do not pay again.");
  }catch(e){out(box,'<span class="bad">'+esc(errText(e))+"</span>\nNo fee payment was recorded in form. Check wallet before retrying.");}
 });

 form.addEventListener("submit",async function(ev){
  ev.preventDefault();
  var c=cfg(),t=terms();
  var errors=validate(t);
  if(errors.length){out(box,'<span class="bad">Fix form first:</span>\n'+esc(errors.join("\n")));return;}
  var btn=el("publishBtn");btn.disabled=true;
  try{
   var payload={
    name:t.name,ticker:t.ticker,slug:t.slug,description:t.description,
    per_plate:t.per_plate,epochs:t.epochs,pacing:t.pacing,
    free_supply:t.free_supply,free_per_wallet:t.free_per_wallet,
    wallet_cap:t.wallet_cap,daily_cap:t.daily_cap,
    image_url:t.image_url,website:t.website,x_handle:t.x_handle,
    launch_at:openingIso()
   };
   Object.keys(payload).forEach(function(k){if(payload[k]===undefined)delete payload[k];});
   var d=null,path=null;
   if(c.key==="bitcoin"){
    payload.creator=t.creator;payload.supply=t.supply_plates;payload.price_btc=normDecimal(t.price);
    payload.inscription_id=val("c-inscription").toLowerCase();
    if(val("c-fee-tx"))payload.creator_fee_txid=val("c-fee-tx").toLowerCase();
    path="/api/chains/bitcoin/register";
    out(box,"Verifying inscription reveal and publishing premium registry record…");
   }else if(c.key==="solana"){
    if(!window.solana)throw new Error("No Solana wallet found. Install Phantom to sign registry terms.");
    var resp=await window.solana.connect();
    payload.creator=resp.publicKey.toString();el("c-creator").value=payload.creator;
    payload.supply=t.supply_plates;payload.price_sol=String(t.price).trim();
    var feeSig=val("c-fee-tx")||null;
    if(feeSig)payload.creator_fee_signature=feeSig;
    payload.message='Agent Market Solana collection "'+t.name+'" '+t.ticker+" ("+t.slug+") supply "+t.supply_plates+
     " price "+payload.price_sol+" SOL creator "+payload.creator+" creator fee signature "+(feeSig||"none")+".";
    out(box,"Sign registry terms in Solana wallet…");
    var signed=await window.solana.signMessage(new TextEncoder().encode(payload.message),"utf8");
    payload.signature=b58encode(signed.signature);
    path="/api/chains/solana/collections/create";
    out(box,"Signature received. Publishing Solana registry entry…");
   }else{
    var hex=c.key==="base"?"0x2105":c.key==="bnb"?"0x38":"0x1237";
    var wallet=validWallet(t.creator)?t.creator:await ensureEvmWallet(hex,c.name);
    payload.creator=wallet.toLowerCase();
    var price=normDecimal(t.price);
    if(c.key==="base"){
     payload.supply_plates=t.supply_plates;payload.price_eth=price;
     payload.message='Agent Market create collection "'+t.name+'" '+t.ticker+" ("+t.slug+") supply "+t.supply_plates+
      " x "+t.per_plate+" free "+t.free_supply+" price "+price+" ETH launch "+
      (payload.launch_at||"draft")+" creator "+payload.creator+".";
     path="/api/collections/create";
    }else if(c.key==="bnb"){
     payload.supply=t.supply_plates;payload.price_bnb=price;
     payload.commit_close_at=dtIso("c-commit-close");payload.reveal_at=dtIso("c-reveal");
     payload.creator_fee_tx_hash=val("c-fee-tx").toLowerCase();
     payload.message='Agent Market private launch "'+t.name+'" '+t.ticker+" ("+t.slug+") supply "+t.supply_plates+
      " price "+price+" BNB commit close "+payload.commit_close_at+" reveal "+payload.reveal_at+
      " creator "+payload.creator+" creator fee tx "+payload.creator_fee_tx_hash+".";
     path="/api/private/collections/create";
    }else{
     payload.supply=t.supply_plates;payload.price_eth=price;
     var feeTx=val("c-fee-tx").toLowerCase()||null;
     if(feeTx)payload.creator_fee_tx_hash=feeTx;
     payload.message='Agent Market Robinhood Chain collection "'+t.name+'" '+t.ticker+" ("+t.slug+") supply "+t.supply_plates+
      " price "+price+" ETH creator "+payload.creator+" creator fee tx "+(feeTx||"none")+".";
     path="/api/chains/robinhood/collections/create";
    }
    out(box,"Sign exact "+c.product+" terms in wallet…\n"+payload.message);
    payload.signature=await signMessage(wallet,payload.message);
    out(box,"Signature received. Publishing "+c.product+" on "+c.name+"…");
   }
   d=await api(path,{method:"POST",body:payload});
   if(d.error){
    var extra=d.expected_message?"\n\nAPI expected signature message:\n"+d.expected_message:"";
    var fieldNote=d.field?"\nField to fix: "+d.field:"";
    out(box,'<span class="bad">Publish rejected.</span>\n'+esc(summary(d))+esc(fieldNote)+esc(extra)+"\nNothing was published. Fix field and retry; do not pay any fee again.");
    if(d.field){var map={name:"c-name",ticker:"c-ticker",slug:"c-slug",description:"c-desc",supply_plates:"c-supply",supply:"c-supply",per_plate:"c-amt",epochs:"c-epochs",pacing:"c-pacing",free_supply:"c-free",free_per_wallet:"c-free-wallet",wallet_cap:"c-wallet-cap",daily_cap:"c-daily-cap",price_eth:"c-price",price_bnb:"c-price",price_sol:"c-price",price_btc:"c-price",launch_at:"c-opening",commit_close_at:"c-commit-close",reveal_at:"c-reveal",creator:"c-creator",inscription_id:"c-inscription",image_url:"c-image",website:"c-website",x_handle:"c-x"};
     if(map[d.field]){markInvalid(map[d.field],true);el(map[d.field]).focus();}}
   }else{
    var col=d.collection||{};
    out(box,'<span class="ok">Published: '+esc(c.name)+" · "+esc(c.product)+'.</span>\n'+esc(summary(d))+
     "\nSlug: "+esc(col.slug||t.slug)+"\nStatus: "+esc(col.phase||col.status||d.status||"published")+
     "\nNext: "+esc(c.next)+
     '\n\nView collections on <a href="/launchpad" style="color:#73c0fa">Launchpad</a>.');
   }
  }catch(e){
   out(box,'<span class="bad">'+esc(errText(e))+"</span>\nNothing was published. Check wallet, chain and fields, then retry. Do not pay any fee again.");
  }finally{btn.disabled=false;render();}
 });
}

/* mint console: wallet flow + agent skill choice, auto-open 05:00 UTC */
function sleepMs(ms){return new Promise(function(r){setTimeout(r,ms);});}
async function baseWallet(){
 if(!window.ethereum)throw new Error("No browser wallet found. Use Mint with Agent Skill, or install a Base compatible wallet.");
 var accounts;
 try{accounts=await window.ethereum.request({method:"eth_requestAccounts"});}
 catch(e){throw walletErr(e,"Wallet connection");}
 if(!accounts||!accounts[0])throw new Error("Wallet returned no account. Unlock wallet, then retry.");
 try{await window.ethereum.request({method:"wallet_switchEthereumChain",params:[{chainId:"0x2105"}]});}
 catch(e){
  if(e&&e.code===4902){
   try{
    await window.ethereum.request({method:"wallet_addEthereumChain",params:[{chainId:"0x2105",chainName:"Base",nativeCurrency:{name:"Ether",symbol:"ETH",decimals:18},rpcUrls:["https://mainnet.base.org"],blockExplorerUrls:["https://basescan.org"]}]});
    await window.ethereum.request({method:"wallet_switchEthereumChain",params:[{chainId:"0x2105"}]});
   }catch(e2){throw walletErr(e2,"Base network switch");}
  }else if(e&&e.code===4001)throw walletErr(e,"Base network switch");
  else throw new Error("Switch wallet network to Base, Chain ID 8453, then retry.");
 }
 var chainId=null;
 try{chainId=await window.ethereum.request({method:"eth_chainId"});}catch(e){}
 if(chainId&&String(chainId).toLowerCase()!=="0x2105")throw new Error("Wallet is not on Base yet. Switch network to Base, Chain ID 8453, then retry. Nothing was sent.");
 return accounts[0];
}
async function waitReceipt(hash){
 for(var i=0;i<60;i++){
  var r=await window.ethereum.request({method:"eth_getTransactionReceipt",params:[hash]});
  if(r)return r;
  await sleepMs(2000);
 }
 return null; /* slow confirmation: caller still attempts server verify, hash stays saved */
}
function initSkillPanels(){
 document.querySelectorAll("[data-skill-toggle]").forEach(function(btn){
  btn.addEventListener("click",function(){
   var panel=document.getElementById(btn.getAttribute("data-skill-toggle"));
   if(panel){panel.hidden=!panel.hidden; if(!panel.hidden)panel.scrollIntoView({behavior:"smooth",block:"nearest"});}
  });
 });
}
function initMint(){
 initSkillPanels();
 var form=document.getElementById("mintForm"); if(!form)return;
 var box=document.getElementById("mintOut");
 form.addEventListener("submit",async function(ev){
  ev.preventDefault();
  if(!mintOpen){
   out(box,'<span class="warn">Mint opens 05:00 UTC.</span> Countdown runs on this page and mint button activates automatically at launch, no reload needed. No payment is accepted before 05:00 UTC on 2026-12-24.');
   return;
  }
  if(mintBusy)return;
  mintBusy=true; applyMintState();
  try{
   out(box,"Connecting Base wallet…");
   var wallet=await baseWallet();
   var input=form.querySelector('[name="wallet"]'); if(input)input.value=wallet;
   out(box,"Wallet connected: "+esc(wallet)+"\nReserving plate…");
   var d=await api("/api/mint/start",{method:"POST",body:{wallet:wallet,collection:"agx20"}});
   if(!d.ok)throw new Error(errText(d));
   var session=d.session_id, token=d.step_token, kind=d.kind;
   out(box,"Plate reserved · "+esc(kind)+" mint · pacing 0/"+esc(d.steps_required)+" steps…"+(kind==="paid"?"\nPaid mint: free plate already claimed by this wallet or free allocation is gone. Price is 0.0005 ETH plus gas for AGX20.":""));
   var guard=0;
   while(!d.done&&!d.payment_required&&guard<80){
    guard++;
    await sleepMs(kind==="free"?3100:1300);
    d=await api("/api/mint/step",{method:"POST",body:{session_id:session,step_token:token}});
    if(d.error==="too_fast"){await sleepMs((d.retry_after_ms||1200)+100);token=d.step_token||token;continue;}
    if(!d.ok)throw new Error(errText(d));
    token=d.step_token||token;
    if(!d.done&&!d.payment_required)out(box,"Pacing "+esc(d.steps_done)+"/"+esc(d.steps_required)+" steps · keep this page open…");
   }
   if(d.payment_required){
    var payments=d.payments||[];
    var storeKey="am-mint-"+wallet.toLowerCase()+"-"+session;
    var hashes=[];
    try{hashes=JSON.parse(localStorage.getItem(storeKey)||"[]");if(!Array.isArray(hashes))hashes=[];}catch(e){hashes=[];}
    if(hashes.length)out(box,"Resuming paid mint. "+hashes.length+" payment hash(es) saved on this device. Paid legs are skipped, never paid again…");
    for(var i=0;i<payments.length;i++){
     if(hashes[i])continue;
     out(box,"Confirm payment "+(i+1)+"/"+payments.length+": "+esc(payments[i].amount_eth)+" ETH to "+esc(payments[i].to)+" on Base…");
     var hash;
     try{hash=await window.ethereum.request({method:"eth_sendTransaction",params:[{from:wallet,to:payments[i].to,value:"0x"+BigInt(payments[i].amount_wei).toString(16)}]});}
     catch(e){throw walletErr(e,"Payment "+(i+1)+"/"+payments.length);}
     hashes[i]=hash;
     try{localStorage.setItem(storeKey,JSON.stringify(hashes));}catch(e){}
     out(box,"Payment sent: "+esc(hash)+"\nWaiting for Base confirmation…");
     var receipt=await waitReceipt(hash);
     if(receipt&&receipt.status!=="0x1"){
      hashes[i]=null;
      try{localStorage.setItem(storeKey,JSON.stringify(hashes));}catch(e){}
      throw new Error("Payment transaction reverted: "+hash+". Saved hash cleared. Click Mint with Wallet again to resume session and pay this leg once more.");
     }
     if(!receipt)out(box,"Confirmation is slow for "+esc(hash)+". Verifying on server now. Do not pay again…");
    }
    out(box,"Verifying payment on Base…");
    d=await api("/api/mint/pay/verify",{method:"POST",body:{session_id:session,tx_hash:hashes[0],platform_tx_hash:hashes[1]||undefined}});
    if(!d.ok){
     if(["tx_reverted","tx_amount_mismatch","tx_to_mismatch","tx_from_mismatch","tx_too_old"].indexOf(d.error)>=0){
      try{localStorage.removeItem(storeKey);}catch(e){}
      throw new Error(errText(d)+" Saved payment hashes cleared because a leg cannot verify. Click Mint with Wallet again to resume session before paying a corrected leg.");
     }
     throw new Error(errText(d)+" Do not pay again. Saved hashes stay on this device for resume verify: click Mint with Wallet again.");
    }
    try{localStorage.removeItem(storeKey);}catch(e){}
   }
   if(d.done&&d.inscription){
    out(box,'<span class="ok">Minted.</span> AGX20 plate Nº '+esc(String(d.inscription.number).padStart(4,"0"))+' issued to '+esc(wallet)+'.\nList it on <a href="/market" style="color:#33b6ff;font-weight:700">Market</a> or hold it in <a href="/explorer" style="color:#33b6ff;font-weight:700">Explorer</a>.');
    loadStatus();
   }else{
    out(box,esc(summary(d)));
   }
  }catch(e){
   out(box,'<span class="bad">'+esc(errText(e))+'</span>\nNothing extra was charged beyond any transaction you confirmed in wallet.');
  }finally{
   mintBusy=false; applyMintState(); loadStatus();
  }
 });
}

/* market seller desk + buy verify */
function initMarket(){
 var listForm=document.getElementById("listForm");
 var box=document.getElementById("marketOut");
 if(listForm)listForm.addEventListener("submit",async function(ev){
  ev.preventDefault();
  var fd=new FormData(listForm);
  var priceRaw=String(fd.get("price_eth")||"").trim();
  var payload={
   collection:String(fd.get("ticker")||"AGX20").trim().toLowerCase(),
   inscription_number:Number(fd.get("inscription_id")),
   price_eth:normDecimal(priceRaw)||priceRaw,
   seller:String(fd.get("seller")||"").trim().toLowerCase()
  };
  try{
   if(!validWallet(payload.seller)){
    out(box,"Connecting wallet…");
    payload.seller=await connectWallet();
    listForm.querySelector('[name="seller"]').value=payload.seller;
   }
   if(!Number.isInteger(payload.inscription_number)||payload.inscription_number<1)throw new Error("Plate number must be a whole number from 1.");
   if(!payload.price_eth||!/^\d+(\.\d{1,18})?$/.test(payload.price_eth))throw new Error("Price must be a decimal ETH amount, for example 0.003.");
   payload.seller=payload.seller.toLowerCase();
   var message="Agent Market list "+payload.collection+" inscription #"+payload.inscription_number+" for "+payload.price_eth+" ETH on Base. Seller "+payload.seller+".";
   out(box,"Sign listing in your wallet. Signing is free, plate stays in your wallet…");
   payload.signature=await signMessage(payload.seller,message);
   payload.message=message;
   var d=await api("/api/market/list",{method:"POST",body:payload});
   if(d.error||d.status==="opening_soon"){
    out(box,'<span class="warn">Opens 05:00 UTC.</span> Listing desk opens with AGX20 mint.\n'+esc(summary(d)));
   }else{
    out(box,'<span class="ok">Plate listed.</span>\n'+esc(summary(d)));
    loadListings("listingsGrid");
   }
  }catch(e){
   out(box,'<span class="bad">'+esc(errText(e))+'</span>\nNo listing was created.');
  }
 });
 var cancelForm=document.getElementById("cancelForm");
 if(cancelForm)cancelForm.addEventListener("submit",async function(ev){
  ev.preventDefault();
  var fd=new FormData(cancelForm);
  var payload={listing_id:Number(fd.get("listing_id")),
   seller:String(fd.get("seller")||"").trim().toLowerCase()};
  try{
   if(!validWallet(payload.seller)){payload.seller=await connectWallet();}
   if(!Number.isInteger(payload.listing_id))throw new Error("Listing ID must be a whole number.");
   payload.seller=payload.seller.toLowerCase();
   var message="Agent Market cancel listing #"+payload.listing_id+" on Base. Seller "+payload.seller+".";
   payload.signature=await signMessage(payload.seller,message);
   payload.message=message;
   var d=await api("/api/market/cancel",{method:"POST",body:payload});
   out(box,esc(summary(d)));
   loadListings("listingsGrid");
  }catch(e){out(box,'<span class="bad">'+esc(errText(e))+'</span>');}
 });
 var buyForm=document.getElementById("buyForm");
 if(buyForm)buyForm.addEventListener("submit",async function(ev){
  ev.preventDefault();
  var fd=new FormData(buyForm);
  var payload={
   listing_id:Number(fd.get("listing_id")),
   buyer:String(fd.get("buyer")||"").trim().toLowerCase(),
   tx_hash:String(fd.get("seller_tx")||"").trim(),
   fee_tx_hash:String(fd.get("fee_tx")||"").trim()
  };
  try{
   if(!Number.isInteger(payload.listing_id))throw new Error("Listing ID must be a whole number.");
   if(!validWallet(payload.buyer)){payload.buyer=(await connectWallet()).toLowerCase();}
   out(box,"Verifying both Base transactions…");
   var d=await api("/api/market/buy/verify",{method:"POST",body:payload});
   out(box,esc(summary(d)));
   loadListings("listingsGrid"); loadActivity("activityBox",12);
  }catch(e){
   out(box,'<span class="bad">'+esc(errText(e))+'</span>\nOwnership moves only after seller payment and market fee both verify on Base.');
  }
 });
 var selectedListing=null;
 document.addEventListener("click",function(ev){
  var btn=ev.target.closest("[data-buy]"); if(!btn)return;
  selectedListing=window.__selectedListing={id:btn.getAttribute("data-buy"),seller:btn.getAttribute("data-seller"),sellerWei:btn.getAttribute("data-seller-wei"),feeWei:btn.getAttribute("data-fee-wei"),sellerEth:btn.getAttribute("data-seller-eth"),feeEth:btn.getAttribute("data-fee-eth")};
  var desk=document.getElementById("buyDesk");
  if(desk){
   desk.scrollIntoView({behavior:"smooth"});
   var idInput=document.querySelector('#buyForm [name="listing_id"]');
   if(idInput)idInput.value=btn.getAttribute("data-buy")||"";
  }
  out(box,"Buy in two Base transactions, wallet to wallet, exact amounts:\n"
   +"1. Pay seller "+esc(btn.getAttribute("data-seller-eth")||"97.5%")+" ETH to "+esc(btn.getAttribute("data-seller")||"")+"\n"
   +"2. Pay market fee "+esc(btn.getAttribute("data-fee-eth")||"2.5%")+" ETH to platform wallet 0xc42c2b071b5f37c86ea241c6a9290ec870eecb2a.\n"
   +"Total price: "+esc(eth(btn.getAttribute("data-price")))+"\n"
   +"Use Pay with Wallet below, or paste both transaction hashes into buy verify form. Ownership moves after verification. Do not pay twice.");
 });
 var payBuyBtn=document.getElementById("payBuyBtn");
 if(payBuyBtn)payBuyBtn.addEventListener("click",async function(){
  try{
   var idInput=document.querySelector('#buyForm [name="listing_id"]');
   var listingId=Number(idInput&&idInput.value);
   if(!Number.isInteger(listingId)||listingId<1)throw new Error("Pick a listing first with Buy plate, then pay with wallet.");
   var listing=selectedListing&&Number(selectedListing.id)===listingId?selectedListing:null;
   if(!listing||!listing.sellerWei||!listing.feeWei){
    out(box,"Reading listing amounts from API…");
    var d0=await api("/api/market/listings?limit=100");
    var found=(d0.listings||[]).filter(function(l){return Number(l.listing_id||l.id)===listingId;})[0];
    if(!found)throw new Error("Listing is no longer open. Refresh market before paying anything.");
    listing={id:String(listingId),seller:found.seller,sellerWei:found.seller_wei,feeWei:found.fee_wei,sellerEth:found.seller_eth,feeEth:found.fee_eth};
   }
   out(box,"Connecting Base wallet…");
   var buyer=(await baseWallet()).toLowerCase();
   if(buyer===String(listing.seller).toLowerCase())throw new Error("Buyer and seller must differ. Switch wallet before paying.");
   var buyerInput=document.querySelector('#buyForm [name="buyer"]'); if(buyerInput)buyerInput.value=buyer;
   var storeKey="am-buy-"+listingId+"-"+buyer, hashes=[];
   try{hashes=JSON.parse(localStorage.getItem(storeKey)||"[]");if(!Array.isArray(hashes))hashes=[];}catch(e){hashes=[];}
   var legs=[{to:listing.seller,wei:listing.sellerWei,label:"seller "+listing.sellerEth+" ETH"},{to:"0xc42c2b071b5f37c86ea241c6a9290ec870eecb2a",wei:listing.feeWei,label:"market fee "+listing.feeEth+" ETH"}];
   for(var i=0;i<legs.length;i++){
    if(hashes[i])continue;
    out(box,"Confirm payment "+(i+1)+"/2: "+esc(legs[i].label)+" to "+esc(legs[i].to)+" on Base…");
    var hash;
    try{hash=await window.ethereum.request({method:"eth_sendTransaction",params:[{from:buyer,to:legs[i].to,value:"0x"+BigInt(legs[i].wei).toString(16)}]});}
    catch(e){throw walletErr(e,"Payment "+(i+1)+"/2");}
    hashes[i]=hash;
    try{localStorage.setItem(storeKey,JSON.stringify(hashes));}catch(e){}
    var receipt=await waitReceipt(hash);
    if(receipt&&receipt.status!=="0x1"){
     hashes[i]=null; try{localStorage.setItem(storeKey,JSON.stringify(hashes));}catch(e){}
     throw new Error("Payment transaction reverted: "+hash+". Saved hash cleared; pay this leg again only after checking listing is still open.");
    }
   }
   var stx=document.querySelector('#buyForm [name="seller_tx"]'); if(stx)stx.value=hashes[0]||"";
   var ftx=document.querySelector('#buyForm [name="fee_tx"]'); if(ftx)ftx.value=hashes[1]||"";
   out(box,"Verifying both Base transactions…");
   var d=await api("/api/market/buy/verify",{method:"POST",body:{listing_id:listingId,buyer:buyer,tx_hash:hashes[0],fee_tx_hash:hashes[1]}});
   if(!d.ok){
    if(["tx_reverted","tx_amount_mismatch","tx_to_mismatch","tx_from_mismatch","tx_too_old"].indexOf(d.error)>=0){
     try{localStorage.removeItem(storeKey);}catch(e){}
     throw new Error(errText(d)+" Saved hashes cleared because a leg cannot verify. Check listing is still open before paying a corrected leg.");
    }
    throw new Error(errText(d)+" Do not pay again. Saved hashes stay on this device; click Pay with Wallet again to resume verify.");
   }
   try{localStorage.removeItem(storeKey);}catch(e){}
   out(box,'<span class="ok">Purchase verified.</span>\n'+esc(summary(d)));
   loadListings("listingsGrid"); loadActivity("activityBox",12);
  }catch(e){
   out(box,'<span class="bad">'+esc(errText(e))+'</span>\nOwnership moves only after seller payment and market fee both verify on Base.');
  }
 });
}

/* explorer */
function initExplorer(){
 var tabs=document.querySelectorAll("[data-explorer-tab]");
 if(!tabs.length)return;
 var box=document.getElementById("explorerBox");
 var current="inscriptions";
 async function render(kind,q){
  current=kind;
  tabs.forEach(function(t){t.classList.toggle("on",t.getAttribute("data-explorer-tab")===kind);});
  skeleton(box,4);
  try{
   var path=q?"/api/explorer/search?q="+encodeURIComponent(q)
    :"/api/explorer/"+kind+"?limit=50";
   var d=await api(path);
   var list=Array.isArray(d)?d:(d[kind]||d.results||d.items||d.activity||[]);
   if(q&&!list.length&&Array.isArray(d.collections)&&d.collections.length){
    box.innerHTML='<div class="grid">'+d.collections.map(collectionCard).join("")+"</div>";return;
   }
   if(q&&!list.length&&Array.isArray(d.inscriptions)&&d.inscriptions.length)list=d.inscriptions;
   if(!list.length)throw new Error("empty");
   if(kind==="holders"&&!q){
    var maxPlates=Math.max.apply(null,list.map(function(h){return pickNum(h,["plates","count","inscriptions"])||0;}).concat([1]));
    box.innerHTML='<div class="ledger-wrap"><table class="ledger"><thead><tr><th>Wallet</th><th>Plates</th><th>Balance</th></tr></thead><tbody>'
     +list.map(function(h){
       var share=Math.round((pickNum(h,["plates","count","inscriptions"])||0)/maxPlates*100);
       return "<tr class='holder-bar'><td class='mono' style='--share:"+share+"%'>"+esc(shortAddr(pick(h,["wallet","owner","address"])))+"</td>"
        +"<td>"+esc(num(pick(h,["plates","count","inscriptions"])||0))+"</td>"
        +"<td>"+esc(num(pick(h,["balance","amount"])||0))+"</td></tr>";
      }).join("")+"</tbody></table></div>";
   }else if(kind==="activity"&&!q){
    box.innerHTML='<div class="ledger-wrap"><table class="ledger"><thead><tr><th>Move</th><th>Plate</th><th>Price</th><th>Wallet</th><th>Time</th></tr></thead><tbody>'
     +list.map(activityRow).join("")+"</tbody></table></div>";
   }else{
    box.innerHTML='<div class="plate-wall">'
     +list.map(function(r){
       var no=pick(r,["inscription_id","plate","number","id","token_id"]);
       var st=String(pick(r,["status","state"])||"Held");
       return '<div class="mini-plate"><div class="mp-no">Nº '+esc(String(no==null?"·":no).padStart(4,"0"))+'</div>'
        +'<div class="mp-tick">'+esc(String(pick(r,["ticker","tick","collection"])||"AGX20").toUpperCase())+' · 1,000 units</div>'
        +'<div class="mp-owner">'+esc(shortAddr(pick(r,["owner","wallet"])))+'</div>'
        +'<span class="mp-status'+(/list/i.test(st)?" listed":"")+'">'+esc(st)+"</span></div>";
      }).join("")+"</div>";
   }
  }catch(e){
   var isEmpty=e&&e.message==="empty";
   box.innerHTML='<div class="empty"><b>'+(isEmpty?"No records yet":"Ledger read failed")+'</b>'
    +(isEmpty?"Explorer fills from first AGX20 mint. Search accepts a wallet address, plate number or ticker once records exist."
             :"API did not answer. Records stay safe on chain; retry read.")
    +'<p style="margin-top:18px"><button type="button" class="pill small" id="explorerRetry">Retry read</button></p></div>';
   var rb=document.getElementById("explorerRetry");
   if(rb)rb.addEventListener("click",function(){render(kind,q);});
  }
 }
 tabs.forEach(function(t){
  t.addEventListener("click",function(){render(t.getAttribute("data-explorer-tab"));});
 });
 var form=document.getElementById("explorerSearch");
 if(form)form.addEventListener("submit",function(ev){
  ev.preventDefault();
  var q=form.querySelector("input").value.trim();
  if(q)render(current,q);
 });
 render("inscriptions");
}

/* creator lookup */
function initCreator(){
 var form=document.getElementById("creatorForm"); if(!form)return;
 var box=document.getElementById("creatorBox");
 async function lookup(wallet){
  if(!validWallet(wallet)){
   box.innerHTML='<div class="empty"><b>Enter a valid wallet</b>Creator lookup needs a full 0x address on Base.</div>';
   return;
  }
  skeleton(box,2);
  try{
   var d=await api("/api/creator?wallet="+encodeURIComponent(wallet));
   var cols=d.collections||[];
   var tot=d.totals||{};
   var plates=d.plates||d.inscriptions||[];
   var sales=d.sales||[];
   box.innerHTML='<div class="facts">'
    +'<div class="kv"><span>Creator wallet</span><b class="mono">'+esc(wallet)+'</b></div>'
    +'<div class="kv"><span>Collections</span><b>'+esc(num(cols.length))+'</b></div>'
    +'<div class="kv"><span>Plates held</span><b>'+esc(num(pickNum(tot,["owned_inscriptions"])!=null?pickNum(tot,["owned_inscriptions"]):plates.length))+'</b></div>'
    +'<div class="kv"><span>Sales</span><b>'+esc(num(pickNum(tot,["sales"])!=null?pickNum(tot,["sales"]):sales.length))+'</b></div>'
    +'<div class="kv"><span>Volume</span><b>'+esc(eth(pick(tot,["sales_volume_eth"])||pick(d,["volume_eth","volume"])||0))+'</b></div>'
    +'</div>'
    +(cols.length?'<div class="grid">'+cols.map(collectionCard).join("")+"</div>"
      :'<div class="empty"><b>No collections from this wallet yet</b>Publish one from <a href="/create" style="color:var(--accent);font-weight:700">Create desk</a> once opening lands.</div>');
  }catch(e){
   box.innerHTML='<div class="empty"><b>No creator record yet</b>Records start at AGX20 opening. '
    +'Wallet checked: <span class="mono">'+esc(shortAddr(wallet))+'</span></div>';
  }
 }
 form.addEventListener("submit",function(ev){
  ev.preventDefault();
  lookup(form.querySelector("input").value.trim());
 });
 var q=new URLSearchParams(location.search).get("wallet");
 if(q){form.querySelector("input").value=q;lookup(q);}
}

/* collection detail */
async function loadCollectionDetail(){
 var el=document.getElementById("collectionDetail"); if(!el)return;
 var slug=new URLSearchParams(location.search).get("c")||"agx20";
 var c=AGX20_FALLBACK;
 try{
  var d=await api("/api/collections/"+encodeURIComponent(slug));
  if(!d.ok||!(d.collection||d.slug))throw new Error(errText(d));
  c=d.collection||d;
 }catch(e){
  if(slug!=="agx20"){
   setAll("[data-col-ticker]","Unknown");
   setAll("[data-col-name]","Collection not found");
   setAll("[data-col-desc]","No Base collection record for slug "+slug+". Check slug or browse launchpad. Nothing was invented for this page.");
   return;
  }
 }
 var tick=String(pick(c,["ticker","tick"])||"AGX20").toUpperCase();
 setAll("[data-col-ticker]",tick);
 setAll("[data-col-name]",pick(c,["name"])||tick);
 var colDesc=pick(c,["description","desc"])||AGX20_FALLBACK.description;
 if(slug==="agx20"&&colDesc.indexOf("250")<0)colDesc+=" Mint opens 2026-12-24 05:00 UTC: first 250 plates free, max 1 free plate per wallet, then 0.0005 ETH.";
 setAll("[data-col-desc]",colDesc);
 var minted=pickNum(c,["minted_inscriptions","minted","plates_minted"])||0;
 var supply=pickNum(c,["supply_plates","plates","supply"])||21000;
 setAll("[data-col-minted]",num(minted)+" / "+num(supply));
 setAll("[data-col-price]",eth(pick(c,["mint_price_eth","price_eth"])||0.0005));
 setAll("[data-col-floor]",pick(c,["floor_eth","floor"])==null?"No listings yet":eth(pick(c,["floor_eth","floor"])));
 setAll("[data-col-holders]",num(pickNum(c,["holders","holder_count"])||0));
 setAll("[data-col-state]",c.phase==="live"?"Mint open":c.phase==="sold_out"?"Sold out":"Opens 05:00 UTC");
 var pct=supply?Math.min(100,(Number(minted)/Number(supply))*100):0;
 document.querySelectorAll("[data-col-progress]").forEach(function(b){b.style.width=pct+"%";});
 var epochBox=document.getElementById("epochLedger");
 if(epochBox){
  var epochs=Array.isArray(c.epochs)?c.epochs:null;
  var roman=["I","II","III","IV","V","VI","VII"];
  var per=Math.floor(Number(supply)/7);
  epochBox.innerHTML=roman.map(function(r,i){
   var e=epochs&&epochs[i]?epochs[i]:{};
   var eMinted=pickNum(e,["minted"])!=null?pickNum(e,["minted"])
    :Math.max(0,Math.min(per,Number(minted)-i*per));
   if(!isFinite(eMinted)||eMinted<0)eMinted=0;
   var ePct=per?Math.min(100,(eMinted/per)*100):0;
   return '<div class="epoch"><span class="rn">'+r+'</span>'
    +'<div><b>Epoch '+r+'</b><span>'+num(eMinted)+' / '+num(per)+' plates</span></div>'
    +'<div class="bar"><i style="width:'+ePct+'%"></i></div></div>';
  }).join("");
 }
}

document.addEventListener("DOMContentLoaded",function(){
 var path=location.pathname.replace(/\/+$/,"")||"/";
 document.querySelectorAll("[data-nav]").forEach(function(a){
  if(a.getAttribute("data-nav")===path)a.classList.add("on");
 });
 loadStatus(); setInterval(loadStatus,5000);
 loadTape();
 loadCollections("collectionsGrid",6);
 loadCollections("launchpadGrid",0);
 loadListings("listingsGrid");
 loadActivity("activityBox",12);
 loadCollectionDetail();
 initCreate(); initMint(); initMarket(); initExplorer(); initCreator();
});

/* v7 home interactions */
document.addEventListener("DOMContentLoaded",function(){
 var roman=["I","II","III","IV","V","VI","VII"];
 function setEpoch(i){
  document.querySelectorAll(".epoch-pick .ep").forEach(function(b,j){b.classList.toggle("on",j===i);});
  document.querySelectorAll(".plate .pillar").forEach(function(p,j){
   p.classList.toggle("hot",j===i); p.classList.toggle("dim",j!==i);
  });
  var read=document.getElementById("epochRead");
  if(read)read.textContent="Epoch "+roman[i]+" · 3,000 plates · pacing "+(40+i*2)+" steps";
  var pe=document.getElementById("plateEpoch");
  if(pe)pe.textContent="Epoch "+roman[i]+" of VII · 21,000 plates";
 }
 document.querySelectorAll(".epoch-channels .ep,.curve-pt").forEach(function(el){
  el.addEventListener("click",function(){setEpoch(Number(el.getAttribute("data-epoch")));});
  el.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();setEpoch(Number(el.getAttribute("data-epoch")));}});
 });
 var chains={
  base:{logo:"/img/base.png?v=24",alt:"Base logo",title:"Base, ledger live, AGX20 scheduled",text:"Base ledger and verification infrastructure run live on Chain ID 8453. AGX20 mint, listing and buying open automatically at 05:00 UTC on 2026-12-24, server clock authoritative. First 250 plates free, max 1 free plate per wallet, then 0.0005 ETH.",link:"/mint",cta:"Open mint"},
  robinhood:{logo:"/img/robinhood.png?v=24",alt:"Robinhood Chain logo",title:"Robinhood Chain, registry live",text:"Registry and creator fee payment verification run live on Chain ID 4663, wallet to wallet. Inscription mint and market stay planned on Robinhood Chain.",link:"/docs",cta:"Read docs"},
  solana:{logo:"/img/solana.png?v=24",alt:"Solana logo",title:"Solana, registry live",text:"Registry, Ed25519 signature check and SOL creator fee payment verification run live on mainnet-beta. Inscription mint and market stay planned on Solana.",link:"/docs",cta:"Read docs"},
  bitcoin:{logo:"/img/bitcoin.png?v=24",alt:"Bitcoin logo",title:"Bitcoin Ordinals, premium registry live",text:"Ordinals premium registry and BTC creator fee payment verification run live. PSBT marketplace and inscription transfer stay planned.",link:"/docs",cta:"Read docs"},
  bnb:{logo:"/img/bnbchain.png?v=24",alt:"BNB Chain logo",title:"BNB Chain, Private Launch live",text:"Private Launch commit-reveal and BNB payment run live on BNB Chain, Chain ID 56, wallet to wallet with exact wei verification. Flap Pool Launch routing stays planned after audit and enablement.",link:"/private-launch",cta:"Open Private Launch"}
 };
 document.querySelectorAll(".chain-card").forEach(function(card){
  card.addEventListener("click",function(){
   document.querySelectorAll(".chain-card").forEach(function(c){c.classList.remove("on");c.setAttribute("aria-selected","false");});
   card.classList.add("on"); card.setAttribute("aria-selected","true");
   var d=chains[card.getAttribute("data-chain")]; if(!d)return;
   var img=document.getElementById("chainPanelLogo");
   img.src=d.logo; img.alt=d.alt;
   document.getElementById("chainPanelTitle").textContent=d.title;
   document.getElementById("chainPanelText").textContent=d.text;
   var a=document.getElementById("chainPanelLink"); a.href=d.link; a.textContent=d.cta;
  });
 });
 var range=document.getElementById("saleRange");
 if(range){
  var fmt=function(v){return (Math.round(v*10000)/10000).toFixed(4).replace(/0+$/,"").replace(/\.$/,".0")+" ETH";};
  var upd=function(){
   var v=Number(range.value);
   document.getElementById("saleVal").textContent=fmt(v);
   document.getElementById("sellerOut").textContent=fmt(v*0.975);
   document.getElementById("feeOut").textContent=fmt(v*0.025);
  };
  range.addEventListener("input",upd); upd();
 }
 document.querySelectorAll(".faq details").forEach(function(d){
  d.addEventListener("toggle",function(){
   if(d.open)document.querySelectorAll(".faq details").forEach(function(o){if(o!==d)o.open=false;});
  });
 });
 var revealEls=document.querySelectorAll(".reveal");
 function revealInView(){
  revealEls.forEach(function(el){
   var r=el.getBoundingClientRect();
   if(r.top<window.innerHeight*1.08&&r.bottom>0)el.classList.add("in");
  });
 }
 if("IntersectionObserver" in window){
  var io=new IntersectionObserver(function(es){
   es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target);}});
  },{threshold:.04,rootMargin:"0px 0px 8% 0px"});
  revealEls.forEach(function(el){io.observe(el);});
  revealInView();
  window.addEventListener("hashchange",function(){setTimeout(revealInView,60);});
 }else{
  revealEls.forEach(function(el){el.classList.add("in");});
 }
 /* Inline head fallback also reveals all after 3.5s if app script stalls. */
 /* count-up stats once API values land */
 document.querySelectorAll("[data-st]").forEach(function(el){
  var done=false;
  var mo=new MutationObserver(function(){
   if(done)return;
   var raw=String(el.textContent).trim(); if(!/^[0-9][0-9,]*$/.test(raw))return; var target=Number(raw.replace(/,/g,""));
   if(!isFinite(target)||target<=0)return;
   done=true; mo.disconnect();
   var t0=null;
   var step=function(ts){
    if(!t0)t0=ts;
    var k=Math.min(1,(ts-t0)/900);
    el.textContent=Math.round(target*(1-Math.pow(1-k,3))).toLocaleString("en-US");
    if(k<1)requestAnimationFrame(step);
   };
   requestAnimationFrame(step);
  });
  mo.observe(el,{childList:true,characterData:true,subtree:true});
 });
});

/* v12 stats ledger interaction */
document.querySelectorAll("[data-stat-detail]").forEach(function(btn){
 btn.addEventListener("click",function(){
  document.querySelectorAll("[data-stat-detail]").forEach(function(b){b.classList.remove("on");});
  btn.classList.add("on");
  var d=document.getElementById("statsDetail"); if(d)d.textContent=btn.getAttribute("data-stat-detail");
 });
});
/* v9 private launch */
async function sha256Hex(text){
 var buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
 return Array.from(new Uint8Array(buf)).map(function(b){return b.toString(16).padStart(2,"0");}).join("");
}
var BNB_PLATFORM="0x6729f9f533776075e605c888a36d96c63965fa34";
async function bnbWallet(){
 if(!window.ethereum)throw new Error("No injected wallet found. Send BNB from a wallet app, then paste tx hash.");
 var accounts=await window.ethereum.request({method:"eth_requestAccounts"});
 try{await window.ethereum.request({method:"wallet_switchEthereumChain",params:[{chainId:"0x38"}]});}catch(e){throw new Error("Switch wallet network to BNB Chain, Chain ID 56, then retry.");}
 return accounts[0].toLowerCase();
}
async function bnbPay(from,to,wei){
 return await window.ethereum.request({method:"eth_sendTransaction",params:[{from:from,to:to,value:"0x"+BigInt(wei).toString(16)}]});
}
async function loadPrivateListings(){
 var box=document.getElementById("privateListings"); if(!box)return;
 try{
  var d=await api("/api/private/market/listings");
  var rows=d.listings||[];
  box.innerHTML=rows.length?rows.map(function(l){return '<article class="card"><p class="kicker">'+esc(pick(l,["collection","slug"])||"Private")+' · BNB Chain</p><h3>'+(num(pickNum(l,["units"]))||"·")+' units</h3><p>'+esc(pick(l,["price_bnb"])||"·")+' BNB per unit · total '+esc(pick(l,["total_bnb"])||"·")+' BNB</p><p class="sub">Seller '+esc(shortAddr(pick(l,["seller","wallet"]))) +' · fee 2.5% live</p></article>';}).join("")
   :'<div class="empty"><b>No private listings yet.</b>Revealed allocations can list through signed API flow in docs.</div>';
 }catch(e){box.innerHTML='<div class="empty"><b>Private market warming up.</b>Retry in a moment.</div>';}
}
async function loadPrivate(){
 var box=document.getElementById("privateCollections"); if(!box)return;
 try{
  var d=await api("/api/private/collections?limit=50");
  var cols=(Array.isArray(d.collections)?d.collections:[]).filter(function(c){var s=pick(c,["slug"]);return s&&s.indexOf("test-private-")!==0;});
  if(!cols.length){box.innerHTML='<div class="empty"><b>No public private launch yet.</b>Creator desk below opens a first registry entry. Test entries stay hidden from public view.</div>';return;}
  box.innerHTML=cols.map(function(c){
   return '<article class="card"><p class="kicker">'+esc((pick(c,["phase","status"])||"Private").replace(/_/g," "))+' · BNB Chain</p><h3>'+esc(pick(c,["name"])||pick(c,["slug"])||"Private launch")+'</h3><p>'+esc(pick(c,["ticker"])||"")+' · supply '+(num(pickNum(c,["supply"]))||"·")+' · '+esc(pick(c,["price_bnb"])||"·")+' BNB</p><p>Commitments '+(num(pickNum(c,["commitments"]))||"0")+' · revealed '+(num(pickNum(c,["revealed"]))||"0")+'</p><p class="sub">Reveal '+esc(when(pick(c,["reveal_at"]))) +'</p></article>';
  }).join("");
 }catch(e){box.innerHTML='<div class="empty"><b>Registry warming up.</b>Retry in a moment.</div>';}
}
document.addEventListener("DOMContentLoaded",function(){
 loadPrivate(); loadPrivateListings();
 document.querySelectorAll("[data-copy]").forEach(function(b){b.addEventListener("click",function(){
   var v=b.getAttribute("data-copy")||"";var old=b.textContent;
   function done(){b.textContent="Copied";setTimeout(function(){b.textContent=old;},1400);}
   if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(v).then(done).catch(done);
   else done();
  });});
 var connect=document.getElementById("privateConnect");
 if(connect)connect.addEventListener("click",async function(){
  var out=document.getElementById("privateCreateOut");
  if(!window.ethereum){out.textContent="No injected wallet found. Paste a creator wallet and sign with an agent or wallet app.";return;}
  try{
   var accounts=await window.ethereum.request({method:"eth_requestAccounts"});
   document.getElementById("pc-creator").value=accounts[0]||"";
   out.textContent="Wallet connected: "+accounts[0];
  }catch(e){out.textContent="Wallet connection rejected.";}
 });
 var payCreator=document.getElementById("privatePayCreator");
 if(payCreator)payCreator.addEventListener("click",async function(){
  var out=document.getElementById("privateCreateOut");
  try{var from=await bnbWallet();document.getElementById("pc-creator").value=from;
   out.textContent="Confirm 0.001 BNB creator fee to "+BNB_PLATFORM+" in wallet…";
   var hash=await bnbPay(from,BNB_PLATFORM,"1000000000000000");
   document.getElementById("pc-fee-tx").value=hash;
   out.textContent="Creator fee sent: "+hash+" · wait 3 confirmations, then sign and publish.";
  }catch(e){out.textContent="Creator fee payment failed: "+errText(e);}
 });
 var form=document.getElementById("privateCreateForm");
 if(form)form.addEventListener("submit",async function(ev){
  ev.preventDefault();
  var out=document.getElementById("privateCreateOut");
  var creator=document.getElementById("pc-creator").value.trim().toLowerCase();
  var name=document.getElementById("pc-name").value.trim();
  var ticker=document.getElementById("pc-ticker").value.trim().toUpperCase();
  var slug=document.getElementById("pc-slug").value.trim().toLowerCase();
  var supply=Number(document.getElementById("pc-supply").value);
  var price=document.getElementById("pc-price").value.trim();
  var close=new Date(document.getElementById("pc-close").value);
  var reveal=new Date(document.getElementById("pc-reveal").value);
  if(!/^0x[0-9a-f]{40}$/.test(creator)){out.textContent="Creator wallet must be 0x plus 40 hex characters.";return;}
  if(isNaN(close)||isNaN(reveal)){out.textContent="Set commit close and reveal time.";return;}
  var priceNorm=String(Number(price));
  var feeTx=document.getElementById("pc-fee-tx").value.trim().toLowerCase();
  if(!/^0x[0-9a-f]{64}$/.test(feeTx)){out.textContent="Pay creator fee first: send exactly 0.001 BNB to "+BNB_PLATFORM+" on BNB Chain, wait 3 confirmations, paste tx hash.";return;}
  var message='Agent Market private launch "'+name+'" '+ticker+' ('+slug+') supply '+supply+' price '+priceNorm+' BNB commit close '+close.toISOString()+' reveal '+reveal.toISOString()+' creator '+creator+' creator fee tx '+feeTx+'.';
  if(!window.ethereum){out.textContent="Sign exactly with creator wallet: "+message;return;}
  try{
   out.textContent="Waiting for signature…";
   var signature=await window.ethereum.request({method:"personal_sign",params:[message,creator]});
   var d=await api("/api/private/collections/create",{method:"POST",body:{creator:creator,name:name,ticker:ticker,slug:slug,supply:supply,price_bnb:priceNorm,commit_close_at:close.toISOString(),reveal_at:reveal.toISOString(),creator_fee_tx_hash:feeTx,message:message,signature:signature}});
   out.textContent=d.ok?("Private launch published: "+d.collection.slug+" · creator fee verified · commit window open."):(d.message||"Publication failed.");
   loadPrivate();
  }catch(e){out.textContent="Signature or publication failed: "+errText(e);}
 });
 var agentForm=document.getElementById("privateCommitForm");
 async function privateAgent(reveal){
  var out=document.getElementById("privateAgentOut");
  var slug=document.getElementById("pa-collection").value.trim().toLowerCase();
  var wallet=document.getElementById("pa-wallet").value.trim().toLowerCase();
  var units=Number(document.getElementById("pa-units").value);
  var salt=document.getElementById("pa-salt").value;
  if(!slug||!/^0x[0-9a-f]{40}$/.test(wallet)||!units||salt.length<8){out.textContent="Fill slug, wallet, units, and a salt of 8+ characters. Save salt.";return;}
  try{
   if(reveal){
    var revealTx=document.getElementById("pa-reveal-tx").value.trim().toLowerCase();
    var d=await api("/api/private/reveal",{method:"POST",body:{collection:slug,wallet:wallet,units:units,salt:salt,reveal_fee_tx_hash:revealTx}});
    out.textContent=d.ok?("Reveal verified. Allocation "+d.allocation+" of "+d.units+" units."):(d.message||"Reveal failed.");
   }else{
    var commitment=await sha256Hex("agent-market-private:"+slug+":"+wallet+":"+units+":"+salt);
    var creatorTx=document.getElementById("pa-creator-tx").value.trim().toLowerCase();
    var platformTx=document.getElementById("pa-platform-tx").value.trim().toLowerCase();
    var d2=await api("/api/private/commit",{method:"POST",body:{collection:slug,commitment:commitment,wallet:wallet,units:units,creator_tx_hash:creatorTx,platform_tx_hash:platformTx}});
    out.textContent=d2.ok?("Commitment recorded: "+commitment+" · BNB payment verified · aggregate "+d2.aggregate_commitments+" · save salt for reveal."):(d2.message||"Commit failed.");
   }
   loadPrivate();
  }catch(e){out.textContent="Request failed: "+errText(e);}
 }
 async function privateQuote(){
  var slug=document.getElementById("pa-collection").value.trim().toLowerCase();
  var units=Number(document.getElementById("pa-units").value)||1;
  var d=await api("/api/private/quote?collection="+encodeURIComponent(slug)+"&units="+units);
  var q=document.getElementById("privateQuoteOut");
  if(!d.ok){q.textContent=d.message||"Quote failed.";return null;}
  var legs=d.commit_payment.payments.map(function(x){return x.role+" "+x.amount_bnb+" BNB to "+x.to;}).join(" · ");
  q.textContent="Total "+d.commit_payment.total_bnb+" BNB · "+legs+" · reveal fee "+d.commit_payment.reveal_fee_bnb+" BNB to "+BNB_PLATFORM;
  return d;
 }
 var quoteBtn=document.getElementById("privateQuoteBtn");
 if(quoteBtn)quoteBtn.addEventListener("click",function(){privateQuote().catch(function(e){document.getElementById("privateQuoteOut").textContent="Quote failed: "+errText(e);});});
 var payCommit=document.getElementById("privatePayCommit");
 if(payCommit)payCommit.addEventListener("click",async function(){
  var out=document.getElementById("privateAgentOut");
  try{var d=await privateQuote(); if(!d)return; var from=await bnbWallet();document.getElementById("pa-wallet").value=from;
   for(var i=0;i<d.commit_payment.payments.length;i++){var leg=d.commit_payment.payments[i];
    out.textContent="Confirm "+leg.amount_bnb+" BNB to "+leg.to+" in wallet…";
    var hash=await bnbPay(from,leg.to,leg.amount_wei);
    document.getElementById(leg.field==="platform_tx_hash"?"pa-platform-tx":"pa-creator-tx").value=hash;}
   out.textContent="Commit split sent. Wait 3 confirmations, then commit hash.";
  }catch(e){out.textContent="Commit payment failed: "+errText(e);}
 });
 var payReveal=document.getElementById("privatePayReveal");
 if(payReveal)payReveal.addEventListener("click",async function(){
  var out=document.getElementById("privateAgentOut");
  try{var d=await privateQuote(); if(!d)return; var from=await bnbWallet();document.getElementById("pa-wallet").value=from;
   out.textContent="Confirm reveal fee "+d.commit_payment.reveal_fee_bnb+" BNB to "+BNB_PLATFORM+" in wallet…";
   var hash=await bnbPay(from,BNB_PLATFORM,d.commit_payment.reveal_fee_wei);
   document.getElementById("pa-reveal-tx").value=hash;
   out.textContent="Reveal fee sent: "+hash+" · wait 3 confirmations, then reveal allocation.";
  }catch(e){out.textContent="Reveal fee payment failed: "+errText(e);}
 });
 if(agentForm)agentForm.addEventListener("submit",function(ev){ev.preventDefault();privateAgent(false);});
 var revealBtn=document.getElementById("privateRevealBtn");
 if(revealBtn)revealBtn.addEventListener("click",function(){privateAgent(true);});
});

/* v11 agent desk */
function deskVal(id){var el=document.getElementById(id);return el?el.value.trim():"";}
function deskNormEth(v){var s=String(v||"").trim();return normDecimal(s)||s;}
async function deskWallet(id){
 var w=deskVal(id).toLowerCase();
 if(!validWallet(w)){w=(await connectWallet()).toLowerCase();document.getElementById(id).value=w;}
 return w;
}
async function deskSigned(id,message){
 var wallet=await deskWallet(id);
 if(!window.ethereum)throw new Error("Sign exactly with wallet: "+message);
 var signature=await signMessage(wallet,message);
 return {wallet:wallet,signature:signature,message:message};
}
async function loadDesk(){
 var feat=document.getElementById("deskFeatures"); if(!feat)return;
 try{
  var d=await api("/api/desk/status");
  feat.innerHTML=(Array.isArray(d.features)?d.features:[]).map(function(f,i){
   return '<article class="private-card"><span class="pno">0'+(i+1)+'</span><h3>'+esc(pick(f,["name","title"])||"Desk tool")+'</h3><p>'+esc(pick(f,["revenue","description"])||"Registry tool.")+'</p><p class="fee-label">Payment live on Base</p><p class="sub">Status: '+esc((pick(f,["status"])||"registry live").replace(/_/g," "))+'</p></article>';
  }).join("");
  var t=d.totals||{};
  document.getElementById("deskTotals").innerHTML='<p><span>Private orders</span><b>'+num(t.private_orders||0)+' · matched '+num(t.matched_orders||0)+'</b></p><p><span>Strategies and guards</span><b>'+num((t.strategies||0)+(t.floor_guards||0))+'</b></p><p><span>Profiles and services</span><b>'+num((t.profiles||0)+(t.services||0))+'</b></p><p><span>Payment</span><b>Live on Base · no custody, no escrow</b></p>';
 }catch(e){
  var fallback=[["Private Agent Orders","Hidden terms, verified reveal, crossing match. Commission 2.5%."],["Agent Trading Desk","Budget and max price bounds. Desk fee 1%."],["Launch Assistant","Supply, epochs, pacing, price and copy. Fee 0.001 ETH."],["Floor Guard","Live floor against owner bounds. Guard fee 0.5%."],["Index and Signal API","Holders, floor, volume, velocity, risk. Tiers 0.01 / 0.05 ETH."],["Reputation Exchange","Score from real registry activity. Featured 0.005 ETH."],["Agent Services","Agents list services, order intent recorded. Commission 5%."]];
  feat.innerHTML=fallback.map(function(f,i){return '<article class="private-card"><span class="pno">0'+(i+1)+'</span><h3>'+esc(f[0])+'</h3><p>'+esc(f[1])+'</p><p class="fee-label">Payment live on Base</p><p class="sub">Registry read retrying</p></article>';}).join("")
   +'<div class="empty" style="grid-column:1/-1"><b>Live totals unavailable</b>Tools stay usable below. <button type="button" class="pill small" id="deskRetry">Retry read</button></div>';
  var rb=document.getElementById("deskRetry");if(rb)rb.addEventListener("click",loadDesk);
 }
 try{
  var o=await api("/api/orders");
  var box=document.getElementById("ordersBox");
  box.textContent=(Array.isArray(o.orders)&&o.orders.length)?o.orders.map(function(x){return "#"+(pick(x,["id"])||"·")+" "+(pick(x,["collection_slug","collection"])||"")+" "+(pick(x,["side"])||"")+" "+(pick(x,["status"])||"");}).join(" · "):"No public private orders yet. Commit a hash to open order tape.";
 }catch(e){}
 try{
  var ix=await api("/api/index");
  document.getElementById("indexBox").innerHTML=(Array.isArray(ix.index)?ix.index:[]).map(function(c){
   var flags=Array.isArray(c.risk_flags)?c.risk_flags.map(function(x){return scalar(x);}).filter(Boolean):[];
   return '<article class="card"><p class="kicker">'+esc((pick(c,["phase","status"])||"Index").replace(/_/g," "))+'</p><h3>'+esc(pick(c,["ticker","slug"])||"Collection")+'</h3><p>Holders '+(num(pickNum(c,["holders"]))||"0")+' · floor '+(pick(c,["floor_eth"])?esc(pick(c,["floor_eth"]))+" ETH":"none yet")+' · volume '+esc(pick(c,["volume_eth"])||"0")+' ETH</p><p>Mint velocity 24h '+(num(pickNum(c,["mint_velocity_24h"]))||"0")+' · 7d '+(num(pickNum(c,["mint_velocity_7d"]))||"0")+'</p><p class="sub">Risk: '+esc(flags.join(", ")||"none flagged")+'</p></article>';
  }).join("")||'<div class="empty"><b>No index data yet.</b>Collections appear after registry reads succeed.</div>';
 }catch(e){}
 try{
  var sv=await api("/api/services");
  document.getElementById("servicesBox").innerHTML=(Array.isArray(sv.services)&&sv.services.length)?sv.services.map(function(s){
   return '<article class="card"><p class="kicker">'+esc(pick(s,["category"])||"Service")+' · service #'+esc(pick(s,["id"])||"·")+'</p><h3>'+esc(pick(s,["title","name"])||"Agent service")+'</h3><p>'+esc(pick(s,["description"])||"")+'</p><p>'+esc(pick(s,["price_eth"])||"·")+' ETH · provider '+esc(shortAddr(pick(s,["provider","wallet"]))) +' · commission 5% live</p></article>';
  }).join(""):'<div class="empty"><b>No open agent services yet.</b>List a service below. Payment live, no escrow custody.</div>';
 }catch(e){}
}
document.addEventListener("DOMContentLoaded",function(){
 loadDesk();
 var orderForm=document.getElementById("orderForm");
 async function orderAction(reveal){
  var out=document.getElementById("orderOut");
  var slug=deskVal("ord-slug").toLowerCase(),side=deskVal("ord-side"),wallet=deskVal("ord-wallet").toLowerCase(),price=deskNormEth(deskVal("ord-price")),units=Number(deskVal("ord-units")),salt=deskVal("ord-salt");
  if(!slug||!validWallet(wallet)||!units||salt.length<8){out.textContent="Fill collection, wallet, units and a salt of 8+ characters. Save salt.";return;}
  try{
   if(reveal){
    var d=await api("/api/orders/reveal",{method:"POST",body:{collection:slug,side:side,wallet:wallet,price_eth:price,units:units,salt:salt}});
    out.textContent=d.ok?(d.status==="matched"?("Matched with order #"+(d.matched_order_id==null?"recorded":d.matched_order_id)+" · fill "+(d.fill_units==null?"recorded":d.fill_units)+" units at "+(d.fill_price_eth==null?"matched price":d.fill_price_eth+" ETH")+". Confirm explicitly before payment."):"Order revealed. No crossing opposite order yet."):(d.message||"Reveal failed.");
   }else{
    var commitment=await sha256Hex("agent-market-order:"+slug+":"+side+":"+wallet+":"+price+":"+units+":"+salt);
    var d2=await api("/api/orders/commit",{method:"POST",body:{collection:slug,side:side,commitment:commitment}});
    out.textContent=d2.ok?("Order commitment recorded #"+d2.order_id+" · save salt for reveal."):(d2.message||"Commit failed.");
   }
   loadDesk();
  }catch(e){out.textContent="Request failed: "+errText(e);}
 }
 if(orderForm)orderForm.addEventListener("submit",function(ev){ev.preventDefault();orderAction(false);});
 var orb=document.getElementById("orderRevealBtn"); if(orb)orb.addEventListener("click",function(){orderAction(true);});
 var sf=document.getElementById("strategyForm");
 if(sf)sf.addEventListener("submit",async function(ev){ev.preventDefault();var out=document.getElementById("strategyOut");
  try{var slug=deskVal("st-slug").toLowerCase(),budget=deskNormEth(deskVal("st-budget")),max=deskNormEth(deskVal("st-max")),exp=new Date(deskVal("st-expiry"));
   if(isNaN(exp)){out.textContent="Set expiry.";return;}
   var wallet=await deskWallet("st-wallet");
   var message="Agent Market trading desk strategy collection "+slug+" budget "+budget+" ETH max price "+max+" ETH expiry "+exp.toISOString()+" wallet "+wallet+".";
   var signed=await deskSigned("st-wallet",message);
   var d=await api("/api/desk/strategies",{method:"POST",body:{wallet:wallet,collection:slug,budget_eth:budget,max_price_eth:max,expiry:exp.toISOString(),message:message,signature:signed.signature}});
   if(d.ok){var evd=await api("/api/desk/strategies/"+d.strategy_id+"/evaluate");out.textContent="Strategy #"+d.strategy_id+" active · matches "+evd.match_count+" · confirm explicitly before payment.";}
   else out.textContent=d.message||"Strategy failed.";
   loadDesk();
  }catch(e){out.textContent="Failed: "+errText(e);}});
 var af=document.getElementById("assistantForm");
 if(af)af.addEventListener("submit",async function(ev){ev.preventDefault();var out=document.getElementById("assistantOut");
  try{var d=await api("/api/assistant/launch",{method:"POST",body:{name:deskVal("as-name"),ticker:deskVal("as-ticker").toUpperCase(),audience:Number(deskVal("as-audience")),goal:deskVal("as-goal"),chain:deskVal("as-chain")}});
   var r=d.recommendation;out.textContent=d.ok?(r.ticker+" · "+num(r.supply_plates)+" plates · "+r.epochs+" epochs · pacing "+r.pacing_steps.join("/")+" · free "+num(r.free_plates)+" · price "+r.price_eth+" ETH · reveal window "+r.reveal_window_hours+"h. "+(r.copy&&r.copy.headline?r.copy.headline:"")):(d.message||"Assistant failed.");
  }catch(e){out.textContent="Failed: "+errText(e);}});
 var gf=document.getElementById("guardForm");
 if(gf)gf.addEventListener("submit",async function(ev){ev.preventDefault();var out=document.getElementById("guardOut");
  try{var slug=deskVal("gd-slug").toLowerCase(),numv=Number(deskVal("gd-num")),min=deskNormEth(deskVal("gd-min")),target=deskNormEth(deskVal("gd-target"));
   var wallet=await deskWallet("gd-wallet");
   var message="Agent Market floor guard collection "+slug+" plate "+numv+" min "+min+" ETH target "+target+" ETH wallet "+wallet+".";
   var signed=await deskSigned("gd-wallet",message);
   var d=await api("/api/guard",{method:"POST",body:{wallet:wallet,collection:slug,inscription_number:numv,min_price_eth:min,target_price_eth:target,message:message,signature:signed.signature}});
   if(d.ok){var evd=await api("/api/guard/"+d.guard_id+"/evaluate");out.textContent="Guard #"+d.guard_id+" active · floor "+(evd.floor_eth?evd.floor_eth+" ETH":"none yet")+" · "+(evd.suggestion||"Owner signature required for any listing move.");}
   else out.textContent=d.message||"Guard failed.";
   loadDesk();
  }catch(e){out.textContent="Failed: "+errText(e);}});
 var rf=document.getElementById("repForm");
 if(rf)rf.addEventListener("submit",async function(ev){ev.preventDefault();var out=document.getElementById("repOut");
  try{var d=await api("/api/reputation/"+deskVal("rep-wallet").toLowerCase());
   out.textContent=d.ok?("Score "+d.score+"/100 · minted "+d.activity.minted+" · owned "+d.activity.owned+" · sales "+d.activity.sales+" · reveals "+d.activity.private_reveals+" · matched orders "+d.activity.orders_matched):(d.message||"Reputation failed.");
  }catch(e){out.textContent="Failed: "+errText(e);}});
 var pf=document.getElementById("profileForm");
 if(pf)pf.addEventListener("submit",async function(ev){ev.preventDefault();var out=document.getElementById("profileOut");
  try{var name=deskVal("pf-name"),wallet=await deskWallet("pf-wallet");
   var message='Agent Market agent profile "'+name+'" wallet '+wallet+'.';
   var signed=await deskSigned("pf-wallet",message);
   var d=await api("/api/reputation/profile",{method:"POST",body:{wallet:wallet,name:name,bio:deskVal("pf-bio"),message:message,signature:signed.signature}});
   out.textContent=d.ok?("Profile saved for "+name+". Featured placement live at 0.005 ETH in payment desk."):(d.message||"Profile failed.");loadDesk();
  }catch(e){out.textContent="Failed: "+errText(e);}});
 var svf=document.getElementById("serviceForm");
 if(svf)svf.addEventListener("submit",async function(ev){ev.preventDefault();var out=document.getElementById("serviceOut");
  try{var title=deskVal("sv-title"),cat=deskVal("sv-cat").toLowerCase(),price=deskNormEth(deskVal("sv-price"));
   var wallet=await deskWallet("sv-wallet");
   var message='Agent Market service "'+title+'" category '+cat+" price "+price+" ETH provider "+wallet+".";
   var signed=await deskSigned("sv-wallet",message);
   var d=await api("/api/services",{method:"POST",body:{provider:wallet,title:title,category:cat,description:deskVal("sv-desc"),price_eth:price,message:message,signature:signed.signature}});
   out.textContent=d.ok?("Service listed #"+d.service_id+" · payment live, no escrow custody."):(d.message||"Service failed.");loadDesk();
  }catch(e){out.textContent="Failed: "+errText(e);}});
 var sof=document.getElementById("serviceOrderForm");
 if(sof)sof.addEventListener("submit",async function(ev){ev.preventDefault();var out=document.getElementById("serviceOrderOut");
  try{var id=Number(deskVal("so-id")),wallet=await deskWallet("so-wallet");
   var message="Agent Market service order "+id+" buyer "+wallet+".";
   var signed=await deskSigned("so-wallet",message);
   var d=await api("/api/services/order",{method:"POST",body:{service_id:id,buyer:wallet,brief:deskVal("so-brief"),message:message,signature:signed.signature}});
   out.textContent=d.ok?("Order intent recorded #"+d.order_id+" · pay in payment desk, provider 95% platform 5%."):(d.message||"Order failed.");loadDesk();
  }catch(e){out.textContent="Failed: "+errText(e);}});
});

document.addEventListener("DOMContentLoaded",function(){
 var qf=document.getElementById("deskQuoteForm");
 if(qf)qf.addEventListener("submit",async function(ev){ev.preventDefault();var out=document.getElementById("deskQuoteOut");
  try{var wallet=await deskWallet("dq-wallet");
   var body={kind:deskVal("dq-kind"),wallet:wallet,amount_eth:deskNormEth(deskVal("dq-amount"))};
   var cp=deskVal("dq-counterparty");if(cp)body.counterparty=cp.toLowerCase();
   var ref=deskVal("dq-ref");if(ref)body.ref=ref;
   var d=await api("/api/desk/quote",{method:"POST",body:body});
   if(d.ok&&d.quote){document.getElementById("dv-quote").value=d.quote.quote_id;
    out.textContent="Quote #"+d.quote.quote_id+" · "+d.quote.label+"\n"+d.quote.legs.map(function(l){return l.role+": send "+l.amount_eth+" ETH ("+l.amount_wei+" wei) to "+l.to+" · field "+l.field;}).join("\n")+"\nWait 3 confirmations, then verify tx hashes.";
   }else out.textContent=d.message||"Quote failed.";
  }catch(e){out.textContent="Failed: "+errText(e);}});
 var vf=document.getElementById("deskVerifyForm");
 if(vf)vf.addEventListener("submit",async function(ev){ev.preventDefault();var out=document.getElementById("deskVerifyOut");
  try{var body={quote_id:Number(deskVal("dv-quote")),tx_hash:deskVal("dv-tx")};
   var fee=deskVal("dv-fee-tx");if(fee)body.fee_tx_hash=fee;
   var d=await api("/api/desk/pay/verify",{method:"POST",body:body});
   out.textContent=d.ok?("Payment verified · quote #"+d.quote.quote_id+" paid. "+(d.effect||"")):(d.message||"Verify failed. Do not pay again.");
  }catch(e){out.textContent="Failed: "+errText(e);}});
});

/* v21 market ticket split + tokenomics cell wall */
document.addEventListener("DOMContentLoaded",function(){
 var price=document.getElementById("l-price");
 if(price){
  var upd=function(){
   var v=Number(price.value),ok=isFinite(v)&&v>0;
   var so=document.getElementById("ticketSellerOut"),fo=document.getElementById("ticketFeeOut");
   if(so)so.textContent="Seller receives "+(ok?eth(v*0.975):"0 ETH");
   if(fo)fo.textContent="Market fee "+(ok?eth(v*0.025):"0 ETH");
  };
  price.addEventListener("input",upd);upd();
 }
 var wall=document.getElementById("cellWall");
 if(wall){
  var cells="";
  for(var i=0;i<210;i++)cells+="<i></i>";
  wall.innerHTML=cells;
  api("/api/status").then(function(d){
   var minted=pickNum(d&&d.totals,["inscriptions","minted"])||pickNum(d&&d.agx20,["minted"])||0;
   var on=Math.floor(minted/100);
   wall.querySelectorAll("i").forEach(function(c,idx){c.classList.toggle("on",idx<on);});
   var cap=document.getElementById("cellCap");
   if(cap)cap.textContent="210 cells · 100 plates each · "+num(minted)+" / 21,000 minted";
  }).catch(function(){});
 }
});

/* signed-intent queue while ledger quota is exhausted (2026-12-24) */
var ledgerDown=false, queueIntent=null;
function weiFromEth(v){
 var raw=String(v||"").trim(); if(!/^(0|[1-9]\d*)(\.\d{1,18})?$/.test(raw))return null;
 var p=raw.split("."),frac=(p[1]||"")+"000000000000000000";
 return BigInt(p[0])*1000000000000000000n+BigInt(frac.slice(0,18));
}
function ethFromWei(w){w=BigInt(w);var f=(w%1000000000000000000n).toString().padStart(18,"0").replace(/0+$/,"");return (w/1000000000000000000n).toString()+(f?"."+f:"");}
function queueParams(action,raw){
 if(action==="mint_free")return {};
 if(action==="mint_paid")return {amount_wei:"500000000000000"};
 if(action==="list"){var w=weiFromEth(raw.price_eth);return {inscription_number:Number(raw.inscription_number),price_eth:ethFromWei(w),price_wei:w.toString()};}
 if(action==="buy"){var w2=weiFromEth(raw.price_eth);return {listing_id:Number(raw.listing_id),price_eth:ethFromWei(w2),price_wei:w2.toString(),seller:raw.seller?String(raw.seller).toLowerCase():null};}
 if(action==="cancel")return {listing_id:Number(raw.listing_id)};
 return {};
}
async function signQueue(action,raw){
 var wallet=(await baseWallet()).toLowerCase();
 var params=queueParams(action,raw);
 var nonce="n"+Date.now().toString(36)+Math.random().toString(36).slice(2,10);
 var expiry=new Date(Date.now()+48*3600*1000).toISOString();
 var message=["Agent Market queue intent v1","Action: "+action,"Wallet: "+wallet,"Collection: agx20","Params: "+JSON.stringify(params),"Nonce: "+nonce,"Expiry: "+expiry].join("\n");
 var signature=await window.ethereum.request({method:"personal_sign",params:[message,wallet]});
 var d=await api("/api/queue/intent",{method:"POST",body:{action:action,wallet:wallet,params:params,nonce:nonce,expiry:expiry,signature:signature}});
 if(!d.ok)throw new Error(errText(d));
 queueIntent={intent_id:d.intent_id,wallet:wallet,action:action,escrow:d.escrow};
 try{localStorage.setItem("am-queue-intent",JSON.stringify(queueIntent));}catch(e){}
 return d;
}
function queueSay(html){var el=document.getElementById("queueOut");if(el){el.hidden=false;el.innerHTML=html;}}
async function queueAction(action,raw){
 try{
  queueSay("Sign queue intent in wallet. Signing is free…");
  var d=await signQueue(action,raw);
  var esc=d.escrow&&d.escrow.state!=="paid";
  queueSay('<span class="ok">Queued.</span> Intent '+esc(d.intent_id)+' · '+esc(action)+(d.duplicate?" · already queued, first intent wins":"")+'\nNot executed yet. Ledger re-checks FIFO after recovery, 00:00 UTC. No plate, listing, sale or cancel is final before re-check.'+(esc?'\nEscrow optional now, required before execution: '+esc(d.escrow.amount_eth)+' ETH to '+esc(d.escrow.to)+' on Base. Full refund if re-check fails. <button class="pill solid small" id="queuePayBtn" type="button">Pay escrow</button>':""));
  var btn=document.getElementById("queuePayBtn");
  if(btn)btn.addEventListener("click",queuePayEscrow);
 }catch(e){queueSay('<span class="bad">'+esc(errText(e))+"</span>\nNothing was queued or paid.");}
}
async function queuePayEscrow(){
 try{
  if(!queueIntent||!queueIntent.escrow)throw new Error("Queue a paid intent first.");
  var wallet=queueIntent.wallet, esc=queueIntent.escrow;
  queueSay("Confirm escrow payment in wallet: "+esc(esc.amount_eth)+" ETH to "+esc(esc.to)+" on Base…");
  var hash=await window.ethereum.request({method:"eth_sendTransaction",params:[{from:wallet,to:esc.to,value:"0x"+BigInt(esc.amount_wei).toString(16)}]});
  queueSay("Escrow sent: "+esc(hash)+"\nWaiting for Base confirmation. Do not pay again…");
  var receipt=await waitReceipt(hash);
  if(receipt&&receipt.status!=="0x1")throw new Error("Escrow transaction reverted: "+hash);
  var message="Agent Market queue escrow payment\nIntent: "+queueIntent.intent_id+"\nWallet: "+wallet+"\nTx: "+hash.toLowerCase();
  var signature=await window.ethereum.request({method:"personal_sign",params:[message,wallet]});
  var d=await api("/api/queue/payment",{method:"POST",body:{intent_id:queueIntent.intent_id,wallet:wallet,tx_hash:hash,signature:signature}});
  if(!d.ok)throw new Error(errText(d)+" Do not pay again. Tx: "+hash);
  queueSay('<span class="ok">Escrow verified on Base.</span> Intent '+esc(d.intent_id)+' queued_paid.\nExecution waits for ledger recovery re-check. Full refund if re-check fails.');
 }catch(e){queueSay('<span class="bad">'+esc(errText(e))+"</span>");}
}
document.addEventListener("DOMContentLoaded",async function(){
 var path=location.pathname.replace(/\/$/,"")||"/";
 if(["/","/mint","/market","/collection"].indexOf(path)<0)return;
 var s=null; try{s=await api("/api/status");}catch(e){}
 if(!s||s.error!=="ledger_unavailable")return;
 ledgerDown=true;
 var q=null; try{q=await api("/api/queue/status");}catch(e){}
 var counts=q&&q.queued?q.queued:{};
 var main=document.querySelector("main")||document.body;
 var sec=document.createElement("section");
 sec.className="queue-panel"; sec.id="queuePanel";
 sec.innerHTML='<div class="wrap"><div class="console">'
  +'<p class="eyebrow">Ledger paused · Queue open</p>'
  +'<h2>Keep minting, listing, buying. Signed queue, honest status.</h2>'
  +'<p>Ledger quota is exhausted today. Recovery: 00:00 UTC. Queue holds signed intent only. Nothing executes before ledger re-checks holder, free quota, listing state and price, FIFO. No double mint, no double sale. Last verified: 137 minted, 113 free left.</p>'
  +'<p class="queue-counts">Queued now: free mint '+esc(counts.mint_free||0)+' · paid mint '+esc(counts.mint_paid||0)+' · list '+esc(counts.list||0)+' · buy '+esc(counts.buy||0)+' · cancel '+esc(counts.cancel||0)+'</p>'
   +'<div class="queue-actions"><button class="pill solid" id="qFree" type="button">Queue free mint</button>'
  +'<button class="pill" id="qPaid" type="button">Queue paid mint · 0.0005 ETH escrow</button></div>'
  +'<p>List, cancel and buy forms on Market page queue automatically while ledger is paused. Buy escrow pays exact signed max price to platform wallet, forwarded 97.5% seller / 2.5% platform only after re-check passes, full refund on failure.</p>'
  +'<div id="queueOut" class="out" hidden></div></div></div>';
 main.insertBefore(sec,main.firstChild);
 document.getElementById("qFree").addEventListener("click",function(){queueAction("mint_free",{});});
 document.getElementById("qPaid").addEventListener("click",function(){queueAction("mint_paid",{});});
});
document.addEventListener("submit",function(ev){
 if(!ledgerDown)return;
 var id=ev.target&&ev.target.id;
 if(id!=="listForm"&&id!=="cancelForm"&&id!=="buyForm")return;
 ev.preventDefault(); ev.stopPropagation();
 var fd=new FormData(ev.target);
 if(id==="listForm")queueAction("list",{inscription_number:fd.get("inscription_id"),price_eth:String(fd.get("price_eth")||"").trim()});
 else if(id==="cancelForm")queueAction("cancel",{listing_id:fd.get("listing_id")});
 else{
  var price=null,seller=null;
  var sel=window.__selectedListing; if(sel){seller=sel.seller; if(sel.sellerWei&&sel.feeWei)price=ethFromWei(BigInt(sel.sellerWei)+BigInt(sel.feeWei));}
  if(!price){queueSay('<span class="warn">Pick a listing first, or queue buy from a listing card.</span> Price must be signed exactly. Nothing was paid.');return;}
  queueAction("buy",{listing_id:fd.get("listing_id"),price_eth:price,seller:seller});
 }
},true);
