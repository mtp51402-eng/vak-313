/* Certificate (canvas -> PNG / PDF / share) and records PDF.
   Pages are drawn on canvas so Malayalam is shaped by the browser; the PDF is
   assembled by hand from JPEG pages, so no library or network is needed. */
const FONT = '"Noto Sans Malayalam","Plus Jakarta Sans","Segoe UI",Roboto,sans-serif';
const COL = { V: '#5b4bf0', A: '#f59e0b', K: '#10b981' };
const COL_D = { V: '#3f32c4', A: '#b45309', K: '#047857' };
const LBL = { V: 'Visual', A: 'Auditory', K: 'Kinesthetic' };
const LBL_ML = { V: 'ദൃശ്യപരം', A: 'ശ്രവണപരം', K: 'അനുഭവ / പ്രവൃത്തി' };

function rrect(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
}
function fitText(g, text, maxW) {
  text = String(text == null ? '' : text);
  if (g.measureText(text).width <= maxW) return text;
  while (text.length > 1 && g.measureText(text + '…').width > maxW) text = text.slice(0, -1);
  return text + '…';
}
function wrapLines(g, text, maxW, maxLines) {
  const words = String(text).split(/\s+/), lines = []; let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = fitText(g, lines[maxLines - 1] + ' …', maxW); }
  return lines;
}
async function ensureFonts() {
  try {
    await Promise.all([
      document.fonts.load('800 40px "Noto Sans Malayalam"'), document.fonts.load('500 24px "Noto Sans Malayalam"'),
      document.fonts.load('800 40px "Plus Jakarta Sans"')
    ]);
  } catch (e) {}
}
function typeLetters(res) {
  const r = Object.entries(res.percentages || {}).sort((a, b) => b[1] - a[1]);
  const first = res.primaryType || r[0][0];
  const dt = res.dominantTitle || '';
  const blended = dt.includes('+');
  if (blended) {
    const sec = LBL_KEYS().find(k => dt.includes(LBL[k]) && k !== first);
    if (sec) return { letters: first + '+' + sec, second: sec };
  }
  return { letters: first, second: null };
}
const LBL_KEYS = () => ['V', 'A', 'K'];

function drawCertificate(res) {
  const W = 1754, H = 1240;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const P = res.primaryType || 'V';
  const tl = typeLetters(res);
  // paper
  g.fillStyle = '#fffdf8'; g.fillRect(0, 0, W, H);
  // soft color washes
  [['V', 0, 0], ['A', W, 0], ['K', W / 2, H]].forEach(([k, x, y]) => {
    const rg = g.createRadialGradient(x, y, 0, x, y, 620);
    rg.addColorStop(0, COL[k] + '30'); rg.addColorStop(1, COL[k] + '00');
    g.fillStyle = rg; g.fillRect(0, 0, W, H);
  });
  // tri-color frame
  const fg = g.createLinearGradient(0, 0, W, 0);
  fg.addColorStop(0, COL.V); fg.addColorStop(.5, COL.A); fg.addColorStop(1, COL.K);
  g.strokeStyle = fg; g.lineWidth = 22; rrect(g, 24, 24, W - 48, H - 48, 34); g.stroke();
  g.strokeStyle = '#d9d6f2'; g.lineWidth = 3; rrect(g, 62, 62, W - 124, H - 124, 22); g.stroke();
  // corner tiles
  const tile = (x, y, k) => { g.fillStyle = COL[k]; rrect(g, x, y, 26, 26, 8); g.fill(); };
  [[88, 88], [W - 114, 88], [88, H - 114], [W - 114, H - 114]].forEach(([x, y], i) => tile(x, y, ['V', 'A', 'K', 'V'][i]));

  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  // brand row: CV monogram + name
  g.font = `800 30px ${FONT}`;
  const brandTxt = 'CV  •  VAK Learning Style Assessment';
  const bwid = 64 + 18 + g.measureText(brandTxt).width, bx0 = W / 2 - bwid / 2;
  const mg = g.createLinearGradient(bx0, 110, bx0 + 64, 174); mg.addColorStop(0, COL.V); mg.addColorStop(.5, '#8b5cf6'); mg.addColorStop(1, '#ec4899');
  g.fillStyle = mg; rrect(g, bx0, 108, 64, 64, 18); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 31px ${FONT}`; g.fillText('CV', bx0 + 32, 142); g.textBaseline = 'alphabetic';
  g.fillStyle = '#16152e'; g.font = `800 30px ${FONT}`; g.textAlign = 'left'; g.fillText(brandTxt, bx0 + 82, 150);
  g.textAlign = 'center';
  // title
  g.fillStyle = '#16152e'; g.font = `800 74px ${FONT}`; g.fillText('VAK വ്യക്തിത്വ സർട്ടിഫിക്കറ്റ്', W / 2, 262);
  g.fillStyle = '#6b6d8f'; g.font = `600 27px ${FONT}`;
  g.fillText('CERTIFICATE OF LEARNING STYLE  •  VISUAL · AUDITORY · KINESTHETIC', W / 2, 308);
  // intro
  g.fillStyle = '#4a4c72'; g.font = `500 32px ${FONT}`; g.fillText('ഈ സർട്ടിഫിക്കറ്റ് തെളിയിക്കുന്നത്', W / 2, 382);
  // name
  let size = 104; const maxNameW = 1250;
  do { g.font = `800 ${size}px ${FONT}`; size -= 4; } while (g.measureText(res.name).width > maxNameW && size > 40);
  g.fillStyle = '#16152e';
  g.fillText(fitText(g, res.name, maxNameW), W / 2, 478);
  const nw = Math.min(g.measureText(fitText(g, res.name, maxNameW)).width + 80, 1330);
  const ug = g.createLinearGradient(W / 2 - nw / 2, 0, W / 2 + nw / 2, 0);
  ug.addColorStop(0, COL.V); ug.addColorStop(.5, COL.A); ug.addColorStop(1, COL.K);
  g.fillStyle = ug; rrect(g, W / 2 - nw / 2, 560, nw, 7, 4); g.fill();
  // sentence
  g.fillStyle = '#4a4c72'; g.font = `500 30px ${FONT}`;
  g.fillText('VAK വിലയിരുത്തലിൽ കണ്ടെത്തിയ പ്രധാന വ്യക്തിത്വ വിഭാഗം', W / 2, 630);
  // category banner
  const bw = 1180, bh = 120, bxx = W / 2 - bw / 2, by = 654;
  const bg = g.createLinearGradient(bxx, 0, bxx + bw, 0);
  bg.addColorStop(0, COL[P]); bg.addColorStop(1, tl.second ? COL[tl.second] : COL_D[P]);
  g.save(); g.shadowColor = COL[P] + '66'; g.shadowBlur = 36; g.shadowOffsetY = 14;
  g.fillStyle = bg; rrect(g, bxx, by, bw, bh, 62); g.fill(); g.restore();
  g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(bxx + 62, by + 62, 46, 0, 7); g.fill();
  g.fillStyle = COL_D[P]; g.font = `800 ${tl.letters.length > 1 ? 34 : 50}px ${FONT}`; g.textBaseline = 'middle';
  g.fillText(tl.letters, bxx + 62, by + 64); g.textBaseline = 'alphabetic';
  g.fillStyle = '#fff'; let ts = 62; do { g.font = `800 ${ts}px ${FONT}`; ts -= 3; } while (g.measureText(res.dominantTitle).width > bw - 190 && ts > 30);
  g.fillText(res.dominantTitle, bxx + 62 + (bw - 124) / 2 + 40, by + 82);
  // bars
  const cols = ['V', 'A', 'K'], cw = 470, gap = 40, sx = W / 2 - (cw * 3 + gap * 2) / 2, sy = 846;
  cols.forEach((k, i) => {
    const x = sx + i * (cw + gap), pct = (res.percentages || {})[k] || 0;
    g.textAlign = 'left'; g.fillStyle = '#16152e'; g.font = `800 30px ${FONT}`; g.fillText(LBL[k], x, sy);
    g.fillStyle = '#6b6d8f'; g.font = `500 21px ${FONT}`; g.fillText(LBL_ML[k], x, sy + 30);
    g.textAlign = 'right'; g.fillStyle = COL_D[k]; g.font = `800 46px ${FONT}`; g.fillText(pct + '%', x + cw, sy + 12);
    g.fillStyle = '#ecebf6'; rrect(g, x, sy + 48, cw, 22, 11); g.fill();
    if (pct > 0) { g.fillStyle = COL[k]; rrect(g, x, sy + 48, Math.max(22, cw * pct / 100), 22, 11); g.fill(); }
  });
  // description
  g.textAlign = 'center'; g.fillStyle = '#34365c'; g.font = `500 27px ${FONT}`;
  wrapLines(g, res.description || "", 1400, 3).forEach((l, i) => g.fillText(l, W / 2, 976 + i * 40));
  // footer
  const fy = H - 150;
  g.fillStyle = '#d9d6f2'; g.fillRect(150, fy - 38, W - 300, 2);
  g.textAlign = 'left'; g.fillStyle = '#6b6d8f'; g.font = `600 21px ${FONT}`; g.fillText('തീയതി', 150, fy);
  g.fillStyle = '#16152e'; g.font = `700 26px ${FONT}`; g.fillText(fitText(g, res.createdAt || '', 520), 150, fy + 36);
  g.fillStyle = '#6b6d8f'; g.font = `500 21px ${FONT}`; g.fillText(fitText(g, res.modeLabel || '', 520), 150, fy + 68);
  g.textAlign = 'right'; g.fillStyle = '#6b6d8f'; g.font = `600 21px ${FONT}`; g.fillText('Certificate No.', W - 150, fy);
  g.fillStyle = '#16152e'; g.font = `800 26px ${FONT}`;
  g.fillText('VAK-' + String(res.id || '').replace(/[^a-z0-9]/gi, '').slice(-8).toUpperCase(), W - 150, fy + 36);
  g.fillStyle = '#6b6d8f'; g.font = `500 21px ${FONT}`; g.fillText('Issued by CV', W - 150, fy + 68);
  // seal
  const cx = W / 2, cy = fy + 16;
  g.fillStyle = fg; g.beginPath(); g.arc(cx, cy, 58, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, 49, 0, 7); g.fill();
  g.fillStyle = COL_D[P]; g.font = `800 ${tl.letters.length > 1 ? 28 : 42}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(tl.letters, cx, cy + 2); g.textBaseline = 'alphabetic';
  return c;
}

function canvasBlob(c, type, q) { return new Promise(r => c.toBlob(r, type, q)); }
function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const safeName = (s, id) => String(s || '').replace(/[^\x20-\x7E]+/g, '').replace(/[\\/:*?"<>|]+/g, '').trim().replace(/\s+/g, '_').slice(0, 40) || ('VAK-' + String(id || Date.now()).replace(/[^a-z0-9]/gi, '').slice(-8).toUpperCase());

async function renderCertPreview(res) {
  await ensureFonts();
  const c = drawCertificate(res);
  document.getElementById('certPreview').src = c.toDataURL('image/png');
}
async function saveCertPng() {
  if (!latestResult) return;
  await ensureFonts();
  download(await canvasBlob(drawCertificate(latestResult), 'image/png'), `VAK-Certificate-${safeName(latestResult.name, latestResult.id)}.png`);
}
async function saveCertPdf() {
  if (!latestResult) return;
  await ensureFonts();
  const jpg = new Uint8Array(await (await canvasBlob(drawCertificate(latestResult), 'image/jpeg', 0.95)).arrayBuffer());
  download(buildPdf([jpg], 1754, 1240, 841.89, 595.28), `VAK-Certificate-${safeName(latestResult.name, latestResult.id)}.pdf`);
}
async function shareCert() {
  if (!latestResult) return;
  await ensureFonts();
  const blob = await canvasBlob(drawCertificate(latestResult), 'image/png');
  const file = new File([blob], `VAK-Certificate-${safeName(latestResult.name, latestResult.id)}.png`, { type: 'image/png' });
  const text = `${latestResult.name} — ${latestResult.dominantTitle} (V ${latestResult.percentages.V}% • A ${latestResult.percentages.A}% • K ${latestResult.percentages.K}%)`;
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'VAK സർട്ടിഫിക്കറ്റ്', text });
      return;
    }
    if (navigator.share) { await navigator.share({ title: 'VAK സർട്ടിഫിക്കറ്റ്', text }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  download(blob, file.name);
  showFeedbackBanner('ഷെയർ ഈ ഉപകരണത്തിൽ ലഭ്യമല്ല; സർട്ടിഫിക്കറ്റ് ഇമേജ് ഡൗൺലോഡ് ചെയ്തു — ഇനി ഇഷ്ടമുള്ള ആപ്പിൽ അയക്കാം.');
}

/* ---------- minimal PDF writer: JPEG pages ---------- */
function buildPdf(jpegs, pxW, pxH, ptW, ptH) {
  const enc = new TextEncoder(); const parts = []; const offs = []; let len = 0;
  const push = d => { const u = typeof d === 'string' ? enc.encode(d) : d; parts.push(u); len += u.length; };
  const obj = (n, d) => { offs[n] = len; push(`${n} 0 obj\n`); push(d); push('\nendobj\n'); };
  const n = jpegs.length;
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${jpegs.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] /Count ${n} >>`);
  jpegs.forEach((j, i) => {
    const pg = 3 + i * 3, im = pg + 1, ct = pg + 2;
    obj(pg, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im0 ${im} 0 R >> >> /Contents ${ct} 0 R >>`);
    offs[im] = len;
    push(`${im} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pxW} /Height ${pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${j.length} >>\nstream\n`);
    push(j); push('\nendstream\nendobj\n');
    const s = `q ${ptW} 0 0 ${ptH} 0 0 cm /Im0 Do Q`;
    obj(ct, `<< /Length ${s.length} >>\nstream\n${s}\nendstream`);
  });
  const xref = len, total = 3 + n * 3;
  let x = `xref\n0 ${total}\n0000000000 65535 f \n`;
  for (let i = 1; i < total; i++) x += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
  push(x); push(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  const out = new Uint8Array(len); let p = 0; parts.forEach(u => { out.set(u, p); p += u.length; });
  return new Blob([out], { type: 'application/pdf' });
}

/* ---------- all-records PDF (admin) ---------- */
const PW = 1240, PH = 1754, PER_PAGE = 7;
function drawRecordsPage(recs, pageNo, pages, total, first) {
  const c = document.createElement('canvas'); c.width = PW; c.height = PH;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, PW, PH);
  const hg = g.createLinearGradient(0, 0, PW, 0); hg.addColorStop(0, COL.V); hg.addColorStop(.55, '#8b5cf6'); hg.addColorStop(1, '#ec4899');
  g.fillStyle = hg; g.fillRect(0, 0, PW, 190);
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = `800 46px ${FONT}`; g.fillText('VAK വ്യക്തിത്വ നിർണ്ണയം', 70, 86);
  g.font = `500 26px ${FONT}`; g.fillStyle = '#ece9ff'; g.fillText('Assessment Records Report • റെക്കോർഡുകൾ', 70, 132);
  g.font = `500 22px ${FONT}`; g.fillText(`Generated: ${new Date().toLocaleString('en-IN')}  •  Records: ${total}`, 70, 168);
  const top = 230, ch = 200, gap = 14;
  recs.forEach((r, i) => {
    const y = top + i * (ch + gap), x = 60, w = PW - 120, P = r.primaryType || 'V', p = r.percentages || { V: 0, A: 0, K: 0 };
    g.fillStyle = '#faf9ff'; rrect(g, x, y, w, ch, 18); g.fill();
    g.strokeStyle = '#e6e5f4'; g.lineWidth = 2; rrect(g, x, y, w, ch, 18); g.stroke();
    g.fillStyle = COL[P]; rrect(g, x, y, 14, ch, 7); g.fill();
    g.fillStyle = '#9a9cc0'; g.font = `700 22px ${FONT}`; g.fillText('#' + (first + i + 1), x + 38, y + 44);
    g.fillStyle = '#16152e'; g.font = `800 32px ${FONT}`; g.fillText(fitText(g, r.name, 520), x + 110, y + 48);
    g.fillStyle = COL_D[P]; g.font = `700 23px ${FONT}`; g.fillText(fitText(g, r.dominantTitle || '', 560), x + 38, y + 92);
    g.fillStyle = '#5f6180'; g.font = `500 21px ${FONT}`;
    g.fillText(fitText(g, r.modeLabel || '', 560), x + 38, y + 130);
    g.fillText(fitText(g, r.createdAt || '', 560), x + 38, y + 166);
    ['V', 'A', 'K'].forEach((k, j) => {
      const bx = x + w - 470, by = y + 42 + j * 48;
      g.fillStyle = '#16152e'; g.font = `700 20px ${FONT}`; g.textAlign = 'left'; g.fillText(LBL[k], bx, by + 12);
      g.fillStyle = '#ecebf6'; rrect(g, bx + 130, by - 4, 250, 16, 8); g.fill();
      if (p[k] > 0) { g.fillStyle = COL[k]; rrect(g, bx + 130, by - 4, Math.max(16, 250 * p[k] / 100), 16, 8); g.fill(); }
      g.textAlign = 'right'; g.fillStyle = COL_D[k]; g.font = `800 22px ${FONT}`; g.fillText((p[k] || 0) + '%', bx + 440, by + 12); g.textAlign = 'left';
    });
  });
  g.fillStyle = '#9a9cc0'; g.font = `500 20px ${FONT}`; g.textAlign = 'center';
  g.fillText(`Page ${pageNo} of ${pages}  •  Confidential`, PW / 2, PH - 40);
  return c;
}
async function downloadRecordsPdf() {
  const list = pdfList();
  if (!list.length) { alert('PDF ആക്കാൻ റെക്കോർഡുകൾ ഒന്നുമില്ല.'); return; }
  const btn = document.getElementById('pdfBtn'); const old = btn.textContent; btn.disabled = true; btn.textContent = 'PDF തയ്യാറാക്കുന്നു...';
  try {
    await ensureFonts();
    const pages = Math.ceil(list.length / PER_PAGE), jp = [];
    for (let i = 0; i < pages; i++) {
      const c = drawRecordsPage(list.slice(i * PER_PAGE, (i + 1) * PER_PAGE), i + 1, pages, list.length, i * PER_PAGE);
      jp.push(new Uint8Array(await (await canvasBlob(c, 'image/jpeg', 0.92)).arrayBuffer()));
      btn.textContent = `PDF ${i + 1}/${pages}`; await new Promise(r => setTimeout(r));
    }
    download(buildPdf(jp, PW, PH, 595.28, 841.89), `VAK-records-${new Date().toISOString().slice(0, 10)}.pdf`);
  } catch (e) { console.error(e); alert('PDF ഉണ്ടാക്കാൻ കഴിഞ്ഞില്ല.'); }
  btn.disabled = false; btn.textContent = old; updatePdfBtn();
}
