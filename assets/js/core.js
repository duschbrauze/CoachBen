/* MIUT – core helpers, shared state, race registry and pace model.
   Data: assets/data/<race>/route-data.js + photos.js register into window.MIUT_DATA[<race>] / window.MIUT_PHOTOS[<race>]. */
(() => {
  'use strict';
  const ALL = window.MIUT_DATA || {};
  const PHOTO_SETS = window.MIUT_PHOTOS || {};
  const M = (window.MIUT = window.MIUT || {});
  const RACE_IDS = Object.keys(ALL);
  if (!RACE_IDS.length) {
    document.body.insertAdjacentHTML('afterbegin',
      '<p style="padding:20px;color:#b91c1c;font-weight:700">Daten fehlen: assets/data/&lt;Rennen&gt;/route-data.js wurde nicht geladen.</p>');
    M.failed = true;
    return;
  }
  const RACES = RACE_IDS.map(id => ({ id, ...ALL[id].race, official: ALL[id].official, totals: ALL[id].totals }));
  const RACE_KEY = 'miut-race';
  // Touch screen as primary input: maps then need two fingers, so a one-finger swipe still scrolls the page.
  const COARSE = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  // Race-dependent values; reassigned by loadRace(). Modules keep their copies current via useRace().
  let D, PHOTOS, N, STEP, DIST, TOTAL, SURF_IDS, RACE, PLAN_KEY, PLAN_DEFAULT, CP_IDX;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const NF = (a, b) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: a, maximumFractionDigits: b });
  const nf0 = NF(0, 0), nf1 = NF(1, 1), nf2 = NF(2, 2);
  const fmtKm = (km, d = 1) => (d === 2 ? nf2 : d === 0 ? nf0 : nf1).format(km);
  const fmtM = m => nf0.format(Math.round(m));
  const fmtPct = g => {
    const r = Math.round(g);
    return (r > 0 ? '+' : r < 0 ? '−' : '±') + nf0.format(Math.abs(r)) + ' %';
  };
  const pad2 = n => String(n).padStart(2, '0');
  const fmtDur = min => { const t = Math.max(0, Math.round(min)); return `${Math.floor(t / 60)}:${pad2(t % 60)}`; };
  const fmtClock = min => { const t = ((Math.round(min) % 1440) + 1440) % 1440; return `${pad2(Math.floor(t / 60))}:${pad2(t % 60)}`; };
  const fmtPace = minPerKm => {
    if (!isFinite(minPerKm) || minPerKm <= 0) return '–';
    const s = Math.round(minPerKm * 60);
    return `${Math.floor(s / 60)}:${pad2(s % 60)}`;
  };
  // "h:mm" -> minutes ; "m:ss" -> minutes (float)
  const parseHM = s => { const m = /^\s*(\d{1,2}):(\d{2})\s*$/.exec(s || ''); return m && +m[2] < 60 ? (+m[1]) * 60 + (+m[2]) : null; };
  const parsePace = s => { const m = /^\s*(\d{1,2}):(\d{2})\s*$/.exec(s || ''); return m && +m[2] < 60 ? (+m[1]) + (+m[2]) / 60 : null; };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const truncate = (s, n) => (s && s.length > n ? s.slice(0, n - 1) + '…' : s || '');
  const toRad = x => x * Math.PI / 180;
  const toDeg = x => x * 180 / Math.PI;

  function idxAtDist(m) {
    if (m >= TOTAL) return N - 1;
    return clamp(Math.round(m / STEP), 0, N - 1);
  }
  const idxAtKm = km => idxAtDist(km * 1000);
  function pointAt(m) {
    m = clamp(m, 0, TOTAL);
    const i = Math.min(N - 2, Math.floor(m / STEP));
    const seg = DIST[i + 1] - DIST[i];
    const t = seg > 0 ? clamp((m - DIST[i]) / seg, 0, 1) : 0;
    return {
      lat: D.lat[i] + (D.lat[i + 1] - D.lat[i]) * t,
      lon: D.lon[i] + (D.lon[i + 1] - D.lon[i]) * t,
      ele: D.ele[i] + (D.ele[i + 1] - D.ele[i]) * t,
    };
  }
  function bearing(a, b) {
    const p1 = toRad(a.lat), p2 = toRad(b.lat), dl = toRad(b.lon - a.lon);
    const x = Math.sin(dl) * Math.cos(p2);
    const y = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
    return (toDeg(Math.atan2(x, y)) + 360) % 360;
  }
  const headingAt = (m, back = 40, ahead = 140) => bearing(pointAt(m - back), pointAt(m + ahead));
  function gradeColor(g) {
    for (const c of D.gradeClasses) if (g < c.ub) return c.color;
    return D.gradeClasses[D.gradeClasses.length - 1].color;
  }
  const surfOf = i => D.surfaces[D.surf[i]];
  const surfById = id => D.surfaces.find(s => s.id === id) || { id, label: id, color: '#ccc' };
  const nameAt = i => (D.names[i] >= 0 ? D.nameList[D.names[i]] : '');
  const stageOf = i => {
    const km = DIST[i] / 1000;
    return D.stages.find(s => km >= s.km0 - 1e-6 && km < s.km1 - 1e-6) || D.stages[D.stages.length - 1];
  };
  const routesAt = km => D.routes.filter(r => km >= r.km0 - 0.05 && km <= r.km1 + 0.05).map(r => r.name);
  function placeAt(km) {
    let best = null, bd = Infinity;
    for (const p of D.places) { const d = Math.abs(p.km - km); if (d < bd) { bd = d; best = p; } }
    return best;
  }
  function nearestIdx(lat, lon) {
    const k = Math.cos(toRad(lat));
    let best = 0, bd = Infinity;
    for (let i = 0; i < N; i++) {
      const dy = D.lat[i] - lat, dx = (D.lon[i] - lon) * k;
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    return { i: best, dist: Math.sqrt(bd) * 111320 };
  }
  const svEmbed = (lat, lon, heading) =>
    `https://www.google.com/maps/embed?pb=!6m7!1m6!2m2!1d${lat.toFixed(6)}!2d${lon.toFixed(6)}!3f${Math.round(heading)}!4f0!5f0.8`;
  function extUrls(i) {
    const lat = D.lat[i].toFixed(6), lon = D.lon[i].toFixed(6), h = Math.round(headingAt(DIST[i]));
    return {
      sv: `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lon}&heading=${h}&pitch=0&fov=90`,
      gmaps: `https://www.google.com/maps/@?api=1&map_action=map&center=${lat},${lon}&zoom=17&basemap=satellite`,
      earth: `https://earth.google.com/web/@${lat},${lon},${Math.round(D.ele[i])}a,900d,35y,${h}h,65t,0r`,
      mapillary: `https://www.mapillary.com/app/?lat=${lat}&lng=${lon}&z=17`,
      osm: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`,
    };
  }
  function scrollToId(id) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  // Leaflet map with dragging disabled on touch screens: explains the two-finger gesture when a single finger moves.
  function gestureHint(map) {
    const el = map.getContainer();
    const hint = document.createElement('div');
    hint.className = 'gesture-hint';
    hint.textContent = 'Karte mit zwei Fingern verschieben und zoomen';
    el.appendChild(hint);
    let timer = null;
    el.addEventListener('touchmove', e => {
      const one = e.touches.length === 1;
      hint.classList.toggle('show', one);
      clearTimeout(timer);
      if (one) timer = setTimeout(() => hint.classList.remove('show'), 1300);
    }, { passive: true });
  }

  /* ---------- event bus & state ---------- */
  const bus = {};
  const on = (ev, fn) => (bus[ev] = bus[ev] || []).push(fn);
  const emit = (ev, ...args) => (bus[ev] || []).forEach(fn => {
    try { fn(...args); } catch (err) { console.error(`[${ev}]`, err); }
  });
  const state = { pos: 0, colorMode: 'grade', viewerVisible: true };
  function setPos(i, src) {
    state.pos = clamp(Math.round(i), 0, N - 1);
    emit('pos', state.pos, src);
  }

  /* ---------- pace model ---------- */
  const UPQ = { strong: 8, normal: 10, weak: 14 };
  const DOWNK = { fast: 6, normal: 9, careful: 13 };
  const SURF_F = { road: 1.0, gravel: 1.02, cobble: 1.03, levada: 1.05, trail: 1.08, steps: 1.15, unknown: 1.08 };
  const plan = { cfg: null, t: null, flat: 0, total: 0, startMin: 660 };

  function loadPlanCfg() {
    try { return { ...PLAN_DEFAULT, ...JSON.parse(localStorage.getItem(PLAN_KEY) || '{}') }; } catch (e) { return { ...PLAN_DEFAULT }; }
  }
  function savePlanCfg() {
    try { localStorage.setItem(PLAN_KEY, JSON.stringify(plan.cfg)); } catch (e) { /* storage may be blocked for file:// */ }
  }
  // Clock time ("hh:mm") of a cut-off as minutes on the race day; "00:00" after a morning start means midnight.
  const cutoffMin = (s, startMin) => {
    const v = parseHM(s);
    return v == null ? null : (v < startMin ? v + 1440 : v);
  };
  function computePlan() {
    const c = plan.cfg;
    const q = UPQ[c.up] ?? 10, k = DOWNK[c.down] ?? 9, fat = (+c.fatigue || 0) / 100, stop = +c.stop || 0;
    const w = new Float64Array(N - 1);
    let W = 0;
    for (let i = 0; i < N - 1; i++) {
      const a = Math.max(0, i - 2), b = Math.min(N - 1, i + 3);
      const g = (D.ele[b] - D.ele[a]) / Math.max(1, DIST[b] - DIST[a]);
      let f = g >= 0 ? 1 + 3.5 * g + q * g * g : Math.max(0.75, 1 + 2 * g + k * g * g);
      f *= SURF_F[SURF_IDS[D.surf[i]]] || 1.05;
      f *= 1 + fat * DIST[i] / TOTAL;
      w[i] = (DIST[i + 1] - DIST[i]) * f;
      W += w[i];
    }
    const stopSet = new Set(CP_IDX.slice(1, -1));
    const stops = stop * stopSet.size;
    const perM = c.mode === 'pace'
      ? (parsePace(c.flat) ?? 8) / 1000
      : Math.max(30, (parseHM(c.target) ?? 420) - stops) / W;
    const t = plan.t;
    t[0] = 0;
    for (let i = 0; i < N - 1; i++) t[i + 1] = t[i] + w[i] * perM + (stopSet.has(i) ? stop : 0);
    plan.flat = perM * 1000;
    plan.total = t[N - 1];
    plan.startMin = parseHM(c.start) ?? 660;
    emit('plan');
  }

  /* ---------- race registry ---------- */
  const syncs = [];
  // Registers a callback that copies the race-dependent values from M; runs now and after every loadRace().
  const useRace = fn => { syncs.push(fn); fn(); };

  function loadRace(id) {
    if (!RACE_IDS.includes(id)) id = RACE_IDS[0];
    D = ALL[id];
    PHOTOS = (PHOTO_SETS[id] || []).slice().sort((a, b) => a.km - b.km);
    N = D.ele.length;
    STEP = D.step;
    DIST = new Float64Array(N);
    for (let i = 0; i < N - 1; i++) DIST[i] = i * STEP;
    DIST[N - 1] = D.total_m || D.totals.distance_km * 1000;
    TOTAL = DIST[N - 1];
    SURF_IDS = D.surfaces.map(s => s.id);
    CP_IDX = D.cps.map(c => c.idx);
    RACE = D.race || { id, name: 'MIUT', route: '', default_target: '7:00', start_time: '11:00' };
    PLAN_KEY = 'miut-plan-' + RACE.id;
    PLAN_DEFAULT = { mode: 'time', target: RACE.default_target, flat: '8:00', up: 'normal', down: 'normal', fatigue: 6, stop: 3, start: RACE.start_time };
    plan.cfg = loadPlanCfg();
    plan.t = new Float64Array(N);
    plan.flat = 0;
    plan.total = 0;
    plan.startMin = parseHM(plan.cfg.start) ?? 660;
    state.pos = 0;
    Object.assign(M, { raceId: id, D, PHOTOS, N, STEP, DIST, TOTAL, SURF_IDS, CP_IDX, RACE, PLAN_DEFAULT });
    try { localStorage.setItem(RACE_KEY, id); } catch (e) { /* ignore */ }
    syncs.forEach(fn => fn());
  }

  // ?race=<id> wins, then the last race shown in this browser, then the first race.
  function initialRace() {
    let id = new URLSearchParams(location.search).get('race');
    if (!RACE_IDS.includes(id)) { try { id = localStorage.getItem(RACE_KEY); } catch (e) { id = null; } }
    return RACE_IDS.includes(id) ? id : RACE_IDS[0];
  }

  Object.assign(M, {
    RACES, RACE_IDS, COARSE, loadRace, useRace,
    $, $$, clamp, fmtKm, fmtM, fmtPct, fmtDur, fmtClock, fmtPace, parseHM, parsePace, esc, truncate,
    idxAtDist, idxAtKm, pointAt, bearing, headingAt, gradeColor, surfOf, surfById, nameAt, stageOf, routesAt, placeAt,
    nearestIdx, svEmbed, extUrls, scrollToId, gestureHint,
    on, emit, state, setPos,
    plan, savePlanCfg, computePlan, cutoffMin,
  });
  loadRace(initialRace());
})();
