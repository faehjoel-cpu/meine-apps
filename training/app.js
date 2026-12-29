/* Eigenständige iPhone-Version: Daten bleiben auf diesem Gerät */
(() => {
const KEY = 'trainingsbuch.v1';
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); };
const say = (t) => { const e = document.getElementById('toast'); e.textContent = t; e.hidden = false; setTimeout(() => { e.hidden = true; }, 3000); };
const SAVED = 'trainingsbuch.gesichert';
const saved = () => { localStorage.setItem(SAVED, String(Date.now())); document.querySelectorAll('.tb-hint').forEach((e) => e.remove()); };
if (!localStorage.getItem(SAVED)) localStorage.setItem(SAVED, String(Date.now()));
window.TB_APP = { hint: () => (Date.now() - Number(localStorage.getItem(SAVED)) > 30 * 864e5 && Object.keys(JSON.parse(localStorage.getItem(KEY) || '{}').workouts || {}).length ? '<button type="button" class="card mhint tb-hint" data-tb="save"><span><b>Zeit für eine Sicherung</b><span class="small muted">Tippen und in «Dateien» sichern</span></span><span aria-hidden="true">›</span></button>' : ''), html: () => `<section class="section"><h2 class="h2">Sicherung</h2>
  <p class="small muted" style="margin:0">Deine Trainings liegen nur auf diesem Gerät. Löschst du die App, sind sie ohne Sicherung weg.</p>
  <div class="row"><button type="button" class="btn primary" data-tb="save">Sicherung speichern</button><label class="btn" style="position:relative;overflow:hidden">Sicherung laden<input type="file" id="tb-file" accept=".json,application/json" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label></div>
  <div id="tb-ask" class="confirm calm" hidden><p>Die Trainings in dieser App werden durch die Sicherung ersetzt.</p><div class="row"><button type="button" class="btn primary" data-tb="yes">Ersetzen</button><button type="button" class="btn" data-tb="no">Abbrechen</button></div></div></section>` };
let next = null;
const apply = () => { localStorage.setItem(KEY, JSON.stringify(next)); localStorage.setItem(SAVED, String(Date.now())); location.hash = 'heute'; location.reload(); };
document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('[data-tb]'); if (!b) return;
  if (b.dataset.tb === 'yes') return apply();
  if (b.dataset.tb === 'no') { next = null; document.getElementById('tb-ask').hidden = true; return; }
  const f = new File([JSON.stringify({ app: 'trainingsbuch', data: JSON.parse(localStorage.getItem(KEY) || '{}') })], `trainingsbuch-sicherung-${today()}.json`, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); saved(); } catch (e) { if (e.name !== 'AbortError') say('Sichern fehlgeschlagen.'); } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); saved(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
});
document.addEventListener('change', async (ev) => {
  if (ev.target.id !== 'tb-file' || !ev.target.files[0]) return;
  const f = ev.target.files[0]; ev.target.value = '';
  try { const o = JSON.parse(await f.text()); if (o.app !== 'trainingsbuch' || !o.data || typeof o.data.workouts !== 'object') throw 0; next = o.data; }
  catch (e) { say('Das ist keine Sicherung vom Trainingsbuch.'); return; }
  const cur = JSON.parse(localStorage.getItem(KEY) || '{}');
  if (Object.keys(cur.workouts || {}).length || cur.active) document.getElementById('tb-ask').hidden = false; else apply();
});
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
