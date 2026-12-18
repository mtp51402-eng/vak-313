/* VAK quiz, scoring and result view (scoring logic unchanged from the original) */
let currentMode = 'adults';
const selections = { adults: {}, kids: {} };
const shuffledOrders = { adults: {}, kids: {} };
let latestResult = null;
const sessionIds = {};
function sessionId(name, mode) {
  const k = name.toLowerCase() + '|' + mode;
  return sessionIds[k] || (sessionIds[k] = 'vak_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7));
}
const $ = id => document.getElementById(id);

function escapeHtml(str) {
  return String(str == null ? '' : str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function shuffleArray(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [copy[i], copy[j]] = [copy[j], copy[i]]; }
  return copy;
}
function ensureShuffledOrders(mode) {
  if (Object.keys(shuffledOrders[mode]).length === QUESTIONS[mode].length) return;
  QUESTIONS[mode].forEach((item, idx) => { shuffledOrders[mode][idx] = shuffleArray(item.options); });
}

function switchMode(mode) {
  currentMode = mode;
  ensureShuffledOrders(mode);
  $('tab-adults').classList.toggle('active', mode === 'adults');
  $('tab-kids').classList.toggle('active', mode === 'kids');
  $('tab-adults').setAttribute('aria-selected', mode === 'adults');
  $('tab-kids').setAttribute('aria-selected', mode === 'kids');
  $('kidsHelperBanner').hidden = mode !== 'kids';
  $('resultSection').hidden = true;
  $('submitValidationMsg').hidden = true;
  renderQuestions();
  updateProgress();
}

function questionHtml(item, qIdx) {
  const set = selections[currentMode][qIdx] || new Set();
  const opts = shuffledOrders[currentMode][qIdx].map(opt => {
    const on = set.has(opt.type);
    return `<button type="button" role="checkbox" aria-checked="${on}" class="opt ${on ? 'on' : ''}" onclick="toggleOption(${qIdx}, '${opt.type}')">
      <span class="box">${on ? '✓' : ''}</span><span>${opt.text}</span></button>`;
  }).join('');
  return `<article id="q-card-${qIdx}" class="q ${set.size ? 'done' : ''}">
    <div class="q-head"><span class="q-no">${qIdx + 1}</span><h3>${item.q}</h3></div>
    <div class="opts">${opts}</div></article>`;
}
function renderQuestions() {
  ensureShuffledOrders(currentMode);
  $('questionsContainer').innerHTML = QUESTIONS[currentMode].map(questionHtml).join('');
}
function toggleOption(qIdx, type) {
  if (!selections[currentMode][qIdx]) selections[currentMode][qIdx] = new Set();
  const set = selections[currentMode][qIdx];
  set.has(type) ? set.delete(type) : set.add(type);
  $('submitValidationMsg').hidden = true;
  const old = $('q-card-' + qIdx);
  const tmp = document.createElement('div'); tmp.innerHTML = questionHtml(QUESTIONS[currentMode][qIdx], qIdx);
  old.replaceWith(tmp.firstElementChild);
  updateProgress();
}
function updateProgress() {
  const total = QUESTIONS[currentMode].length; let answered = 0;
  for (let i = 0; i < total; i++) if (selections[currentMode][i] && selections[currentMode][i].size > 0) answered++;
  const pct = Math.round((answered / total) * 100);
  $('answeredCountText').textContent = answered;
  $('totalQuestionsText').textContent = total;
  $('progressPercentText').textContent = `${pct}%`;
  $('progressBarFill').style.width = `${pct}%`;
}

function clearNameError() {
  const input = $('participantName');
  if (input.value.trim().length > 0) { input.removeAttribute('aria-invalid'); $('nameErrorMsg').hidden = true; $('submitValidationMsg').hidden = true; }
}
function clearAgeError() {
  const input = $('participantAge');
  const v = parseInt(input.value, 10);
  if (v >= 1 && v <= 110) { input.removeAttribute('aria-invalid'); $('ageErrorMsg').hidden = true; $('submitValidationMsg').hidden = true; }
}
async function validateNameOrBlock() {
  const input = $('participantName'); const nameVal = input.value.trim();
  if (nameVal && await isAdminCode(nameVal)) { openStealthAdminPanel(); return null; }
  if (!nameVal) {
    input.setAttribute('aria-invalid', 'true'); $('nameErrorMsg').hidden = false;
    input.focus(); input.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return null;
  }
  return nameVal;
}
function validateAgeOrBlock() {
  const input = $('participantAge'); const v = parseInt(input.value, 10);
  if (!v || v < 1 || v > 110) {
    input.setAttribute('aria-invalid', 'true'); $('ageErrorMsg').hidden = false;
    input.focus(); input.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return null;
  }
  return v;
}

async function calculateAndShowResult() {
  const nameVal = await validateNameOrBlock();
  if (!nameVal) return;
  const ageVal = validateAgeOrBlock();
  if (!ageVal) return;
  const totalQuestions = QUESTIONS[currentMode].length;
  let answeredCount = 0; const counts = { V: 0, A: 0, K: 0 };
  for (let i = 0; i < totalQuestions; i++) {
    const set = selections[currentMode][i];
    if (set && set.size > 0) { answeredCount++; set.forEach(t => { counts[t] = (counts[t] || 0) + 1; }); }
  }
  const submitMsg = $('submitValidationMsg');
  if (answeredCount === 0) {
    submitMsg.textContent = 'കുറഞ്ഞത് കുറച്ച് ചോദ്യങ്ങൾക്കെങ്കിലും ഉത്തരം തിരഞ്ഞെടുത്ത ശേഷമാണ് റിസൾട്ട് കാണാൻ സാധിക്കുക.';
    submitMsg.hidden = false; return;
  }
  const totalSelections = counts.V + counts.A + counts.K || 1;
  const vPct = Math.round((counts.V / totalSelections) * 100);
  const aPct = Math.round((counts.A / totalSelections) * 100);
  const kPct = Math.max(0, 100 - vPct - aPct);
  const ranked = [
    { type: 'V', label: 'Visual', pct: vPct, count: counts.V },
    { type: 'A', label: 'Auditory', pct: aPct, count: counts.A },
    { type: 'K', label: 'Kinesthetic', pct: kPct, count: counts.K },
  ].sort((a, b) => b.pct - a.pct || b.count - a.count);
  const primary = ranked[0], secondary = ranked[1];
  const isBlended = secondary.pct > 0 && primary.pct - secondary.pct <= 7;
  const dominantTitle = isBlended ? `${primary.label} + ${secondary.label} വ്യക്തിത്വം` : `${primary.label} വ്യക്തിത്വം`;
  const typeDescriptions = {
    V: 'കാണുന്ന കാഴ്ചകൾ, രൂപങ്ങൾ, ക്രമീകരണങ്ങൾ, ദൃശ്യവ്യക്തത എന്നിവയിലൂടെ കാര്യങ്ങൾ വേഗം ഉൾക്കൊള്ളുകയും ഓർമ്മയിൽ സൂക്ഷിക്കുകയും ചെയ്യുന്ന സ്വഭാവമാണ് മുൻപന്തിയിൽ നിൽക്കുന്നത്.',
    A: 'കേൾക്കുന്ന ശബ്ദങ്ങൾ, സംഭാഷണങ്ങൾ, വാക്കുകൾ, വിശദീകരണങ്ങൾ എന്നിവയിലൂടെ കാര്യങ്ങൾ എളുപ്പത്തിൽ മനസ്സിലാക്കുകയും പങ്കുവെക്കുകയും ചെയ്യുന്ന സ്വഭാവമാണ് മുൻപന്തിയിൽ നിൽക്കുന്നത്.',
    K: 'നേരിട്ടുള്ള അനുഭവങ്ങൾ, പ്രവർത്തിച്ച് മനസ്സിലാക്കൽ, ശാരീരിക ചലനങ്ങൾ, പ്രായോഗിക പ്രവർത്തനങ്ങൾ എന്നിവയിലൂടെ കാര്യങ്ങൾ ആഴത്തിൽ ഉൾക്കൊള്ളുന്ന സ്വഭാവമാണ് മുൻപന്തിയിൽ നിൽക്കുന്നത്.',
  };
  latestResult = {
    id: sessionId(nameVal, currentMode),
    name: nameVal, age: ageVal, mode: currentMode,
    modeLabel: currentMode === 'kids' ? 'ചെറിയ കുട്ടികൾക്ക്' : 'മുതിർന്നവർ & കൗമാരക്കാർ',
    answeredCount, totalQuestions, counts,
    percentages: { V: vPct, A: aPct, K: kPct },
    primaryType: primary.type, dominantTitle, description: typeDescriptions[primary.type],
    createdAt: new Date().toLocaleString('ml-IN', { dateStyle: 'medium', timeStyle: 'short' }),
    timestamp: Date.now(),
  };
  renderResultView(latestResult);
  saveResultToFirebaseAndLocal();
  $('resultSection').hidden = false;
  $('resultSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderResultView(res) {
  $('resultNameHeading').textContent = res.name;
  $('resultModeSubtitle').textContent = `${res.modeLabel}${res.age ? ' • ' + res.age + ' വയസ്സ്' : ''} • ${res.answeredCount}/${res.totalQuestions} ചോദ്യങ്ങൾക്ക് ഉത്തരം നൽകി`;
  $('dominantBadgeText').textContent = res.dominantTitle;
  $('dominantBadge').style.background = `linear-gradient(110deg, ${COL[res.primaryType]}, ${COL_D[res.primaryType]})`;
  $('dominantDescriptionText').textContent = res.description;
  requestAnimationFrame(() => {
    [['V', 'visual'], ['A', 'auditory'], ['K', 'kinesthetic']].forEach(([k, n]) => {
      $(n + 'PercentLabel').textContent = `${res.percentages[k]}%`;
      $(n + 'BarFill').style.width = `${res.percentages[k]}%`;
      $(n + 'ScoreSub').textContent = `${res.counts[k]} തിരഞ്ഞെടുപ്പുകൾ`;
    });
  });
  const noteData = GUIDANCE_NOTES[res.mode][res.primaryType];
  const nb = $('noteBadge');
  nb.textContent = res.mode === 'kids' ? 'കുട്ടികൾക്കുള്ള മാർഗ്ഗനിർദ്ദേശ നോട്ട്' : 'ബന്ധങ്ങളും അടുപ്പവും സംബന്ധിച്ച നോട്ട്';
  $('noteTitle').textContent = noteData.title;
  $('noteBlocksContainer').innerHTML = noteData.blocks.map(blk => `
    <div class="blk" style="--bc:${COL[res.primaryType]}"><h4>${blk.heading}</h4>
    <ul>${blk.points.map(pt => `<li>${pt}</li>`).join('')}</ul></div>`).join('');
  const head = res.mode === 'kids' ? 'ഇത്തരം കുട്ടികളോട് എങ്ങനെ പെരുമാറണം' : 'ഇത്തരം വ്യക്തികളോട് എങ്ങനെ പെരുമാറണം';
  $('noteBlocksContainer').innerHTML = `<h3 class="secH">${head}</h3>` + $('noteBlocksContainer').innerHTML + extraSectionsHtml(res);
  hideFeedbackBanner();
  renderCertPreview(res);
}

function copyResultText() {
  if (!latestResult) return;
  const noteData = GUIDANCE_NOTES[latestResult.mode][latestResult.primaryType];
  const lines = [
    'VAK വ്യക്തിത്വ നിർണ്ണയം — റിസൾട്ട്', `പേര്: ${latestResult.name}`, `വിഭാഗം: ${latestResult.modeLabel}`,
    `പ്രധാന ഫലം: ${latestResult.dominantTitle}`,
    `Visual: ${latestResult.percentages.V}% | Auditory: ${latestResult.percentages.A}% | Kinesthetic: ${latestResult.percentages.K}%`,
    '', `--- ${noteData.title} ---`,
  ];
  noteData.blocks.forEach(blk => { lines.push(`\n${blk.heading}`); blk.points.forEach(pt => lines.push(`• ${pt}`)); });
  const text = lines.join('\n') + extraText(latestResult);
  const done = ok => ok ? showFeedbackBanner('റിസൾട്ടും കുറിപ്പും കോപ്പി ചെയ്തിട്ടുണ്ട്.') : showFeedbackBanner('കോപ്പി ചെയ്യാൻ സാധിച്ചില്ല; പ്രിന്റ് / PDF ഉപയോഗിക്കാം.', false);
  if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(text).then(() => done(true), () => done(false)); return; }
  const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0';
  document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} ta.remove(); done(ok);
}
function showFeedbackBanner(msg, ok = true) {
  const el = $('actionFeedbackBanner'); el.textContent = msg; el.className = 'feedback' + (ok ? '' : ' bad'); el.hidden = false;
}
function hideFeedbackBanner() { $('actionFeedbackBanner').hidden = true; }

function resetAssessment() {
  selections.adults = {}; selections.kids = {}; latestResult = null; Object.keys(sessionIds).forEach(k => delete sessionIds[k]);
  $('participantName').value = ''; clearNameError();
  $('participantAge').value = ''; clearAgeError();
  $('submitValidationMsg').hidden = true; $('resultSection').hidden = true;
  renderQuestions(); updateProgress();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

ensureShuffledOrders('adults'); ensureShuffledOrders('kids');
renderQuestions(); updateProgress();

// Keep the sticky progress card out of the way while a result is on screen.
new MutationObserver(() => { document.querySelector('.progress').style.display = $('resultSection').hidden ? '' : 'none'; })
  .observe($('resultSection'), { attributes: true, attributeFilter: ['hidden'] });
