/* MIUT – analysis tables/charts, aid stations & water planning, training cards, nav highlight */
(() => {
  'use strict';
  const M = window.MIUT;
  if (!M || M.failed) return;
  const { $, $$, esc, fmtKm, fmtM, fmtPct, fmtDur, idxAtKm, surfById, on, plan } = M;
  let D;
  M.useRace(() => ({ D } = M));

  const bars = items => {
    const max = Math.max(...items.map(x => x.km), 0.001);
    const total = items.reduce((a, x) => a + x.km, 0);
    return items.map(x => `<div class="row"><span>${esc(x.label)}</span><div class="track"><div class="fill" style="width:${(x.km / max * 100).toFixed(1)}%;background:${x.color}"></div></div>` +
      `<span class="val">${fmtKm(x.km)} km · ${Math.round(x.km / total * 100)} %</span></div>`).join('');
  };

  function renderAnalysis() {
    const T = D.totals;
    $('#gradeHist').innerHTML = bars(T.grade_hist);
    $('#surfaceBars').innerHTML = bars(D.surfaces.filter(s => T.surface_km[s.id] > 0)
      .map(s => ({ label: s.label, color: s.color, km: T.surface_km[s.id] })).sort((a, b) => b.km - a.km));
    $('#tunnelNote').textContent = D.tunnels.length
      ? `Laut OSM ${D.tunnels.length} kurze Tunnelpassage(n): ` + D.tunnels.map(t => `km ${fmtKm(t.km0)} (≈${fmtM(t.len_m)} m)`).join(', ') +
        '. OSM-Zuordnung: ' + T.osm_matched_pct + ' % der Strecke.'
      : `OSM-Zuordnung: ${T.osm_matched_pct} % der Strecke.`;

    const off = D.sections.map(s => `<tr><td>${esc(s.from)} → ${esc(s.to)}</td>
        <td class="num">${fmtKm(s.official_dist)} / <b>${fmtKm(s.dist)}</b></td>
        <td class="num">${fmtM(s.official_gain)} / <b>${fmtM(s.gain)}</b></td>
        <td class="num">${fmtM(s.official_loss)} / <b>${fmtM(s.loss)}</b></td>
        <td class="num">${fmtKm(s.effort_km)}</td></tr>`).join('');
    $('#officialTable').innerHTML = `<thead><tr><th>Abschnitt</th><th class="num">km off./GPX</th><th class="num">↑ off./GPX</th><th class="num">↓ off./GPX</th><th class="num">Effort-km</th></tr></thead>
      <tbody>${off}<tr><td><b>Gesamt</b></td><td class="num">${fmtKm(D.official.distance_km)} / <b>${fmtKm(T.distance_km)}</b></td>
      <td class="num">${fmtM(D.official.gain)} / <b>${fmtM(T.gain)}</b></td><td class="num">${fmtM(D.official.loss)} / <b>${fmtM(T.loss)}</b></td>
      <td class="num">${fmtKm(T.effort_km)}</td></tr></tbody>`;

    $('#routeTable').innerHTML = `<thead><tr><th>Weg</th><th class="num">km</th><th class="num">Länge auf Strecke</th></tr></thead><tbody>` +
      D.routes.map(r => `<tr class="click" data-goto-km="${r.km0}"><td>${esc(r.name)}</td><td class="num">${fmtKm(r.km0)}–${fmtKm(r.km1)}</td><td class="num">${fmtKm(r.len)} km</td></tr>`).join('') +
      '</tbody>';

    const steepRows = ['100', '200', '500', '1000'].map(w => {
      const s = D.steepest[w], u = s.up[0], d = s.down[0];
      const nm = x => (x.name && !x.name.startsWith('(') ? ' · ' + esc(x.name) : '');
      return `<tr><td>${w === '1000' ? '1 km' : w + ' m'}</td>
        <td class="click" data-goto-km="${u.km0}"><b>${fmtPct(u.grade)}</b> km ${fmtKm(u.km0, 2)}${nm(u)}</td>
        <td class="click" data-goto-km="${d.km0}"><b>${fmtPct(d.grade)}</b> km ${fmtKm(d.km0, 2)}${nm(d)}</td></tr>`;
    }).join('');
    $('#steepTable').innerHTML = `<thead><tr><th>Länge</th><th>steilster Anstieg</th><th>steilster Abstieg</th></tr></thead><tbody>${steepRows}</tbody>`;

    const cl = [...D.climbs.map(c => ({ ...c, kind: '↗ Anstieg' })), ...D.descents.map(c => ({ ...c, kind: '↘ Abstieg' }))]
      .sort((a, b) => a.km0 - b.km0);
    $('#climbTable').innerHTML = `<thead><tr><th>Typ</th><th class="num">km</th><th class="num">Länge</th><th class="num">Δ Höhe</th><th class="num">Ø</th><th>Wege</th></tr></thead><tbody>` +
      cl.map(c => `<tr class="click" data-goto-km="${c.km0}"><td>${c.kind}</td><td class="num">${fmtKm(c.km0)}–${fmtKm(c.km1)}</td><td class="num">${fmtKm(c.dist)} km</td>
        <td class="num">${c.dh > 0 ? '+' : '−'}${fmtM(Math.abs(c.dh))} m</td><td class="num">${fmtPct(c.avg_grade)}</td><td>${esc(c.names.slice(0, 3).join(', ') || '–')}</td></tr>`).join('') +
      '</tbody>';
  }

  function initLogistics() {
    on('plan', renderWater);
  }
  function renderLogistics() {
    const last = D.cps.length - 1;
    $('#foodList').innerHTML = D.cps.slice(1).map((c, k) => `<div class="food">
        <h4>${k + 1 === last ? esc(c.short) : `VP${k + 1} · ${esc(c.short)}`}</h4>
        <div class="meta">km ${fmtKm(c.km)} (offiziell ${fmtKm(c.official_km)}) · ${fmtM(c.ele)} m · ${esc(c.services)}${c.cutoff ? ' · <b>Cut-off ' + (c.cutoff === '00:00' ? '24:00' : c.cutoff) + '</b>' : ''}</div>
        <div>${esc(c.food || '')}</div></div>`).join('') +
      (D.cps.some(c => /\bAP\b/.test(c.services || '')) ? '<p class="small muted" style="grid-column:1/-1">AP = laut offizieller Tabelle zusätzlicher Service-/Assistenzpunkt – Details im Reglement.</p>' : '');
    const x = D.extras[0];
    const sec = x && D.sections.find(s => x.km >= s.km0 && x.km <= s.km1);
    $('#ribeiraNote').innerHTML = x ? `⚠ <b>${esc(x.name)}</b> bei km ${fmtKm(x.km)}: ${esc(x.note)}` +
      (sec ? ` Zwischen ${esc(sec.from)} und ${esc(sec.to)} liegen damit <b>${fmtKm(sec.dist)} km ohne Verpflegung</b>.` : '') : '';
  }

  function renderWater() {
    const rows = D.sections.map(s => {
      const t = plan.t[idxAtKm(s.km1)] - plan.t[idxAtKm(s.km0)];
      const lo = t / 60 * 0.5, hi = t / 60 * 0.8;
      return `<tr><td>${esc(s.from)} → ${esc(s.to)}</td><td class="num">${fmtKm(s.dist)} km</td><td class="num">↑${fmtM(s.gain)} ↓${fmtM(s.loss)}</td>
        <td class="num">${fmtDur(t)} h</td><td class="num"><b>${fmtKm(lo)}–${fmtKm(hi)} l</b></td></tr>`;
    }).join('');
    $('#waterPlan').innerHTML = `<div class="table-wrap"><table><thead><tr><th>Abschnitt</th><th class="num">Distanz</th><th class="num">Hm</th>
      <th class="num">Plan</th><th class="num">Trinken*</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="small muted">* Faustregel 0,5–0,8 l pro Stunde (Hitze/Schweißrate individuell!). Pflicht sind mind. 1 l Kapazität –
      für lange Abschnitte (siehe Plan-Spalte) lohnt sich mehr. Keine Becher an den VPs.</p>`;
  }

  function renderTraining() {
    const cards = (M.RACE && M.RACE.training) || [];
    $('#trainingCards').innerHTML = cards.map(c => `<div class="card train"><h3>${c.icon} ${esc(c.title)}</h3>
      <div class="why">${esc(c.why)}</div><ul>${c.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('');
  }
  function initNav() {
    const links = $$('.topnav a');
    const strip = $('#navLinks');
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      links.forEach(a => {
        const active = a.getAttribute('href') === '#' + e.target.id;
        a.classList.toggle('active', active);
        // Phones show the links as a scrollable strip: keep the current section's link in view.
        if (active && strip.scrollWidth > strip.clientWidth + 1) {
          strip.scrollTo({ left: a.offsetLeft - (strip.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' });
        }
      });
    }), { rootMargin: '-45% 0px -50% 0px' });
    $$('main > section').forEach(s => io.observe(s));
  }

  Object.assign(M, { renderAnalysis, initLogistics, renderLogistics, renderTraining, initNav });
})();
