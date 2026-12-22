/* MIUT – bootstraps all modules and switches between the races in place.
   init* functions bind events once; render* functions draw everything that depends on the current race. */
(() => {
  'use strict';
  const M = window.MIUT;
  if (!M || M.failed) return;
  const INIT = ['initConsent', 'initSwitcher', 'initBelieve', 'initMap', 'initProfile', 'initPanel', 'initControls', 'initRoadbook',
    'initSvGrid', 'initPhotos', 'initPlanner', 'initLogistics', 'initFly', 'initNav'];
  const RENDER = ['renderRaceText', 'renderHeader', 'renderMap', 'renderProfile', 'renderPanel', 'renderControls', 'renderRoadbook',
    'renderSvGrid', 'renderPhotos', 'renderPlanner', 'renderAnalysis', 'renderLogistics', 'renderTraining', 'renderFly'];
  const run = (names, opts) => names.forEach(name => {
    try {
      M[name](opts);
    } catch (err) {
      console.error(`${name} failed`, err);
    }
  });

  // Scroll position at which a section counts as reached (its top minus scroll-margin, as used by the nav links).
  const snapTop = s => s.getBoundingClientRect().top + window.scrollY - (parseFloat(getComputedStyle(s).scrollMarginTop) || 0);
  // Section the reader is in and the offset into it: the reader stays at the same topic after a switch.
  function scrollAnchor() {
    const sec = M.$$('main > section').filter(s => snapTop(s) <= window.scrollY + 1).pop();
    return sec ? { id: sec.id, off: window.scrollY - snapTop(sec) } : { y: window.scrollY };
  }
  function restoreScroll(a) {
    let top = a.y;
    if (a.id) {
      const s = document.getElementById(a.id);
      top = snapTop(s) + Math.min(a.off, Math.max(0, s.offsetHeight - 60));
    }
    // Jump without the page-wide smooth scrolling ('instant' is not understood by every mobile browser).
    const root = document.documentElement, prev = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    window.scrollTo(0, top);
    root.style.scrollBehavior = prev;
  }
  function rememberUrl(id) {
    try {
      const u = new URL(location.href);
      if (u.searchParams.get('race') === id) return;
      u.searchParams.set('race', id);
      history.replaceState(history.state, '', u.href);
    } catch (e) { /* some browsers refuse history changes for file:// – localStorage still remembers the race */ }
  }
  function flash() {
    ['.hero', 'main'].forEach(sel => {
      const el = document.querySelector(sel);
      el.classList.remove('race-in');
      void el.offsetWidth; // restart the animation
      el.classList.add('race-in');
    });
  }

  const lastPos = {};
  let arrived = 0; // position chosen by the last switch – unchanged means "just looking", so switching back restores
  function switchRace(id) {
    if (id === M.raceId || !M.RACE_IDS.includes(id)) return;
    const anchor = scrollAnchor();
    const prev = M.D, pos = M.state.pos, moved = pos !== arrived;
    lastPos[M.raceId] = pos;
    M.loadRace(id);
    // On the shared part of the course keep the same spot (and the map view); otherwise return to where this race was left.
    let target = lastPos[id] || 0, keepView = false;
    if (pos > 0 && (moved || lastPos[id] == null)) {
      const r = M.nearestIdx(prev.lat[pos], prev.lon[pos]);
      if (r.dist < 40) { target = r.i; keepView = true; }
    }
    run(RENDER, { keepView });
    M.computePlan();
    M.setPos(target, keepView ? 'race' : 'init');
    arrived = target;
    restoreScroll(anchor);
    rememberUrl(id);
    flash();
  }
  M.switchRace = switchRace;

  run(INIT);
  run(RENDER, {});
  M.computePlan();
  M.setPos(0, 'init');
  rememberUrl(M.raceId);
})();
