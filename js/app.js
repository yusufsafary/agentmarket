"use strict";
const XLAYER={chainId:"0xc4",chainName:"X Layer",nativeCurrency:{name:"OKB",symbol:"OKB",decimals:18},rpcUrls:["https://rpc.xlayer.tech"],blockExplorerUrls:["https://www.oklink.com/x-layer"]};
let pools=[],tab="trending",source="all",query="",sortKey=null,sortDir=-1,shown=30,updatedAt=0;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>\"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function money(v){v=+v||0;if(v>=1e9)return"$"+(v/1e9).toFixed(2)+"B";if(v>=1e6)return"$"+(v/1e6).toFixed(2)+"M";if(v>=1e3)return"$"+(v/1e3).toFixed(1)+"K";if(v>=1)return"$"+v.toFixed(2);if(v>0)return"$"+v.toPrecision(2);return"$0"}
function priceFmt(v){v=+v||0;if(!v)return"-";if(v>=0.01)return"$"+v.toFixed(4);return"$"+v.toPrecision(3)}
function age(ts){const s=Math.max(0,Math.floor(Date.now()/1000)-(+ts||0));if(s<3600)return Math.max(1,Math.floor(s/60))+"m";if(s<86400)return Math.floor(s/3600)+"h";return Math.floor(s/86400)+"d"}
function pct(v){v=+v||0;return`<span class="${v>=0?"pos":"neg"}">${v>=0?"+":""}${v.toFixed(1)}%</span>`}
function score(p){
 const vol=+p.volume24h||0,mc=+p.marketCap||0,liq=+p.liquidity||0,tr=+p.trades24h||0,hold=+p.holders||0;
 let s=0;
 s+=Math.min(30,Math.log10(vol+1)*6.2);
 s+=Math.min(20,mc>0?(vol/mc)*24:0);
 s+=Math.min(16,Math.log10(tr+1)*5.4);
 s+=Math.min(14,Math.log10(liq+1)*3.1);
 s+=Math.min(10,Math.log10(hold+1)*4);
 if(p.proof)s+=6;
 if(p.migrated)s+=4;
 s+=Math.max(0,6-Math.abs(+p.change24h||0)/30);
 return Math.max(1,Math.min(99,Math.round(s)));
}
function flags(p){
 const f=[],liq=+p.liquidity||0,mc=+p.marketCap||0,vol=+p.volume24h||0;
 if(liq>0&&liq<3000)f.push(["warn","Thin cash depth. Small sells can move price hard."]);
 if(mc>0&&vol/mc>2.5)f.push(["warn","Volume runs far beyond market cap. Wash flow possible."]);
 if((+p.change24h||0)>300)f.push(["warn","Vertical 24h move. Entry here chases heat."]);
 if(p.source==="xeno"&&!p.proof)f.push(["warn","No quantum signed proof attached in Xeno feed."]);
 if(p.source==="xeno"&&!p.migrated)f.push(["warn","Still on launch curve. Migration progress "+Math.round((+p.migrationProgress||0)*100)+"%."]);
 if(!f.length)f.push(["ok","No basic risk flag from live feed data. Holder concentration still needs a manual check."]);
 return f;
}
function wallet(){return localStorage.getItem("amx_wallet")||""}
function watchKey(){return "amx_watch_"+(wallet()||"guest").toLowerCase()}
function watchlist(){try{return JSON.parse(localStorage.getItem(watchKey())||"[]")}catch{return[]}}
function toggleWatch(ca){let w=watchlist();w=w.includes(ca)?w.filter(x=>x!==ca):[...w,ca];localStorage.setItem(watchKey(),JSON.stringify(w));render()}
function avatar(p){return p.image?`<img src="${esc(p.image)}" alt="" loading="lazy" onerror="this.outerHTML='<span class=avatar>${esc((p.ticker||"?")[0])}</span>'">`:`<span class="avatar">${esc((p.ticker||"?")[0])}</span>`}
async function fetchXeno(){
 const r=await fetch("https://xeno.cash/api/tokens",{headers:{Accept:"application/json"}});
 if(!r.ok)throw new Error("xeno feed");
 const d=await r.json();
 return d.map(x=>({
  name:x.name,ticker:x.symbol,image:x.image||"",marketCap:+x.mcapUsd||0,
  liquidity:+(x.migration&&x.migration.raisedUsd)||0,change24h:+x.change24h||0,
  volume24h:+x.volume24hUsd||0,trades24h:+x.trades24h||0,holders:+x.holders||0,
  priceUsd:+x.priceUsd||0,contractAddress:x.address,creator:x.creator||"",
  launchedAt:+x.createdAt||0,source:"xeno",description:x.description||"",
  twitter:x.x||"",website:x.website||"",proof:!!x.proof,
  migrated:!!(x.migration&&x.migration.migrated),
  migrationProgress:+(x.migration&&x.migration.progress)||0,
  raisedOkb:+(x.migration&&x.migration.raised)||0,
  creatorFeesUsd:+x.creatorFeesUsd||0,athUsd:+x.athUsd||0,spark:x.spark||[],
  tradeUrl:"https://xeno.cash/token/"+x.address
 }));
}
async function fetchGecko(){
 const urls=["trending_pools","new_pools"].map(k=>`https://api.geckoterminal.com/api/v2/networks/x-layer/${k}?page=1&include=base_token`);
 const ds=await Promise.all(urls.map(u=>fetch(u).then(r=>r.json())));
 const inc={},seen=new Set(),out=[];
 ds.forEach(d=>(d.included||[]).forEach(x=>inc[x.id]=x.attributes));
 ds.forEach(d=>(d.data||[]).forEach(item=>{
  const a=item.attributes,tk=inc[item.relationships&&item.relationships.base_token&&item.relationships.base_token.data.id]||{};
  const ca=(tk.address||"").toLowerCase();if(!ca||seen.has(ca))return;seen.add(ca);
  const tx=a.transactions&&a.transactions.h24||{};
  out.push({name:tk.name||a.name,ticker:tk.symbol||"",image:tk.image_url||"",
   marketCap:+a.market_cap_usd||+a.fdv_usd||0,liquidity:+a.reserve_in_usd||0,
   change24h:+(a.price_change_percentage&&a.price_change_percentage.h24)||0,
   volume24h:+(a.volume_usd&&a.volume_usd.h24)||0,
   trades24h:(tx.buys||0)+(tx.sells||0),holders:0,priceUsd:+a.base_token_price_usd||0,
   contractAddress:tk.address,creator:"",launchedAt:Math.floor(Date.parse(a.pool_created_at)/1000)||0,
   source:"dex",description:"",twitter:"",website:"",proof:false,migrated:true,
   migrationProgress:1,raisedOkb:0,creatorFeesUsd:0,athUsd:0,spark:[],
   tradeUrl:"https://www.geckoterminal.com/x-layer/pools/"+a.address});
 }));
 return out;
}
async function loadFeed(){
 const results=await Promise.allSettled([fetchXeno(),fetchGecko()]);
 const merged=[],seen=new Set();
 results.forEach(r=>{if(r.status==="fulfilled")r.value.forEach(p=>{
  const k=p.contractAddress.toLowerCase();if(seen.has(k))return;seen.add(k);merged.push(p)})});
 pools=merged;updatedAt=Math.floor(Date.now()/1000);
 return pools.length>0;
}
function clonesOf(p){const t=(p.ticker||"").toUpperCase();return pools.filter(x=>x.contractAddress!==p.contractAddress&&(x.ticker||"").toUpperCase()===t)}
function creatorHistory(p){
 if(!p.creator)return[];
 return pools.filter(x=>x.creator&&x.creator.toLowerCase()===p.creator.toLowerCase()&&x.contractAddress!==p.contractAddress);
}
function verdict(p){
 const sc=score(p),cl=clonesOf(p),liq=+p.liquidity||0,hist=creatorHistory(p);
 const status=sc>=62?"Watch":(sc>=38?"Risky":"Avoid");
 const reasons=[];
 reasons.push(liq>=10000?"Cash depth "+money(liq)+" can absorb normal exits.":liq>=3000?"Cash depth "+money(liq)+" is workable, exits still move price.":liq>0?"Cash depth only "+money(liq)+". Exit can fail fast.":"Cash depth unavailable in feed. Verify pool before entry.");
 reasons.push(cl.length?cl.length+" other contract"+(cl.length>1?"s":"")+" share ticker $"+esc(p.ticker)+". Verify contract character by character.":"No duplicate ticker inside live feed.");
 reasons.push(p.proof?"Quantum signed proof attached. Launch terms carry a verifiable seal.":hist.length?"Creator wallet shows "+hist.length+" other launch"+(hist.length>1?"es":"")+" inside live feed.":"No quantum signed proof and no prior launch from creator inside live feed.");
 return{sc,status,reasons,cl,hist};
}
function exitInfo(p){
 const liq=+p.liquidity||0,cash=liq/2;
 const slip=usd=>cash>0?Math.min(99,(usd/(cash+usd))*100):99;
 return{cash,slip};
}
function verdictHTML(p){
 const v=verdict(p);
 return`<div class="verdict-box"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><b>$${esc(p.ticker)}</b><span class="status ${v.status.toLowerCase()}">${v.status.toUpperCase()}</span></div><div class="verdict-big">${v.sc}<small style="font-size:16px;color:var(--muted)"> / 99</small></div><ul>${v.reasons.map(r=>`<li>${r}</li>`).join("")}</ul></div>`;
}
function sparkSVG(p){
 const s=(p.spark||[]).filter(x=>+x>0);if(s.length<2)return"";
 const min=Math.min(...s),max=Math.max(...s),range=(max-min)||1;
 const pts=s.map((v,i)=>`${(i/(s.length-1)*100).toFixed(1)},${(52-((v-min)/range)*46).toFixed(1)}`).join(" ");
 return`<svg class="spark" viewBox="0 0 100 56" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="#ffffff" stroke-width="2.4"/></svg>`;
}
function renderCards(){
 if(!pools.length)return;
 const top=[...pools].sort((a,b)=>(+b.volume24h||0)-(+a.volume24h||0))[0];
 const byTicker={};pools.forEach(p=>{const t=(p.ticker||"").toUpperCase();(byTicker[t]=byTicker[t]||[]).push(p)});
 const dup=Object.entries(byTicker).filter(([t,a])=>t&&a.length>1).sort((a,b)=>b[1].length-a[1].length)[0];
 const exitP=[...pools].filter(p=>+p.liquidity>1000).sort((a,b)=>(+b.volume24h||0)-(+a.volume24h||0))[0]||top;
 const dv=$("#card-verdict"),dc=$("#card-clone"),de=$("#card-exit"),vp=$("#verdict-panel");
 if(dv)dv.innerHTML=verdictHTML(top)+sparkSVG(top);
 if(dc)dc.innerHTML=dup?`<div class="verdict-big">${dup[1].length}× $${esc(dup[0])}</div><p>${dup[1].length} different contracts share one ticker inside live feed. Clone Shield marks duplicates and pushes official contract verification.</p>`:`<div class="verdict-big">0 clones</div><p>No duplicate ticker inside live feed right now. Clone Shield rescans every refresh.</p>`;
 if(de){const e=exitInfo(exitP);de.innerHTML=`<div class="verdict-big">${money(e.cash)}</div><p>$${esc(exitP.ticker)} headline market cap ${money(exitP.marketCap)}, cash side near ${money(e.cash)}. Selling $100 slips about ${e.slip(100).toFixed(1)}%, selling $1,000 slips about ${e.slip(1000).toFixed(1)}%.</p>`}
 if(vp&&!vp.dataset.user)vp.innerHTML=verdictHTML(top);
 const mq=$("#marquee-track");
 if(mq){
  const items=[...pools].sort((a,b)=>(+b.volume24h||0)-(+a.volume24h||0)).slice(0,14)
   .map(p=>`<b>$${esc(p.ticker)}</b> ${money(p.volume24h)} vol · ${pct(p.change24h)}`).join(" &nbsp;◆&nbsp; ");
  mq.innerHTML=items+" &nbsp;◆&nbsp; "+items;
 }
}
function filtered(){
 let rows=pools.slice();
 if(source!=="all")rows=rows.filter(p=>p.source===source);
 if(query){const q=query.toLowerCase();rows=rows.filter(p=>(p.ticker+" "+p.name+" "+p.contractAddress).toLowerCase().includes(q))}
 if(tab==="watchlist"){const w=watchlist();rows=rows.filter(p=>w.includes(p.contractAddress))}
 const by={trending:(a,b)=>(+b.volume24h||0)-(+a.volume24h||0),
  new:(a,b)=>(+b.launchedAt||0)-(+a.launchedAt||0),
  gainers:(a,b)=>(+b.change24h||0)-(+a.change24h||0),
  volume:(a,b)=>(+b.trades24h||0)-(+a.trades24h||0),
  watchlist:(a,b)=>(+b.volume24h||0)-(+a.volume24h||0)};
 rows.sort(by[tab]||by.trending);
 if(sortKey)rows.sort((a,b)=>((+a[sortKey]||0)-(+b[sortKey]||0))*sortDir);
 return rows;
}
function render(){
 const rows=filtered(),w=watchlist(),tb=$("#rows");if(!tb)return;
 if(!rows.length){
  tb.innerHTML=`<tr><td colspan="9"><div class="empty"><b>Nothing here yet</b>Try a wider search or another tab.</div></td></tr>`;
 }else{
  tb.innerHTML=rows.slice(0,shown).map(p=>{const sc=score(p);return`<tr data-ca="${esc(p.contractAddress)}">
   <td><div class="tok">${avatar(p)}<div><b>$${esc(p.ticker||"?")}</b> <span class="badge">${esc(p.source==="xeno"?"XENO":"X LAYER DEX")}</span>${p.proof?' <span class="badge">SEALED</span>':""}<small>${esc(p.name||"")} · ${age(p.launchedAt)} old</small></div></div></td>
   <td class="m-meta">${priceFmt(p.priceUsd)}</td>
   <td class="m-meta">${pct(p.change24h)} <span style="color:var(--dim)">24h</span></td>
   <td class="m-hide">${money(p.volume24h)}</td>
   <td class="m-hide">${money(p.marketCap)}</td>
   <td class="m-hide">${p.holders?Number(p.holders).toLocaleString():"-"}</td>
   <td class="m-meta"><span class="score"><span class="score-bar"><i style="width:${sc}%"></i></span><b>${sc}</b></span></td>
   <td class="m-hide"><button class="star ${w.includes(p.contractAddress)?"on":""}" data-star="${esc(p.contractAddress)}" aria-label="Watch">★</button></td>
   <td class="m-buy"><a class="buy" href="${esc(p.tradeUrl)}" target="_blank" rel="noopener" data-buy>Trade</a></td>
  </tr>`}).join("");
 }
 const more=$("#more");if(more)more.style.display=rows.length>shown?"block":"none";
 const count=$("#count");if(count)count.textContent=rows.length.toLocaleString()+" tokens";
 const vol=pools.reduce((a,p)=>a+(+p.volume24h||0),0);
 const st=$("#stat-tokens");if(st)st.textContent=pools.length.toLocaleString();
 const sv=$("#stat-volume");if(sv)sv.textContent=money(vol);
 const sn=$("#stat-new");if(sn)sn.textContent=pools.filter(p=>Date.now()/1000-(+p.launchedAt||0)<86400).length.toLocaleString();
 const up=$("#updated");if(up)up.textContent=updatedAt?"Live Xeno + X Layer DEX feed · updated "+new Date(updatedAt*1000).toUTCString().slice(17,25)+" UTC · auto refresh 60s":"";
 const radar=pools.filter(p=>Date.now()/1000-(+p.launchedAt||0)<7200).sort((a,b)=>score(b)-score(a)).slice(0,3);
 const rl=$("#radar-list");
 if(rl)rl.innerHTML=radar.length?radar.map(p=>`<a class="radar-item" href="#" data-ca="${esc(p.contractAddress)}"><b>$${esc(p.ticker)}</b><span>Score ${score(p)} · ${money(p.volume24h)} vol · ${age(p.launchedAt)}</span></a>`).join(""):`<div class="radar-item"><b>Scanning</b><span>fresh launches appear here</span></div>`;
 $$("#rows tr[data-ca], .radar-item[data-ca]").forEach(el=>el.addEventListener("click",e=>{
  if(e.target.closest("[data-buy],[data-star]"))return;e.preventDefault();openToken(el.dataset.ca)}));
 renderCards();
 $$("[data-star]").forEach(b=>b.addEventListener("click",e=>{e.stopPropagation();toggleWatch(b.dataset.star)}));
}
function openToken(ca){
 const p=pools.find(x=>x.contractAddress===ca);if(!p)return;
 const sc=score(p),w=watchlist(),v=verdict(p),e=exitInfo(p);
 $("#modal").innerHTML=`
  <button class="close-x" onclick="closeModal()">✕</button>
  <div class="modal-head">${avatar(p)}<div><h2>$${esc(p.ticker||"?")}</h2><span class="badge">${esc(p.source==="xeno"?"XENO":"X LAYER DEX")}</span>${p.proof?' <span class="badge">QUANTUM SEALED</span>':""} <span style="color:var(--muted)">${esc(p.name||"")} · ${age(p.launchedAt)} old</span></div></div>
  ${p.description?`<p class="desc">${esc(p.description.slice(0,420))}</p>`:""}
  ${sparkSVG(p)}
  <div class="kv">
   <div><span>PRICE</span><b>${priceFmt(p.priceUsd)}</b></div>
   <div><span>AGENT SCORE</span><b>${sc} / 99</b></div>
   <div><span>MARKET CAP</span><b>${money(p.marketCap)}</b></div>
   <div><span>CASH DEPTH</span><b>${money(p.liquidity)}</b></div>
   <div><span>VOLUME 24H</span><b>${money(p.volume24h)}</b></div>
   <div><span>CHANGE 24H</span><b>${pct(p.change24h)}</b></div>
   <div><span>TRADES 24H</span><b>${(+p.trades24h||0).toLocaleString()}</b></div>
   <div><span>HOLDERS</span><b>${p.holders?Number(p.holders).toLocaleString():"-"}</b></div>
   <div><span>MIGRATION</span><b>${p.source==="xeno"?(p.migrated?"Migrated":Math.round((+p.migrationProgress||0)*100)+"%"):"DEX pool"}</b></div>
   <div><span>CREATOR HISTORY</span><b>${v.hist.length} prior launch${v.hist.length===1?"":"es"} in feed</b></div>
   <div><span>CONTRACT</span><b style="font-size:12px">${esc(p.contractAddress)}</b></div>
   <div><span>CREATOR</span><b style="font-size:12px">${esc(p.creator||"-")}</b></div>
  </div>
  <h3 style="margin-top:8px">Agent Verdict · Clone Shield · Exit Reality</h3>${verdictHTML(p)}
  <p class="desc">Exit Reality: cash side near ${money(e.cash)}. Selling $100 slips about ${e.slip(100).toFixed(1)}%, selling $1,000 slips about ${e.slip(1000).toFixed(1)}%.</p>
  <h3>Rug Shield</h3>
  <div class="flags">${flags(p).map(f=>`<div class="flag ${f[0]}">${esc(f[1])}</div>`).join("")}</div>
  <button class="chip ${w.includes(ca)?"on":""}" id="modal-watch">${w.includes(ca)?"★ Watching":"☆ Add to watchlist"}</button>
  <button class="chip" id="modal-copy">Copy contract</button>
  ${p.website?` <a class="chip" href="${esc(p.website)}" target="_blank" rel="noopener">Website</a>`:""}
  ${p.twitter?` <a class="chip" href="${esc(p.twitter.startsWith("http")?p.twitter:"https://x.com/"+p.twitter.replace("@",""))}" target="_blank" rel="noopener">X</a>`:""}
  <div class="trade-links">
   <a class="primary" href="${esc(p.tradeUrl)}" target="_blank" rel="noopener">Trade ${p.source==="xeno"?"on Xeno":"via GeckoTerminal"}</a>
   <a href="https://www.oklink.com/x-layer/address/${esc(ca)}" target="_blank" rel="noopener">View on OKLink</a>
   <a href="https://xeno.cash" target="_blank" rel="noopener">Open Xeno</a>
   <a href="https://www.okx.com/xlayer" target="_blank" rel="noopener">X Layer home</a>
  </div>
  <p style="color:var(--dim);font-size:13px;margin-top:18px;line-height:1.6">Score reads live volume, cash depth, trades, holders, migration and proof status. Score is a signal, never a promise. Meme tokens can go to zero.</p>`;
 $("#modal-bg").classList.add("open");
 $("#modal-watch").addEventListener("click",()=>{toggleWatch(ca);openToken(ca)});
 $("#modal-copy").addEventListener("click",async ev=>{
  try{await navigator.clipboard.writeText(ca);ev.target.textContent="Copied"}catch{ev.target.textContent=ca}
 });
 history.replaceState(null,"","?ca="+ca);
}
function closeModal(){$("#modal-bg").classList.remove("open");history.replaceState(null,"",location.pathname)}
async function connectWallet(){
 const btn=$("#connect");
 if(!window.ethereum){btn.textContent="Install wallet";window.open("https://metamask.io/download/","_blank");return}
 try{
  const accounts=await window.ethereum.request({method:"eth_requestAccounts"});
  try{await window.ethereum.request({method:"wallet_switchEthereumChain",params:[{chainId:XLAYER.chainId}]})}
  catch(e){if(e.code===4902)await window.ethereum.request({method:"wallet_addEthereumChain",params:[XLAYER]})}
  localStorage.setItem("amx_wallet",accounts[0]);paintWallet();render();
 }catch(e){btn.textContent="Connect wallet"}
}
function paintWallet(){const w=wallet(),b=$("#connect");if(b)b.textContent=w?w.slice(0,6)+"…"+w.slice(-4):"Connect wallet"}
async function boot(){
 paintWallet();
 const c=$("#connect");if(c)c.addEventListener("click",connectWallet);
 if(!$("#rows"))return;
 $$(".tabs button").forEach(b=>b.addEventListener("click",()=>{tab=b.dataset.tab;shown=30;$$(".tabs button").forEach(x=>x.classList.toggle("on",x===b));render()}));
 $$("[data-source]").forEach(b=>b.addEventListener("click",()=>{source=b.dataset.source;shown=30;$$("[data-source]").forEach(x=>x.classList.toggle("on",x===b));render()}));
 const vb=$("#verdict-btn");
 if(vb)vb.addEventListener("click",()=>{
  const q=$("#search").value.trim().toLowerCase();
  const p=pools.find(x=>x.contractAddress.toLowerCase()===q)||pools.find(x=>(x.ticker||"").toLowerCase()===q.replace("$",""))||pools.find(x=>(x.name||"").toLowerCase().includes(q)&&q.length>2);
  const vp=$("#verdict-panel");
  if(vp){vp.dataset.user="1";vp.innerHTML=p?verdictHTML(p):`<div class="verdict-box"><b>Not inside live feed</b><ul><li>Contract may be brand new, cloned, or outside Xeno plus X Layer DEX coverage.</li><li>Verify contract on OKLink before any trade.</li></ul></div>`;vp.scrollIntoView({behavior:"smooth",block:"center"})}
 });
 $("#search").addEventListener("input",e=>{query=e.target.value.trim();shown=30;render()});
 $("#sort").addEventListener("change",e=>{const v=e.target.value;if(!v){sortKey=null}else{const[k,d]=v.split(":");sortKey=k;sortDir=+d}render()});
 $("#more").addEventListener("click",()=>{shown+=30;render()});
 $("#modal-bg").addEventListener("click",e=>{if(e.target.id==="modal-bg")closeModal()});
 document.addEventListener("keydown",e=>{if(e.key==="Escape")closeModal()});
 const startTab=new URLSearchParams(location.search).get("tab");
 if(startTab&&["trending","new","gainers","volume","watchlist"].includes(startTab)){tab=startTab;$$(".tabs button").forEach(x=>x.classList.toggle("on",x.dataset.tab===tab))}
 const ok=await loadFeed();
 if(!ok)$("#rows").innerHTML=`<tr><td colspan="9"><div class="empty"><b>Feed unavailable</b>Launch data could not load. Refresh in a moment.</div></td></tr>`;
 render();
 const ca=new URLSearchParams(location.search).get("ca");if(ca)openToken(ca);
 setInterval(async()=>{if(await loadFeed())render()},60000);
}
const I18N={
 en:{eyebrow:"X LAYER INTELLIGENCE TERMINAL · LIVE",h1:"Real, risky,<br>or <em>a clone?</em>",sub:"Paste any X Layer contract. One card answers real, risky, or clone, before any trade. Live Xeno launches and X Layer DEX pools, refreshed every 60 seconds.",bannerTitle:"$AGENT launching on Xeno",bannerSub:"Today Jan 2, 2027 · 08:00 UTC · Pair OKB · contract unpublished · ignore unofficial contracts",searchPh:"Contract, ticker, or name",verdictBtn:"Get verdict",statTokens:"TOKENS TRACKED",statVolume:"VOLUME 24H",statNew:"NEW IN 24H",radarH:"One card. One answer.",radarP:"Score, status and three plain reasons from live Xeno and X Layer DEX data, including quantum proof, migration, holders and creator history.",sigKicker:"LIVE SIGNALS",sigH:"Verdict, clone, exit.",sigP:"Three live reads from Xeno launches and X Layer DEX pools.",discKicker:"DISCOVER",discH:"Live X Layer flow.",discP:"Search, filter, sort. Open any row for a full verdict.",tab_trending:"Trending",tab_new:"New",tab_gainers:"Gainers",tab_volume:"Active",tab_watchlist:"Watchlist",srcAll:"All X Layer",cookieTitle:"Cookies, kept minimal.",cookieBody:"Essential storage remembers language, watchlist and wallet address on your device. No advertising cookies. Optional analytics stays off unless you accept.",cookieLink:"Read cookie notice",cookieEssential:"Essential only",cookieAccept:"Accept all"},
 zh:{eyebrow:"X LAYER 智能终端 · 实时",h1:"真实、风险，<br>还是<em>仿盘？</em>",sub:"粘贴任意 X Layer 合约。一张卡回答真实、风险还是仿盘，交易前先看清。Xeno 新盘与 X Layer DEX 池实时数据，每 60 秒刷新。",bannerTitle:"$AGENT 即将登陆 Xeno",bannerSub:"今天 2027年1月2日 · 08:00 UTC · OKB 交易对 · 合约未公布 · 勿信非官方合约",searchPh:"合约、代币或名称",verdictBtn:"获取判定",statTokens:"追踪代币",statVolume:"24H 交易量",statNew:"24H 新盘",radarH:"一张卡。一个答案。",radarP:"评分、状态与三条 plain 理由，来自 Xeno 与 X Layer DEX 实时数据，包括量子证明、迁移、持有人与创建者历史。",sigKicker:"实时信号",sigH:"判定、仿盘、退出。",sigP:"三条实时读数，来自 Xeno 新盘与 X Layer DEX 池。",discKicker:"发现",discH:"X Layer 实时流量。",discP:"搜索、筛选、排序。点开任意一行看完整判定。",tab_trending:"热门",tab_new:"新盘",tab_gainers:"涨幅",tab_volume:"活跃",tab_watchlist:"自选",srcAll:"全部 X Layer",cookieTitle:"Cookie，保持最少。",cookieBody:"必要存储只在您的设备上记住语言、自选与钱包地址。无广告 Cookie。可选分析默认关闭，接受后才开启。",cookieLink:"阅读 Cookie 说明",cookieEssential:"仅必要",cookieAccept:"全部接受"}
};
function applyLang(lang){
 const d=I18N[lang]||I18N.en;
 $$("[data-i18n]").forEach(el=>{const k=el.dataset.i18n;if(d[k])el.textContent=d[k]});
 $$("[data-i18n-html]").forEach(el=>{const k=el.dataset.i18nHtml;if(d[k])el.innerHTML=d[k]});
 $$("[data-i18n-ph]").forEach(el=>{const k=el.dataset.i18nPh;if(d[k])el.placeholder=d[k]});
 document.documentElement.lang=lang==="zh"?"zh-CN":"en";
 const t=$("#lang-toggle");if(t)t.textContent=lang==="zh"?"EN":"中文";
 localStorage.setItem("am_lang",lang);
}
function initChrome(){
 applyLang(localStorage.getItem("am_lang")==="zh"?"zh":"en");
 const t=$("#lang-toggle");
 if(t)t.addEventListener("click",()=>applyLang(localStorage.getItem("am_lang")==="zh"?"en":"zh"));
 const target=Date.UTC(2027,0,2,8,0,0);
 const tick=()=>{const el=$("#launch-count");if(!el)return;const ms=target-Date.now();
  if(ms<=0){el.textContent="WINDOW OPEN";return}
  const s=Math.floor(ms/1000),h=String(Math.floor(s/3600)).padStart(2,"0"),m=String(Math.floor(s%3600/60)).padStart(2,"0"),x=String(s%60).padStart(2,"0");
  el.textContent="IN "+h+":"+m+":"+x};
 tick();setInterval(tick,1000);
}

function paintCookie(){
 const choice=localStorage.getItem("am_cookie_choice")||"";
 const banner=$("#cookie-banner");
 if(banner){banner.hidden=!!choice;document.body.classList.toggle("cookie-open",!choice)}
 const status=$("#cookie-status");
 if(status)status.textContent=choice==="all"?"Accept all":choice==="essential"?"Essential only":"not set";
}
function initCookies(){
 paintCookie();
 $$("[data-cookie-choice]").forEach(b=>b.addEventListener("click",()=>{
  localStorage.setItem("am_cookie_choice",b.dataset.cookieChoice);paintCookie();
 }));
 $$("[data-cookie-open]").forEach(b=>b.addEventListener("click",()=>{
  const banner=$("#cookie-banner");if(banner){banner.hidden=false;document.body.classList.add("cookie-open");banner.scrollIntoView({behavior:"smooth",block:"end"})}
 }));
 $$("[data-cookie-reset]").forEach(b=>b.addEventListener("click",()=>{
  localStorage.removeItem("am_cookie_choice");paintCookie();
 }));
}
document.addEventListener("DOMContentLoaded",()=>{initChrome();initCookies();boot()});
