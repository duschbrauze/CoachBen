/* MIUT – race switch (hero + sticky nav) and the race-specific page texts */
(() => {
  'use strict';
  const M = window.MIUT;
  if (!M || M.failed) return;
  const { $, $$, esc, fmtKm, fmtM } = M;

  const setText = (sel, v) => { $(sel).textContent = v ?? ''; };

  function initSwitcher() {
    $('#raceSwitch').innerHTML = M.RACES.map(r => `<button type="button" class="race-opt" data-switch-race="${esc(r.id)}">
        <span class="ro-name">${esc(r.name)}</span>
        <span class="ro-meta"><span class="ro-route">${esc(r.route)}</span><span class="ro-stats"><span class="ro-sep"> · </span>${fmtKm(r.official.distance_km)} km · ↑ ${fmtM(r.official.gain)} m</span><span class="ro-start"> · Start ${esc(r.start_time)} Uhr</span></span>
      </button>`).join('');
    $('#navRace').innerHTML = M.RACES.map(r =>
      `<button type="button" data-switch-race="${esc(r.id)}" title="${esc(r.name)} · ${esc(r.route)}">${esc(r.short)}</button>`).join('');
    const shared = M.RACES.filter(r => r.shared_from);
    if (shared.length > 1) {
      $('#raceSwitchNote').innerHTML = `Ab <b>${esc(shared[0].shared_from.name)}</b> ist die Strecke identisch (` +
        shared.map(r => `${esc(r.short)} km ${fmtKm(r.shared_from.km)}`).join(' · ') +
        ').<span class="rsn-more"> Beim Wechsel bleibst du im selben Abschnitt der Seite – und auf dem gemeinsamen Teil an derselben Stelle der Strecke.</span>';
    }
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-switch-race]');
      if (!b) return;
      e.preventDefault();
      M.switchRace(b.dataset.switchRace);
    });
  }

  function renderRaceText() {
    const R = M.RACE, D = M.D;
    document.title = `${R.name} – Streckenvorbereitung (${R.route})`;
    M.RACE_IDS.forEach(id => document.body.classList.toggle('race-' + id, id === R.id));
    $$('.race-opt, .nav-race button').forEach(b => {
      const active = b.dataset.switchRace === R.id;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    setText('#heroEyebrow', R.eyebrow);
    setText('#heroRoute', R.route);
    setText('#heroLead', R.lead);
    const notice = $('#raceNotice');
    notice.hidden = !R.notice;
    notice.innerHTML = R.notice ? `<b>⚠</b> ${esc(R.notice)}` : '';
    $$('[data-file]').forEach(a => {
      a.href = R[a.dataset.file];
      if (a.hasAttribute('data-file-text')) a.textContent = R[a.dataset.file];
    });
    $$('[data-race-url]').forEach(a => { a.href = R.race_url; });
    $('#dropboxLink').href = R.dropbox;
    setText('#stageCount', D.stages.length);
    setText('#svSub', R.sv_sub);
    setText('#layerName', R.layer);
    setText('#pointCount', fmtM(D.totals.points));
    setText('#foodTitle', `Verpflegungspunkte (${R.name})`);
    $('#gearList').innerHTML = R.gear.map(g => `<li>${esc(g)}</li>`).join('');
    $('#scheduleList').innerHTML = R.schedule.map(([t, txt]) => `<li>${t ? `<b>${esc(t)}</b> ` : ''}${esc(txt)}</li>`).join('') +
      '<li>Startnummernausgabe &amp; Expo: Fórum Machico (Tage vor dem Rennen)</li>';
    $('#officialImages').innerHTML = R.official_images
      .map(([url, label]) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>`).join(' · ');
    $('#otherRaces').innerHTML = M.RACES.filter(r => r.id !== R.id)
      .map(r => `Andere Distanz: <a href="?race=${esc(r.id)}" data-switch-race="${esc(r.id)}">${esc(r.name)} (${esc(r.route)})</a>`).join(' · ');
  }

  // Header GIF: stays on GIPHY (Apple TV channel) and is played from there – only after external content was released.
  function initBelieve() {
    const fig = $('#believe');
    if (!fig) return;
    const show = () => {
      if (!M.consent.ok() || fig.querySelector('video')) return;
      const v = document.createElement('video');
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      v.muted = true;
      v.loop = true;
      ['muted', 'playsinline', still ? 'controls' : 'autoplay'].forEach(a => v.setAttribute(a, ''));
      v.setAttribute('aria-label', 'Animiertes GIF: „Believe“ (Ted Lasso, Apple TV)');
      v.addEventListener('loadeddata', () => fig.classList.add('loaded'));
      v.src = `https://media.giphy.com/media/${fig.dataset.giphy}/giphy.mp4`;
      fig.querySelector('.believe-frame').appendChild(v);
    };
    show();
    M.on('consent', show);
  }

  Object.assign(M, { initSwitcher, renderRaceText, initBelieve });
})();
