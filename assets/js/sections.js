/* MIUT – roadbook stages, Street View strip, photo gallery + lightbox */
(() => {
  'use strict';
  const M = window.MIUT;
  if (!M || M.failed) return;
  const { $, $$, esc, truncate, clamp, fmtKm, fmtM, fmtPct, fmtDur, fmtClock, fmtPace,
    gradeColor, surfOf, surfById, nameAt, stageOf, idxAtKm, idxAtDist, headingAt, pointAt, svEmbed, extUrls,
    on, state, setPos, plan, scrollToId } = M;
  let D, PHOTOS, N, DIST, TOTAL;
  M.useRace(() => ({ D, PHOTOS, N, DIST, TOTAL } = M));

  /* ---------- roadbook ---------- */
  const niceStep = x => {
    const p = Math.pow(10, Math.floor(Math.log10(x)));
    const f = x / p;
    return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p;
  };

  function drawMini(cv) {
    const i0 = +cv.dataset.i0, i1 = +cv.dataset.i1;
    const r = cv.getBoundingClientRect();
    if (!r.width) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(r.width * dpr);
    cv.height = Math.round(r.height * dpr);
    const c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = r.width, h = r.height, ml = 44, mr = 8, mt = 12, mb = 30, yb = h - mb;
    let emin = Infinity, emax = -Infinity;
    for (let i = i0; i <= i1; i++) { emin = Math.min(emin, D.ele[i]); emax = Math.max(emax, D.ele[i]); }
    const span = Math.max(80, emax - emin);
    const lo = Math.max(0, emin - span * 0.12), hi = emax + span * 0.15;
    const len = DIST[i1] - DIST[i0];
    const X = m => ml + (m - DIST[i0]) / len * (w - ml - mr);
    const Y = e => mt + (1 - (e - lo) / (hi - lo)) * (yb - mt);
    const idxAtX = x => clamp(idxAtDist(DIST[i0] + (x - ml) / (w - ml - mr) * len), i0, i1);
    c.font = '10.5px system-ui, sans-serif';
    const st = niceStep((hi - lo) / 3);
    c.strokeStyle = '#eef0f3'; c.fillStyle = '#6b7280'; c.textAlign = 'right'; c.textBaseline = 'middle';
    for (let e = Math.ceil(lo / st) * st; e <= hi; e += st) {
      const y = Math.round(Y(e)) + 0.5;
      c.beginPath(); c.moveTo(ml, y); c.lineTo(w - mr, y); c.stroke();
      c.fillText(fmtM(e) + ' m', ml - 4, y);
    }
    for (let x = ml; x < w - mr; x++) {
      const i = idxAtX(x + 0.5), y = Y(D.ele[i]);
      c.fillStyle = gradeColor(D.grade[i]);
      c.fillRect(x, y, 1, yb - y);
      c.fillStyle = surfOf(i).color;
      c.fillRect(x, yb + 3, 1, 7);
    }
    c.beginPath();
    for (let i = i0; i <= i1; i++) { const x = X(DIST[i]), y = Y(D.ele[i]); if (i === i0) c.moveTo(x, y); else c.lineTo(x, y); }
    c.strokeStyle = '#1f2937'; c.lineWidth = 1.3; c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'top'; c.fillStyle = '#6b7280';
    const base = len > 3500 ? 1000 : 500;
    const ks = [1, 2, 5, 10].map(f => f * base).find(s => s / len * (w - ml - mr) >= 46) || 10 * base;
    for (let m = Math.ceil(DIST[i0] / ks) * ks; m <= DIST[i1]; m += ks) c.fillText('km ' + fmtKm(m / 1000, m % 1000 ? 1 : 0), X(m), yb + 14);
    D.pois.filter(p => p.idx > i0 && p.idx < i1).forEach(p => {
      const x = X(DIST[p.idx]), y = Y(D.ele[p.idx]) - 8;
      c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillStyle = '#fde047'; c.strokeStyle = '#713f12';
      c.fillRect(-3.5, -3.5, 7, 7); c.strokeRect(-3.5, -3.5, 7, 7); c.restore();
    });
  }

  const redrawMinis = () => $$('#stages .mini-profile').forEach(drawMini);

  function initRoadbook() {
    const box = $('#stages');
    let t = null;
    new ResizeObserver(() => { clearTimeout(t); t = setTimeout(redrawMinis, 120); }).observe(box);
    box.addEventListener('click', e => {
      const btn = e.target.closest('button[data-act]'), card = e.target.closest('[data-stage]');
      if (!btn || !card) return;
      const st = D.stages[+card.dataset.stage - 1], i0 = idxAtKm(st.km0), i1 = idxAtKm(st.km1);
      if (btn.dataset.act === 'map') { setPos(i0, 'stage'); M.setRange([i0, i1], true); scrollToId('viewer'); }
      if (btn.dataset.act === 'fly') M.flyFrom(i0);
      if (btn.dataset.act === 'sv') { setPos(i0, 'stage'); M.selectTab('sv'); scrollToId('viewer'); }
    });
    on('plan', () => D.stages.forEach(st => {
      const el = box.querySelector(`[data-plan-stage="${st.no}"]`);
      const i0 = idxAtKm(st.km0), i1 = idxAtKm(st.km1), tt = plan.t[i1] - plan.t[i0];
      if (el) el.textContent = `⏱ ${fmtDur(tt)} h · Ø ${fmtPace(tt / st.dist)} min/km · an ${fmtClock(plan.startMin + plan.t[i1])}`;
    }));
  }

  function renderRoadbook() {
    $('#stages').innerHTML = D.stages.map(st => {
      const i0 = idxAtKm(st.km0), i1 = idxAtKm(st.km1);
      const surf = Object.entries(st.surface).filter(([, v]) => v > 0);
      const isLast = st.no === D.stages.length;
      const photos = PHOTOS.map((p, n) => ({ p, n })).filter(({ p }) => p.km >= st.km0 && (p.km < st.km1 || isLast));
      return `<article class="card stage" data-stage="${st.no}">
        <div>
          <div class="stage-head"><span class="stage-no">${st.no}</span><span class="stage-title">${esc(st.title)}</span>
            <span class="stage-km">km ${fmtKm(st.km0)} – ${fmtKm(st.km1)}</span></div>
          <div class="stats">
            <span class="stat"><b>${fmtKm(st.dist, 2)}</b> km</span>
            <span class="stat">↑ <b>${fmtM(st.gain)}</b> m</span>
            <span class="stat">↓ <b>${fmtM(st.loss)}</b> m</span>
            <span class="stat">${fmtM(st.ele0)} → ${fmtM(st.ele1)} m</span>
            <span class="stat">Ø <b>${fmtPct(st.net_grade)}</b></span>
            <span class="stat">steilste 100 m: ${fmtPct(st.max_up)} / ${fmtPct(st.max_down)}</span>
            <span class="stat plan" data-plan-stage="${st.no}"></span>
          </div>
          <div class="surface-bar">${surf.map(([k, v]) => `<span style="width:${v}%;background:${surfById(k).color}" title="${esc(surfById(k).label)} ${v} %"></span>`).join('')}</div>
          <div class="small muted">${surf.map(([k, v]) => `${esc(surfById(k).label)} ${v} %`).join(' · ')}</div>
          ${st.routes.length ? `<div class="tags">${st.routes.map(r => `<span class="tag">${esc(r)}</span>`).join('')}</div>` : ''}
          <p>${esc(st.desc)}</p>
          <div class="tipline">💡 ${esc(st.tip)}</div>
          <div class="stage-actions">
            <button type="button" data-act="map">Auf Karte &amp; Profil</button>
            <button type="button" data-act="fly">3D-Flug ab hier</button>
            <button type="button" data-act="sv">Street View am Anfang</button>
          </div>
        </div>
        <div>
          <canvas class="mini-profile" data-i0="${i0}" data-i1="${i1}"></canvas>
          ${photos.length
            ? `<div class="stage-photos">${photos.map(({ p, n }) => `<img src="${p.file}" loading="lazy" alt="${esc(p.title)}" title="km ${fmtKm(p.km)} · ${esc(p.title)}" data-photo="${n}">`).join('')}</div>`
            : '<p class="small muted">Keine Commons-Fotos in dieser Etappe – siehe Street-View-Bilderstrecke.</p>'}
        </div>
      </article>`;
    }).join('');
    requestAnimationFrame(redrawMinis);
  }

  /* ---------- Street View strip ---------- */
  // Desktop: panoramas load while visible. Touch screens: tap to load, at most two at a time – a loaded panorama
  // takes every swipe on it, so an automatically filled column would trap the page scroll.
  const sv = { step: 1000, io: null, live: [] };
  const MAX_LIVE_TOUCH = 2;
  const slotHtml = () => (!M.consent.ok()
    ? '<div class="sv-slot">Externe Inhalte nicht freigegeben – siehe oben</div>'
    : M.COARSE ? '<button type="button" class="sv-slot sv-load">▶ Panorama laden</button>'
      : '<div class="sv-slot">Panorama lädt, sobald sichtbar …</div>');

  function unloadSv(cell) {
    const frame = cell.querySelector('iframe');
    if (!frame) return;
    frame.insertAdjacentHTML('beforebegin', slotHtml());
    frame.remove();
    sv.live = sv.live.filter(c => c !== cell);
  }
  function loadSv(cell) {
    if (!M.consent.ok() || cell.querySelector('iframe')) return;
    const m = +cell.dataset.m, p = pointAt(m);
    const f = document.createElement('iframe');
    f.allow = 'accelerometer; gyroscope; fullscreen';
    f.referrerPolicy = 'no-referrer-when-downgrade';
    f.title = 'Street View km ' + fmtKm(m / 1000);
    f.src = svEmbed(p.lat, p.lon, headingAt(m));
    cell.querySelector('.sv-slot').replaceWith(f);
    if (M.COARSE) {
      sv.live.push(cell);
      while (sv.live.length > MAX_LIVE_TOUCH) unloadSv(sv.live[0]);
    }
  }

  function buildSvGrid() {
    const grid = $('#svGrid');
    const pts = [];
    for (let m = 0; m < TOTAL - sv.step * 0.4; m += sv.step) pts.push(m);
    pts.push(TOTAL - 20);
    $('#svCount').textContent = `${pts.length} Panoramen`;
    sv.live = [];
    grid.innerHTML = pts.map(m => {
      const i = idxAtDist(m), s = surfOf(i), st = stageOf(i), nm = nameAt(i);
      return `<div class="sv-cell" data-m="${Math.round(m)}">
        <header><b>km ${fmtKm(m / 1000)}</b><span>${fmtM(D.ele[i])} m · ${fmtPct(D.grade[i])} · Etappe ${st.no}</span></header>
        ${slotHtml()}
        <footer><span><span class="sw" style="background:${s.color}"></span>${esc(nm || s.label)}</span>
          <button type="button" data-sv-view="${i}">Im Viewer</button>
          <a href="${extUrls(i).sv}" target="_blank" rel="noopener">Google Maps ↗</a></footer>
      </div>`;
    }).join('');
    if (sv.io) sv.io.disconnect();
    // Panoramas are dropped again when scrolled away: every one is a WebGL context and browsers cap those (~16 per process).
    sv.io = new IntersectionObserver(entries => entries.forEach(en => {
      const cell = en.target;
      clearTimeout(cell._svTimer);
      if (!en.isIntersecting) unloadSv(cell);
      else if (!M.COARSE) cell._svTimer = setTimeout(() => loadSv(cell), 500);
    }), { rootMargin: '0px', threshold: 0.25 });
    $$('.sv-cell', grid).forEach(c => sv.io.observe(c));
  }
  function initSvGrid() {
    $$('[data-sv-step]').forEach(b => b.addEventListener('click', () => {
      sv.step = +b.dataset.svStep;
      $$('[data-sv-step]').forEach(x => x.classList.toggle('active', x === b));
      buildSvGrid();
    }));
    $('#svGrid').addEventListener('click', e => {
      const load = e.target.closest('.sv-load');
      if (load) { loadSv(load.closest('.sv-cell')); return; }
      const b = e.target.closest('[data-sv-view]');
      if (!b) return;
      setPos(+b.dataset.svView, 'sv');
      M.selectTab('sv');
      scrollToId('viewer');
    });
    on('consent', buildSvGrid);
  }

  /* ---------- photos & lightbox ---------- */
  function attribution(p) {
    const lic = p.license_url ? `<a href="${esc(p.license_url)}" target="_blank" rel="noopener">${esc(p.license)}</a>` : esc(p.license);
    return `Foto: ${esc(truncate(p.artist, 60))} · ${lic} · <a href="${esc(p.page_url)}" target="_blank" rel="noopener">Wikimedia Commons</a>`;
  }
  const lb = { n: 0 };
  function openLightbox(n) {
    if (!PHOTOS.length) return;
    lb.n = (n + PHOTOS.length) % PHOTOS.length;
    const p = PHOTOS[lb.n];
    $('#lbImg').src = p.file;
    $('#lbImg').alt = p.title;
    $('#lbCap').innerHTML = `<b>km ${fmtKm(p.km)}</b> · ${esc(p.title)}${p.date ? ' · ' + esc(p.date.slice(0, 10)) : ''}` +
      `${p.off_m > 60 ? ` · ≈${fmtM(p.off_m)} m neben der Strecke` : ''}<br><span class="small">${attribution(p)}</span>` +
      ` <button type="button" data-goto="${lb.n}">Auf Karte zeigen</button>`;
    $('#lightbox').hidden = false;
    document.documentElement.classList.add('lb-open');
  }
  const closeLightbox = () => {
    $('#lightbox').hidden = true;
    document.documentElement.classList.remove('lb-open');
  };
  function gotoPhoto(n) {
    const p = PHOTOS[n];
    closeLightbox();
    setPos(idxAtKm(p.km), 'photo');
    M.focusPoint(p.lat, p.lon, 16);
    scrollToId('viewer');
  }

  // The organiser's photos come from miutmadeira.com and therefore wait for the release of external content.
  function renderOfficial() {
    const official = M.consent.ok() ? (M.RACE.official_photos || []) : [];
    $('#officialGrid').innerHTML = official.map(u => `<figure>
        <a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" loading="lazy" alt="${esc(M.RACE.name || 'MIUT')}" referrerpolicy="no-referrer"></a>
        <figcaption><span class="attr">© MIUT · <a href="https://www.miutmadeira.com/" target="_blank" rel="noopener">miutmadeira.com</a></span></figcaption></figure>`).join('');
  }

  function renderPhotos() {
    closeLightbox();
    $('#photoGrid').innerHTML = PHOTOS.map((p, n) => `<figure>
        <img src="${p.file}" loading="lazy" alt="${esc(p.title)}" data-photo="${n}">
        <figcaption><span><span class="pkm">km ${fmtKm(p.km)}</span> · ${esc(p.title)}</span>
          ${p.off_m > 60 ? `<span class="attr">≈${fmtM(p.off_m)} m neben der Strecke</span>` : ''}
          <span class="attr">${attribution(p)}</span>
          <button type="button" data-goto="${n}">Auf Karte</button></figcaption></figure>`).join('');
    renderOfficial();
  }

  function initPhotos() {
    document.addEventListener('click', e => {
      const ph = e.target.closest('[data-photo]');
      if (ph) { openLightbox(+ph.dataset.photo); return; }
      const g = e.target.closest('[data-goto]');
      if (g) gotoPhoto(+g.dataset.goto);
    });
    const box = $('#lightbox');
    $('.lb-close').addEventListener('click', closeLightbox);
    $('.lb-prev').addEventListener('click', () => openLightbox(lb.n - 1));
    $('.lb-next').addEventListener('click', () => openLightbox(lb.n + 1));
    box.addEventListener('click', e => { if (e.target.id === 'lightbox') closeLightbox(); });
    document.addEventListener('keydown', e => {
      if (box.hidden) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowRight') openLightbox(lb.n + 1);
      if (e.key === 'ArrowLeft') openLightbox(lb.n - 1);
    });
    // Swipe left/right for the next/previous photo.
    let touch = null;
    box.addEventListener('touchstart', e => {
      touch = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    }, { passive: true });
    box.addEventListener('touchend', e => {
      if (!touch) return;
      const t = e.changedTouches[0], dx = t.clientX - touch.x, dy = t.clientY - touch.y;
      touch = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) openLightbox(lb.n + (dx < 0 ? 1 : -1));
    }, { passive: true });
    on('consent', renderOfficial);
  }

  Object.assign(M, { initRoadbook, renderRoadbook, initSvGrid, renderSvGrid: buildSvGrid, initPhotos, renderPhotos, openLightbox });
})();
