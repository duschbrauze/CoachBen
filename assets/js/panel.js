/* MIUT – "Blick vor Ort" panel (Street View / Luftbild / Fotos), position controls, virtual run */
(() => {
  'use strict';
  const M = window.MIUT;
  if (!M || M.failed) return;
  const { $, $$, esc, fmtKm, fmtM, fmtPct, fmtDur, fmtClock, surfOf, nameAt, stageOf, routesAt, placeAt,
    headingAt, idxAtDist, svEmbed, extUrls, on, state, setPos, plan } = M;
  let D, PHOTOS, N, DIST;
  M.useRace(() => ({ D, PHOTOS, N, DIST } = M));

  const panel = { tab: 'sv', svTimer: null, svUrl: '', svPending: null, satMap: null, satMarker: null, satRoute: null };

  function nearPhotos(i) {
    const km = DIST[i] / 1000;
    return PHOTOS.map((p, n) => ({ p, n, d: Math.abs(p.km - km) }))
      .filter(x => x.d <= 1.5).sort((a, b) => a.d - b.d).slice(0, 12);
  }

  function loadSV(i) {
    if (!M.consent.ok()) return;
    const url = svEmbed(D.lat[i], D.lon[i], headingAt(DIST[i]));
    if (url !== panel.svUrl) { panel.svUrl = url; $('#svFrame').src = url; }
    panel.svPending = null;
  }
  function scheduleSV(i, delay) {
    clearTimeout(panel.svTimer);
    panel.svTimer = setTimeout(() => {
      if (!state.viewerVisible) { panel.svPending = i; return; }
      loadSV(i);
    }, delay ?? 650);
  }

  function updateSat(i) {
    if (!M.consent.ok()) return;
    const ll = [D.lat[i], D.lon[i]];
    if (!panel.satMap) {
      panel.satMap = L.map('satMap', { preferCanvas: true, zoomSnap: 0.5, dragging: !M.COARSE }).setView(ll, 17);
      if (M.COARSE) M.gestureHint(panel.satMap);
      L.tileLayer(M.ESRI_IMG, { maxZoom: 19, maxNativeZoom: 18, attribution: 'Luftbild © Esri, Maxar, Earthstar Geographics' }).addTo(panel.satMap);
      panel.satRoute = L.polyline(M.latlngs(), { color: '#f97316', weight: 3, opacity: 0.9, interactive: false }).addTo(panel.satMap);
      panel.satMarker = L.circleMarker(ll, { radius: 7, color: '#fff', weight: 3, fillColor: '#f97316', fillOpacity: 1 }).addTo(panel.satMap);
      panel.satMap.on('click', e => {
        const r = M.nearestIdx(e.latlng.lat, e.latlng.lng);
        if (r.dist < 300) setPos(r.i, 'sat');
      });
    } else {
      panel.satMap.invalidateSize();
      panel.satMarker.setLatLng(ll);
      panel.satMap.setView(ll, panel.satMap.getZoom(), { animate: false });
    }
  }

  function renderNear(near) {
    $('#nearPhotos').innerHTML = near.length
      ? near.map(({ p, n }) => `<figure data-photo="${n}"><img src="${p.file}" loading="lazy" alt="${esc(p.title)}">` +
        `<figcaption>km ${fmtKm(p.km)} · ${esc(p.title)}</figcaption></figure>`).join('')
      : '<p class="muted">Keine Commons-Fotos im Umkreis von ±1,5 km – Street View oder die Bilderstrecke unten nutzen.</p>';
  }

  function updatePanel(i) {
    const km = DIST[i] / 1000, s = surfOf(i), st = stageOf(i), nm = nameAt(i), pl = placeAt(km), rts = routesAt(km);
    $('#posHead').innerHTML = `<span class="pos-km">km ${fmtKm(km, 2)}</span>` +
      `<span class="pos-sub">${fmtM(D.ele[i])} m ü. M. · Steigung ${fmtPct(D.grade[i])}</span>`;
    const nc = D.cps.find(c => c.idx > i);
    let next = 'Ziel erreicht 🎉';
    if (nc) {
      next = `${esc(nc.short)} in ${fmtKm((DIST[nc.idx] - DIST[i]) / 1000)} km (↑ ${fmtM(D.up[nc.idx] - D.up[i])} m / ↓ ${fmtM(D.down[nc.idx] - D.down[i])} m)` +
        (plan.total ? ` · ca. ${fmtDur(plan.t[nc.idx] - plan.t[i])} h` : '');
    }
    const place = pl ? [pl.place, pl.parish].filter(Boolean).join(' · ') : '';
    const rows = [
      ['Etappe', `${st.no}: ${esc(st.title)}`],
      ['Untergrund', `<span class="sw" style="background:${s.color}"></span>${esc(s.label)}`],
      ['Weg (OSM)', esc(nm || '–')],
      rts.length ? ['Wanderweg', rts.map(esc).join(', ')] : null,
      place ? ['Gegend', esc(place)] : null,
      ['Bisher', `↑ ${fmtM(D.up[i])} m · ↓ ${fmtM(D.down[i])} m`],
      ['Nächste VP', next],
      plan.total ? ['Plan', `${fmtDur(plan.t[i])} h nach Start · ca. ${fmtClock(plan.startMin + plan.t[i])} Uhr`] : null,
    ].filter(Boolean);
    $('#posInfo').innerHTML = `<dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
    const u = extUrls(i);
    $('#extLinks').innerHTML =
      `<a href="${u.sv}" target="_blank" rel="noopener">Street View (Google Maps) ↗</a>` +
      `<a href="${u.gmaps}" target="_blank" rel="noopener">Google Maps Satellit ↗</a>` +
      `<a href="${u.earth}" target="_blank" rel="noopener">Google Earth 3D ↗</a>` +
      `<a href="${u.mapillary}" target="_blank" rel="noopener">Mapillary ↗</a>` +
      `<a href="${u.osm}" target="_blank" rel="noopener">OpenStreetMap ↗</a>`;
    const near = nearPhotos(i);
    $('#nearCount').textContent = near.length || '';
    if (panel.tab === 'sv') scheduleSV(i);
    if (panel.tab === 'sat') updateSat(i);
    if (panel.tab === 'pho') renderNear(near);
  }

  function selectTab(tab) {
    panel.tab = tab;
    $$('.tab').forEach(x => x.classList.toggle('active', x.dataset.tab === tab));
    $$('.tabpane').forEach(p => p.classList.toggle('active', p.dataset.pane === tab));
    if (tab === 'sv') scheduleSV(state.pos, 0);
    if (tab === 'sat') updateSat(state.pos);
    if (tab === 'pho') renderNear(nearPhotos(state.pos));
  }

  function initPanel() {
    $$('.tab').forEach(b => b.addEventListener('click', () => selectTab(b.dataset.tab)));
    on('pos', i => updatePanel(i));
    on('plan', () => updatePanel(state.pos));
    on('consent', () => {
      if (panel.tab === 'sv') loadSV(state.pos);
      if (panel.tab === 'sat') updateSat(state.pos);
    });
    new IntersectionObserver(es => {
      state.viewerVisible = es[0].isIntersecting;
      if (state.viewerVisible && panel.svPending != null && panel.tab === 'sv') loadSV(panel.svPending);
    }).observe($('#viewer'));
  }
  function renderPanel() {
    if (panel.satRoute) panel.satRoute.setLatLngs(M.latlngs());
  }

  const run = { timer: null };
  function stopRun() {
    clearInterval(run.timer);
    run.timer = null;
    $('#playBtn').textContent = '▶ Virtueller Lauf';
  }

  function initControls() {
    const slider = $('#posSlider');
    slider.addEventListener('input', () => setPos(+slider.value, 'slider'));
    on('pos', i => { slider.value = i; });
    $$('[data-step]').forEach(b => b.addEventListener('click', () => setPos(idxAtDist(DIST[state.pos] + +b.dataset.step), 'step')));
    document.addEventListener('keydown', e => {
      if (e.target.closest('input, select, textarea') || !$('#lightbox').hidden) return;
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const r = $('#viewer').getBoundingClientRect();
      if (r.bottom < 80 || r.top > window.innerHeight - 80) return;
      e.preventDefault();
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      setPos(idxAtDist(DIST[state.pos] + dir * (e.shiftKey ? 1000 : 100)), 'key');
    });

    const btn = $('#playBtn');
    const start = () => {
      btn.textContent = '⏸ Pause';
      const tick = () => {
        if (state.pos >= N - 1) { stopRun(); return; }
        setPos(idxAtDist(DIST[state.pos] + +$('#playStep').value), 'play');
      };
      run.timer = setInterval(tick, +$('#playInterval').value * 1000);
      tick();
    };
    btn.addEventListener('click', () => (run.timer ? stopRun() : start()));
    $('#playInterval').addEventListener('change', () => { if (run.timer) { stopRun(); start(); } });
  }
  function renderControls() {
    stopRun();
    $('#posSlider').max = N - 1;
  }

  Object.assign(M, { initPanel, renderPanel, initControls, renderControls, selectTab });
})();
