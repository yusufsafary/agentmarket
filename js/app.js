"use strict";
const FEEDS=[
 "https://agentmarket-api.houseartbase.workers.dev/api/discover",
 "https://api.agentmarket.exchange/api/discover"
];
const INK_CHAIN={chainId:"0xdef1",chainName:"Ink",nativeCurrency:{name:"Ether",symbol:"ETH",decimals:18},rpcUrls:["https://rpc-gel.inkonchain.com"],blockExplorerUrls:["https://explorer.inkonchain.com"]};
let pools=[],ethUsd=null,tab="trending",source="all",query="",sortKey=null,sortDir=-1,shown=30,updatedAt=0,feedName="";
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function money(v){v=+v||0;if(v>=1e9)return"$"+(v/1e9).toFixed(2)+"B";if(v>=1e6)return"$"+(v/1e6).toFixed(2)+"M";if(v>=1e3)return"$"+(v/1e3).toFixed(1)+"K";if(v>=1)return"$"+v.toFixed(2);if(v>0)return"$"+v.toPrecision(2);return"$0"}
function price(p){const usd=(+p.priceEth||0)*(ethUsd||0);if(!usd)return"—";if(usd>=0.01)return"$"+usd.toFixed(4);return"$"+usd.toPrecision(3)}
function age(ts){const s=Math.max(0,Math.floor(Date.now()/1000)-(+ts||0));if(s<3600)return Math.max(1,Math.floor(s/60))+"m";if(s<86400)return Math.floor(s/3600)+"h";return Math.floor(s/86400)+"d"}
function pct(v){v=+v||0;return`<span class="${v>=0?"pos":"neg"}">${v>=0?"+":""}${v.toFixed(1)}%</span>`}
function score(p){
 const vol=+p.volume24h||0,mc=+p.marketCap||0,liq=+p.liquidity||0,tr=+p.trades24h||0;
 let s=0;
 s+=Math.min(34,Math.log10(vol+1)*7);
 s+=Math.min(22,mc>0?(vol/mc)*26:0);
 s+=Math.min(18,Math.log10(tr+1)*6);
 s+=Math.min(16,Math.log10(liq+1)*3.4);
 s+=Math.max(0,10-Math.abs(+p.change24h||0)/14);
 if((+p.drawdown6h||0)>55)s-=12;
 if((+p.idleSec||0)>21600)s-=8;
 return Math.max(1,Math.min(99,Math.round(s)));
}
function flags(p){
 const f=[],liq=+p.liquidity||0,mc=+p.marketCap||0,vol=+p.volume24h||0;
 if(liq<3000)f.push(["warn","Thin liquidity. Small sells can move price hard."]);
 if(mc>0&&vol/mc>2.5)f.push(["warn","Volume runs far beyond market cap. Wash flow possible."]);
 if((+p.drawdown6h||0)>55)f.push(["warn","Deep drawdown inside 6 hours. Momentum already broke once."]);
 if((+p.idleSec||0)>21600)f.push(["warn","No trade for 6+ hours. Attention may have left."]);
 if((+p.change24h||0)>180)f.push(["warn","Vertical 24h move. Entry here chases heat."]);
 if(!f.length)f.push(["ok","No basic risk flag from live feed data. Holder concentration still needs a manual check."]);
 return f;
}
function wallet(){return localStorage.getItem("am_wallet")||""}
function watchKey(){return "am_watch_"+(wallet()||"guest").toLowerCase()}
function watchlist(){try{return JSON.parse(localStorage.getItem(watchKey())||"[]")}catch{return[]}}
function toggleWatch(ca){let w=watchlist();w=w.includes(ca)?w.filter(x=>x!==ca):[...w,ca];localStorage.setItem(watchKey(),JSON.stringify(w));render()}
function avatar(p){return p.image?`<img src="${esc(p.image)}" alt="" loading="lazy" onerror="this.outerHTML='<span class=avatar>${esc((p.ticker||"?")[0])}</span>'">`:`<span class="avatar">${esc((p.ticker||"?")[0])}</span>`}
async function loadFeed(){
 for(const url of FEEDS){
  try{const r=await fetch(url,{headers:{Accept:"application/json"}});if(!r.ok)continue;const d=await r.json();
   if(d&&d.pools&&d.pools.length){pools=d.pools;ethUsd=d.ethUsd;updatedAt=d.updatedAt;feedName="Hookit launch feed";return true}
  }catch(e){}
 }
 try{
  const [t,n]=await Promise.all([
   fetch("https://api.geckoterminal.com/api/v2/networks/ink/trending_pools?page=1&include=base_token").then(r=>r.json()),
   fetch("https://api.geckoterminal.com/api/v2/networks/ink/new_pools?page=1&include=base_token").then(r=>r.json())]);
  const inc={};[...(t.included||[]),...(n.included||[])].forEach(x=>inc[x.id]=x.attributes);
  const seen=new Set();pools=[];
  for(const d of[...(t.data||[]),...(n.data||[])]){
   const a=d.attributes,tk=inc[d.relationships?.base_token?.data?.id]||{};
   const ca=(tk.address||"").toLowerCase();if(!ca||seen.has(ca))continue;seen.add(ca);
   pools.push({name:tk.name||a.name,ticker:tk.symbol||"",image:tk.image_url||"",marketCap:+a.market_cap_usd||+a.fdv_usd||0,liquidity:+a.reserve_in_usd||0,change24h:+a.price_change_percentage?.h24||0,change1h:+a.price_change_percentage?.h1||0,volume24h:+a.volume_usd?.h24||0,volume1h:+a.volume_usd?.h1||0,trades24h:(a.transactions?.h24?.buys||0)+(a.transactions?.h24?.sells||0),priceEth:+a.base_token_price_native_currency||0,contractAddress:tk.address,launchedAt:Math.floor(Date.parse(a.pool_created_at)/1000),source:"gecko",description:"",twitter:"",website:""});
  }
  ethUsd=pools.length?null:ethUsd;updatedAt=Math.floor(Date.now()/1000);feedName="GeckoTerminal fallback";
  return pools.length>0;
 }catch(e){return false}
}
function filtered(){
 let rows=pools.slice();
 if(source!=="all")rows=rows.filter(p=>(p.source||"hookit")===source);
 if(query){const q=query.toLowerCase();rows=rows.filter(p=>(p.ticker+" "+p.name+" "+p.contractAddress).toLowerCase().includes(q))}
 if(tab==="watchlist"){const w=watchlist();rows=rows.filter(p=>w.includes(p.contractAddress))}
 const by={trending:(a,b)=>(+b.volume24h||0)-(+a.volume24h||0),
  new:(a,b)=>(+b.launchedAt||0)-(+a.launchedAt||0),
  gainers:(a,b)=>(+b.change24h||0)-(+a.change24h||0),
  volume:(a,b)=>(+b.volume1h||0)-(+a.volume1h||0),
  watchlist:(a,b)=>(+b.volume24h||0)-(+a.volume24h||0)};
 rows.sort(by[tab]||by.trending);
 if(sortKey)rows.sort((a,b)=>((+a[sortKey]||0)-(+b[sortKey]||0))*sortDir);
 return rows;
}
function render(){
 const rows=filtered(),w=watchlist();
 const tb=$("#rows");if(!tb)return;
 if(!rows.length){
  tb.innerHTML=`<tr><td colspan="9"><div class="empty"><b>Nothing here yet</b>${source!=="all"&&source!=="hookit"?"Launch feed for this source connects next. Hookit feed is live now.":"Try a wider search or another tab."}</div></td></tr>`;
 }else{
  tb.innerHTML=rows.slice(0,shown).map(p=>{const sc=score(p);return`<tr data-ca="${esc(p.contractAddress)}">
   <td><div class="tok">${avatar(p)}<div><b>$${esc(p.ticker||"?")}</b> <span class="badge">${esc((p.source||"hookit").toUpperCase())}</span><small>${esc(p.name||"")} · ${age(p.launchedAt)} old</small></div></div></td>
   <td class="m-meta">${price(p)}</td>
   <td class="m-meta">${pct(p.change24h)} <span style="color:var(--dim)">24h</span></td>
   <td class="m-hide">${money(p.volume24h)}</td>
   <td class="m-hide">${money(p.marketCap)}</td>
   <td class="m-hide">${money(p.liquidity)}</td>
   <td class="m-meta"><span class="score"><span class="score-bar"><i style="width:${sc}%"></i></span><b>${sc}</b></span></td>
   <td class="m-hide"><button class="star ${w.includes(p.contractAddress)?"on":""}" data-star="${esc(p.contractAddress)}" aria-label="Watch">★</button></td>
   <td class="m-buy"><a class="buy" href="https://www.hookit.fun/token/${esc(p.contractAddress)}" target="_blank" rel="noopener" data-buy>Buy</a></td>
  </tr>`}).join("");
 }
 $("#more").style.display=rows.length>shown?"block":"none";
 $("#count").textContent=rows.length.toLocaleString()+" tokens";
 const vol=pools.reduce((a,p)=>a+(+p.volume24h||0),0);
 $("#stat-tokens").textContent=pools.length.toLocaleString();
 $("#stat-volume").textContent=money(vol);
 $("#stat-new").textContent=pools.filter(p=>Date.now()/1000-(+p.launchedAt||0)<86400).length.toLocaleString();
 $("#updated").textContent=updatedAt?feedName+" · updated "+new Date(updatedAt*1000).toLocaleTimeString():"";
 const radar=pools.filter(p=>Date.now()/1000-(+p.launchedAt||0)<7200).sort((a,b)=>score(b)-score(a)).slice(0,3);
 $("#radar-list").innerHTML=radar.length?radar.map(p=>`<a class="radar-item" href="#" data-ca="${esc(p.contractAddress)}"><b>$${esc(p.ticker)}</b><span>Score ${score(p)} · ${money(p.volume24h)} vol · ${age(p.launchedAt)}</span></a>`).join(""):`<div class="radar-item"><b>Scanning</b><span>new launches appear here</span></div>`;
 $$("#rows tr[data-ca], .radar-item[data-ca]").forEach(el=>el.addEventListener("click",e=>{
  if(e.target.closest("[data-buy],[data-star]"))return;e.preventDefault();openToken(el.dataset.ca)}));
 $$("[data-star]").forEach(b=>b.addEventListener("click",e=>{e.stopPropagation();toggleWatch(b.dataset.star)}));
}
function openToken(ca){
 const p=pools.find(x=>x.contractAddress===ca);if(!p)return;
 const sc=score(p),w=watchlist();
 $("#modal").innerHTML=`
  <button class="close-x" onclick="closeModal()">✕</button>
  <div class="modal-head">${avatar(p)}<div><h2>$${esc(p.ticker||"?")}</h2><span class="badge">${esc((p.source||"hookit").toUpperCase())}</span> <span style="color:var(--muted)">${esc(p.name||"")} · ${age(p.launchedAt)} old</span></div></div>
  ${p.description?`<p class="desc">${esc(p.description)}</p>`:""}
  <div class="kv">
   <div><span>PRICE</span><b>${price(p)}</b></div>
   <div><span>AGENT SCORE</span><b>${sc} / 99</b></div>
   <div><span>MARKET CAP</span><b>${money(p.marketCap)}</b></div>
   <div><span>LIQUIDITY</span><b>${money(p.liquidity)}</b></div>
   <div><span>VOLUME 24H</span><b>${money(p.volume24h)}</b></div>
   <div><span>CHANGE 24H</span><b>${pct(p.change24h)}</b></div>
   <div><span>TRADES 24H</span><b>${(+p.trades24h||0).toLocaleString()}</b></div>
   <div><span>CONTRACT</span><b style="font-size:12px">${esc(p.contractAddress)}</b></div>
  </div>
  <h3 style="margin-top:8px">Rug Shield</h3>
  <div class="flags">${flags(p).map(f=>`<div class="flag ${f[0]}">${esc(f[1])}</div>`).join("")}</div>
  <button class="chip ${w.includes(ca)?"on":""}" id="modal-watch">${w.includes(ca)?"★ Watching":"☆ Add to watchlist"}</button>
  ${p.website?` <a class="chip" href="${esc(p.website)}" target="_blank" rel="noopener">Website</a>`:""}
  ${p.twitter?` <a class="chip" href="${esc(p.twitter.startsWith("http")?p.twitter:"https://x.com/"+p.twitter.replace("@",""))}" target="_blank" rel="noopener">X</a>`:""}
  <div class="trade-links">
   <a class="primary" href="https://www.hookit.fun/token/${esc(ca)}" target="_blank" rel="noopener">Buy on Hookit</a>
   <a href="https://pump.fun/coin/${esc(ca)}?chain=ink" target="_blank" rel="noopener">Trade on Pump.fun</a>
   <a href="https://www.sentry.trading/token/ink/${esc(ca)}" target="_blank" rel="noopener">Trade on Sentry</a>
   <a href="https://dexscreener.com/ink/${esc(ca)}" target="_blank" rel="noopener">Chart on DexScreener</a>
  </div>
  <p style="color:var(--dim);font-size:13px;margin-top:18px;line-height:1.6">Score reads live volume, liquidity, trade count, momentum and drawdown. Score is a signal, never a promise. Meme tokens can go to zero.</p>`;
 $("#modal-bg").classList.add("open");
 $("#modal-watch").addEventListener("click",()=>{toggleWatch(ca);openToken(ca)});
 history.replaceState(null,"","?ca="+ca);
}
function closeModal(){$("#modal-bg").classList.remove("open");history.replaceState(null,"",location.pathname)}
async function connectWallet(){
 const btn=$("#connect");
 if(!window.ethereum){btn.textContent="Install wallet";window.open("https://metamask.io/download/","_blank");return}
 try{
  const accounts=await window.ethereum.request({method:"eth_requestAccounts"});
  try{await window.ethereum.request({method:"wallet_switchEthereumChain",params:[{chainId:INK_CHAIN.chainId}]})}
  catch(e){if(e.code===4902)await window.ethereum.request({method:"wallet_addEthereumChain",params:[INK_CHAIN]})}
  localStorage.setItem("am_wallet",accounts[0]);paintWallet();render();
 }catch(e){btn.textContent="Connect wallet"}
}
function paintWallet(){const w=wallet();$("#connect").textContent=w?w.slice(0,6)+"…"+w.slice(-4):"Connect wallet"}
async function boot(){
 paintWallet();
 $("#connect").addEventListener("click",connectWallet);
 $$(".tabs button").forEach(b=>b.addEventListener("click",()=>{tab=b.dataset.tab;shown=30;$$(".tabs button").forEach(x=>x.classList.toggle("on",x===b));render()}));
 $$("[data-source]").forEach(b=>b.addEventListener("click",()=>{source=b.dataset.source;shown=30;$$("[data-source]").forEach(x=>x.classList.toggle("on",x===b));render()}));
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
 setInterval(async()=>{if(await loadFeed())render()},30000);
}
document.addEventListener("DOMContentLoaded",boot);
