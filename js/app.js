"use strict";
var API_BASES=[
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
 var d=new Date(typeof ts==="number"&&ts<1e12?ts*1000:ts);
 if(isNaN(d))return "·";
 return d.toISOString().slice(0,16).replace("T"," ")+" UTC";
}
async function api(path,opts){
 opts=opts||{};
 var bases=apiBase?[apiBase].concat(API_BASES.filter(function(b){return b!==apiBase;})):API_BASES;
 var lastErr=null;
 for(var i=0;i<bases.length;i++){
  try{
   var ctl=new AbortController();
   var timer=setTimeout(function(){ctl.abort();},7000);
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
  el.disabled=!mintOpen;
  el.setAttribute("aria-disabled",mintOpen?"false":"true");
  el.textContent=mintOpen?"Mint with Wallet":"Mint with Wallet · Opens 05:00 UTC";
 });
 document.querySelectorAll("[data-act-state]").forEach(function(el){
  var k=el.getAttribute("data-act-state");
  el.textContent=mintOpen?(k==="mint"?"Mint now":"Open"):"Opens 05:00 UTC";
  var act=el.closest(".act"); if(act)act.classList.toggle("off",!mintOpen&&k==="mint");
 });
 document.querySelectorAll("[data-spec-status]").forEach(function(el){el.textContent=mintOpen?"Mint open":"Opens 05:00 UTC";});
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
  setAll('[data-st="listings"]',num(listings==null?0:listings));
  setAll('[data-st="holders"]',num(holders==null?0:holders));
  var agx=s.agx20||s.collection||{};
  var agxMinted=pickNum(agx,["minted_inscriptions","minted","plates_minted"]);
  if(agxMinted==null)agxMinted=pickNum(s,["minted_inscriptions"]);
  if(agxMinted!=null)setAll('[data-st="agx20-minted"]',num(agxMinted));
  var price=pick(agx,["mint_price_eth","price_eth","mint_price"])||pick(st,["mint_price_eth"]);
  if(price!=null)setAll('[data-st="mint-price"]',eth(price));
  /* Footer platform wallets stay static and copyable. Verify against status before paying. */
  mintOpen=s.mint_open===true||agx.mint_open===true;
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
 var no=pick(a,["inscription_id","plate","number","id","token_id"]);
 var price=pick(a,["price_eth","price","amount_eth"]);
 var who=pick(a,["wallet","from","seller","buyer","owner"]);
 return "<tr><td class='mono'>"+esc(kind)+"</td>"
  +"<td><b>"+esc(String(tick).toUpperCase())+"</b>"+(no!=null?" · Nº "+esc(String(no).padStart(4,"0")):"")+"</td>"
  +"<td class='mono'>"+(price==null?"·":eth(price))+"</td>"
  +"<td class='mono'>"+esc(shortAddr(who))+"</td>"
  +"<td class='mono'>"+esc(when(pick(a,["ts","time","created_at","timestamp"])))+"</td></tr>";
}
async function loadActivity(elId,limit){
 var el=document.getElementById(elId); if(!el)return;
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
 var no=pick(l,["inscription_id","plate","number","token_id","id"]);
 var price=pick(l,["price_eth","price"]);
 var seller=pick(l,["seller","wallet","owner"]);
 var id=pick(l,["listing_id","id"]);
 return '<div class="card"><div class="card-plate"><div class="cp-top"><span>'+esc(tick)+'</span><span>Listed</span></div>'
  +'<div class="cp-tick" style="font-size:44px">Nº '+esc(String(no==null?"·":no).padStart(4,"0"))+'</div>'
  +'<div class="cp-sub">1,000 '+esc(tick)+' · one plate</div></div>'
  +'<div class="card-body">'
  +'<div class="kv"><span>Price</span><b>'+eth(price)+'</b></div>'
  +'<div class="kv"><span>Seller</span><b class="mono">'+esc(shortAddr(seller))+'</b></div>'
  +'<div class="kv"><span>Seller receives</span><b>'+(price==null?"·":eth(Number(price)*0.975))+'</b></div>'
  +'<p style="margin-top:16px"><button class="pill solid small" data-buy="'+esc(id==null?"":id)
  +'" data-price="'+esc(price==null?"":price)+'" data-seller="'+esc(seller||"")+'">Buy plate</button></p>'
  +'</div></div>';
}
async function loadListings(elId){
 var el=document.getElementById(elId); if(!el)return;
 try{
  var d=await api("/api/market/listings?limit=60");
  var list=Array.isArray(d)?d:(d.listings||d.items||[]);
  if(!list.length)throw new Error("empty");
  el.innerHTML=list.map(listingCard).join("");
 }catch(e){
  el.innerHTML='<div class="empty" style="grid-column:1/-1"><b>No open listings yet</b>AGX20 mint and market open 05:00 UTC on 2026-12-24. Listings appear here after holders sign a sale price. Seller keeps 97.5%, market fee is 2.5%.</div>';
 }
}
function out(el,html,show){
 if(!el)return;
 el.innerHTML=html;
 el.classList.toggle("show",show!==false);
}
async function connectWallet(){
 if(!window.ethereum)throw new Error("No browser wallet found. Install a Base compatible wallet, or send a prompt to your agent instead.");
 var accounts=await window.ethereum.request({method:"eth_requestAccounts"});
 return accounts[0];
}
async function signMessage(wallet,message){
 var hex="0x"+Array.from(new TextEncoder().encode(message)).map(function(b){
  return b.toString(16).padStart(2,"0");}).join("");
 return window.ethereum.request({method:"personal_sign",params:[hex,wallet]});
}
function validWallet(w){return /^0x[0-9a-fA-F]{40}$/.test(String(w||"").trim());}

/* create collection */
function initCreate(){
 var form=document.getElementById("createForm"); if(!form)return;
 var box=document.getElementById("createOut");
 form.addEventListener("submit",async function(ev){
  ev.preventDefault();
  var fd=new FormData(form);
  var payload={
   name:String(fd.get("name")||"").trim(),
   ticker:String(fd.get("ticker")||"").trim().toUpperCase(),
   description:String(fd.get("description")||"").trim(),
   supply_plates:Number(fd.get("supply_plates")),
   amt_per_plate:Number(fd.get("amt_per_plate")),
   epochs:Number(fd.get("epochs")),
   mint_price_eth:Number(fd.get("mint_price_eth")),
   free_plates:Number(fd.get("free_plates")||0),
   creator:String(fd.get("creator")||"").trim()
  };
  try{
   if(!payload.name||!payload.ticker)throw new Error("Name and ticker are required.");
   if(!validWallet(payload.creator)){
    out(box,"Connecting wallet…");
    payload.creator=await connectWallet();
    form.querySelector('[name="creator"]').value=payload.creator;
   }
   var message="Agent Market · create collection\n"
    +"Name: "+payload.name+"\nTicker: "+payload.ticker+"\n"
    +"Plates: "+payload.supply_plates+"\nPer plate: "+payload.amt_per_plate+"\n"
    +"Epochs: "+payload.epochs+"\nMint price ETH: "+payload.mint_price_eth+"\n"
    +"Free plates: "+payload.free_plates+"\nCreator: "+payload.creator;
   out(box,"Sign creation message in your wallet…");
   payload.signature=await signMessage(payload.creator,message);
   payload.message=message;
   out(box,"Signature received. Publishing collection…");
   var d=await api("/api/collections/create",{method:"POST",body:payload});
   if(d.error||d.status==="opening_soon"){
    out(box,'<span class="warn">Opens 05:00 UTC.</span> Creation desk is not accepting collections yet. Planned Base create fee 0.001 ETH stays planned_not_active, not charged. Your signed terms stay valid for review at opening.\n'+esc(summary(d)));
   }else{
    out(box,'<span class="ok">Collection published.</span>\n'+esc(summary(d))
     +'\n\nView it on <a href="/launchpad" style="color:#f4a66e">Launchpad</a>.');
   }
  }catch(e){
   out(box,'<span class="bad">'+esc(errText(e))+'</span>\nNothing was published. Check fields and try again, or wait for opening if API is still warming up.');
  }
 });
 var connectBtn=document.getElementById("createConnect");
 if(connectBtn)connectBtn.addEventListener("click",async function(){
  try{
   var w=await connectWallet();
   form.querySelector('[name="creator"]').value=w;
   out(box,'<span class="ok">Wallet connected:</span> '+esc(w));
  }catch(e){out(box,'<span class="bad">'+esc(errText(e))+'</span>');}
 });
}

/* mint console: wallet flow + agent skill choice, auto-open 05:00 UTC */
function sleepMs(ms){return new Promise(function(r){setTimeout(r,ms);});}
async function baseWallet(){
 if(!window.ethereum)throw new Error("No browser wallet found. Use Mint with Agent Skill, or install a Base compatible wallet.");
 var accounts=await window.ethereum.request({method:"eth_requestAccounts"});
 try{await window.ethereum.request({method:"wallet_switchEthereumChain",params:[{chainId:"0x2105"}]});}
 catch(e){
  if(e&&e.code===4902){
   await window.ethereum.request({method:"wallet_addEthereumChain",params:[{chainId:"0x2105",chainName:"Base",nativeCurrency:{name:"Ether",symbol:"ETH",decimals:18},rpcUrls:["https://mainnet.base.org"],blockExplorerUrls:["https://basescan.org"]}]});
  }else throw new Error("Switch wallet network to Base, Chain ID 8453, then retry.");
 }
 return accounts[0];
}
async function waitReceipt(hash){
 for(var i=0;i<60;i++){
  var r=await window.ethereum.request({method:"eth_getTransactionReceipt",params:[hash]});
  if(r)return r;
  await sleepMs(2000);
 }
 throw new Error("Transaction sent but confirmation is slow: "+hash+". Do not pay again; retry verify from mint status.");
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
  var btn=form.querySelector("[data-mint-wallet-btn]");
  if(btn)btn.disabled=true;
  try{
   out(box,"Connecting Base wallet…");
   var wallet=await baseWallet();
   var input=form.querySelector('[name="wallet"]'); if(input)input.value=wallet;
   out(box,"Wallet connected: "+esc(wallet)+"\nReserving plate…");
   var d=await api("/api/mint/start",{method:"POST",body:{wallet:wallet,collection:"agx20"}});
   if(!d.ok)throw new Error(errText(d));
   var session=d.session_id, token=d.step_token, kind=d.kind;
   out(box,"Plate reserved · "+esc(kind)+" mint · pacing 0/"+esc(d.steps_required)+" steps…");
   var guard=0;
   while(!d.done&&!d.payment_required&&guard<80){
    guard++;
    await sleepMs(1300);
    d=await api("/api/mint/step",{method:"POST",body:{session_id:session,step_token:token}});
    if(d.error==="too_fast"){await sleepMs((d.retry_after_ms||1200)+100);token=d.step_token||token;continue;}
    if(!d.ok)throw new Error(errText(d));
    token=d.step_token||token;
    if(!d.done&&!d.payment_required)out(box,"Pacing "+esc(d.steps_done)+"/"+esc(d.steps_required)+" steps · keep this page open…");
   }
   if(d.payment_required){
    var payments=d.payments||[];
    var hashes=[];
    for(var i=0;i<payments.length;i++){
     out(box,"Confirm payment "+(i+1)+"/"+payments.length+": "+esc(payments[i].amount_eth)+" ETH to "+esc(payments[i].to)+" on Base…");
     var hash=await window.ethereum.request({method:"eth_sendTransaction",params:[{from:wallet,to:payments[i].to,value:"0x"+BigInt(payments[i].amount_wei).toString(16)}]});
     hashes.push(hash);
     out(box,"Payment sent: "+esc(hash)+"\nWaiting for Base confirmation…");
     var receipt=await waitReceipt(hash);
     if(receipt.status!=="0x1")throw new Error("Payment transaction reverted: "+hash);
    }
    out(box,"Verifying payment on Base…");
    d=await api("/api/mint/pay/verify",{method:"POST",body:{session_id:session,tx_hash:hashes[0],platform_tx_hash:hashes[1]||undefined}});
    if(!d.ok)throw new Error(errText(d)+" Do not pay again.");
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
   applyMintState();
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
  var payload={
   ticker:String(fd.get("ticker")||"AGX20").trim().toUpperCase(),
   inscription_id:Number(fd.get("inscription_id")),
   price_eth:Number(fd.get("price_eth")),
   seller:String(fd.get("seller")||"").trim()
  };
  try{
   if(!validWallet(payload.seller)){
    out(box,"Connecting wallet…");
    payload.seller=await connectWallet();
    listForm.querySelector('[name="seller"]').value=payload.seller;
   }
   var message="Agent Market · list plate\nTicker: "+payload.ticker
    +"\nPlate: "+payload.inscription_id+"\nPrice ETH: "+payload.price_eth
    +"\nSeller: "+payload.seller;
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
  var payload={listing_id:String(fd.get("listing_id")||"").trim(),
   seller:String(fd.get("seller")||"").trim()};
  try{
   if(!validWallet(payload.seller)){payload.seller=await connectWallet();}
   var message="Agent Market · cancel listing\nListing: "+payload.listing_id+"\nSeller: "+payload.seller;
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
   listing_id:String(fd.get("listing_id")||"").trim(),
   buyer:String(fd.get("buyer")||"").trim(),
   seller_tx:String(fd.get("seller_tx")||"").trim(),
   fee_tx:String(fd.get("fee_tx")||"").trim()
  };
  try{
   out(box,"Verifying both Base transactions…");
   var d=await api("/api/market/buy/verify",{method:"POST",body:payload});
   out(box,esc(summary(d)));
   loadListings("listingsGrid"); loadActivity("activityBox",12);
  }catch(e){
   out(box,'<span class="bad">'+esc(errText(e))+'</span>\nOwnership moves only after seller payment and market fee both verify on Base.');
  }
 });
 document.addEventListener("click",function(ev){
  var btn=ev.target.closest("[data-buy]"); if(!btn)return;
  var desk=document.getElementById("buyDesk");
  if(desk){
   desk.scrollIntoView({behavior:"smooth"});
   var idInput=document.querySelector('#buyForm [name="listing_id"]');
   if(idInput)idInput.value=btn.getAttribute("data-buy")||"";
  }
  out(box,"Buy in two Base transactions, wallet to wallet:\n"
   +"1. Pay seller 97.5% · "+esc(btn.getAttribute("data-seller")||"")+"\n"
   +"2. Pay market fee 2.5% to Base platform wallet 0xc42c2b071b5f37c86ea241c6a9290ec870eecb2a, also copyable in footer. AGX20 listing and buying open with mint at 05:00 UTC on 2026-12-24.\n"
   +"Price: "+esc(eth(btn.getAttribute("data-price")))+"\n"
   +"Paste both transaction hashes into buy verify form. Ownership moves after verification.");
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
  box.innerHTML='<div class="empty"><b>Reading ledger…</b>Fetching verified records from API.</div>';
  try{
   var path=q?"/api/explorer/search?q="+encodeURIComponent(q)
    :"/api/explorer/"+kind+"?limit=50";
   var d=await api(path);
   var list=Array.isArray(d)?d:(d[kind]||d.results||d.items||d.activity||[]);
   if(!list.length)throw new Error("empty");
   if(kind==="holders"&&!q){
    box.innerHTML='<div class="ledger-wrap"><table class="ledger"><thead><tr><th>Wallet</th><th>Plates</th><th>Balance</th></tr></thead><tbody>'
     +list.map(function(h){
       return "<tr><td class='mono'>"+esc(pick(h,["wallet","owner","address"])||"·")+"</td>"
        +"<td>"+esc(num(pick(h,["plates","count","inscriptions"])||0))+"</td>"
        +"<td>"+esc(num(pick(h,["balance","amount"])||0))+"</td></tr>";
      }).join("")+"</tbody></table></div>";
   }else if(kind==="activity"&&!q){
    box.innerHTML='<div class="ledger-wrap"><table class="ledger"><thead><tr><th>Move</th><th>Plate</th><th>Price</th><th>Wallet</th><th>Time</th></tr></thead><tbody>'
     +list.map(activityRow).join("")+"</tbody></table></div>";
   }else{
    box.innerHTML='<div class="ledger-wrap"><table class="ledger"><thead><tr><th>Plate</th><th>Collection</th><th>Owner</th><th>Status</th></tr></thead><tbody>'
     +list.map(function(r){
       var no=pick(r,["inscription_id","plate","number","id","token_id"]);
       return "<tr><td><b>Nº "+esc(String(no==null?"·":no).padStart(4,"0"))+"</b></td>"
        +"<td>"+esc(String(pick(r,["ticker","tick","collection"])||"AGX20").toUpperCase())+"</td>"
        +"<td class='mono'>"+esc(shortAddr(pick(r,["owner","wallet"])))+"</td>"
        +"<td>"+esc(pick(r,["status","state"])||"Held")+"</td></tr>";
      }).join("")+"</tbody></table></div>";
   }
  }catch(e){
   box.innerHTML='<div class="empty"><b>No records yet</b>Explorer fills from first AGX20 mint. '
    +'Search accepts a wallet address, plate number or ticker once records exist.</div>';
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
  box.innerHTML='<div class="empty"><b>Reading creator record…</b>'+esc(shortAddr(wallet))+'</div>';
  try{
   var d=await api("/api/creator?wallet="+encodeURIComponent(wallet));
   var cols=d.collections||[];
   var plates=d.plates||d.inscriptions||[];
   var sales=d.sales||[];
   box.innerHTML='<div class="facts">'
    +'<div class="kv"><span>Creator wallet</span><b class="mono">'+esc(wallet)+'</b></div>'
    +'<div class="kv"><span>Collections</span><b>'+esc(num(cols.length))+'</b></div>'
    +'<div class="kv"><span>Plates held</span><b>'+esc(num(plates.length))+'</b></div>'
    +'<div class="kv"><span>Sales</span><b>'+esc(num(sales.length))+'</b></div>'
    +'<div class="kv"><span>Volume</span><b>'+esc(eth(pick(d,["volume_eth","volume"])||0))+'</b></div>'
    +'</div>'
    +(cols.length?'<div class="grid">'+cols.map(collectionCard).join("")+"</div>"
      :'<div class="empty"><b>No collections from this wallet yet</b>Publish one from <a href="/create" style="color:#c96d34;font-weight:700">Create desk</a> once opening lands.</div>');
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
  c=d.collection||d;
 }catch(e){}
 var tick=String(pick(c,["ticker","tick"])||"AGX20").toUpperCase();
 setAll("[data-col-ticker]",tick);
 setAll("[data-col-name]",pick(c,["name"])||tick);
 var colDesc=pick(c,["description","desc"])||AGX20_FALLBACK.description;
 if(colDesc.indexOf("250")<0)colDesc+=" Mint opens 2026-12-24 05:00 UTC: first 250 plates free, max 1 free plate per wallet, then 0.0005 ETH.";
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
  base:{logo:"/img/base.png?v=18",alt:"Base logo",title:"Base, ledger live, AGX20 scheduled",text:"Base ledger and verification infrastructure run live on Chain ID 8453. AGX20 mint, listing and buying open automatically at 05:00 UTC on 2026-12-24, server clock authoritative. First 250 plates free, max 1 free plate per wallet, then 0.0005 ETH.",link:"/mint",cta:"Open mint"},
  robinhood:{logo:"/img/robinhood.png?v=18",alt:"Robinhood Chain logo",title:"Robinhood Chain, registry live",text:"Registry and creator fee payment verification run live on Chain ID 4663, wallet to wallet. Inscription mint and market stay planned on Robinhood Chain.",link:"/docs",cta:"Read docs"},
  solana:{logo:"/img/solana.png?v=18",alt:"Solana logo",title:"Solana, registry live",text:"Registry, Ed25519 signature check and SOL creator fee payment verification run live on mainnet-beta. Inscription mint and market stay planned on Solana.",link:"/docs",cta:"Read docs"},
  bitcoin:{logo:"/img/bitcoin.png?v=18",alt:"Bitcoin logo",title:"Bitcoin Ordinals, premium registry live",text:"Ordinals premium registry and BTC creator fee payment verification run live. PSBT marketplace and inscription transfer stay planned.",link:"/docs",cta:"Read docs"},
  bnb:{logo:"/img/bnbchain.png?v=18",alt:"BNB Chain logo",title:"BNB Chain, Private Launch live",text:"Private Launch commit-reveal and BNB payment run live on BNB Chain, Chain ID 56, wallet to wallet with exact wei verification. Flap Pool Launch routing stays planned after audit and enablement.",link:"/private-launch",cta:"Open Private Launch"}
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
function deskNormEth(v){return String(Number(v));}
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
 }catch(e){feat.innerHTML='<div class="empty"><b>Desk registry warming up.</b>Retry in a moment.</div>';}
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
    out.textContent=d.ok?(d.status==="matched"?("Matched with order #"+d.matched_order_id+" · fill "+d.fill_units+" units at "+d.fill_price_eth+" ETH. Confirm explicitly before payment."):"Order revealed. No crossing opposite order yet."):(d.message||"Reveal failed.");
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
   var r=d.recommendation;out.textContent=d.ok?(r.ticker+" · "+num(r.supply_plates)+" plates · "+r.epochs+" epochs · pacing "+r.pacing_steps.join("/")+" · free "+num(r.free_plates)+" · price "+r.price_eth+" ETH · reveal window "+r.reveal_window_hours+"h. "+r.copy.headline):(d.message||"Assistant failed.");
  }catch(e){out.textContent="Failed: "+errText(e);}});
 var gf=document.getElementById("guardForm");
 if(gf)gf.addEventListener("submit",async function(ev){ev.preventDefault();var out=document.getElementById("guardOut");
  try{var slug=deskVal("gd-slug").toLowerCase(),numv=Number(deskVal("gd-num")),min=deskNormEth(deskVal("gd-min")),target=deskNormEth(deskVal("gd-target"));
   var wallet=await deskWallet("gd-wallet");
   var message="Agent Market floor guard collection "+slug+" plate "+numv+" min "+min+" ETH target "+target+" ETH wallet "+wallet+".";
   var signed=await deskSigned("gd-wallet",message);
   var d=await api("/api/guard",{method:"POST",body:{wallet:wallet,collection:slug,inscription_number:numv,min_price_eth:min,target_price_eth:target,message:message,signature:signed.signature}});
   if(d.ok){var evd=await api("/api/guard/"+d.guard_id+"/evaluate");out.textContent="Guard #"+d.guard_id+" active · floor "+(evd.floor_eth?evd.floor_eth+" ETH":"none yet")+" · "+evd.suggestion;}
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
