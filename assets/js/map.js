/* MIUT – header KPIs and the Leaflet overview map */
(() => {
  'use strict';
  const M = window.MIUT;
  if (!M || M.failed) return;
  const { $, esc, fmtKm, fmtM, gradeColor, surfOf, headingAt, pointAt, nearestIdx, on, state, setPos } = M;
  let D, PHOTOS, N, DIST, TOTAL;
  M.useRace(() => ({ D, PHOTOS, N, DIST, TOTAL } = M));

  function renderHeader() {
    const T = D.totals, O = D.official, R = M.RACE;
    const vps = D.cps.slice(1, -1).map(c => fmtKm(c.km)).join(' · ');
    const k = [
      [fmtKm(T.distance_km) + ' km', 'Distanz', 'offiziell ' + fmtKm(O.distance_km) + ' km'],
      [fmtM(T.gain) + ' m', 'Höhenmeter ↑', 'offiziell ' + fmtM(O.gain) + ' m'],
      [fmtM(T.loss) + ' m', 'Höhenmeter ↓', 'offiziell ' + fmtM(O.loss) + ' m'],
      [fmtM(T.ele_max) + ' m', 'Höchster Punkt', 'bei km ' + fmtKm(T.ele_max_km)],
      [fmtM(T.ele_start) + ' → ' + fmtM(T.ele_end) + ' m', 'Start → Ziel', R.route],
      [`${D.cps.length - 2} + Ziel`, 'Verpflegungspunkte', 'km ' + vps],
      [O.max_time_h + ' h', 'Zeitlimit', 'Zielschluss ' + (O.cutoff === '00:00' ? '24:00' : O.cutoff) + ' Uhr'],
      [fmtKm(T.effort_km), 'Effort-km', 'km + Hm↑/100'],
    ];
    $('#kpis').innerHTML = k.map(([v, l, o]) =>
      `<div class="kpi"><div class="v">${esc(v)}</div><div class="l">${esc(l)}</div><div class="o">${esc(o)}</div></div>`).join('');
    const race = new Date(R.start_iso);
    const days = Math.ceil((race.getTime() - Date.now()) / 86400000);
    $('#countdown').textContent = days > 0
      ? `Noch ${days} Tage bis zum Start · ${R.date_label}, ${R.start_time} Uhr (Madeira) – Datum laut Website, bitte prüfen`
      : `Renntermin laut Website: ${R.date_label}, ${R.start_time} Uhr`;
    $('#dataNote').innerHTML = `<b>Datenbasis:</b> ${esc(D.source.course)}. ${esc(D.source.osm)}. ` +
      `Berechnet am ${esc(D.generated)}. Strecke 2026 – vor dem Rennen 2027 auf Änderungen prüfen.`;
  }

  let map, routeGroup, kmLayer, cpLayer, poiLayer, photoLayer, posMarker, hoverMarker, rangeLine;
  const ESRI_IMG = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  const latlngs = () => Array.from(D.lat, (a, i) => [a, D.lon[i]]);

  function posIcon(h) {
    return L.divIcon({
      className: 'pos-icon', iconSize: [34, 34], iconAnchor: [17, 17],
      html: `<svg width="34" height="34" viewBox="-17 -17 34 34" style="transform:rotate(${Math.round(h)}deg)">` +
        '<path d="M0,-16 L7,-6 L-7,-6 Z" fill="#f97316" stroke="#fff" stroke-width="1.5"/>' +
        '<circle r="9" fill="#f97316" stroke="#fff" stroke-width="3"/></svg>',
    });
  }

  function drawRoute() {
    routeGroup.clearLayers();
    const ll = latlngs();
    L.polyline(ll, { color: '#ffffff', weight: 9, opacity: 0.9, interactive: false }).addTo(routeGroup);
    const colorOf = state.colorMode === 'surface' ? (i => surfOf(i).color) : (i => gradeColor(D.grade[i]));
    let start = 0, col = colorOf(0);
    for (let i = 1; i < N; i++) {
      const c = i < N - 1 ? colorOf(i) : null;
      if (c !== col) {
        L.polyline(ll.slice(start, i + 1), { color: col, weight: 5, opacity: 1, interactive: false }).addTo(routeGroup);
        start = i;
        col = c;
      }
    }
    renderLegend();
  }

  function renderLegend() {
    const items = state.colorMode === 'surface'
      ? D.surfaces.filter(s => (D.totals.surface_km[s.id] || 0) > 0).map(s => [s.color, s.label])
      : D.gradeClasses.map(c => [c.color, c.label]);
    $('#mapLegend').innerHTML = items.map(([c, l]) => `<span><i style="background:${c}"></i>${esc(l)}</span>`).join('');
  }

  function initMap() {
    map = L.map('map', { preferCanvas: true, zoomSnap: 0.5, wheelPxPerZoomLevel: 90, dragging: !M.COARSE });
    if (M.COARSE) M.gestureHint(map);
    const topo = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
      subdomains: 'abc', maxZoom: 18, maxNativeZoom: 17,
      attribution: 'Karte © <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA) · Daten © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    });
    const sat = L.tileLayer(ESRI_IMG, { maxZoom: 19, maxNativeZoom: 18, attribution: 'Luftbild © Esri, Maxar, Earthstar Geographics' });
    const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende',
    });
    const labels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      { maxZoom: 19, maxNativeZoom: 18, zIndex: 5 });
    topo.addTo(map);
    routeGroup = L.layerGroup().addTo(map);
    kmLayer = L.layerGroup().addTo(map);
    cpLayer = L.layerGroup().addTo(map);
    poiLayer = L.layerGroup().addTo(map);
    photoLayer = L.layerGroup().addTo(map);
    L.control.layers(
      { 'Topo (OpenTopoMap)': topo, 'Luftbild (Esri)': sat, 'OpenStreetMap': osm },
      { 'Ortsnamen (zum Luftbild)': labels, 'Kilometer': kmLayer, 'Verpflegung/Start/Ziel': cpLayer, 'Landmarken': poiLayer, 'Fotos': photoLayer },
      { collapsed: true }).addTo(map);
    L.control.scale({ imperial: false }).addTo(map);
    posMarker = L.marker([D.lat[0], D.lon[0]], { icon: posIcon(headingAt(0)), zIndexOffset: 2000, interactive: false }).addTo(map);
    hoverMarker = L.circleMarker([D.lat[0], D.lon[0]], { radius: 6, color: '#111827', weight: 2, fillColor: '#fff', fillOpacity: 1, interactive: false });
    map.on('zoomend', zoomClass);
    map.on('click', e => {
      const r = nearestIdx(e.latlng.lat, e.latlng.lng);
      if (r.dist < 600) setPos(r.i, 'map');
    });

    document.querySelectorAll('[data-color]').forEach(b => b.addEventListener('click', () => {
      state.colorMode = b.dataset.color;
      document.querySelectorAll('[data-color]').forEach(x => x.classList.toggle('active', x === b));
      drawRoute();
    }));

    on('pos', (i, src) => {
      posMarker.setLatLng([D.lat[i], D.lon[i]]);
      posMarker.setIcon(posIcon(headingAt(DIST[i])));
      if (src !== 'map' && src !== 'init' && !map.getBounds().pad(-0.12).contains(posMarker.getLatLng())) map.panTo(posMarker.getLatLng());
    });
    on('hover', i => {
      if (i == null) { hoverMarker.remove(); return; }
      hoverMarker.setLatLng([D.lat[i], D.lon[i]]);
      if (!map.hasLayer(hoverMarker)) hoverMarker.addTo(map);
    });
  }
  const zoomClass = () => map.getContainer().classList.toggle('z-low', map.getZoom() < 13);
  let fitZoom = Infinity;

  // Route and markers of the current race. keepView (race switch on the shared course part) leaves a zoomed-in map where it is.
  function renderMap(opts = {}) {
    highlightRange(null);
    hoverMarker.remove();
    drawRoute();
    [kmLayer, cpLayer, poiLayer, photoLayer].forEach(g => g.clearLayers());
    for (let k = 1; k * 1000 < TOTAL; k++) {
      const p = pointAt(k * 1000);
      L.marker([p.lat, p.lon], {
        icon: L.divIcon({ className: 'km-icon' + (k % 5 === 0 ? ' km5' : ''), html: `<span>${k}</span>`, iconSize: [22, 22] }),
        interactive: false, keyboard: false,
      }).addTo(kmLayer);
    }
    const last = D.cps.length - 1;
    D.cps.forEach((c, n) => {
      const label = n === 0 ? 'S' : n === last ? 'Z' : 'VP' + n;
      const color = n === 0 ? '#15803d' : n === last ? '#111827' : '#1d4ed8';
      L.marker([c.lat, c.lon], {
        icon: L.divIcon({ className: 'cp-icon', html: `<div style="background:${color}">${label}</div>`, iconSize: [30, 30] }),
        zIndexOffset: 1000,
      }).bindTooltip(`${esc(c.short)} · km ${fmtKm(c.km)}${c.cutoff && n ? ' · Cut-off ' + c.cutoff : ''}`,
        { direction: 'top', offset: [0, -14], className: 'cp-tip' })
        .on('click', () => setPos(c.idx, 'map')).addTo(cpLayer);
    });
    D.extras.forEach(x => L.marker([x.lat, x.lon], {
      icon: L.divIcon({ className: 'cp-icon', html: '<div style="background:#94a3b8">S*</div>', iconSize: [30, 30] }),
    }).bindTooltip(`${esc(x.name)} · km ${fmtKm(x.km)}`).addTo(cpLayer));
    D.pois.forEach(p => L.marker([p.lat, p.lon], {
      icon: L.divIcon({ className: 'poi-icon', html: '<div></div>', iconSize: [14, 14] }),
    }).bindTooltip(`<b>${esc(p.name)}</b><br>km ${fmtKm(p.km)} · ${fmtM(p.ele)} m`).on('click', () => setPos(p.idx, 'map')).addTo(poiLayer));
    PHOTOS.forEach((ph, n) => L.marker([ph.lat, ph.lon], {
      icon: L.divIcon({ className: 'photo-icon', html: '<div>📷</div>', iconSize: [20, 20] }),
    }).bindTooltip(`km ${fmtKm(ph.km)} · ${esc(ph.title)}`).on('click', () => M.openLightbox(n)).addTo(photoLayer));
    const bounds = L.latLngBounds(latlngs());
    const zoomedIn = map.getZoom() > fitZoom + 0.25;
    if (!(opts.keepView && zoomedIn)) map.fitBounds(bounds, { padding: [20, 20] });
    fitZoom = map.getBoundsZoom(bounds, false, L.point(40, 40));
    zoomClass();
  }

  function highlightRange(i0, i1, fit) {
    if (rangeLine) { rangeLine.remove(); rangeLine = null; }
    if (i0 == null) return;
    rangeLine = L.polyline(latlngs().slice(i0, i1 + 1), { color: '#facc15', weight: 13, opacity: 0.5, interactive: false }).addTo(map);
    if (fit) map.fitBounds(rangeLine.getBounds(), { padding: [40, 40] });
  }

  function focusPoint(lat, lon, zoom) { map.setView([lat, lon], zoom || 16); }

  Object.assign(M, { renderHeader, initMap, renderMap, highlightRange, focusPoint, ESRI_IMG, latlngs });
})();
