/* MIUT – 3D flyover with MapLibre GL (Esri imagery on AWS terrarium terrain) */
(() => {
  'use strict';
  const M = window.MIUT;
  if (!M || M.failed) return;
  const { $, esc, fmtKm, fmtM, fmtPct, fmtDur, fmtClock, surfOf, nameAt, stageOf, idxAtDist,
    pointAt, bearing, on, setPos, plan, scrollToId } = M;
  let D, N, DIST, TOTAL;
  M.useRace(() => ({ D, N, DIST, TOTAL } = M));

  const CAM = {
    follow: { pitch: 72, zoom: 15.2, ahead: 160, rot: 0 },
    side: { pitch: 64, zoom: 14.9, ahead: 60, rot: 75 },
    high: { pitch: 48, zoom: 13.6, ahead: 350, rot: 0 },
  };
  const fly = { map: null, loaded: false, markers: [], d: 0, playing: false, lastTs: 0, bearing: null, runner: null, tHud: 0, tLine: 0, tSync: 0 };

  const lineCoords = (i0, i1) => {
    const a = [];
    for (let i = i0; i <= i1; i++) a.push([D.lon[i], D.lat[i]]);
    return a;
  };
  const feature = coords => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } });

  function init3D() {
    if (fly.map || fly.failed) return !!fly.map;
    if (!M.consent.ok()) return false;
    const el = $('#map3d');
    if (!window.maplibregl) { el.innerHTML = '<div class="map3d-error">MapLibre konnte nicht geladen werden.</div>'; fly.failed = true; return false; }
    el.innerHTML = '';
    try {
      fly.map = new maplibregl.Map({
        container: el,
        attributionControl: { compact: true },
        maxPitch: 85,
        // Touch screens: one finger scrolls the page, two fingers move the 3D view.
        cooperativeGestures: M.COARSE,
        locale: { 'CooperativeGesturesHandler.MobileHelpText': '3D-Ansicht mit zwei Fingern bewegen' },
        center: [D.lon[0], D.lat[0]], zoom: 11, pitch: 55, bearing: 25,
        style: {
          version: 8,
          sources: {
            sat: { type: 'raster', tiles: [M.ESRI_IMG], tileSize: 256, maxzoom: 18, attribution: 'Luftbild © Esri, Maxar, Earthstar Geographics' },
            dem: {
              type: 'raster-dem', tiles: ['https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png'],
              tileSize: 256, maxzoom: 14, encoding: 'terrarium', attribution: 'Gelände: AWS Terrain Tiles (Mapzen)',
            },
            route: { type: 'geojson', data: feature(lineCoords(0, N - 1)) },
            done: { type: 'geojson', data: feature(lineCoords(0, 1)) },
          },
          layers: [
            { id: 'sat', type: 'raster', source: 'sat' },
            { id: 'route-casing', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 7, 'line-opacity': 0.85 } },
            { id: 'route-line', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#f97316', 'line-width': 4 } },
            { id: 'done-line', type: 'line', source: 'done', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#facc15', 'line-width': 4.5 } },
          ],
          terrain: { source: 'dem', exaggeration: +$('#flyExag').value },
        },
      });
    } catch (err) {
      el.innerHTML = `<div class="map3d-error">3D-Ansicht nicht verfügbar (WebGL?): ${esc(err.message)}</div>`;
      fly.map = null;
      fly.failed = true;
      return false;
    }
    fly.map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
    fly.map.addControl(new maplibregl.FullscreenControl({ container: $('#flyWrap') }), 'top-right');
    fly.map.on('error', e => console.warn('3D:', e && e.error ? e.error.message : e));
    fly.map.on('load', () => {
      fly.loaded = true;
      const r = document.createElement('div');
      r.className = 'fly-runner';
      fly.runner = new maplibregl.Marker({ element: r }).setLngLat([D.lon[0], D.lat[0]]).addTo(fly.map);
      showRace(!fly.playing && fly.d === 0);
    });
    fly.map.on('dragstart', () => { if (fly.playing) pause(); });
    updateHud(0);
    return true;
  }

  // Route, check points and runner of the current race (the race may have changed while the style was loading).
  function showRace(overview) {
    fly.map.getSource('route').setData(feature(lineCoords(0, N - 1)));
    fly.map.getSource('done').setData(feature(lineCoords(0, Math.max(1, idxAtDist(fly.d)))));
    fly.markers.forEach(mk => mk.remove());
    const last = D.cps.length - 1;
    fly.markers = D.cps.map((c, n) => {
      const m = document.createElement('div');
      m.className = 'fly-cp' + (n === 0 ? ' start' : n === last ? ' finish' : '');
      m.textContent = n === 0 || n === last ? c.short : `VP${n} ${c.short}`;
      return new maplibregl.Marker({ element: m, anchor: 'bottom' }).setLngLat([c.lon, c.lat]).addTo(fly.map);
    });
    const p = pointAt(fly.d);
    fly.runner.setLngLat([p.lon, p.lat]);
    if (overview) {
      const b = new maplibregl.LngLatBounds();
      for (let i = 0; i < N; i += 20) b.extend([D.lon[i], D.lat[i]]);
      fly.map.fitBounds(b, { padding: 60, bearing: 25, duration: 0 });
      fly.map.setPitch(50);
    }
    updateHud(fly.d);
  }

  function updateHud(m) {
    const i = idxAtDist(m), st = stageOf(i), nm = nameAt(i), s = surfOf(i);
    $('#flyHud').innerHTML = `<b>km ${fmtKm(m / 1000)}</b> · ${fmtM(D.ele[i])} m · ${fmtPct(D.grade[i])}<br>` +
      `Etappe ${st.no}: ${esc(st.title)}<br><span class="sw" style="background:${s.color}"></span>${esc(s.label)}${nm ? ' · ' + esc(nm) : ''}` +
      (plan.total ? `<br>Plan: ${fmtDur(plan.t[i])} h · ca. ${fmtClock(plan.startMin + plan.t[i])} Uhr` : '');
  }

  function placeCamera(dt, ts) {
    if (!fly.map) return;
    ts = ts ?? performance.now();
    const cam = CAM[$('#flyCam').value] || CAM.follow;
    const target = bearing(pointAt(fly.d - 120), pointAt(fly.d + 400));
    if (fly.bearing == null || !dt) fly.bearing = target;
    else {
      const diff = ((target - fly.bearing + 540) % 360) - 180;
      fly.bearing = (fly.bearing + diff * (1 - Math.exp(-dt / 1.1)) + 360) % 360;
    }
    const c = pointAt(fly.d + cam.ahead), p = pointAt(fly.d);
    fly.map.jumpTo({ center: [c.lon, c.lat], bearing: (fly.bearing + cam.rot) % 360, pitch: cam.pitch, zoom: cam.zoom });
    if (fly.runner) fly.runner.setLngLat([p.lon, p.lat]);
    if (!dt || ts - fly.tHud > 150) {
      fly.tHud = ts;
      updateHud(fly.d);
      $('#flySlider').value = Math.round(fly.d);
    }
    if (!dt || ts - fly.tLine > 400) {
      fly.tLine = ts;
      const src = fly.map.getSource('done');
      if (src) src.setData(feature(lineCoords(0, Math.max(1, idxAtDist(fly.d)))));
    }
    if ($('#flySync').checked && (!dt || ts - fly.tSync > 1000)) {
      fly.tSync = ts;
      setPos(idxAtDist(fly.d), '3d');
    }
  }

  function frame(ts) {
    if (!fly.playing) return;
    const dt = fly.lastTs ? Math.min(0.1, (ts - fly.lastTs) / 1000) : 0;
    fly.lastTs = ts;
    fly.d = Math.min(TOTAL, fly.d + dt * +$('#flySpeed').value);
    placeCamera(dt, ts);
    if (fly.d >= TOTAL) { pause(); return; }
    requestAnimationFrame(frame);
  }

  // 3D view available? Otherwise point to the consent box (content not released yet).
  function ready() {
    if (init3D()) return true;
    if (!M.consent.ok()) M.consent.remind('fly');
    return false;
  }

  function play() {
    if (!ready()) return;
    if (fly.d >= TOTAL - 1) fly.d = 0;
    fly.playing = true;
    fly.lastTs = 0;
    fly.bearing = null;
    $('#flyPlay').textContent = '⏸ Pause';
    requestAnimationFrame(frame);
  }
  function pause() {
    fly.playing = false;
    $('#flyPlay').textContent = '▶ Abspielen';
  }

  function flyFrom(i) {
    scrollToId('flyover');
    if (!ready()) return;
    fly.d = DIST[i];
    fly.bearing = null;
    placeCamera(0);
    if (!fly.playing) setTimeout(play, 500);
  }

  function initFly() {
    const sl = $('#flySlider');
    $('#flyPlay').addEventListener('click', () => (fly.playing ? pause() : play()));
    $('#flyFromPos').addEventListener('click', () => flyFrom(M.state.pos));
    sl.addEventListener('input', () => {
      if (!ready()) return;
      fly.d = +sl.value;
      fly.bearing = null;
      placeCamera(0);
    });
    $('#flyCam').addEventListener('change', () => { fly.bearing = null; if (!fly.playing && fly.map && fly.d > 0) placeCamera(0); });
    $('#flyExag').addEventListener('change', () => { if (fly.map) fly.map.setTerrain({ source: 'dem', exaggeration: +$('#flyExag').value }); });
    on('plan', () => updateHud(fly.d));
    const section = $('#flyover');
    const io = new IntersectionObserver(es => {
      if (es.some(e => e.isIntersecting) && init3D()) io.disconnect();
    }, { rootMargin: '300px' });
    io.observe(section);
    // Re-observing reports the current visibility again, so a release while the section is on screen starts the 3D view.
    on('consent', () => { if (!fly.map) { io.unobserve(section); io.observe(section); } });
  }

  function renderFly() {
    pause();
    fly.d = 0;
    fly.bearing = null;
    const sl = $('#flySlider');
    sl.max = Math.floor(TOTAL);
    sl.value = 0;
    if (fly.map && fly.loaded) showRace(true);
    updateHud(0);
  }

  Object.assign(M, { initFly, renderFly, flyFrom });
})();
