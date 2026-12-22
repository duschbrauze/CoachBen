/* MIUT – pace planner UI: summary, check points, stages and km splits */
(() => {
  'use strict';
  const M = window.MIUT;
  if (!M || M.failed) return;
  const { $, $$, esc, fmtKm, fmtM, fmtPct, fmtDur, fmtClock, fmtPace, parseHM, parsePace,
    idxAtKm, surfById, on, setPos, plan, savePlanCfg, computePlan, scrollToId } = M;
  let D, N, DIST, TOTAL;
  M.useRace(() => ({ D, N, DIST, TOTAL } = M));

  function fillForm(f) {
    const c = plan.cfg, E = f.elements;
    E.mode.value = c.mode;
    E.goal.value = c.target;
    E.flat.value = c.flat;
    E.up.value = c.up;
    E.down.value = c.down;
    E.fatigue.value = c.fatigue;
    E.stopmin.value = c.stop;
    E.starttime.value = c.start;
    E.fatigueOut.value = c.fatigue + ' %';
    E.stopOut.value = c.stop + ' min';
    ['goal', 'flat', 'starttime'].forEach(k => { E[k].style.borderColor = ''; });
  }

  function readForm(f) {
    const E = f.elements;
    const ok = {
      goal: parseHM(E.goal.value) != null && parseHM(E.goal.value) >= 120,
      flat: parsePace(E.flat.value) != null && parsePace(E.flat.value) >= 3,
      starttime: parseHM(E.starttime.value) != null,
    };
    Object.entries(ok).forEach(([k, v]) => { E[k].style.borderColor = v ? '' : '#dc2626'; });
    E.fatigueOut.value = E.fatigue.value + ' %';
    E.stopOut.value = E.stopmin.value + ' min';
    if (!ok.starttime || (E.mode.value === 'time' && !ok.goal) || (E.mode.value === 'pace' && !ok.flat)) return false;
    plan.cfg = {
      mode: E.mode.value, target: E.goal.value.trim(), flat: E.flat.value.trim(), up: E.up.value, down: E.down.value,
      fatigue: +E.fatigue.value, stop: +E.stopmin.value, start: E.starttime.value.trim(),
    };
    return true;
  }

  const bufferCell = (cutoff, clock) => {
    if (!cutoff) return '<td class="num muted">–</td>';
    const b = M.cutoffMin(cutoff, plan.startMin) - clock;
    const cls = b < 0 ? 'bad' : b < 45 ? 'warn' : 'ok';
    return `<td class="num ${cls}">${b < 0 ? '−' : '+'}${fmtDur(Math.abs(b))} h</td>`;
  };
  const clockLabel = s => (s === '00:00' ? '24:00' : s);

  function renderSummary() {
    const T = plan.total, start = plan.startMin, fin = start + T, R = M.RACE;
    const imax = D.totals.ele_max_idx ?? 0;
    const vam = imax > 0 ? D.up[imax] / (plan.t[imax] / 60) : NaN;
    const buffers = D.cps.slice(1).filter(c => c.cutoff)
      .map(c => ({ c, b: M.cutoffMin(c.cutoff, start) - (start + plan.t[c.idx]) }));
    const late = buffers.filter(x => x.b < 0);
    const tight = buffers.reduce((a, x) => (a && a.b <= x.b ? a : x), null);
    let warn;
    if (late.length) {
      warn = `<p class="plan-warn bad">⚠ ${late.map(x => `Cut-off ${esc(x.c.short)} (${clockLabel(x.c.cutoff)}) würde um ${fmtDur(-x.b)} h verpasst!`).join(' ')}</p>`;
    } else if (tight) {
      warn = `<p class="plan-warn ${tight.b < 45 ? 'warn' : 'ok'}">${tight.b < 45 ? '⚠ Knapp!' : '✔'} Kleinster Puffer: ${esc(tight.c.short)} ` +
        `${fmtDur(tight.b)} h vor dem Cut-off (${clockLabel(tight.c.cutoff)}). Alle Puffer: ` +
        buffers.map(x => `${esc(x.c.short)} ${fmtDur(x.b)} h`).join(' · ') + '</p>';
    }
    let dark = '';
    if (R.sunset) {
      if (fin <= R.sunset) dark = `<p class="small">☀️ Ankunft vor Sonnenuntergang (${fmtClock(R.sunset)} Uhr).</p>`;
      else {
        let i = 0;
        while (i < N - 1 && start + plan.t[i] < R.sunset) i++;
        dark = `<p class="plan-warn warn">🔦 Sonnenuntergang ≈ ${fmtClock(R.sunset)} Uhr – laut Plan bist du dann bei km ${fmtKm(DIST[i] / 1000)} ` +
          `(Etappe ${M.stageOf(i).no}: ${esc(M.stageOf(i).title)}). Stirnlampe spätestens dort griffbereit; ca. 25 min später ist es dunkel.</p>`;
      }
    }
    const first = D.cps[0], last = D.cps[D.cps.length - 1];
    const fastest = parseHM(last.fast) != null && parseHM(first.fast) != null ? fmtDur(parseHM(last.fast) - parseHM(first.fast)) + ' h' : '–';
    $('#planSummary').innerHTML = `<div class="plan-sum">
        <div class="kpi2"><div class="v">${fmtDur(T)} h</div><div class="l">geplante Zielzeit</div></div>
        <div class="kpi2"><div class="v">${fmtClock(fin)}</div><div class="l">Ankunft Machico</div></div>
        <div class="kpi2"><div class="v">${fmtPace(T / (TOTAL / 1000))}</div><div class="l">Ø min/km gesamt</div></div>
        <div class="kpi2"><div class="v">${fmtPace(plan.flat)}</div><div class="l">Flach-Äquivalent min/km</div></div>
        <div class="kpi2"><div class="v">${isFinite(vam) ? fmtM(vam) : '–'}</div><div class="l">Hm/h bis zum höchsten Punkt (km ${fmtKm(D.totals.ele_max_km)})</div></div>
      </div>${warn || ''}${dark}
      <p class="small muted">Flach-Äquivalent = Tempo, das du auf flachem Trail laufen würdest. Offizielle Referenz: Schnellste ≈ ${fastest},
        Zeitlimit ${D.official.max_time_h} h. Zum Vergleich: ${fmtKm(D.totals.effort_km)} Effort-km.</p>`;
  }

  function renderCpTable() {
    const start = plan.startMin;
    let prev = null;
    const rows = D.cps.map((c, n) => {
      const t = plan.t[c.idx], clock = start + t;
      const sec = prev ? t - plan.t[prev.idx] : 0;
      const dist = prev ? (DIST[c.idx] - DIST[prev.idx]) / 1000 : 0;
      const off = c.official_km != null ? fmtKm(c.official_km) : '–';
      const row = `<tr>
          <td>${n === 0 || n === D.cps.length - 1 ? `<b>${esc(c.short)}</b>` : `<b>VP${n}</b> ${esc(c.short)}`}</td>
          <td class="num">${fmtKm(c.km)} <span class="muted small">(${off})</span></td>
          <td class="num">${fmtM(c.ele)} m</td>
          <td class="num">${n ? fmtDur(t) + ' h' : '0:00'}</td>
          <td class="num"><b>${fmtClock(clock)}</b></td>
          <td class="num">${n ? fmtDur(sec) + ' h' : '–'}</td>
          <td class="num">${n ? fmtPace(sec / dist) : '–'}</td>
          <td class="num">${c.fast || '–'}</td>
          <td class="num">${c.slow || '–'}</td>
          <td class="num">${c.cutoff ? clockLabel(c.cutoff) : '–'}</td>
          ${n ? bufferCell(c.cutoff, clock) : '<td class="num muted">–</td>'}
        </tr>`;
      prev = c;
      return row;
    });
    $('#cpTable').innerHTML = `<thead><tr><th>Punkt</th><th class="num">km (offiziell)</th><th class="num">Höhe</th><th class="num">Rennzeit</th>
      <th class="num">Uhrzeit</th><th class="num">Abschnitt</th><th class="num">min/km</th><th class="num" title="Offizielle Durchgangszeit der Schnellsten">Schnellste</th>
      <th class="num" title="Offizielle späteste Durchgangszeiten">Langsame</th><th class="num">Cut-off</th><th class="num">Puffer</th></tr></thead>
      <tbody>${rows.join('')}</tbody>`;
  }

  function renderStageTable() {
    const rows = D.stages.map(st => {
      const i0 = idxAtKm(st.km0), i1 = idxAtKm(st.km1), t = plan.t[i1] - plan.t[i0];
      const vam = st.gain >= 100 && st.net_grade >= 5 ? fmtM(st.gain / (t / 60)) + ' Hm/h ↑'
        : st.loss >= 120 && st.net_grade <= -5 ? fmtM(st.loss / (t / 60)) + ' Hm/h ↓' : '–';
      return `<tr class="click" data-goto-km="${st.km0}"><td><b>${st.no}</b> ${esc(st.title)}</td><td class="num">${fmtKm(st.km0)}–${fmtKm(st.km1)}</td>
        <td class="num">${fmtKm(st.dist, 2)}</td><td class="num">${fmtM(st.gain)}</td><td class="num">${fmtM(st.loss)}</td>
        <td class="num"><b>${fmtDur(t)}</b></td><td class="num">${fmtPace(t / st.dist)}</td><td class="num">${vam}</td>
        <td class="num">${fmtClock(plan.startMin + plan.t[i1])}</td></tr>`;
    });
    $('#stageTable').innerHTML = `<thead><tr><th>Etappe</th><th class="num">km</th><th class="num">Distanz</th><th class="num">↑ m</th>
      <th class="num">↓ m</th><th class="num">Zeit</th><th class="num">min/km</th><th class="num">Tempo vertikal</th><th class="num">an</th></tr></thead>
      <tbody>${rows.join('')}</tbody>`;
  }

  function renderKmTable() {
    const rows = D.kms.map(k => {
      const i0 = idxAtKm(k.km0), i1 = idxAtKm(k.km1), t = plan.t[i1] - plan.t[i0];
      const cps = D.cps.filter((c, n) => n > 0 && c.idx > i0 && c.idx <= i1);
      const bar = Object.entries(k.surface).map(([id, v]) => `<span style="width:${v}%;background:${surfById(id).color}" title="${esc(surfById(id).label)} ${v} %"></span>`).join('');
      const way = esc(k.names.slice(0, 2).join(', ') || k.routes.slice(0, 2).join(', '));
      const cpTxt = cps.map(c => esc(c.short)).join(', ');
      return `<tr class="click${cps.length ? ' cp-row' : ''}" data-goto-km="${k.km0}">
        <td class="num"><b>${k.km}</b></td><td class="num">${fmtM(k.ele1)} m</td><td class="num">${fmtM(k.gain)}</td><td class="num">${fmtM(k.loss)}</td>
        <td class="num">${fmtPct(k.net_grade)}</td><td><div class="mini-bar">${bar}</div></td>
        <td>${way || (cpTxt ? '' : '–')}${cpTxt ? `${way ? ' · ' : ''}<b>${cpTxt}</b>` : ''}</td>
        <td class="num"><b>${fmtDur(t)}</b></td><td class="num">${fmtDur(plan.t[i1])}</td><td class="num">${fmtClock(plan.startMin + plan.t[i1])}</td></tr>`;
    });
    $('#kmTable').innerHTML = `<thead><tr><th class="num">km</th><th class="num">Höhe</th><th class="num">↑ m</th><th class="num">↓ m</th><th class="num">Ø</th>
      <th>Untergrund</th><th>Weg</th><th class="num">Split</th><th class="num">Gesamt</th><th class="num">Uhr</th></tr></thead><tbody>${rows.join('')}</tbody>`;
  }

  function renderPlan() {
    renderSummary();
    renderCpTable();
    renderStageTable();
    renderKmTable();
  }

  function initPlanner() {
    const f = $('#planForm');
    f.addEventListener('input', () => { if (readForm(f)) { savePlanCfg(); computePlan(); } });
    f.addEventListener('submit', e => e.preventDefault());
    $('#planReset').addEventListener('click', () => { plan.cfg = { ...M.PLAN_DEFAULT }; fillForm(f); readForm(f); savePlanCfg(); computePlan(); });
    $('#planPrint').addEventListener('click', () => { document.body.classList.add('print-plan'); window.print(); });
    window.addEventListener('afterprint', () => document.body.classList.remove('print-plan'));
    document.addEventListener('click', e => {
      const r = e.target.closest('[data-goto-km]');
      if (!r) return;
      setPos(idxAtKm(+r.dataset.gotoKm), 'table');
      scrollToId('viewer');
    });
    on('plan', renderPlan);
  }
  // The planner settings are stored per race; show the ones of the current race.
  const renderPlanner = () => fillForm($('#planForm'));

  Object.assign(M, { initPlanner, renderPlanner });
})();
