/* Eigenständige Version: Daten bleiben auf diesem Gerät, Kurse kommen von freien Kursdiensten */
const LS={get:(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){toast("Speicher voll")}}};
let SHOWSET=false,PMSG="",LASTF=0;
const getJ=async u=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);try{const r=await fetch(u,{signal:c.signal});if(!r.ok)throw Error(r.status);return await r.json()}finally{clearTimeout(t)}};
const COINS={BTC:"bitcoin",ETH:"ethereum",LINK:"chainlink",SOL:"solana",SUI:"sui",ASTER:"aster-2",XRP:"ripple",ADA:"cardano",DOT:"polkadot",DOGE:"dogecoin",LTC:"litecoin",BNB:"binancecoin",AVAX:"avalanche-2"};
const QUELLE="https://raw.githubusercontent.com/faehjoel-cpu/meine-apps/main/kurse.json";let GH=new Set(LS.get("pf-gh",[])),GHUPD=LS.get("pf-ghupd",null);
const r6=n=>+(+n).toPrecision(6);
const manual=()=>S.positions.filter(p=>p.sym&&!GH.has(p.sym)&&!/^XA[UG]G?-CHF$/.test(p.sym)&&!COINS[p.sym.split("-")[0]]);
function put(sym,e){const o=PMAP[sym];if(e.chg===undefined&&o&&o.chf>0){if(o.date<e.date){e.prev=o.chf}else e.prev=o.prev;if(e.prev>0)e.chg=Math.round((e.chf/e.prev-1)*1e4)/100}PMAP[sym]=e}
function commit(){LS.set("pf-prices",PMAP);applyPrices(PMAP)}
function softRender(){const a=document.activeElement;if(!a||!/INPUT|SELECT/.test(a.tagName))render()}
async function fetchFree(){
 const t=todayISO(),syms=[...new Set(S.positions.map(p=>p.sym).filter(Boolean))],errs=[];
 const coins=syms.filter(s=>/-(CHF|USD)$/.test(s)&&COINS[s.split("-")[0]]);
 const jobs=[];
 if(coins.length)jobs.push(getJ("https://api.coingecko.com/api/v3/simple/price?ids="+[...new Set(coins.map(s=>COINS[s.split("-")[0]]))].join(",")+"&vs_currencies=chf&include_24hr_change=true").then(r=>coins.forEach(s=>{const q=r[COINS[s.split("-")[0]]];if(q&&q.chf>0)put(s,{chf:r6(q.chf),date:t,orig:r6(q.chf),cur:"CHF",chg:Math.round((q.chf_24h_change||0)*100)/100})})).catch(()=>errs.push("Krypto")));
 const met=syms.filter(s=>/^XA[UG]G?-CHF$/.test(s));
 if(met.length)jobs.push((async()=>{const fx=(await getJ("https://api.frankfurter.dev/v1/latest?base=USD&symbols=CHF")).rates.CHF;for(const s of met){const q=await getJ("https://api.gold-api.com/price/"+s.slice(0,3));if(q.price>0)put(s,{chf:r6(q.price*fx/(s[3]==="G"?31.1035:1)),date:t,orig:r6(q.price),cur:"USD"})}})().catch(()=>errs.push("Gold/Silber")));
 await Promise.all(jobs);commit();
 return errs;
}
/* Aktien, ETF und Dividenden: GitHub schreibt mehrmals täglich kurse.json */
async function fetchGH(){
 const o=await getJ(QUELLE).catch(()=>getJ("../kurse.json"));
 Object.entries(o.prices).forEach(([s,q])=>{if(q.chf>0&&!(PMAP[s]&&PMAP[s].date>q.date))PMAP[s]=q});
 GH=new Set(Object.keys(o.prices));GHUPD=o.updated;LS.set("pf-gh",[...GH]);LS.set("pf-ghupd",GHUPD);
 const mine=new Set(S.positions.map(p=>p.sym));
 (o.divs||[]).forEach(d=>{if(mine.has(d.sym)&&!DIVLIST.some(x=>x.sym===d.sym&&Math.abs(new Date(x.exDate)-new Date(d.exDate))<=5*864e5))DIVLIST.push(d)});
 LS.set("pf-divs",DIVLIST);commit();
}
async function refresh(force){
 if(!S.positions.length||(!force&&Date.now()-LASTF<18e5))return;LASTF=Date.now();
 let errs=[];const[g,f]=await Promise.allSettled([fetchGH(),fetchFree()]);if(g.status==="rejected")errs.push("Aktien und ETF");errs.push(...(f.status==="rejected"?["Krypto"]:f.value));
 PMSG=errs.length?errs.join(" und ")+" konnten nicht geladen werden, es gelten die letzten Kurse.":"";
 applyDivs(DIVLIST);runPlans();snapshot();softRender();
}
async function start(){
 PMAP=LS.get("pf-prices",{});DIVLIST=LS.get("pf-divs",[]);
 $("#saveinfo").textContent="Gespeichert auf diesem Gerät";
 LOADED=true;render();navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{});
 await refresh(true);
}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh(false)});
async function backup(){
 const f=new File([JSON.stringify({app:"mein-portfolio",S,prices:PMAP,divs:DIVLIST})],"mein-portfolio-sicherung-"+todayISO()+".json",{type:"application/json"});
 if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f]})}catch(e){if(e.name!=="AbortError")toast("Sichern fehlgeschlagen")}return}
 const a=document.createElement("a");a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);
}
async function restore(f){
 try{const o=JSON.parse(await f.text());if(o.app!=="mein-portfolio"||!o.S||!["positions","plans","dividends"].every(k=>Array.isArray(o.S[k])))throw 0;
  if(S.positions.length&&!confirm("Die Daten in dieser App werden durch die Sicherung ersetzt. Weiter?"))return;
  S=o.S;DIVLIST=o.divs||[];PMAP=o.prices||{};LS.set("pf-divs",DIVLIST);LS.set("pf-prices",PMAP);lsSave();SHOWSET=false;render();toast(S.positions.length+" Positionen geladen");await refresh(true);
 }catch(e){toast("Das ist keine Sicherung von «Mein Portfolio»")}
}
const loadBtn=()=>`<label class="primary filebtn">Sicherung laden<input type="file" data-restore accept=".json,application/json"></label>`;
const welcome=()=>`<div class="card"><h2>Willkommen</h2><p style="line-height:1.5;margin:0 0 14px">Lade deine Sicherung, dann ist dein Portfolio wieder da. Oder erfasse unter <a href="#positionen" style="color:var(--blue)">Positionen</a> alles neu.</p>${loadBtn()}<div class="note">Deine Daten bleiben auf diesem Gerät.</div></div>`;
function setSheet(){const m=manual();
 return `<div class="ov" data-setclose><div class="sheet"><button class="x" data-setclose aria-label="Schliessen">✕</button><h2 style="margin:4px 0 16px;font-size:18px">Einstellungen</h2>
 ${PMSG?`<div class="warn">${esc(PMSG)}</div>`:""}
 <h2 style="font-size:15px;margin:0 0 8px">Kurse</h2>
 <button class="primary" data-refresh style="width:100%">Kurse jetzt aktualisieren</button>
 <div class="note">Kurse, Dividenden und Sparpläne laufen automatisch, sobald du die App öffnest.${GHUPD?" Aktien und ETF: Stand "+new Date(GHUPD).toLocaleString("de-CH",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})+"."+(Date.now()-new Date(GHUPD)>4*864e5?" Das ist schon älter, bitte auf GitHub nachsehen.":""):""} Zahltage von Dividenden sind teils geschätzt.${m.length?" Von Hand einzutragen: "+m.map(p=>esc(dn(p.name))).join(", ")+". Tippe dafür auf die Position.":""}</div>
 <h2 style="font-size:15px;margin:20px 0 8px">Sicherung</h2>
 <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="primary" data-backup>Sicherung speichern</button>${loadBtn()}</div>
 <div class="note">Deine Daten liegen nur auf diesem Gerät. Löschst du die App, sind sie ohne Sicherung weg.</div></div></div>`}
document.addEventListener("click",e=>{const q=s=>e.target.closest(s);
 if(q("[data-set]")){SHOWSET=true;render()}
 else if(q("[data-backup]"))backup();
 else if(q("[data-refresh]")){toast("Kurse werden geladen …");refresh(true)}
 else{const c=q("[data-setclose]");if(c&&(c.classList.contains("x")||e.target===c)){SHOWSET=false;render()}}});
document.addEventListener("change",e=>{const t=e.target;
 if(t.matches("[data-restore]")&&t.files[0]){const f=t.files[0];t.value="";restore(f)}});
if("serviceWorker" in navigator&&location.protocol==="https:")navigator.serviceWorker.register("sw.js").catch(()=>{});
