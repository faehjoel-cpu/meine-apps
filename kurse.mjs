// Holt öffentliche Kurse und Dividenden und schreibt sie in kurse.json. Allgemeine Titelliste, keine Bestände.
import { readFileSync, writeFileSync } from 'node:fs';
const LISTE = `^GSPC SPY QQQ AAPL MSFT GOOGL AMZN META NVDA TSLA NFLX ADBE CRM NOW SHOP ORCL AMD INTC AVGO UBER ABNB PYPL COIN PLTR SOFI HOOD
AXON FTNT PANW CRWD NVO LLY JNJ PFE UNH HIMS KO PEP MCD SBUX NKE WMT COST DIS V MA JPM BAC XPEV NIO LI BYDDY BABA
NESN.SW NOVN.SW UBSG.SW ZURN.SW ABBN.SW SREN.SW LONN.SW CHSPI.SW CHDVD.SW SSAC.SW VWRL.SW QYLD.SW TDIV.SW URNU.SW
IWDA.AS VWCE.DE VUSA.AS EMIM.AS SAP.DE ASML.AS BHP.AX PLS.AX 29M.AX LOT.AX PDN.AX AFM.V CCO.TO SHOP.TO`.split(/\s+/);
const UA = { 'user-agent': 'Mozilla/5.0' }, ENDE = Date.now() + 6 * 6e4;
const warte = ms => new Promise(r => setTimeout(r, ms)), r6 = n => +(+n).toPrecision(6);
async function holen(sym, range) {
  let err;
  for (let i = 0; i < 3 && Date.now() < ENDE; i++) {
    try {
      const r = await fetch(`https://query${1 + i % 2}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=${range}&interval=1d&events=div`, { headers: UA, signal: AbortSignal.timeout(15000) });
      if (r.ok) return (await r.json()).chart.result[0];
      err = r.status; await r.body?.cancel(); if (r.status === 404) break;
    } catch (e) { err = e.name; }
    await warte(2000 * (i + 1));
  }
  throw Error(sym + ' ' + err);
}
const tag = (t, m) => new Date((t + (m.gmtoffset || 0)) * 1000).toISOString().slice(0, 10);
function kurs(x) {
  const m = x.meta, c = x.indicators.quote[0].close || [], tage = (x.timestamp || []).map((t, i) => [tag(t, m), c[i]]).filter(a => a[1] > 0);
  const d = tag(m.regularMarketTime, m), vor = tage.filter(a => a[0] < d).pop();
  let cur = m.currency, f = 1; if (cur === 'GBp') { cur = 'GBP'; f = .01; }
  return { d, cur, f, preis: m.regularMarketPrice * f, chg: vor ? Math.round((m.regularMarketPrice / vor[1] - 1) * 1e4) / 100 : undefined };
}
let alt = { prices: {}, divs: [] }; try { alt = JSON.parse(readFileSync('kurse.json')); } catch {}
const fx = { CHF: 1 }, prices = { ...alt.prices }, divs = new Map(alt.divs.map(d => [d.id, d])), fehler = [];
for (const c of ['USD', 'EUR', 'AUD', 'CAD', 'GBP']) try { fx[c] = kurs(await holen(c + 'CHF=X', '5d')).preis; } catch (e) { fehler.push(e.message); }
for (const s of LISTE) {
  try {
    const x = await holen(s, '6mo'), k = kurs(x), w = fx[k.cur];
    if (!(k.preis > 0) || !w) throw Error(s + ' ohne Kurs');
    prices[s] = { chf: r6(k.preis * w), date: k.d, orig: r6(k.preis), cur: k.cur, chg: k.chg };
    for (const d of Object.values(x.events?.dividends || {})) {
      const ex = tag(d.date, x.meta), id = s + '-' + ex; if (divs.has(id)) continue;
      const c = d.currency || k.cur, g = c === 'GBp' ? .01 : k.f; if (!fx[c === 'GBp' ? 'GBP' : c]) continue;
      divs.set(id, { id, sym: s, exDate: ex, payDate: new Date(Date.parse(ex) + 9 * 864e5).toISOString().slice(0, 10), perShare: d.amount * g, cur: c, chf: r6(d.amount * g * fx[c === 'GBp' ? 'GBP' : c]), ca: true });
    }
  } catch (e) { fehler.push(e.message); }
  await warte(250);
}
if (fehler.length) console.log('Fehler:', fehler.join(', '));
if (fehler.length > LISTE.length / 2) process.exit(1);
const grenze = new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10);
writeFileSync('kurse.json', JSON.stringify({ updated: new Date().toISOString(), fx, prices, divs: [...divs.values()].filter(d => d.payDate > grenze) }));
console.log('OK', Object.keys(prices).length, 'Kurse,', divs.size, 'Dividenden');
