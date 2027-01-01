// USABO Prep Hub — Multi-User Application Script (2003–2024)

let QUESTIONS = [];
let AMY_ANALYSIS = null;

const AMY_WORKED_YEARS = [2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021];
// Official USABO Open Exam Semifinalist Cutoffs (out of 50)
const USABO_CUTOFFS = {
  2010: 21.0,
  2011: 29.0,
  2012: 24.0,
  2013: 28.5,
  2014: 28.5,
  2015: 22.5,
  2016: 23.88,
  2017: 24.21,
  2018: 21.0,
  2019: 25.0,
  2020: 19.0,
  2021: 24.0,
  2022: 24.0,
  2023: 24.0,
  2024: 23.0,
  2025: 28.0,
};
const TOPIC_WEIGHTS = {
  'Animal Anatomy & Physiology': 25,
  'Cell Biology': 20,
  'Genetics & Evolution': 20,
  'Plant Anatomy & Physiology': 15,
  'Ecology': 10,
  'Ethology': 5,
  'Biosystematics': 5,
};

const STUDY_PLAN = [
  { id: 'w1', week: 'Week 1', text: 'Plant A&P Part 1: Water potential (Ψ = Ψs + Ψp, Ψs = -iCRT), xylem cohesion-tension, phloem pressure-flow, Casparian strip & stomatal mechanics. Drill 20 missed Plant questions.' },
  { id: 'w2', week: 'Week 2', text: 'Plant A&P Part 2: C3/C4/CAM photosynthesis, light reactions vs Calvin cycle, 6 plant hormones, monocot/dicot vascular anatomy, secondary growth & ABC flower model.' },
  { id: 'w3', week: 'Week 3', text: 'Animal A&P Part 1: Endocrine axes (Hypothalamus → Anterior/Posterior Pituitary → Target glands), peptide vs steroid signaling, Ca2+ regulation, insect ecdysone/JH.' },
  { id: 'w4', week: 'Week 4', text: 'Animal A&P Part 2: Digestive enzymes/hormones (secretin, CCK, gastrin), skeletal vs cardiac vs smooth muscle contraction, and amphibian/mammalian embryonic development.' },
  { id: 'w5', week: 'Week 5', text: 'Animal A&P Part 3: Renal countercurrent multiplier, GFR/inulin calculations, cardiovascular pressure/flow graphs, Bohr shift, and action potential/myelin neurobiology.' },
  { id: 'w6', week: 'Week 6', text: 'Ecology & Biomes: Terrestrial biomes table, survivorship curves (Type I/II/III), MSY (K/2), inverted aquatic biomass pyramids, and N2 fixation / nitrification / denitrification.' },
  { id: 'w7', week: 'Week 7', text: 'Figure, Graph & Formula Intensive: Drill all missed Diagram/Graph questions and Quantitative problems using the 4-Step Figure Protocol.' },
  { id: 'w8', week: 'Week 8', text: 'Timed Full-Length Mocks: Take untouched recent USABO Open Exams (2020–2024) in order (uncheck Randomize, 50 questions) under strict 50-minute timing.' },
];

// ==================== MULTI-USER STATE & STORAGE ====================
const USERS_KEY = 'usabo_users_v1';
let currentUser = null;

function getUsers() {
  let users = [];
  try { users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]'); } catch {}
  if (!users.some(u => u.id === 'amy')) {
    users.unshift({ id: 'amy', name: 'Amy', isAmy: true, createdAt: '2026-01-01T00:00:00Z' });
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }
  // Migrate legacy single-user Amy history if present
  const legacyHist = localStorage.getItem('usabo_session_history');
  if (legacyHist && !localStorage.getItem('usabo_user_amy_history')) {
    localStorage.setItem('usabo_user_amy_history', legacyHist);
  }
  const legacyChk = localStorage.getItem('usabo_study_checklist');
  if (legacyChk && !localStorage.getItem('usabo_user_amy_checklist')) {
    localStorage.setItem('usabo_user_amy_checklist', legacyChk);
  }
  return users;
}

function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function getUserHistory(userId) {
  try { return JSON.parse(localStorage.getItem(`usabo_user_${userId}_history`) || '[]'); }
  catch { return []; }
}

function saveUserHistory(userId, hist) {
  localStorage.setItem(`usabo_user_${userId}_history`, JSON.stringify(hist.slice(0, 100)));
}

// Per-problem record map: { "2019-14": { score: 0|1, attempts: N, lastDate: iso } }
function getUserRecords(userId) {
  try { return JSON.parse(localStorage.getItem(`usabo_user_${userId}_records`) || '{}'); }
  catch { return {}; }
}

function saveUserRecords(userId, rec) {
  localStorage.setItem(`usabo_user_${userId}_records`, JSON.stringify(rec));
}

function getUserChecklist(userId) {
  try { return JSON.parse(localStorage.getItem(`usabo_user_${userId}_checklist`) || '{}'); }
  catch { return {}; }
}

function saveUserChecklist(userId, chk) {
  localStorage.setItem(`usabo_user_${userId}_checklist`, JSON.stringify(chk));
}

// Get effective score for a question for the current user (null if never attempted)
function getEffectiveScore(q, user = currentUser) {
  if (!user) return null;
  const recs = getUserRecords(user.id);
  if (recs[q.id] !== undefined) return recs[q.id].score;
  if (user.isAmy && q.amy_score !== null && q.amy_score !== undefined) return q.amy_score;
  return null;
}

// Check if question was EVER missed by the user (historical CSV for Amy OR online practice records)
function wasPreviouslyWrong(q, user = currentUser) {
  if (!user) return false;
  const recs = getUserRecords(user.id);
  if (user.isAmy && q.amy_score !== null && q.amy_score !== undefined && q.amy_score < 1.0) {
    return true;
  }
  if (recs[q.id] && recs[q.id].score < 1.0) return true;
  return false;
}

function renderUserPicker() {
  const users = getUsers();
  const list = document.getElementById('user-picker-list');
  list.innerHTML = users.map(u => {
    const hist = getUserHistory(u.id);
    const recs = getUserRecords(u.id);
    const practicedCount = Object.keys(recs).length;
    const sub = u.isAmy
      ? `12 historical exams (2010–2021) · ${hist.length} online session${hist.length === 1 ? '' : 's'}`
      : hist.length > 0
        ? `${hist.length} online session${hist.length === 1 ? '' : 's'} · ${practicedCount} problem${practicedCount === 1 ? '' : 's'} practiced`
        : 'New profile · No practice history yet';
    return `
      <button class="user-card-btn" onclick="selectUser('${u.id}')">
        <div style="display:flex;align-items:center;gap:12px;">
          <span class="user-avatar">${escapeHtml(u.name.charAt(0).toUpperCase())}</span>
          <div>
            <div style="font-weight:700;font-size:1rem;">${escapeHtml(u.name)}</div>
            <div style="font-size:0.82rem;color:var(--text-muted);">${sub}</div>
          </div>
        </div>
        <span style="color:var(--primary);font-weight:700;">Select &rarr;</span>
      </button>
    `;
  }).join('');
}

window.selectUser = function(userId) {
  const users = getUsers();
  const found = users.find(u => u.id === userId) || users[0];
  currentUser = found;
  document.getElementById('nav-user-name').textContent = found.name;
  document.body.classList.remove('picking-user');
  document.getElementById('user-overlay').classList.remove('open');

  // Reset active session if switching users
  session.active = false;
  document.getElementById('solver-active-card').style.display = 'none';
  document.getElementById('solver-summary-card').style.display = 'none';
  document.getElementById('solver-setup-card').style.display = 'block';

  applyUserDefaults();
  renderAnalysis();
  renderStudyChecklist();
  renderSessionHistory();
  updatePoolCount();
};

function applyUserDefaults() {
  const isAmy = currentUser && currentUser.isAmy;
  const wrongChk = document.getElementById('chk-wrong-only');
  const randChk = document.getElementById('chk-randomize');
  const lblWrong = document.getElementById('lbl-wrong-only');
  const btnAmyYears = document.getElementById('btn-years-amy');

  lblWrong.textContent = isAmy
    ? 'Only select problems Amy got wrong before'
    : `Only select problems ${currentUser.name} got wrong before`;
  btnAmyYears.style.display = isAmy ? 'inline-flex' : 'none';

  // Default year selection: Amy -> 2011-2019 + wrong only + randomized; Others -> 2024 (or all) + wrong only OFF
  const chips = document.querySelectorAll('#year-chips input');
  if (isAmy) {
    chips.forEach(inp => {
      const ok = AMY_WORKED_YEARS.includes(Number(inp.value));
      inp.checked = ok;
      inp.closest('.year-chip').classList.toggle('checked', ok);
    });
    wrongChk.checked = true;
    randChk.checked = true;
  } else {
    chips.forEach(inp => {
      inp.checked = true;
      inp.closest('.year-chip').classList.add('checked');
    });
    wrongChk.checked = false;
    randChk.checked = true;
  }
}

// ==================== SESSION STATE ====================
let session = {
  active: false,
  questions: [],
  idx: 0,
  selected: new Set(),
  checked: false,
  results: [],
  meta: null,
};

// Navigation (with full browser Back/Forward support via hashchange)
function activateTabUI(tabId) {
  document.querySelectorAll('.nav-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === `tab-${tabId}`));
}

function switchTab(tabId, updateHash = true) {
  activateTabUI(tabId);
  if (tabId === 'analysis') {
    // Ensure analysis reflects any newly practiced questions
    renderAnalysis();
  }
  if (updateHash && window.location.hash !== `#${tabId}`) {
    window.location.hash = tabId;
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
window.switchTab = switchTab;

window.addEventListener('hashchange', () => {
  if (!currentUser) return;
  const raw = window.location.hash.replace('#', '');
  if (raw.startsWith('solver/')) {
    const qid = raw.slice('solver/'.length);
    const q = QUESTIONS.find(x => x.id === qid);
    if (q) {
      activateTabUI('solver');
      beginSession([q], { years: [q.year], wrongOnly: false, randomize: false, topic: q.topic, single: true, fromAnalysis: true });
      return;
    }
  }
  const tab = ['analysis', 'study-guide', 'solver', 'cheatsheets'].includes(raw) ? raw : 'analysis';
  // Hide any single-question view when navigating back to solver setup or another tab
  if (tab === 'solver' && session.active && session.meta && session.meta.single) {
    session.active = false;
    document.getElementById('solver-active-card').style.display = 'none';
    document.getElementById('solver-setup-card').style.display = 'block';
  }
  switchTab(tab, false);
});

document.querySelectorAll('[data-tab]').forEach(el => {
  el.addEventListener('click', e => {
    e.preventDefault();
    switchTab(el.dataset.tab);
  });
});

document.querySelectorAll('.pill-tab[data-cheat]').forEach(btn => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.cheat;
    document.querySelectorAll('.pill-tab[data-cheat]').forEach(b => b.classList.toggle('active', b.dataset.cheat === id));
    document.querySelectorAll('.cheat-section').forEach(s => s.classList.toggle('active', s.id === `cheat-${id}`));
  });
});

function pctColor(pct) {
  if (pct >= 62) return '#059669';
  if (pct >= 55) return '#0d9488';
  if (pct >= 48) return '#d97706';
  return '#e11d48';
}

// ==================== DYNAMIC ANALYSIS PER USER ====================
function computeDynamicAnalysis(user) {
  if (user.isAmy) return AMY_ANALYSIS;

  const recs = getUserRecords(user.id);
  const attempted = QUESTIONS.filter(q => recs[q.id] !== undefined);
  if (attempted.length === 0) return null;

  const by_year = {}, by_topic = {}, by_subtopic = {}, by_qtype = {};
  let totalScore = 0, totalWrong = 0;

  attempted.forEach(q => {
    const s = recs[q.id].score;
    totalScore += s;
    if (s < 1) totalWrong++;

    for (const [map, key] of [
      [by_year, String(q.year)],
      [by_topic, q.topic],
      [by_subtopic, q.subtopic],
      [by_qtype, q.qtype],
    ]) {
      if (!map[key]) map[key] = { score: 0, total: 0, wrong: 0, topic: q.topic };
      map[key].score += s;
      map[key].total += 1;
      if (s < 1) map[key].wrong += 1;
    }
  });

  const finalize = (obj) => {
    const out = {};
    Object.entries(obj).forEach(([k, v]) => {
      out[k] = { ...v, score: Math.round(v.score * 100) / 100, pct: Math.round((v.score / v.total) * 1000) / 10 };
    });
    return out;
  };

  return {
    overall: {
      total_score: Math.round(totalScore * 100) / 100,
      total_questions: attempted.length,
      accuracy_pct: Math.round((totalScore / attempted.length) * 1000) / 10,
      total_wrong_or_partial: totalWrong,
      avg_exam_score: Math.round((totalScore / attempted.length) * 500) / 10,
    },
    by_year: finalize(by_year),
    by_topic: Object.fromEntries(Object.entries(finalize(by_topic)).sort((a, b) => a[1].pct - b[1].pct)),
    by_subtopic: Object.fromEntries(Object.entries(finalize(by_subtopic)).sort((a, b) => a[1].pct - b[1].pct)),
    by_qtype: Object.fromEntries(Object.entries(finalize(by_qtype)).sort((a, b) => a[1].pct - b[1].pct)),
  };
}

function renderAnalysis() {
  if (!currentUser) return;
  const heading = document.getElementById('analysis-heading');
  const sub = document.getElementById('analysis-subheading');
  const empty = document.getElementById('analysis-empty-state');
  const main = document.getElementById('analysis-main-content');
  const callout = document.getElementById('analysis-callout');

  heading.textContent = `${currentUser.name}'s USABO Open Exam Performance Analysis`;

  const data = computeDynamicAnalysis(currentUser);
  if (!data) {
    sub.textContent = 'No practice records yet for this profile.';
    document.getElementById('empty-user-name').textContent = currentUser.name;
    empty.style.display = 'block';
    main.style.display = 'none';
    return;
  }

  empty.style.display = 'none';
  main.style.display = 'block';

  const o = data.overall;
  sub.textContent = currentUser.isAmy
    ? 'Comprehensive diagnostic across Amy’s 12 completed USABO Open Exams (2010–2021, 599 scored questions).'
    : `Live diagnostic computed from ${currentUser.name}'s ${o.total_questions} practiced USABO questions.`;

  callout.style.display = currentUser.isAmy ? 'block' : 'none';

  document.getElementById('kpi-grid').innerHTML = `
    <div class="card">
      <div class="kpi-label">Overall Accuracy</div>
      <div class="kpi-value" style="color:var(--primary);">${o.accuracy_pct}%</div>
      <div class="kpi-detail">${o.total_score} / ${o.total_questions} pts</div>
    </div>
    <div class="card">
      <div class="kpi-label">${currentUser.isAmy ? 'Average Exam Score' : 'Projected Exam Score'}</div>
      <div class="kpi-value">${o.avg_exam_score} <span style="font-size:1rem;color:var(--text-light);">/ 50</span></div>
      <div class="kpi-detail">${currentUser.isAmy ? 'Best: 2014 (33.75) · Lowest: 2017 (17)' : 'Scaled to 50-question exam'}</div>
    </div>
    <div class="card">
      <div class="kpi-label">Top Priority Weak Area</div>
      <div class="kpi-value" style="font-size:1.25rem;color:var(--rose);">${Object.keys(data.by_topic)[0] || '—'}</div>
      <div class="kpi-detail">${Object.values(data.by_topic)[0] ? `${Object.values(data.by_topic)[0].pct}% accuracy` : ''}</div>
    </div>
    <div class="card">
      <div class="kpi-label">Missed Questions to Drill</div>
      <div class="kpi-value" style="color:var(--amber);">${o.total_wrong_or_partial}</div>
      <div class="kpi-detail">Available via "Wrong Only" filter</div>
    </div>
  `;

  // Year chart with official Semifinalist cutoff markers
  const yc = document.getElementById('year-chart');
  const MAX_H = 165;
  yc.innerHTML = Object.entries(data.by_year).sort((a, b) => Number(a[0]) - Number(b[0])).map(([yr, d]) => {
    const yrNum = Number(yr);
    const cutoff = USABO_CUTOFFS[yrNum] ?? null;
    const scaledScore = currentUser.isAmy ? d.score : Math.round((d.pct / 100) * 500) / 10;
    const barH = Math.max(8, Math.round((scaledScore / 50) * MAX_H));
    let col = '#0d9488';
    if (cutoff !== null) {
      if (scaledScore >= cutoff) col = '#059669';
      else if (scaledScore >= cutoff - 2) col = '#d97706';
      else col = '#e11d48';
    } else {
      col = d.pct >= 60 ? '#059669' : d.pct >= 48 ? '#d97706' : '#e11d48';
    }
    const cutoffBottom = cutoff !== null ? Math.round((cutoff / 50) * MAX_H) : null;
    const delta = cutoff !== null ? (scaledScore - cutoff) : null;
    const deltaStr = delta !== null ? `${delta >= 0 ? '+' : ''}${delta.toFixed(1)} vs cutoff` : '';
    const tooltip = `${yr}: ${currentUser.isAmy ? `${d.score}/50` : `${d.score}/${d.total} (${d.pct}%, ~${scaledScore}/50)`}${cutoff !== null ? ` | Semifinal Cutoff: ${cutoff} (${deltaStr})` : ''}`;

    return `
      <div class="year-bar-wrap" title="${tooltip}">
        <div class="year-bar-stage">
          <div class="year-bar-val">${currentUser.isAmy ? d.score : `${d.pct}%`}</div>
          <div class="year-bar" style="height:${barH}px;background:${col};"></div>
          ${cutoffBottom !== null ? `<div class="year-cutoff-marker" style="bottom:${cutoffBottom}px;"></div>` : ''}
        </div>
        <div class="year-bar-label">${yr}</div>
        <div class="year-cutoff-sub">${cutoff !== null ? `cut ${cutoff}` : '&nbsp;'}</div>
      </div>
    `;
  }).join('');

  // Topic bars
  document.getElementById('topic-bars').innerHTML = Object.entries(data.by_topic).map(([topic, d]) => {
    const wt = TOPIC_WEIGHTS[topic] || 0;
    return `
      <div class="bar-row">
        <div class="bar-meta">
          <span><strong>${topic}</strong> <span class="badge badge-slate">${wt}% of exam</span></span>
          <span><strong>${d.pct}%</strong> <span style="color:var(--text-light);">(${d.score}/${d.total})</span></span>
        </div>
        <div class="bar-track">
          <div class="bar-fill" style="width:${d.pct}%;background:${pctColor(d.pct)};"></div>
        </div>
      </div>
    `;
  }).join('');

  // Qtype bars
  document.getElementById('qtype-bars').innerHTML = Object.entries(data.by_qtype).map(([qt, d]) => `
    <div class="bar-row">
      <div class="bar-meta">
        <span><strong>${qt}</strong></span>
        <span><strong>${d.pct}%</strong> <span style="color:var(--text-light);">(${d.score}/${d.total})</span></span>
      </div>
      <div class="bar-track">
        <div class="bar-fill" style="width:${d.pct}%;background:${pctColor(d.pct)};"></div>
      </div>
    </div>
  `).join('');

  // Subtopic highlights
  const minSub = currentUser.isAmy ? 8 : 1;
  const subs = Object.entries(data.by_subtopic)
    .filter(([k, v]) => v.total >= minSub && (!currentUser.isAmy || !k.startsWith('General ')))
    .sort((a, b) => a[1].pct - b[1].pct);
  const weakest = subs.slice(0, 6);
  const strongest = subs.slice(-5).reverse();

  document.getElementById('subtopic-highlights').innerHTML = `
    <div style="margin-bottom:14px;">
      <div style="font-size:0.8rem;font-weight:700;text-transform:uppercase;color:var(--rose);margin-bottom:6px;">Weakest Subtopics</div>
      ${weakest.map(([name, d]) => `
        <div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--border);font-size:0.88rem;">
          <span>${name}</span>
          <strong style="color:var(--rose);">${d.pct}% (${d.score}/${d.total})</strong>
        </div>
      `).join('')}
    </div>
    <div>
      <div style="font-size:0.8rem;font-weight:700;text-transform:uppercase;color:var(--emerald);margin-bottom:6px;">Strongest Subtopics</div>
      ${strongest.map(([name, d]) => `
        <div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--border);font-size:0.88rem;">
          <span>${name}</span>
          <strong style="color:var(--emerald);">${d.pct}% (${d.score}/${d.total})</strong>
        </div>
      `).join('')}
    </div>
  `;

  // Heatmap (years that this user has attempted) — compact 50 columns + rich hover tooltip
  const qMap = {};
  QUESTIONS.forEach(q => { qMap[`${q.year}-${q.number}`] = q; });
  const hmYears = Object.keys(data.by_year).map(Number).sort((a, b) => a - b);
  let html = '<table class="heatmap-table"><thead><tr><th class="hm-year-col">Year</th>';
  for (let i = 1; i <= 50; i++) html += `<th>${i}</th>`;
  html += '</tr></thead><tbody>';
  hmYears.forEach(yr => {
    html += `<tr><th class="hm-year-col">${yr}</th>`;
    for (let i = 1; i <= 50; i++) {
      const q = qMap[`${yr}-${i}`];
      const s = q ? getEffectiveScore(q) : null;
      let cls = 'hm-na', status = 'Not attempted';
      if (s === 1) { cls = 'hm-1'; status = 'Correct'; }
      else if (s !== null && s > 0) { cls = 'hm-partial'; status = `Partial (${s})`; }
      else if (s === 0) { cls = 'hm-0'; status = 'Missed'; }
      const topic = q ? escapeHtml(q.topic) : '—';
      const subtopic = q ? escapeHtml(q.subtopic) : '—';
      html += `<td><div class="hm-cell ${cls}" data-qid="${yr}-${i}" data-status="${status}" data-topic="${topic}" data-subtopic="${subtopic}" onclick="openSingleQuestion('${yr}-${i}')"></div></td>`;
    }
    html += '</tr>';
  });
  html += '</tbody></table>';
  const hmEl = document.getElementById('heatmap-container');
  hmEl.innerHTML = html;

  // Bind rich hover tooltip
  const tip = document.getElementById('hm-tooltip');
  hmEl.querySelectorAll('.hm-cell').forEach(cell => {
    cell.addEventListener('mouseenter', e => {
      const qid = cell.dataset.qid.replace('-', ' Q#');
      const st = cell.dataset.status;
      const stColor = st === 'Correct' ? '#34d399' : st.startsWith('Partial') ? '#fbbf24' : st === 'Missed' ? '#fb7185' : '#94a3b8';
      tip.innerHTML = `
        <div class="hm-tooltip-head">
          <span>${qid}</span>
          <span style="color:${stColor};">${st}</span>
        </div>
        <div class="hm-tooltip-row"><strong>Topic:</strong> ${cell.dataset.topic}</div>
        <div class="hm-tooltip-row"><strong>Subtopic:</strong> ${cell.dataset.subtopic}</div>
        <div style="color:#94a3b8;font-size:0.72rem;margin-top:4px;">Click to practice this problem</div>
      `;
      tip.classList.add('visible');
      positionTooltip(e, tip);
    });
    cell.addEventListener('mousemove', e => positionTooltip(e, tip));
    cell.addEventListener('mouseleave', () => tip.classList.remove('visible'));
  });
}

function positionTooltip(e, tip) {
  const pad = 14;
  let x = e.clientX + pad;
  let y = e.clientY + pad;
  const rect = tip.getBoundingClientRect();
  if (x + rect.width > window.innerWidth - 10) x = e.clientX - rect.width - pad;
  if (y + rect.height > window.innerHeight - 10) y = e.clientY - rect.height - pad;
  tip.style.left = `${Math.max(8, x)}px`;
  tip.style.top = `${Math.max(8, y)}px`;
}

// ==================== STUDY CHECKLIST ====================
function renderStudyChecklist() {
  if (!currentUser) return;
  const saved = getUserChecklist(currentUser.id);
  const el = document.getElementById('study-checklist');
  el.innerHTML = STUDY_PLAN.map(item => `
    <label class="checklist-item ${saved[item.id] ? 'done' : ''}">
      <input type="checkbox" ${saved[item.id] ? 'checked' : ''} onchange="toggleStudyItem('${item.id}', this.checked)" />
      <span><strong>${item.week}:</strong> ${item.text}</span>
    </label>
  `).join('');
}

window.toggleStudyItem = function(id, checked) {
  if (!currentUser) return;
  const saved = getUserChecklist(currentUser.id);
  saved[id] = checked;
  saveUserChecklist(currentUser.id, saved);
  renderStudyChecklist();
};

// ==================== PROBLEM SOLVER ====================
function initSolverControls() {
  const years = [...new Set(QUESTIONS.map(q => q.year))].sort((a, b) => a - b);
  const container = document.getElementById('year-chips');
  container.innerHTML = years.map(yr => `
    <label class="year-chip" data-year="${yr}">
      <input type="checkbox" value="${yr}" />
      ${yr}
    </label>
  `).join('');

  container.querySelectorAll('input').forEach(inp => {
    inp.addEventListener('change', () => {
      inp.closest('.year-chip').classList.toggle('checked', inp.checked);
      updatePoolCount();
    });
  });

  document.getElementById('btn-years-amy').addEventListener('click', () => {
    container.querySelectorAll('input').forEach(inp => {
      const ok = AMY_WORKED_YEARS.includes(Number(inp.value));
      inp.checked = ok;
      inp.closest('.year-chip').classList.toggle('checked', ok);
    });
    updatePoolCount();
  });

  document.getElementById('btn-years-recent').addEventListener('click', () => {
    container.querySelectorAll('input').forEach(inp => {
      const ok = Number(inp.value) >= 2020;
      inp.checked = ok;
      inp.closest('.year-chip').classList.toggle('checked', ok);
    });
    updatePoolCount();
  });

  document.getElementById('btn-years-all').addEventListener('click', () => {
    container.querySelectorAll('input').forEach(inp => {
      inp.checked = true;
      inp.closest('.year-chip').classList.add('checked');
    });
    updatePoolCount();
  });

  document.getElementById('btn-years-none').addEventListener('click', () => {
    container.querySelectorAll('input').forEach(inp => {
      inp.checked = false;
      inp.closest('.year-chip').classList.remove('checked');
    });
    updatePoolCount();
  });

  document.getElementById('chk-wrong-only').addEventListener('change', updatePoolCount);
  document.getElementById('sel-topic').addEventListener('change', updatePoolCount);
  document.getElementById('btn-start-session').addEventListener('click', startPracticeSession);
  document.getElementById('btn-check-answer').addEventListener('click', checkCurrentAnswer);
  document.getElementById('btn-next-question').addEventListener('click', nextQuestion);
  document.getElementById('btn-end-session').addEventListener('click', finishSession);
  document.getElementById('btn-back-analysis').addEventListener('click', () => {
    session.active = false;
    document.getElementById('solver-active-card').style.display = 'none';
    document.getElementById('solver-setup-card').style.display = 'block';
    switchTab('analysis');
  });
  document.getElementById('btn-new-session').addEventListener('click', () => {
    document.getElementById('solver-summary-card').style.display = 'none';
    document.getElementById('solver-setup-card').style.display = 'block';
    updatePoolCount();
  });
  document.getElementById('btn-clear-history').addEventListener('click', () => {
    if (!currentUser) return;
    if (confirm(`Clear all saved online practice history for ${currentUser.name}?`)) {
      localStorage.removeItem(`usabo_user_${currentUser.id}_history`);
      localStorage.removeItem(`usabo_user_${currentUser.id}_records`);
      renderSessionHistory();
      renderAnalysis();
      updatePoolCount();
    }
  });
}

function getSelectedYears() {
  return [...document.querySelectorAll('#year-chips input:checked')].map(i => Number(i.value));
}

function getMatchingPool() {
  const years = new Set(getSelectedYears());
  const wrongOnly = document.getElementById('chk-wrong-only').checked;
  const topic = document.getElementById('sel-topic').value;

  return QUESTIONS.filter(q => {
    if (!years.has(q.year)) return false;
    if (!q.answer || q.answer === 'DISCARDED' || q.answer === 'N/A') return false;
    if (topic !== 'ALL' && q.topic !== topic) return false;
    if (wrongOnly && !wasPreviouslyWrong(q)) return false;
    return true;
  });
}

function updatePoolCount() {
  const pool = getMatchingPool();
  const badge = document.getElementById('pool-count-badge');
  badge.textContent = `${pool.length} matching problem${pool.length === 1 ? '' : 's'}`;
  document.getElementById('btn-start-session').disabled = pool.length === 0;
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function startPracticeSession() {
  const pool = getMatchingPool();
  if (!pool.length) return;
  const randomize = document.getElementById('chk-randomize').checked;
  const count = Number(document.getElementById('sel-count').value);

  const ordered = randomize
    ? shuffle(pool)
    : [...pool].sort((a, b) => (a.year - b.year) || (a.number - b.number));

  const chosen = ordered.slice(0, Math.min(count, ordered.length));
  beginSession(chosen, {
    years: getSelectedYears(),
    wrongOnly: document.getElementById('chk-wrong-only').checked,
    randomize,
    topic: document.getElementById('sel-topic').value,
  });
}

window.openSingleQuestion = function(qid) {
  const q = QUESTIONS.find(x => x.id === qid);
  if (!q) return;
  document.getElementById('hm-tooltip').classList.remove('visible');
  // Ensure #analysis is in history before navigating to #solver/{qid} so browser Back returns to #analysis
  if (!window.location.hash || window.location.hash === '#') {
    history.replaceState(null, '', '#analysis');
  }
  activateTabUI('solver');
  window.location.hash = `solver/${qid}`;
  beginSession([q], { years: [q.year], wrongOnly: false, randomize: false, topic: q.topic, single: true, fromAnalysis: true });
};

function beginSession(qList, meta) {
  session = {
    active: true,
    questions: qList,
    idx: 0,
    selected: new Set(),
    checked: false,
    results: [],
    meta,
  };
  document.getElementById('solver-setup-card').style.display = 'none';
  document.getElementById('solver-summary-card').style.display = 'none';
  document.getElementById('solver-active-card').style.display = 'block';
  renderCurrentQuestion();
}

function isMultiAnswer(q) {
  return (q.answer || '').includes('+');
}

function renderCurrentQuestion() {
  const q = session.questions[session.idx];
  session.selected = new Set();
  session.checked = false;

  document.getElementById('prob-title').textContent = `${q.year} USABO Open Exam — Question #${q.number}`;

  const badges = [
    `<span class="badge badge-primary">${q.topic}</span>`,
    `<span class="badge badge-slate">${q.subtopic}</span>`,
  ];
  const prevScore = getEffectiveScore(q);
  if (prevScore !== null) {
    if (prevScore === 0) badges.push(`<span class="badge badge-rose">${escapeHtml(currentUser.name)} previously missed</span>`);
    else if (prevScore < 1) badges.push(`<span class="badge badge-amber">${escapeHtml(currentUser.name)} previously partial (${prevScore})</span>`);
    else badges.push(`<span class="badge badge-emerald">${escapeHtml(currentUser.name)} previously got right</span>`);
  } else {
    badges.push(`<span class="badge badge-blue">New for ${escapeHtml(currentUser.name)}</span>`);
  }
  document.getElementById('prob-badges').innerHTML = badges.join('');

  const total = session.questions.length;
  const correctSoFar = session.results.filter(r => r.correct).length;
  document.getElementById('session-progress').textContent = `Question ${session.idx + 1} of ${total}`;
  document.getElementById('session-live-score').textContent = `Score: ${correctSoFar} / ${session.results.length}`;
  document.getElementById('session-progress-bar').style.width = `${Math.round(((session.idx + 1) / total) * 100)}%`;

  document.getElementById('prob-stem').textContent = q.stem;

  const figBox = document.getElementById('prob-figures');
  const pageImgs = (q.page_images && q.page_images.length > 0) ? q.page_images : (q.images || []);
  const autoOpen = Boolean(q.has_figure || (q.images && q.images.length > 0));
  if (pageImgs.length > 0) {
    const label = autoOpen
      ? `📄 Original Exam PDF Page (${q.year} Q#${q.number} — includes figure/diagram; click image to zoom)`
      : `📄 View Original Exam PDF Page (${q.year} Q#${q.number} — click to expand & verify OCR)`;
    figBox.innerHTML = `
      <details class="orig-page-details" ${autoOpen ? 'open' : ''}>
        <summary>
          <span>${label}</span>
          <span class="mono" style="font-size:0.76rem;">${pageImgs.length > 1 ? `${pageImgs.length} pages` : '1 page'} ▾</span>
        </summary>
        <div class="orig-page-body">
          ${pageImgs.map(src => `<img src="${src}" alt="Original PDF page for ${q.year} Question ${q.number}" onclick="openLightbox('${src}')" loading="lazy" />`).join('')}
        </div>
      </details>
    `;
  } else {
    figBox.innerHTML = '';
  }

  // Show "Back to Analysis" button when opened from heatmap
  const backBtn = document.getElementById('btn-back-analysis');
  backBtn.style.display = (session.meta && session.meta.fromAnalysis) ? 'inline-flex' : 'none';

  const multi = isMultiAnswer(q);
  document.getElementById('prob-multiselect-hint').style.display = multi ? 'block' : 'none';

  const optLetters = ['A', 'B', 'C', 'D', 'E'].filter(l => (q.options && q.options[l]) || l !== 'E' || q.year !== 2003);
  const optEl = document.getElementById('prob-options');
  optEl.innerHTML = optLetters.map(letter => {
    const text = (q.options && q.options[letter]) ? q.options[letter] : `Choice ${letter} (see exam figure above)`;
    return `
      <button class="option-btn" data-letter="${letter}" onclick="toggleOption('${letter}')">
        <span class="option-letter">${letter}</span>
        <span>${escapeHtml(text)}</span>
      </button>
    `;
  }).join('');

  document.getElementById('btn-check-answer').style.display = 'inline-flex';
  document.getElementById('btn-check-answer').disabled = true;
  document.getElementById('btn-next-question').style.display = 'none';
  document.getElementById('prob-explanation').style.display = 'none';
}

window.toggleOption = function(letter) {
  if (session.checked) return;
  const q = session.questions[session.idx];
  if (isMultiAnswer(q)) {
    if (session.selected.has(letter)) session.selected.delete(letter);
    else session.selected.add(letter);
  } else {
    session.selected = new Set([letter]);
  }
  document.querySelectorAll('#prob-options .option-btn').forEach(btn => {
    btn.classList.toggle('selected', session.selected.has(btn.dataset.letter));
  });
  document.getElementById('btn-check-answer').disabled = session.selected.size === 0;
};

function checkCurrentAnswer() {
  if (session.checked || session.selected.size === 0) return;
  session.checked = true;
  const q = session.questions[session.idx];
  const expected = new Set((q.answer || '').split('+').filter(Boolean));
  const chosenArr = [...session.selected].sort();
  const expectedArr = [...expected].sort();
  const isCorrect = chosenArr.length === expectedArr.length && chosenArr.every((v, i) => v === expectedArr[i]);

  session.results.push({ q, chosen: chosenArr.join('+'), correct: isCorrect });

  // Persist per-problem record for current user immediately
  if (currentUser) {
    const recs = getUserRecords(currentUser.id);
    const prev = recs[q.id] || { attempts: 0 };
    recs[q.id] = {
      score: isCorrect ? 1 : 0,
      attempts: (prev.attempts || 0) + 1,
      lastDate: new Date().toISOString(),
    };
    saveUserRecords(currentUser.id, recs);
  }

  document.querySelectorAll('#prob-options .option-btn').forEach(btn => {
    btn.disabled = true;
    const l = btn.dataset.letter;
    btn.classList.remove('selected');
    if (expected.has(l)) btn.classList.add('correct');
    else if (session.selected.has(l)) btn.classList.add('wrong');
  });

  const expBox = document.getElementById('prob-explanation');
  expBox.className = `explanation-box ${isCorrect ? 'is-correct' : 'is-wrong'}`;
  expBox.innerHTML = `
    <div class="explanation-title">
      ${isCorrect ? '✅ Correct!' : `❌ Incorrect — You chose ${chosenArr.join('+')}, Correct Answer: ${expectedArr.join('+')}`}
    </div>
    <p style="font-size:0.93rem;line-height:1.65;">${escapeHtml(q.explanation || 'Review the keyed concept in Campbell Biology.')}</p>
  `;
  expBox.style.display = 'block';

  const correctSoFar = session.results.filter(r => r.correct).length;
  document.getElementById('session-live-score').textContent = `Score: ${correctSoFar} / ${session.results.length}`;

  document.getElementById('btn-check-answer').style.display = 'none';
  const nextBtn = document.getElementById('btn-next-question');
  nextBtn.textContent = (session.idx + 1 < session.questions.length) ? 'Next Question →' : 'View Session Results →';
  nextBtn.style.display = 'inline-flex';
}

function nextQuestion() {
  if (session.idx + 1 < session.questions.length) {
    session.idx++;
    renderCurrentQuestion();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    finishSession();
  }
}

function finishSession() {
  document.getElementById('solver-active-card').style.display = 'none';
  const answered = session.results.length;
  if (answered === 0) {
    document.getElementById('solver-setup-card').style.display = 'block';
    return;
  }
  const correct = session.results.filter(r => r.correct).length;
  const pct = Math.round((correct / answered) * 100);

  if (currentUser) {
    const history = getUserHistory(currentUser.id);
    history.unshift({
      date: new Date().toISOString(),
      correct,
      total: answered,
      pct,
      years: session.meta.years,
      wrongOnly: session.meta.wrongOnly,
      randomize: session.meta.randomize,
      topic: session.meta.topic,
    });
    saveUserHistory(currentUser.id, history);
  }

  document.getElementById('summary-content').innerHTML = `
    <div class="grid grid-3" style="margin:14px 0 18px;">
      <div class="card" style="background:var(--surface-2);box-shadow:none;">
        <div class="kpi-label">Session Score (${escapeHtml(currentUser.name)})</div>
        <div class="kpi-value" style="color:${pctColor(pct)};">${correct} / ${answered}</div>
      </div>
      <div class="card" style="background:var(--surface-2);box-shadow:none;">
        <div class="kpi-label">Accuracy</div>
        <div class="kpi-value" style="color:${pctColor(pct)};">${pct}%</div>
      </div>
      <div class="card" style="background:var(--surface-2);box-shadow:none;">
        <div class="kpi-label">Mode</div>
        <div style="font-weight:700;margin-top:8px;font-size:0.9rem;">
          ${session.meta.wrongOnly ? 'Wrong Only' : 'All'} · ${session.meta.randomize ? 'Randomized' : 'In Order'} · ${session.meta.topic === 'ALL' ? 'All Topics' : session.meta.topic}
        </div>
      </div>
    </div>
    <table class="data-table">
      <thead><tr><th>Problem</th><th>Topic</th><th>Your Answer</th><th>Correct</th><th>Result</th></tr></thead>
      <tbody>
        ${session.results.map(r => `
          <tr>
            <td><strong>${r.q.year} Q#${r.q.number}</strong></td>
            <td>${r.q.topic}</td>
            <td class="mono">${r.chosen}</td>
            <td class="mono"><strong>${r.q.answer}</strong></td>
            <td>${r.correct ? '<span class="badge badge-emerald">Correct</span>' : '<span class="badge badge-rose">Missed</span>'}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;

  document.getElementById('solver-summary-card').style.display = 'block';
  renderSessionHistory();
  renderAnalysis();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderSessionHistory() {
  if (!currentUser) return;
  const history = getUserHistory(currentUser.id);
  const body = document.getElementById('session-history-body');
  if (!history.length) {
    body.innerHTML = `<p style="color:var(--text-light);font-size:0.9rem;">No online practice sessions completed yet for <strong>${escapeHtml(currentUser.name)}</strong>. Start a session above to begin tracking progress!</p>`;
    return;
  }
  const avgPct = Math.round(history.reduce((s, h) => s + h.pct, 0) / history.length);
  const totalSolved = history.reduce((s, h) => s + h.total, 0);
  body.innerHTML = `
    <div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:14px;font-size:0.88rem;">
      <span class="badge badge-primary">${escapeHtml(currentUser.name)}'s Sessions: ${history.length}</span>
      <span class="badge badge-emerald">Total Practiced: ${totalSolved} Qs</span>
      <span class="badge badge-blue">Avg Accuracy: ${avgPct}%</span>
    </div>
    <table class="data-table">
      <thead><tr><th>Date</th><th>Years</th><th>Mode</th><th>Score</th><th>Accuracy</th></tr></thead>
      <tbody>
        ${history.map(h => {
          const dt = new Date(h.date).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
          const yrs = h.years.length > 4 ? `${h.years[0]}–${h.years[h.years.length-1]} (${h.years.length})` : h.years.join(', ');
          const orderBadge = h.randomize === false ? '<span class="badge badge-blue">In Order</span>' : '<span class="badge badge-slate">Random</span>';
          return `
            <tr>
              <td>${dt}</td>
              <td>${yrs}</td>
              <td>${h.wrongOnly ? '<span class="badge badge-amber">Wrong Only</span>' : '<span class="badge badge-slate">All</span>'} ${orderBadge}</td>
              <td><strong>${h.correct} / ${h.total}</strong></td>
              <td><strong style="color:${pctColor(h.pct)};">${h.pct}%</strong></td>
            </tr>
          `;
        }).join('')}
      </tbody>
    </table>
  `;
}

window.openLightbox = function(src) {
  document.getElementById('lightbox-img').src = src;
  document.getElementById('lightbox').classList.add('open');
};

function escapeHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ==================== USER PICKER EVENTS & BOOTSTRAP ====================
document.getElementById('btn-switch-user').addEventListener('click', () => {
  renderUserPicker();
  document.body.classList.add('picking-user');
  document.getElementById('user-overlay').classList.add('open');
});

document.getElementById('new-user-form').addEventListener('submit', e => {
  e.preventDefault();
  const input = document.getElementById('new-user-input');
  const name = input.value.trim();
  if (!name) return;
  const users = getUsers();
  const existing = users.find(u => u.name.toLowerCase() === name.toLowerCase());
  if (existing) {
    input.value = '';
    selectUser(existing.id);
    return;
  }
  const id = 'u_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  users.push({ id, name, isAmy: false, createdAt: new Date().toISOString() });
  saveUsers(users);
  input.value = '';
  selectUser(id);
});

async function init() {
  try {
    const [qRes, aRes] = await Promise.all([
      fetch('data/questions.json?v=6'),
      fetch('data/analysis.json?v=6'),
    ]);
    QUESTIONS = await qRes.json();
    AMY_ANALYSIS = await aRes.json();

    initSolverControls();
    renderUserPicker();

    // Always show the user picker on landing so anyone can choose Amy or create a new user
    const hash = window.location.hash.replace('#', '');
    if (['analysis', 'study-guide', 'solver', 'cheatsheets'].includes(hash)) {
      switchTab(hash);
    }
  } catch (err) {
    console.error('Failed to load USABO data:', err);
  }
}

init();
