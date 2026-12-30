// Amy's USABO Prep Hub — Main Application Script

let QUESTIONS = [];
let ANALYSIS = null;

const AMY_WORKED_YEARS = [2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019];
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
  { id: 'w7', week: 'Week 7', text: 'Figure, Graph & Formula Intensive: Drill all missed Diagram/Graph questions (38.5% → 75%+) and Quantitative problems (50.0% → 80%+) using the 4-Step Figure Protocol.' },
  { id: 'w8', week: 'Week 8', text: 'Timed Full-Length Mocks: Take untouched 2020–2024 USABO Open Exams under strict 50-minute timing (2-pass strategy), then review every miss in the Problem Solver.' },
];

// Session state
let session = {
  active: false,
  questions: [],
  idx: 0,
  selected: new Set(),
  checked: false,
  results: [], // { q, chosen, correct }
  meta: null,
};

// Navigation
function switchTab(tabId) {
  document.querySelectorAll('.nav-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === `tab-${tabId}`));
  window.location.hash = tabId;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.querySelectorAll('[data-tab]').forEach(el => {
  el.addEventListener('click', e => {
    e.preventDefault();
    switchTab(el.dataset.tab);
  });
});

// Cheat sheet sub-tabs
document.querySelectorAll('.pill-tab[data-cheat]').forEach(btn => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.cheat;
    document.querySelectorAll('.pill-tab[data-cheat]').forEach(b => b.classList.toggle('active', b.dataset.cheat === id));
    document.querySelectorAll('.cheat-section').forEach(s => s.classList.toggle('active', s.id === `cheat-${id}`));
  });
});

// Color helpers
function pctColor(pct) {
  if (pct >= 62) return '#059669';
  if (pct >= 55) return '#0d9488';
  if (pct >= 48) return '#d97706';
  return '#e11d48';
}

// ==================== RENDER ANALYSIS ====================
function renderAnalysis() {
  const o = ANALYSIS.overall;
  document.getElementById('kpi-grid').innerHTML = `
    <div class="card">
      <div class="kpi-label">Overall Accuracy</div>
      <div class="kpi-value" style="color:var(--primary);">${o.accuracy_pct}%</div>
      <div class="kpi-detail">${o.total_score} / ${o.total_questions} pts across 9 exams</div>
    </div>
    <div class="card">
      <div class="kpi-label">Average Exam Score</div>
      <div class="kpi-value">${o.avg_exam_score} <span style="font-size:1rem;color:var(--text-light);">/ 50</span></div>
      <div class="kpi-detail">Best: 2014 (33.75) · Lowest: 2017 (17)</div>
    </div>
    <div class="card">
      <div class="kpi-label">Top Priority Weak Areas</div>
      <div class="kpi-value" style="font-size:1.35rem;color:var(--rose);">Plants &amp; Animals</div>
      <div class="kpi-detail">Plant A&amp;P 50.0% · Animal A&amp;P 53.7% (25% wt)</div>
    </div>
    <div class="card">
      <div class="kpi-label">Missed Questions to Drill</div>
      <div class="kpi-value" style="color:var(--amber);">${o.total_wrong_or_partial}</div>
      <div class="kpi-detail">Pre-loaded by default in Problem Solver</div>
    </div>
  `;

  // Year chart
  const yc = document.getElementById('year-chart');
  yc.innerHTML = Object.entries(ANALYSIS.by_year).map(([yr, d]) => {
    const h = Math.round((d.score / 50) * 165);
    const col = d.score >= 30 ? '#059669' : d.score >= 24 ? '#d97706' : '#e11d48';
    return `
      <div class="year-bar-wrap" title="${yr}: ${d.score}/50 (${d.pct}%)">
        <div class="year-bar-val">${d.score}</div>
        <div class="year-bar" style="height:${h}px;background:${col};"></div>
        <div class="year-bar-label">${yr}</div>
      </div>
    `;
  }).join('');

  // Topic bars
  const tb = document.getElementById('topic-bars');
  tb.innerHTML = Object.entries(ANALYSIS.by_topic).map(([topic, d]) => {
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

  // Question type bars
  const qb = document.getElementById('qtype-bars');
  qb.innerHTML = Object.entries(ANALYSIS.by_qtype).map(([qt, d]) => `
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

  // Subtopic highlights (min 8 qs, excluding "General ...")
  const subs = Object.entries(ANALYSIS.by_subtopic)
    .filter(([k, v]) => v.total >= 8 && !k.startsWith('General '))
    .sort((a, b) => a[1].pct - b[1].pct);
  const weakest = subs.slice(0, 6);
  const strongest = subs.slice(-5).reverse();

  document.getElementById('subtopic-highlights').innerHTML = `
    <div style="margin-bottom:14px;">
      <div style="font-size:0.8rem;font-weight:700;text-transform:uppercase;color:var(--rose);margin-bottom:6px;">Weakest Subtopics (Focus Here First)</div>
      ${weakest.map(([name, d]) => `
        <div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--border);font-size:0.88rem;">
          <span>${name} <span style="color:var(--text-light);font-size:0.78rem;">(${d.topic.split(' ')[0]})</span></span>
          <strong style="color:var(--rose);">${d.pct}% (${d.score}/${d.total})</strong>
        </div>
      `).join('')}
    </div>
    <div>
      <div style="font-size:0.8rem;font-weight:700;text-transform:uppercase;color:var(--emerald);margin-bottom:6px;">Strongest Subtopics (Keep Sharp)</div>
      ${strongest.map(([name, d]) => `
        <div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--border);font-size:0.88rem;">
          <span>${name}</span>
          <strong style="color:var(--emerald);">${d.pct}% (${d.score}/${d.total})</strong>
        </div>
      `).join('')}
    </div>
  `;

  // Heatmap
  const qMap = {};
  QUESTIONS.forEach(q => { qMap[`${q.year}-${q.number}`] = q; });
  let html = '<table class="heatmap-table"><thead><tr><th>Year</th>';
  for (let i = 1; i <= 50; i++) html += `<th>${i}</th>`;
  html += '</tr></thead><tbody>';
  AMY_WORKED_YEARS.forEach(yr => {
    html += `<tr><th style="text-align:left;padding-right:8px;">${yr}</th>`;
    for (let i = 1; i <= 50; i++) {
      const q = qMap[`${yr}-${i}`];
      const s = q ? q.amy_score : null;
      let cls = 'hm-na', title = `${yr} Q#${i}`;
      if (s === 1) { cls = 'hm-1'; title += ' — Correct (1)'; }
      else if (s !== null && s > 0) { cls = 'hm-partial'; title += ` — Partial (${s})`; }
      else if (s === 0) { cls = 'hm-0'; title += ' — Missed (0)'; }
      else { title += ' — Discarded/N/A'; }
      html += `<td><div class="hm-cell ${cls}" title="${title}" onclick="openSingleQuestion('${yr}-${i}')"></div></td>`;
    }
    html += '</tr>';
  });
  html += '</tbody></table>';
  document.getElementById('heatmap-container').innerHTML = html;
}

// ==================== STUDY CHECKLIST ====================
function renderStudyChecklist() {
  const saved = JSON.parse(localStorage.getItem('usabo_study_checklist') || '{}');
  const el = document.getElementById('study-checklist');
  el.innerHTML = STUDY_PLAN.map(item => `
    <label class="checklist-item ${saved[item.id] ? 'done' : ''}">
      <input type="checkbox" ${saved[item.id] ? 'checked' : ''} onchange="toggleStudyItem('${item.id}', this.checked)" />
      <span><strong>${item.week}:</strong> ${item.text}</span>
    </label>
  `).join('');
}

window.toggleStudyItem = function(id, checked) {
  const saved = JSON.parse(localStorage.getItem('usabo_study_checklist') || '{}');
  saved[id] = checked;
  localStorage.setItem('usabo_study_checklist', JSON.stringify(saved));
  renderStudyChecklist();
};

// ==================== PROBLEM SOLVER ====================
function initSolverControls() {
  const years = [...new Set(QUESTIONS.map(q => q.year))].sort((a, b) => a - b);
  const container = document.getElementById('year-chips');
  container.innerHTML = years.map(yr => {
    const worked = AMY_WORKED_YEARS.includes(yr);
    return `
      <label class="year-chip ${worked ? 'checked' : ''}" data-year="${yr}">
        <input type="checkbox" value="${yr}" ${worked ? 'checked' : ''} />
        ${yr}${worked ? '' : ' <span style="font-size:0.72rem;font-weight:500;color:var(--text-light);">(new)</span>'}
      </label>
    `;
  }).join('');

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
  document.getElementById('btn-start-session').addEventListener('click', startRandomSession);
  document.getElementById('btn-check-answer').addEventListener('click', checkCurrentAnswer);
  document.getElementById('btn-next-question').addEventListener('click', nextQuestion);
  document.getElementById('btn-end-session').addEventListener('click', finishSession);
  document.getElementById('btn-new-session').addEventListener('click', () => {
    document.getElementById('solver-summary-card').style.display = 'none';
    document.getElementById('solver-setup-card').style.display = 'block';
  });
  document.getElementById('btn-clear-history').addEventListener('click', () => {
    if (confirm('Clear all saved practice session history?')) {
      localStorage.removeItem('usabo_session_history');
      renderSessionHistory();
    }
  });

  updatePoolCount();
  renderSessionHistory();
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
    if (wrongOnly) {
      // Only problems Amy attempted and did NOT get full credit (score < 1)
      if (q.amy_score === null || q.amy_score >= 1.0) return false;
    }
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

function startRandomSession() {
  const pool = getMatchingPool();
  if (!pool.length) return;
  const count = Number(document.getElementById('sel-count').value);
  const chosen = shuffle(pool).slice(0, Math.min(count, pool.length));
  beginSession(chosen, {
    years: getSelectedYears(),
    wrongOnly: document.getElementById('chk-wrong-only').checked,
    topic: document.getElementById('sel-topic').value,
  });
}

window.openSingleQuestion = function(qid) {
  const q = QUESTIONS.find(x => x.id === qid);
  if (!q) return;
  switchTab('solver');
  beginSession([q], { years: [q.year], wrongOnly: false, topic: q.topic, single: true });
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
  if (q.amy_score !== null) {
    if (q.amy_score === 0) badges.push(`<span class="badge badge-rose">Amy previously missed</span>`);
    else if (q.amy_score < 1) badges.push(`<span class="badge badge-amber">Amy previously partial (${q.amy_score})</span>`);
    else badges.push(`<span class="badge badge-emerald">Amy previously got right</span>`);
  } else {
    badges.push(`<span class="badge badge-blue">New for Amy</span>`);
  }
  document.getElementById('prob-badges').innerHTML = badges.join('');

  const total = session.questions.length;
  const correctSoFar = session.results.filter(r => r.correct).length;
  document.getElementById('session-progress').textContent = `Question ${session.idx + 1} of ${total}`;
  document.getElementById('session-live-score').textContent = `Score: ${correctSoFar} / ${session.results.length}`;
  document.getElementById('session-progress-bar').style.width = `${Math.round(((session.idx + 1) / total) * 100)}%`;

  document.getElementById('prob-stem').textContent = q.stem;

  // Figures
  const figBox = document.getElementById('prob-figures');
  if (q.images && q.images.length > 0) {
    figBox.innerHTML = q.images.map(src => `
      <div class="problem-fig-box">
        <div class="problem-fig-bar">
          <span>Original Exam Page Reference (click image to zoom)</span>
          <span class="mono">${q.year} Q#${q.number}</span>
        </div>
        <img src="${src}" alt="Figure for ${q.year} Question ${q.number}" onclick="openLightbox('${src}')" loading="lazy" />
      </div>
    `).join('');
  } else {
    figBox.innerHTML = '';
  }

  const multi = isMultiAnswer(q);
  document.getElementById('prob-multiselect-hint').style.display = multi ? 'block' : 'none';

  // Options A-E
  const optLetters = ['A', 'B', 'C', 'D', 'E'];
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

  // Save to history
  const history = JSON.parse(localStorage.getItem('usabo_session_history') || '[]');
  history.unshift({
    date: new Date().toISOString(),
    correct,
    total: answered,
    pct,
    years: session.meta.years,
    wrongOnly: session.meta.wrongOnly,
    topic: session.meta.topic,
  });
  localStorage.setItem('usabo_session_history', JSON.stringify(history.slice(0, 50)));

  // Render summary
  document.getElementById('summary-content').innerHTML = `
    <div class="grid grid-3" style="margin:14px 0 18px;">
      <div class="card" style="background:var(--surface-2);box-shadow:none;">
        <div class="kpi-label">Session Score</div>
        <div class="kpi-value" style="color:${pctColor(pct)};">${correct} / ${answered}</div>
      </div>
      <div class="card" style="background:var(--surface-2);box-shadow:none;">
        <div class="kpi-label">Accuracy</div>
        <div class="kpi-value" style="color:${pctColor(pct)};">${pct}%</div>
      </div>
      <div class="card" style="background:var(--surface-2);box-shadow:none;">
        <div class="kpi-label">Filter Used</div>
        <div style="font-weight:700;margin-top:8px;font-size:0.92rem;">
          ${session.meta.wrongOnly ? 'Wrong Only' : 'All Problems'} · ${session.meta.topic === 'ALL' ? 'All Topics' : session.meta.topic}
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
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderSessionHistory() {
  const history = JSON.parse(localStorage.getItem('usabo_session_history') || '[]');
  const body = document.getElementById('session-history-body');
  if (!history.length) {
    body.innerHTML = `<p style="color:var(--text-light);font-size:0.9rem;">No practice sessions completed yet. Start a session above to begin tracking Amy's progress!</p>`;
    return;
  }
  const avgPct = Math.round(history.reduce((s, h) => s + h.pct, 0) / history.length);
  const totalSolved = history.reduce((s, h) => s + h.total, 0);
  body.innerHTML = `
    <div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:14px;font-size:0.88rem;">
      <span class="badge badge-primary">Sessions: ${history.length}</span>
      <span class="badge badge-emerald">Total Practiced: ${totalSolved} Qs</span>
      <span class="badge badge-blue">Avg Session Accuracy: ${avgPct}%</span>
    </div>
    <table class="data-table">
      <thead><tr><th>Date</th><th>Years</th><th>Mode</th><th>Score</th><th>Accuracy</th></tr></thead>
      <tbody>
        ${history.map(h => {
          const dt = new Date(h.date).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
          const yrs = h.years.length > 4 ? `${h.years[0]}–${h.years[h.years.length-1]} (${h.years.length})` : h.years.join(', ');
          return `
            <tr>
              <td>${dt}</td>
              <td>${yrs}</td>
              <td>${h.wrongOnly ? '<span class="badge badge-amber">Wrong Only</span>' : '<span class="badge badge-slate">All</span>'} ${h.topic !== 'ALL' ? `<span class="badge badge-slate">${h.topic.split(' ')[0]}</span>` : ''}</td>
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

// ==================== BOOTSTRAP ====================
async function init() {
  try {
    const [qRes, aRes] = await Promise.all([
      fetch('data/questions.json'),
      fetch('data/analysis.json'),
    ]);
    QUESTIONS = await qRes.json();
    ANALYSIS = await aRes.json();

    renderAnalysis();
    renderStudyChecklist();
    initSolverControls();

    const hash = window.location.hash.replace('#', '');
    if (['analysis', 'study-guide', 'solver', 'cheatsheets'].includes(hash)) {
      switchTab(hash);
    }
  } catch (err) {
    console.error('Failed to load USABO data:', err);
  }
}

init();
