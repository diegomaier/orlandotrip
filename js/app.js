/* ============================================================
   APP INITIALIZATION - Orlando Trip Planner
   ============================================================ */

// ── Onboarding steps ────────────────────────────────────────
const ONBOARDING_STEPS = ['step-welcome','step-dates','step-group','step-parks','step-hotel','step-tickets','step-profiles','step-install'];

let currentStep = 0;

function showStep(idx) {
  ONBOARDING_STEPS.forEach((id, i) => {
    const el = document.getElementById(id);
    if (!el) return;
    // toggle .hidden: remove no step ativo, add nos outros (display:none!important)
    el.classList.toggle('hidden', i !== idx);
    el.style.display = ''; // limpa inline style residual
  });
  currentStep = idx;
  const prog = document.getElementById('ob-progress');
  if (prog) {
    const pct = Math.round(((idx) / (ONBOARDING_STEPS.length - 1)) * 100);
    prog.style.width = pct + '%';
  }
  // Re-render profiles when reaching profiles step so changes to group size are reflected
  if (ONBOARDING_STEPS[idx] === 'step-profiles' && typeof renderProfiles === 'function') {
    ensureProfilesMatch();
    renderProfiles();
  }
}

function nextStep() {
  if (currentStep < ONBOARDING_STEPS.length - 1) showStep(currentStep + 1);
}
function prevStep() {
  if (currentStep > 0) showStep(currentStep - 1);
}

// ── Detect platform for install instructions ─────────────────
function detectPlatform() {
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad/.test(ua)) return 'ios';
  if (/android/.test(ua)) return 'android';
  return 'desktop';
}

function renderInstallStep() {
  const root = document.getElementById('step-install');
  if (!root) return;
  const platform = detectPlatform();
  const isIos = platform === 'ios';
  const isAndroid = platform === 'android';
  const lang = state.lang;

  const steps = isIos ? [
    { num: '1', text: lang === 'pt' ? 'Toque no botão de Compartilhar (quadrado com seta ↑) no Safari' : 'Tap the Share button (square with arrow ↑) in Safari' },
    { num: '2', text: lang === 'pt' ? 'Role para baixo e toque em "Adicionar à Tela de Início"' : 'Scroll down and tap "Add to Home Screen"' },
    { num: '3', text: lang === 'pt' ? 'Toque em "Adicionar" — o app aparece na sua tela!' : 'Tap "Add" — the app appears on your screen!' }
  ] : isAndroid ? [
    { num: '1', text: lang === 'pt' ? 'Toque no menu ⋮ (três pontos) no Chrome' : 'Tap the ⋮ menu (three dots) in Chrome' },
    { num: '2', text: lang === 'pt' ? 'Toque em "Adicionar à tela inicial"' : 'Tap "Add to Home Screen"' },
    { num: '3', text: lang === 'pt' ? 'Confirme tocando em "Adicionar"' : 'Confirm by tapping "Add"' }
  ] : [
    { num: '1', text: lang === 'pt' ? 'No Chrome, clique no ícone de instalação (⊕) na barra de endereços' : 'In Chrome, click the install icon (⊕) in the address bar' },
    { num: '2', text: lang === 'pt' ? 'Ou acesse no celular para instalar como app' : 'Or open on your phone to install as an app' }
  ];

  const icon = isIos ? '🍎' : isAndroid ? '🤖' : '💻';
  const title = lang === 'pt' ? 'Instale o App (Opcional)' : 'Install the App (Optional)';
  const sub = lang === 'pt' ? 'Acesse offline e com ícone na tela inicial' : 'Access offline with an icon on your home screen';

  document.getElementById('install-steps-content').innerHTML = `
    <div style="font-size:2rem;margin-bottom:8px;">${icon}</div>
    <h3 style="margin:0 0 4px;">${title}</h3>
    <p style="margin:0 0 16px;color:var(--text-light);font-size:.9rem;">${sub}</p>
    ${steps.map(s => `<div class="install-step"><span class="install-num">${s.num}</span><span>${s.text}</span></div>`).join('')}
  `;
}

// ── Onboarding event wiring ──────────────────────────────────
function setupOnboardingEvents() {
  // Language toggle
  document.querySelectorAll('[data-setlang]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.lang = btn.dataset.setlang;
      saveState();
      // Update active button visual state
      document.querySelectorAll('[data-setlang]').forEach(b => {
        b.className = b.dataset.setlang === state.lang ? 'btn primary' : 'btn ghost';
      });
      // iOS Safari: backdrop-filter repaint glitch - re-garante step visivel
      const activeStepEl = document.getElementById(ONBOARDING_STEPS[currentStep]);
      if (activeStepEl) activeStepEl.classList.remove('hidden');
      // Refresh onboarding i18n elements
      document.querySelectorAll('[data-i18n]').forEach(el => {
        const k = el.dataset.i18n;
        if (I18N[state.lang] && I18N[state.lang][k]) el.textContent = I18N[state.lang][k];
      });
    });
  });

  // Dates
  const arrInput = document.getElementById('ob-arrive');
  const depInput = document.getElementById('ob-depart');
  if (arrInput) arrInput.addEventListener('change', () => {
    state.trip.arrive = arrInput.value;
    if (depInput && (!state.trip.depart || state.trip.depart <= state.trip.arrive)) {
      const d = new Date(arrInput.value); d.setDate(d.getDate() + 7);
      depInput.value = d.toISOString().slice(0,10);
      state.trip.depart = depInput.value;
    }
    const days = state.trip.arrive && state.trip.depart
      ? Math.max(1, Math.round((new Date(state.trip.depart) - new Date(state.trip.arrive)) / 86400000))
      : 0;
    state.trip.parkDays = days;
    saveState();
  });
  if (depInput) depInput.addEventListener('change', () => {
    state.trip.depart = depInput.value;
    const days = state.trip.arrive && state.trip.depart
      ? Math.max(1, Math.round((new Date(state.trip.depart) - new Date(state.trip.arrive)) / 86400000))
      : 0;
    state.trip.parkDays = days;
    saveState();
  });

  // Group
  const totalIn = document.getElementById('ob-total');
  const kidsIn  = document.getElementById('ob-kids');
  if (totalIn) totalIn.addEventListener('input', () => {
    state.group.total = Math.max(1, parseInt(totalIn.value)||1);
    saveState(); ensureProfilesMatch();
  });
  if (kidsIn) kidsIn.addEventListener('input', () => {
    state.group.kids = Math.max(0, parseInt(kidsIn.value)||0);
    saveState();
  });

  // Parks checkboxes
  document.querySelectorAll('[name=parkpick]').forEach(cb => {
    cb.addEventListener('change', () => {
      state.parks = [...document.querySelectorAll('[name=parkpick]:checked')].map(x => x.value);
      saveState();
    });
  });

  // Hotel
  document.querySelectorAll('[name=hoteltype]').forEach(r => {
    r.addEventListener('change', () => { state.hotel.type = r.value; saveState(); });
  });
  const hotelNameIn = document.getElementById('ob-hotel-name');
  if (hotelNameIn) hotelNameIn.addEventListener('input', () => {
    state.hotel.name = hotelNameIn.value; saveState();
  });

  // Tickets
  document.querySelectorAll('[name=tickettype]').forEach(r => {
    r.addEventListener('change', () => { state.tickets.type = r.value; saveState(); });
  });

  // Nav buttons
  document.querySelectorAll('[data-ob-next]').forEach(btn => btn.addEventListener('click', nextStep));
  document.querySelectorAll('[data-ob-prev]').forEach(btn => btn.addEventListener('click', prevStep));

  // Skip install step
  const skipInstall = document.getElementById('ob-skip-install');
  if (skipInstall) skipInstall.addEventListener('click', finishOnboarding);

  // Finish button
  const finishBtn = document.getElementById('ob-finish');
  if (finishBtn) finishBtn.addEventListener('click', finishOnboarding);
}

// ── Finish onboarding ────────────────────────────────────────
function finishOnboarding() {
  // Validate minimum data
  if (!state.trip.arrive) {
    const today = new Date(); today.setDate(today.getDate() + 30);
    state.trip.arrive = today.toISOString().slice(0,10);
  }
  if (!state.trip.depart) {
    const d = new Date(state.trip.arrive); d.setDate(d.getDate() + 7);
    state.trip.depart = d.toISOString().slice(0,10);
  }
  if (!state.trip.parkDays) {
    state.trip.parkDays = Math.max(1, Math.round((new Date(state.trip.depart) - new Date(state.trip.arrive)) / 86400000));
  }
  if (state.parks.length === 0) {
    state.parks = ['mk','epcot','hs','ak'];
  }
  if (state.profiles.length === 0) {
    for (let i = 0; i < state.group.total; i++) {
      state.profiles.push({ id: 'p' + Date.now() + i, name: i === 0 ? (state.lang==='pt'?'Você':'You') : (state.lang==='pt'?`Pessoa ${i+1}`:`Person ${i+1}`), age: 30, heightCm: 170, prefs: { thrill: false, family: true, show: false, character: false }, mobility: false });
    }
  }
  // Generate initial itinerary
  generateItinerary();
  state.onboardingDone = true;
  saveState();
  // Hide onboarding, show app
  const ob = document.getElementById('onboarding');
  const app = document.getElementById('app');
  if (ob) ob.classList.add('hidden');
  if (app) { app.classList.remove('hidden'); app.style.display = 'block'; }
  setupApp();
  selectTab('home');
}

// ── Main App Setup ───────────────────────────────────────────
function setupApp() {
  // Bottom nav tabs
  document.querySelectorAll('nav.tabs button').forEach(btn => {
    btn.addEventListener('click', () => selectTab(btn.dataset.tab));
  });

  // FAB generate itinerary
  const fab = document.getElementById('fab-generate');
  if (fab) fab.addEventListener('click', () => {
    generateItinerary();
    toast(t('itineraryGenerated') || (state.lang === 'pt' ? 'Roteiro gerado!' : 'Itinerary generated!'));
    selectTab('itin');
  });

  // Global event delegation
  document.addEventListener('click', handleGlobalClick);
  document.addEventListener('change', handleGlobalChange);

  // GPS
  if (state.gpsEnabled && navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      pos => {
        state._gpsLat = pos.coords.latitude;
        state._gpsLon = pos.coords.longitude;
        renderHome();
      },
      () => {},
      { enableHighAccuracy: false, timeout: 8000 }
    );
  }
}

// ── Global click delegation ──────────────────────────────────
function handleGlobalClick(e) {
  const el = e.target.closest('[data-tab]');
  if (el && el.classList.contains('tab-btn')) return; // handled by tab btn listener

  // Attraction favorite toggle
  const favBtn = e.target.closest('[data-fav]');
  if (favBtn) { toggleFav(favBtn.dataset.fav); return; }

  // Attraction done toggle
  const doneBtn = e.target.closest('[data-done]');
  if (doneBtn) { toggleDone(doneBtn.dataset.done); return; }

  // Add park segment to itinerary day
  const addSeg = e.target.closest('[data-add-seg]');
  if (addSeg) {
    const dayIdx = addSeg.dataset.addSeg;
    const day = state.itinerary[dayIdx];
    if (day && day.segments && day.segments.length < 2) {
      day.segments.push({ parkId: null, slots: [] });
      saveState();
      selectTab('itin');
    }
    return;
  }

  // Remove park segment from itinerary day
  const rmSeg = e.target.closest('[data-remove-seg]');
  if (rmSeg) {
    const [dayIdx, segIdx] = rmSeg.dataset.removeSeg.split('_').map(Number);
    const day = state.itinerary[dayIdx];
    if (day && day.segments && segIdx > 0) {
      day.segments.splice(segIdx, 1);
      saveState();
      selectTab('itin');
    }
    return;
  }

  // Close modal on backdrop click
  const modal = e.target.closest('.modal-overlay');
  if (modal && e.target === modal) { closeModal(); return; }

  // Attraction modal open
  const attrCard = e.target.closest('[data-attr-id]');
  if (attrCard && !e.target.closest('[data-fav],[data-done]')) {
    openAttrModal(attrCard.dataset.attrId);
    return;
  }

  // Reset app button
  if (e.target.closest('[data-action="reset"]')) {
    if (confirm(t('confirmReset') || 'Resetar tudo?')) {
      localStorage.removeItem(STORAGE_KEY);
      location.reload();
    }
    return;
  }

  // GPS toggle
  const gpsToggle = e.target.closest('[data-action="toggle-gps"]');
  if (gpsToggle) {
    state.gpsEnabled = !state.gpsEnabled;
    saveState();
    renderSettings();
    return;
  }

  // Lang toggle
  const langBtn = e.target.closest('[data-lang]');
  if (langBtn) {
    state.lang = langBtn.dataset.lang;
    saveState();
    selectTab(document.querySelector('nav.tabs button.active')?.dataset.tab || 'home');
    return;
  }

  // Profile switch
  const profBtn = e.target.closest('[data-prof-id]');
  if (profBtn) {
    state.activeProfileId = profBtn.dataset.profId;
    saveState();
    renderHome();
    return;
  }
}

// ── Global change delegation ─────────────────────────────────
function handleGlobalChange(e) {
  // Itinerary day park select (supports multi-segment: data-dayselect="dayIdx_segIdx")
  const daysel = e.target.closest('[data-dayselect]');
  if (daysel && daysel.tagName === 'SELECT') {
    const parts = daysel.dataset.dayselect.split('_');
    const dayIdx = parts[0];
    const segIdx = parts[1] !== undefined ? Number(parts[1]) : 0;
    const day = state.itinerary[dayIdx];
    if (day && day.segments && day.segments[segIdx] !== undefined) {
      day.segments[segIdx].parkId = daysel.value;
      saveState();
      selectTab('itin');
    }
    return;
  }
}

// ── Service Worker registration ──────────────────────────────
function registerSW() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

// ── Entry point ──────────────────────────────────────────────
function init() {
  registerSW();

  // Pre-fill onboarding defaults if dates exist
  if (state.trip.arrive) {
    const arrInput = document.getElementById('ob-arrive');
    const depInput = document.getElementById('ob-depart');
    if (arrInput) arrInput.value = state.trip.arrive;
    if (depInput) depInput.value = state.trip.depart || '';
  }

  if (state.onboardingDone) {
    const ob = document.getElementById('onboarding');
    const app = document.getElementById('app');
    if (ob) ob.classList.add('hidden');
    if (app) { app.classList.remove('hidden'); app.style.display = 'block'; }
    setupApp();
    selectTab('home');
  } else {
    const ob = document.getElementById('onboarding');
    const app = document.getElementById('app');
    if (ob) ob.classList.remove('hidden');
    if (app) app.classList.add('hidden');
    // Render dynamic content for onboarding
    renderParksPick();
    ensureProfilesMatch(); renderProfiles();
    renderInstallStep();
    setupOnboardingEvents();
    showStep(0);
  }
}

window.addEventListener('DOMContentLoaded', init);
