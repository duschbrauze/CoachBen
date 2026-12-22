/* MIUT – release of external content. Google Street View, Esri imagery, AWS terrain and the organiser's photos are only
   loaded after the visitor agreed once; the choice is kept in localStorage and can be revoked in the privacy section. */
(() => {
  'use strict';
  const M = window.MIUT;
  if (!M || M.failed) return;
  const { $, $$, emit } = M;
  const KEY = 'miut-consent-ext';
  let granted = false;
  try { granted = localStorage.getItem(KEY) === '1'; } catch (e) { /* storage blocked: ask on every visit */ }

  const WHAT = {
    sv: 'Street View zeigt Panoramen von <b>Google</b>.',
    sat: 'Das Luftbild kommt von <b>Esri</b> (ArcGIS World Imagery).',
    strip: 'Die Bilderstrecke zeigt Street-View-Panoramen von <b>Google</b>.',
    fly: 'Der 3D-Flug lädt Luftbilder von <b>Esri</b> und Geländedaten von <b>Amazon Web Services</b>.',
    official: 'Diese Fotos werden direkt von <b>miutmadeira.com</b> geladen.',
  };

  function apply() {
    document.body.classList.toggle('ext-ok', granted);
    $('#consentState').textContent = granted
      ? 'Externe Inhalte sind in diesem Browser freigegeben.'
      : 'Externe Inhalte sind nicht freigegeben.';
    $('#consentRevoke').hidden = !granted;
  }

  function grant() {
    if (granted) return;
    granted = true;
    try { localStorage.setItem(KEY, '1'); } catch (e) { /* valid for this visit only */ }
    apply();
    emit('consent');
  }

  function revoke() {
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    location.reload();
  }

  // Draws attention to the consent box of a section whose content was requested before it was released.
  function remind(slot) {
    const box = $(`[data-consent-for="${slot}"] .consent-box`);
    if (!box) return;
    box.classList.remove('nudge');
    void box.offsetWidth; // restart the animation
    box.classList.add('nudge');
  }

  function initConsent() {
    $$('[data-consent-for]').forEach(el => {
      el.innerHTML = `<div class="consent-box">
          <p>${WHAT[el.dataset.consentFor] || ''} Geladen wird erst nach deiner Freigabe – dabei überträgt dein Browser deine
            IP-Adresse an den Anbieter.</p>
          <button type="button" class="primary" data-consent>Externe Inhalte laden</button>
          <p class="small">Gilt für alle externen Inhalte dieser Seite und wird in diesem Browser gespeichert –
            widerrufen unter <a href="#privacy">Datenschutz</a>.</p>
        </div>`;
    });
    document.addEventListener('click', e => { if (e.target.closest('[data-consent]')) grant(); });
    $('#consentRevoke').addEventListener('click', revoke);
    apply();
  }

  M.consent = { ok: () => granted, grant, remind };
  Object.assign(M, { initConsent });
})();
