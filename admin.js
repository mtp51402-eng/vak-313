/* Admin console, storage and Firebase Realtime Database (REST) for the VAK app */
const LOCAL_KEY = 'vak_assessments_local_v1';
const PIN_KEY = 'vak_admin_hash';
const DEFAULT_CODE = 'ADMIN786';
const PIN_SALT = 'vak-v1:';
const cfg = window.VAKCFG;
let adminRecordsCache = [], selected = new Set(), isAdminUnlocked = false, isOpeningAdmin = false;
let cloudToken = null, cloudExp = 0;

const normCode = s => String(s || '').trim().toUpperCase();
const cloudOn = () => !!cfg.DB_URL && navigator.onLine !== false;
const lsGet = () => { try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]'); } catch (e) { return []; } };
const lsSet = a => { try { localStorage.setItem(LOCAL_KEY, JSON.stringify(a)); } catch (e) {} };
const readLocalRecords = lsGet;

/* ---------- admin code (only a SHA-256 hash is stored) ---------- */
async function hashCode(p) {
  const s = PIN_SALT + normCode(p);
  if (window.crypto && crypto.subtle) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
  }
  let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return 'x' + h.toString(16);
}
async function currentHash() { let h = null; try { h = localStorage.getItem(PIN_KEY); } catch (e) {} return h || hashCode(DEFAULT_CODE); }
async function isAdminCode(v) { v = String(v || ''); if (v.length < 4 || v.length > 64) return false; return (await hashCode(v)) === (await currentHash()); }

async function handleNameInput() {
  clearNameError();
  const v = $('participantName').value;
  if (!isOpeningAdmin && await isAdminCode(v)) await openStealthAdminPanel();
}
async function openStealthAdminPanel() {
  if (isOpeningAdmin) return;
  isOpeningAdmin = true; isAdminUnlocked = true;
  $('participantName').value = ''; clearNameError();
  $('submitValidationMsg').hidden = true; $('resultSection').hidden = true;
  const panel = $('adminPanelSection'); panel.hidden = false;
  await refreshAdminRecords();
  panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  isOpeningAdmin = false;
}
function closeStealthAdminPanel() {
  isAdminUnlocked = false; selected.clear();
  $('adminPanelSection').hidden = true;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function openPinDialog() {
  ['pinOld', 'pinNew', 'pinNew2'].forEach(i => $(i).value = '');
  $('pinMsg').textContent = ''; $('pinMsg').className = 'modal-msg';
  $('pinModal').hidden = false; $('pinOld').focus();
}
function closePinDialog() { $('pinModal').hidden = true; }
async function savePin() {
  const m = $('pinMsg'); m.className = 'modal-msg';
  const o = $('pinOld').value, n = $('pinNew').value, n2 = $('pinNew2').value;
  if (!(await isAdminCode(o))) { m.textContent = 'ഇപ്പോഴത്തെ അഡ്മിൻ കോഡ് തെറ്റാണ്.'; return; }
  if (n.trim().length < 6) { m.textContent = 'പുതിയ കോഡിന് കുറഞ്ഞത് 6 അക്ഷരം വേണം.'; return; }
  if (n !== n2) { m.textContent = 'രണ്ട് കോഡുകളും ഒരുപോലെയല്ല.'; return; }
  if (normCode(n) === normCode(o)) { m.textContent = 'പുതിയ കോഡ് പഴയതിൽ നിന്ന് വ്യത്യസ്തമായിരിക്കണം.'; return; }
  try { localStorage.setItem(PIN_KEY, await hashCode(n)); } catch (e) { m.textContent = 'സേവ് ചെയ്യാൻ കഴിഞ്ഞില്ല.'; return; }
  m.className = 'modal-msg ok'; m.textContent = 'അഡ്മിൻ കോഡ് മാറ്റി. ഇനി പുതിയ കോഡ് ഉപയോഗിക്കുക.';
  setTimeout(closePinDialog, 1400);
}

/* ---------- Firebase Realtime Database (REST) ---------- */
function dbUrl(path, auth) { return `${cfg.DB_URL}/${cfg.ROOT}/${path}.json` + (auth && cloudToken ? `?auth=${encodeURIComponent(cloudToken)}` : ''); }
async function fetchT(url, opt, ms) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms || 8000);
  try { return await fetch(url, { ...(opt || {}), signal: c.signal }); } finally { clearTimeout(t); }
}
async function cloudPut(rec) {
  const body = { ...rec }; delete body.synced; delete body.source;
  // keepalive: true -> ടാബ് അടച്ചാലും / ആപ്പ് മാറിയാലും ഉടൻ തുടങ്ങിയ അപ്‌ലോഡ് ബ്രൗസർ പശ്ചാത്തലത്തിൽ പൂർത്തിയാക്കും.
  const opts = { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true };
  // ചെറിയ നെറ്റ്‌വർക്ക് തടസ്സങ്ങളെ അതിജീവിക്കാൻ മൂന്ന് തവണ വരെ ശ്രമിക്കും.
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const r = await fetchT(dbUrl('records/' + encodeURIComponent(rec.id)), opts, 8000);
      if (r.ok) return true;
    } catch (e) { /* ശ്രമിച്ചുകൊണ്ടിരിക്കും */ }
    if (attempt < 3) await new Promise(res => setTimeout(res, 700 * attempt));
  }
  return false;
}
async function syncPending() {
  if (!cloudOn()) return;
  const list = lsGet(); let changed = false;
  for (const r of list) { if (r.synced !== false) continue; try { if (await cloudPut(r)) { r.synced = true; changed = true; } } catch (e) { break; } }
  if (changed) lsSet(list);
}
window.addEventListener('online', syncPending);
// ആപ്പ് മിനിമൈസ് ചെയ്യുമ്പോഴും ടാബ് മാറുമ്പോഴും കൂടി ഒരു അവസാന ശ്രമം നടത്തും (keepalive ഉള്ളതിനാൽ ഇത് വിശ്വസനീയമാണ്)
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') syncPending(); });
window.addEventListener('pagehide', syncPending);
setTimeout(syncPending, 1500);
setTimeout(syncPending, 8000);

async function saveResultToFirebaseAndLocal() {
  if (!latestResult) return;
  const rec = { ...latestResult, synced: false };
  lsSet([rec, ...lsGet().filter(r => r.id !== rec.id)].slice(0, 500));
  let cloud = false;
  if (cloudOn()) { try { cloud = await cloudPut(rec); } catch (e) {} }
  if (cloud) lsSet(lsGet().map(r => r.id === rec.id ? { ...r, synced: true } : r));
  if (isAdminUnlocked) await refreshAdminRecords();
}

/* ---------- admin cloud sign-in (Firebase Auth REST) ---------- */
const cloudAuthed = () => cloudToken && Date.now() < cloudExp;
async function cloudSignIn() {
  const st = $('cloudState');
  if (!cfg.API_KEY || !cfg.ADMIN_EMAIL) { st.textContent = 'config.js ൽ API_KEY, ADMIN_EMAIL ചേർക്കണം.'; return; }
  try {
    st.textContent = 'സൈൻ ഇൻ ചെയ്യുന്നു...';
    const r = await fetchT(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(cfg.API_KEY)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cfg.ADMIN_EMAIL, password: $('cloudPass').value, returnSecureToken: true })
    });
    const j = await r.json();
    if (!r.ok) { st.textContent = 'സൈൻ ഇൻ പരാജയപ്പെട്ടു: ' + ((j.error && j.error.message) || r.status); return; }
    cloudToken = j.idToken; cloudExp = Date.now() + (parseInt(j.expiresIn, 10) - 60) * 1000;
    $('cloudPass').value = ''; refreshAdminRecords();
  } catch (e) { st.textContent = 'ക്ലൗഡിലേക്ക് എത്താൻ കഴിഞ്ഞില്ല.'; }
}

async function refreshAdminRecords() {
  const st = $('firebaseStatusText'), cs = $('cloudState');
  const map = new Map(readLocalRecords().map(r => [r.id, { ...r, source: 'Local' }]));
  $('cloudBox').hidden = !(cfg.API_KEY && cfg.ADMIN_EMAIL);
  let note = 'ഈ ഉപകരണത്തിലെ റെക്കോർഡുകൾ';
  if (cloudAuthed() && cloudOn()) {
    try {
      const r = await fetchT(dbUrl('records', true), undefined, 12000);
      if (!r.ok) throw new Error(r.status);
      const j = (await r.json()) || {};
      Object.keys(j).forEach(k => map.set(k, { ...(map.get(k) || {}), ...j[k], id: k, source: 'Firebase' }));
      note = 'Firebase + ഈ ഉപകരണം'; cs.textContent = '☁ ക്ലൗഡ് ബന്ധിപ്പിച്ചു';
    } catch (e) { note = 'ക്ലൗഡ് വായിക്കാൻ കഴിഞ്ഞില്ല (Rules/Sign-in പരിശോധിക്കുക) — ഈ ഉപകരണത്തിലെ റെക്കോർഡുകൾ'; }
  } else if (cfg.API_KEY) cs.textContent = 'എല്ലാ ഉപകരണങ്ങളിലെയും റെക്കോർഡ് കാണാൻ Cloud Sign-in ചെയ്യുക.';
  st.textContent = note;
  adminRecordsCache = Array.from(map.values()).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  renderAdminRecordsList();
}
function filteredRecords() {
  const q = ($('adminSearchInput').value || '').trim().toLowerCase(), m = $('adminModeFilter').value;
  return adminRecordsCache.filter(i => (m === 'all' || i.mode === m) && (!q || String(i.name || '').toLowerCase().includes(q)));
}
function pdfList() { const f = filteredRecords(), s = f.filter(r => selected.has(r.id)); return s.length ? s : f; }
function updatePdfBtn() {
  const f = filteredRecords(), n = f.filter(r => selected.has(r.id)).length;
  $('pdfBtn').textContent = n ? `⬇ PDF (തിരഞ്ഞെടുത്ത ${n})` : `⬇ PDF (എല്ലാം ${f.length})`;
}
function renderAdminRecordsList() {
  const f = filteredRecords(), list = $('adminRecordsList');
  $('adminSummaryCount').textContent = `കാണുന്ന റെക്കോർഡുകൾ: ${f.length} / ആകെ: ${adminRecordsCache.length}`;
  updatePdfBtn();
  if (!f.length) { list.innerHTML = '<div class="rec" style="display:block">റെക്കോർഡുകൾ ഒന്നും ലഭ്യമല്ല.</div>'; $('selAll').checked = false; return; }
  list.innerHTML = f.map((it, i) => {
    const p = it.percentages || { V: 0, A: 0, K: 0 }, id = escapeHtml(it.id);
    return `<div class="rec">
      <input type="checkbox" ${selected.has(it.id) ? 'checked' : ''} onchange="toggleSel('${id}',this.checked)" aria-label="തിരഞ്ഞെടുക്കുക">
      <div><b>${i + 1}. ${escapeHtml(it.name || 'പേരില്ലാത്തത്')}${it.age ? ` (${escapeHtml(it.age)} വയസ്സ്)` : ''}</b>
        <div class="tags"><span class="tag">${escapeHtml(it.dominantTitle || '')}</span><span class="tag src">${escapeHtml(it.source || 'Local')}${it.synced === false ? ' • ⏳ sync' : ''}</span></div>
        <div class="pcts"><span class="pv">V ${p.V ?? 0}%</span><span class="pa">A ${p.A ?? 0}%</span><span class="pk">K ${p.K ?? 0}%</span></div>
        <div class="sm-line">${escapeHtml(it.modeLabel || '')} • ${escapeHtml(it.createdAt || '')}</div></div>
      <div class="ops"><button type="button" class="btn sm" onclick="viewAdminRecord('${id}')">കാണുക</button>
        <button type="button" class="btn sm danger" onclick="deleteSingleRecord('${id}')">മായ്ക്കുക</button></div></div>`;
  }).join('');
  $('selAll').checked = f.every(r => selected.has(r.id));
}
function toggleSel(id, on) { on ? selected.add(id) : selected.delete(id); updatePdfBtn(); $('selAll').checked = filteredRecords().every(r => selected.has(r.id)); }
function toggleSelectAll(on) { filteredRecords().forEach(r => on ? selected.add(r.id) : selected.delete(r.id)); renderAdminRecordsList(); }

function viewAdminRecord(id) {
  const found = adminRecordsCache.find(r => r.id === id); if (!found) return;
  $('adminPanelSection').hidden = true; isAdminUnlocked = false;
  if (found.mode && found.mode !== currentMode) switchMode(found.mode);
  latestResult = found;
  $('participantName').value = found.name || ''; clearNameError();
  if (found.age) { $('participantAge').value = found.age; clearAgeError(); }
  renderResultView(found);
  $('resultSection').hidden = false;
  $('resultSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
async function deleteSingleRecord(id) {
  if (!confirm('ഈ റെക്കോർഡ് സ്ഥിരമായി ഡിലീറ്റ് ചെയ്യണോ?')) return;
  lsSet(lsGet().filter(r => r.id !== id)); selected.delete(id);
  if (cloudAuthed() && cloudOn()) { try { await fetchT(dbUrl('records/' + encodeURIComponent(id), true), { method: 'DELETE' }); } catch (e) { alert('ക്ലൗഡിൽ നിന്ന് ഡിലീറ്റ് ചെയ്യാൻ കഴിഞ്ഞില്ല.'); } }
  await refreshAdminRecords();
}
async function clearAllAdminRecords() {
  if (!confirm('എല്ലാ റെക്കോർഡുകളും സ്ഥിരമായി മായ്ക്കണോ? ഇത് തിരിച്ചെടുക്കാൻ പറ്റില്ല.')) return;
  lsSet([]); selected.clear();
  if (cloudAuthed() && cloudOn()) { try { await fetchT(dbUrl('records', true), { method: 'DELETE' }, 12000); } catch (e) { alert('ക്ലൗഡിൽ നിന്ന് ഡിലീറ്റ് ചെയ്യാൻ കഴിഞ്ഞില്ല.'); } }
  await refreshAdminRecords();
}
