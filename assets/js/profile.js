/* MIUT – interactive elevation profile (canvas) */
(() => {
  'use strict';
  const M = window.MIUT;
  if (!M || M.failed) return;
  const { $, esc, clamp, fmtKm, fmtM, fmtPct, fmtDur, fmtClock, fmtPace, gradeColor, surfOf, nameAt,
    idxAtDist, on, emit, state, setPos, plan } = M;
  let D, N, DIST, TOTAL;
  M.useRace(() => ({ D, N, DIST, TOTAL } = M));

  const prof = { m: { l: 50, r: 16, t: 54, b: 46 }, w: 0, h: 0, dpr: 1, emax: 1600, hover: null, drag: null, range: null };
  const plotW = () => prof.w - prof.m.l - prof.m.r;
  const xOfDist = m => prof.m.l + m / TOTAL * plotW();
  const xOf = i => xOfDist(DIST[i]);
  const yBase = () => prof.h - prof.m.b;
  const yOf = e => prof.m.t + (1 - e / prof.emax) * (yBase() - prof.m.t);
  const idxOfX = x => idxAtDist((x - prof.m.l) / plotW() * TOTAL);

  function size() {
    const r = prof.wrap.getBoundingClientRect();
    prof.dpr = window.devicePixelRatio || 1;
    prof.w = r.width;
    prof.h = r.height;
    for (const c of [prof.base, prof.ov]) {
      c.width = Math.round(r.width * prof.dpr);
      c.height = Math.round(r.height * prof.dpr);
    }
  }

  function drawBase() {
    const c = prof.base.getContext('2d');
    const { w, h, m } = prof;
    if (!w) return;
    c.setTransform(prof.dpr, 0, 0, prof.dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    const x0 = m.l, x1 = w - m.r, yb = yBase();
    c.font = '11px system-ui, sans-serif';

    D.stages.forEach((s, k) => {
      const a = xOfDist(s.km0 * 1000), b = xOfDist(s.km1 * 1000);
      if (k % 2 === 0) { c.fillStyle = '#f3f5f7'; c.fillRect(a, m.t - 14, b - a, yb - m.t + 14); }
      c.fillStyle = '#94a3b8'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      if (b - a > 12) c.fillText(String(s.no), (a + b) / 2, m.t - 3);
    });

    c.strokeStyle = '#e5e7eb'; c.lineWidth = 1; c.fillStyle = '#6b7280'; c.textAlign = 'right'; c.textBaseline = 'middle';
    for (let e = 0; e <= prof.emax; e += 200) {
      const y = Math.round(yOf(e)) + 0.5;
      c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke();
      c.fillText(fmtM(e) + ' m', x0 - 6, y);
    }

    let last = null;
    for (let x = Math.floor(x0); x < x1; x++) {
      const i = idxOfX(x + 0.5);
      const col = gradeColor(D.grade[i]);
      if (col !== last) { c.fillStyle = col; last = col; }
      const y = yOf(D.ele[i]);
      c.fillRect(x, y, 1, yb - y);
    }
    c.beginPath();
    for (let i = 0; i < N; i++) { const X = xOf(i), Y = yOf(D.ele[i]); if (i) c.lineTo(X, Y); else c.moveTo(X, Y); }
    c.strokeStyle = '#1f2937'; c.lineWidth = 1.4; c.stroke();

    const bandY = yb + 5, bandH = 9;
    last = null;
    for (let x = Math.floor(x0); x < x1; x++) {
      const col = surfOf(idxOfX(x + 0.5)).color;
      if (col !== last) { c.fillStyle = col; last = col; }
      c.fillRect(x, bandY, 1, bandH);
    }
    c.fillStyle = '#6b7280'; c.textAlign = 'center'; c.textBaseline = 'top'; c.strokeStyle = '#9ca3af';
    // Label every 5 km if there is room, otherwise every 10/20 km (phones).
    const pxKm = plotW() / (TOTAL / 1000);
    const lblKm = [5, 10, 20].find(s => s * pxKm >= 42) || 20;
    for (let k = 0; k * 1000 <= TOTAL; k++) {
      const X = Math.round(xOfDist(k * 1000)) + 0.5;
      c.beginPath(); c.moveTo(X, bandY + bandH); c.lineTo(X, bandY + bandH + (k % 5 ? 3 : 6)); c.stroke();
      if (k % lblKm === 0) c.fillText(k + ' km', X, bandY + bandH + 8);
    }

    const lastCp = D.cps.length - 1;
    c.font = '600 11.5px system-ui, sans-serif'; c.textBaseline = 'alphabetic';
    D.cps.forEach((cp, n) => {
      const X = Math.round(xOf(cp.idx)) + 0.5;
      const ly = n % 2 === 0 ? 13 : 28; // alternate rows so neighbouring labels do not overlap
      c.setLineDash([4, 3]); c.strokeStyle = '#1d4ed8'; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(X, ly + 3); c.lineTo(X, yb); c.stroke(); c.setLineDash([]);
      let lbl = n === 0 ? 'Start' : n === lastCp ? 'Ziel' : (w < 800 ? 'VP' + n : `VP${n} ${cp.short}`);
      if (cp.cutoff && n > 0 && w >= 800) lbl += ` · Cut-off ${cp.cutoff === '00:00' ? '24:00' : cp.cutoff}`;
      c.fillStyle = cp.cutoff && n > 0 ? '#b91c1c' : '#1d4ed8';
      c.textAlign = n === 0 ? 'left' : n === lastCp ? 'right' : 'center';
      c.fillText(lbl, X + (n === 0 ? 4 : n === lastCp ? -4 : 0), ly);
    });

    D.pois.forEach(p => {
      const X = xOf(p.idx), Y = yOf(D.ele[p.idx]) - 9;
      c.save(); c.translate(X, Y); c.rotate(Math.PI / 4);
      c.fillStyle = '#fde047'; c.strokeStyle = '#713f12'; c.lineWidth = 1;
      c.fillRect(-3.5, -3.5, 7, 7); c.strokeRect(-3.5, -3.5, 7, 7);
      c.restore();
    });
  }

  function drawOverlay() {
    const c = prof.ov.getContext('2d');
    const { w, h, m } = prof;
    if (!w) return;
    c.setTransform(prof.dpr, 0, 0, prof.dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    const yb = yBase();
    if (prof.range) {
      const a = xOf(prof.range[0]), b = xOf(prof.range[1]);
      c.fillStyle = 'rgba(250, 204, 21, .25)'; c.fillRect(a, m.t, b - a, yb - m.t);
      c.strokeStyle = '#ca8a04'; c.lineWidth = 1; c.strokeRect(a + 0.5, m.t + 0.5, b - a, yb - m.t);
    }
    const mark = (i, color, dash) => {
      const X = xOf(i), Y = yOf(D.ele[i]);
      c.strokeStyle = color; c.lineWidth = 1.6; c.setLineDash(dash || []);
      c.beginPath(); c.moveTo(X, m.t - 2); c.lineTo(X, yb); c.stroke(); c.setLineDash([]);
      c.fillStyle = color; c.beginPath(); c.arc(X, Y, 5.5, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
    };
    mark(state.pos, '#f97316');
    if (prof.hover != null) mark(prof.hover, '#111827', [3, 3]);
  }

  function showTip(i, x, y) {
    const s = surfOf(i), nm = nameAt(i);
    const poi = D.pois.find(p => Math.abs(p.idx - i) <= 12);
    let html = `<b>km ${fmtKm(DIST[i] / 1000, 2)}</b> · ${fmtM(D.ele[i])} m · ${fmtPct(D.grade[i])}<br>` +
      `<span class="sw" style="background:${s.color}"></span>${esc(s.label)}${nm ? ' · ' + esc(nm) : ''}<br>` +
      `bisher ↑ ${fmtM(D.up[i])} m · ↓ ${fmtM(D.down[i])} m`;
    if (plan.total) html += `<br>Plan: ${fmtDur(plan.t[i])} h · ${fmtClock(plan.startMin + plan.t[i])} Uhr`;
    if (poi) html += `<br>◆ ${esc(poi.name)}`;
    const tip = prof.tip;
    tip.innerHTML = html;
    tip.hidden = false;
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let left = x + 14;
    if (left + tw > prof.w - 4) left = x - tw - 14;
    tip.style.left = Math.max(2, left) + 'px';
    tip.style.top = clamp(y - th / 2, 2, prof.h - th - 2) + 'px';
  }

  function showRange() {
    const box = $('#rangeInfo');
    if (!prof.range) { box.hidden = true; return; }
    const [a, b] = prof.range;
    const d = DIST[b] - DIST[a];
    const up = D.up[b] - D.up[a], down = D.down[b] - D.down[a];
    const t = plan.t[b] - plan.t[a];
    box.hidden = false;
    box.innerHTML = `<b>Auswahl km ${fmtKm(DIST[a] / 1000, 2)} – ${fmtKm(DIST[b] / 1000, 2)}:</b> ${fmtKm(d / 1000, 2)} km · ` +
      `↑ ${fmtM(up)} m · ↓ ${fmtM(down)} m · Ø ${fmtPct((D.ele[b] - D.ele[a]) / Math.max(1, d) * 100)}` +
      (plan.total ? ` · Plan ${fmtDur(t)} h (Ø ${fmtPace(t / Math.max(0.01, d / 1000))} min/km)` : '') +
      ' <button type="button" data-act="fit">Auf Karte zeigen</button>' +
      '<button type="button" data-act="fly">3D-Flug ab hier</button>' +
      '<button type="button" data-act="clear">Auswahl löschen</button>';
  }

  function setRange(range, fit) {
    prof.range = range;
    showRange();
    drawOverlay();
    if (range) M.highlightRange(range[0], range[1], fit); else M.highlightRange(null);
  }

  function initProfile() {
    prof.wrap = $('#profileWrap');
    prof.base = $('#profile');
    prof.ov = $('#profileOverlay');
    prof.tip = $('#profileTip');
    const redraw = () => { size(); drawBase(); drawOverlay(); };
    new ResizeObserver(redraw).observe(prof.wrap);

    const ov = prof.ov;
    ov.addEventListener('pointerdown', e => {
      prof.drag = { x0: e.offsetX, i0: idxOfX(e.offsetX), moved: false };
      ov.setPointerCapture(e.pointerId);
    });
    ov.addEventListener('pointermove', e => {
      const x = e.offsetX, i = idxOfX(x);
      if (prof.drag && Math.abs(x - prof.drag.x0) > 5) {
        prof.drag.moved = true;
        prof.range = [Math.min(prof.drag.i0, i), Math.max(prof.drag.i0, i)];
        showRange();
      }
      prof.hover = i;
      drawOverlay();
      showTip(i, x, e.offsetY);
      emit('hover', i);
    });
    ov.addEventListener('pointerup', () => {
      if (prof.drag && !prof.drag.moved) setPos(prof.drag.i0, 'profile');
      else if (prof.drag && prof.range) setRange(prof.range, false);
      prof.drag = null;
    });
    const endHover = () => {
      prof.hover = null;
      prof.tip.hidden = true;
      drawOverlay();
      emit('hover', null);
    };
    ov.addEventListener('pointerleave', endHover);
    // Touch: a vertical swipe scrolls the page (touch-action: pan-y) and cancels the pointer.
    ov.addEventListener('pointercancel', () => { prof.drag = null; endHover(); });
    ov.addEventListener('dblclick', () => setRange(null));

    $('#rangeInfo').addEventListener('click', e => {
      const act = e.target.closest('button')?.dataset.act;
      if (!act || !prof.range) return;
      if (act === 'fit') M.highlightRange(prof.range[0], prof.range[1], true);
      if (act === 'clear') setRange(null);
      if (act === 'fly') M.flyFrom(prof.range[0]);
    });

    on('pos', () => drawOverlay());
    on('plan', () => { if (prof.range) showRange(); });
  }

  function renderProfile() {
    prof.emax = Math.ceil((D.totals.ele_max + 80) / 200) * 200;
    prof.range = null;
    prof.hover = null;
    prof.drag = null;
    prof.tip.hidden = true;
    showRange();
    const legend = D.gradeClasses.map(g => `<span><i class="sw" style="background:${g.color}"></i>${esc(g.label)}</span>`).join('') +
      '<span style="flex-basis:100%;height:0"></span><span class="muted">Band unter dem Profil = Untergrund:</span>' +
      D.surfaces.filter(s => (D.totals.surface_km[s.id] || 0) > 0)
        .map(s => `<span><i class="sw" style="background:${s.color}"></i>${esc(s.label)}</span>`).join('') +
      `<span>◆ Landmarke</span><span>1–${D.stages.length} = Roadbook-Etappen</span>`;
    $('#profileLegend').innerHTML = legend;
    drawBase();
    drawOverlay();
  }

  Object.assign(M, { initProfile, renderProfile, setRange, prof });
})();
