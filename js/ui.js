/* ============================================================
   UI RENDERING — All views
   ============================================================ */

let selectedParkId = null;
let parkFilter = 'all';
let hideRestricted = false;
let dineFilter = 'all';
let gpsWatchId = null;
let gpsPos = null;
let currentTab = 'home';

/* ----------- Modal ----------- */
function showModal(html) {
  const root = $('#modal-root');
  root.innerHTML = `<div class="modal-backdrop" onclick="if(event.target===this)closeModal()"><div class="modal">${html}</div></div>`;
}
function closeModal() { $('#modal-root').innerHTML = ''; }
window.closeModal = closeModal;

/* ----------- GPS ----------- */
function getGpsOnce() {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) { reject(new Error('Geolocation not supported')); return; }
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 });
  });
}

function startGpsWatch() {
  if (!('geolocation' in navigator)) { updateGpsUi(false, t('noGps')); return; }
  if (gpsWatchId != null) return;
  try {
    gpsWatchId = navigator.geolocation.watchPosition(
      pos => {
        gpsPos = { lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy };
        const near = nearestPark();
        const txt = `📍 ${t('gpsOn')}` + (near ? ` · ${near.park.emoji} ${near.park.name[state.lang]} (${formatDistance(near.km)})` : '');
        updateGpsUi(true, txt);
      },
      err => updateGpsUi(false, '❌ ' + (err.message || t('noGps'))),
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 10000 }
    );
  } catch(e) { updateGpsUi(false, t('noGps')); }
}

function stopGpsWatch() {
  if (gpsWatchId != null && navigator.geolocation) {
    navigator.geolocation.clearWatch(gpsWatchId);
    gpsWatchId = null;
  }
  gpsPos = null;
  updateGpsUi(false, '📍 ' + t('gpsOff'));
}

function nearestPark() {
  if (!gpsPos) return null;
  let best = null;
  PARKS.forEach(p => {
    const d = haversineKm(gpsPos, p.center);
    if (best == null || d < best.km) best = { park: p, km: d };
  });
  return best;
}

function updateGpsUi(on, text) {
  const bar = $('#gps-bar'), txt = $('#gps-text');
  if (bar) bar.classList.toggle('on', !!on);
  if (txt) txt.textContent = text;
  const btn = $('#btn-gps-toggle');
  if (btn) btn.querySelector('span').textContent = on ? t('gpsOff').replace('📍 ','') : t('activate');
}

/* ----------- Tab navigation ----------- */
function selectTab(name) {
  currentTab = name;
  $$('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
  $$('.view').forEach(v => v.classList.add('hidden'));
  const viewId = 'view-' + name;
  const el = $('#' + viewId);
  if (el) el.classList.remove('hidden');
  const titles = { home: t('home'), parks: t('parks'), itin: t('itin'), dine: t('dine'), settings: t('settings') };
  const titleEl = $('#screen-title');
  if (titleEl) titleEl.innerHTML = `<span class="dot"></span>${titles[name] || 'OTP'}`;
  renderActiveView();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function renderActiveView() {
  switch (currentTab) {
    case 'home': renderHome(); break;
    case 'parks': renderParks(); break;
    case 'itin': renderItinerary(); break;
    case 'dine': renderDining(); break;
    case 'settings': renderSettings(); break;
  }
}

function refreshHeader() {
  const p = activeProfile();
  const nm = $('#active-name'), av = $('#active-avatar');
  if (p) { nm.textContent = p.name || t('profileName'); av.textContent = (p.age && p.age < 12 ? '🧒' : '🧑'); }
  else { nm.textContent = '—'; }
}

/* ==================== HOME ==================== */
function renderHome() {
  const root = $('#view-home');
  const { arrive, depart } = state.trip;
  const du = arrive ? daysUntil(arrive) : null;
  let countdown = '';
  if (du != null) {
    if (du > 0) countdown = `<div class="tiny muted">${t('countdown')}</div><div class="countdown-big">${du}</div><div class="tiny muted">${du === 1 ? t('day') : t('days')}</div>`;
    else if (du === 0) countdown = `<div class="tiny muted">${t('today')}</div><div class="countdown-big">🎉</div>`;
    else {
      const dd = daysUntil(depart);
      if (dd != null && dd >= 0) countdown = `<div class="tiny muted">${t('inTrip')}</div><div class="countdown-big">🏖️</div>`;
      else countdown = `<div class="tiny muted">${t('tripEnded')}</div>`;
    }
  } else countdown = `<div class="tiny muted">${t('noTripYet')}</div>`;

  const favCount = Object.keys(state.favorites).length;
  const doneN = Object.keys(state.done).length;
  const dateStr = arrive && depart ? `${fmtDate(arrive)} → ${fmtDate(depart)}` : '—';

  // Today card
  const dates = dateRange(arrive, depart);
  const todayIso = new Date().toISOString().slice(0, 10);
  const todayIdx = dates.indexOf(todayIso);
  let todayCard = '';
  if (todayIdx >= 0) {
    const plan = state.itinerary[todayIdx];
    if (plan && plan.segments && plan.segments.length) {
      const parks = plan.segments.filter(s => s.parkId).map(s => {
        const pk = PARKS.find(x => x.id === s.parkId);
        return pk ? `${pk.emoji} ${pk.name[state.lang]}` : '';
      }).filter(Boolean);
      const slots = plan.segments.reduce((acc, s) => acc + (s.slots || []).length, 0);
      todayCard = `
        <div class="card day-card" style="margin-bottom:12px;">
          <div class="row between" style="position:relative;">
            <div><strong>${t('today')}:</strong> ${parks.join(' → ') || '—'}</div>
            <button class="btn small ghost" onclick="selectTab('itin')">${t('itin')}</button>
          </div>
          <div class="tiny muted" style="position:relative;">${slots} ${state.lang==='pt'?'atividades':'activities'}</div>
        </div>
      `;
    }
  }

  // Crowd strip for trip dates
  let crowdStrip = '';
  if (dates.length && state.parks.length) {
    const stripDays = dates.slice(0, 14);
    const items = stripDays.map(iso => {
      const summary = getDayCrowdSummary(iso);
      const level = summary ? summary.avg : 5;
      const cls = crowdClass(level);
      const isToday = iso === todayIso;
      const colorMap = { 'crowd-low': '#34d399', 'crowd-med': '#fbbf24', 'crowd-high': '#f87171' };
      const barColor = colorMap[cls] || '#a78bfa';
      const barH = Math.round(4 + (level / 10) * 24);
      return `<div class="crowd-day${isToday?' today':''}">
        <div class="cd-date">${fmtDateShort(iso).split(' ')[0]}</div>
        <div class="cd-bar" style="height:${barH}px;background:${barColor};"></div>
        <div class="cd-num" style="color:${barColor};">${level}</div>
      </div>`;
    }).join('');
    crowdStrip = `
      <div class="card" style="margin-bottom:12px;">
        <div class="row between" style="margin-bottom:8px;">
          <strong>📊 ${t('crowdForecast')}</strong>
          <div class="tiny muted">1–10</div>
        </div>
        <div class="crowd-strip">${items}</div>
        <div class="row" style="gap:14px;margin-top:8px;flex-wrap:wrap;">
          <div class="tiny" style="display:flex;align-items:center;gap:4px;"><span style="width:10px;height:10px;border-radius:50%;background:#34d399;display:inline-block"></span> ${t('crowdLow')}</div>
          <div class="tiny" style="display:flex;align-items:center;gap:4px;"><span style="width:10px;height:10px;border-radius:50%;background:#fbbf24;display:inline-block"></span> ${t('crowdMed')}</div>
          <div class="tiny" style="display:flex;align-items:center;gap:4px;"><span style="width:10px;height:10px;border-radius:50%;background:#f87171;display:inline-block"></span> ${t('crowdHigh')}</div>
        </div>
      </div>
    `;
  }

  const profList = state.profiles.map(p => `
    <button class="profile-pill" data-switch="${p.id}" style="${p.id===state.activeProfileId?'border-color:var(--primary);':''}">${(p.age && p.age < 12) ?'🧒':'🧑'} ${p.name||'—'}</button>
  `).join('');

  const parkEmojis = state.parks.map(id => { const p = PARKS.find(x => x.id === id); return p ? p.emoji : ''; }).join(' ');
  const tip = getRandomTip();

  root.innerHTML = `
    <div class="screen">
      <div class="card glow" style="margin-bottom:12px;">
        ${countdown}
        <div class="tiny muted" style="margin-top:4px;">${dateStr}</div>
        <div style="margin-top:10px;font-size:20px;">${parkEmojis}</div>
      </div>

      <div class="kpi-grid" style="margin-bottom:12px;">
        <div class="kpi"><div class="val">${state.parks.length}</div><div class="lab">${t('parksPicked')}</div></div>
        <div class="kpi"><div class="val">${favCount}</div><div class="lab">${t('mustDos')}</div></div>
        <div class="kpi"><div class="val">${doneN}</div><div class="lab">${t('doneCount')}</div></div>
        <div class="kpi"><div class="val">${state.profiles.length}</div><div class="lab">${state.lang==='pt'?'Pessoas':'People'}</div></div>
      </div>

      ${todayCard}
      ${crowdStrip}

      <div class="card" style="margin-bottom:12px;">
        <div class="row between" style="margin-bottom:8px;">
          <strong>${t('activeProfile')}</strong>
          <button class="btn small ghost" id="btn-edit-profiles">${t('editProfile')}</button>
        </div>
        <div class="chipbox" style="flex-wrap:wrap;">${profList}</div>
      </div>

      <div class="card" style="margin-bottom:12px;">
        <strong>💡 ${t('tipTitle')}</strong>
        <div class="muted" style="margin-top:6px;font-size:14px;">${tip}</div>
      </div>

      <div class="app-footer">
        <a href="#" id="link-terms">${t('termsLink')}</a>
        <a href="#" id="link-privacy">${t('privacyLink')}</a>
      </div>
    </div>
  `;

  $$('[data-switch]', root).forEach(b => {
    b.addEventListener('click', () => { state.activeProfileId = b.dataset.switch; saveState(); refreshHeader(); renderActiveView(); });
  });
  $('#btn-edit-profiles').addEventListener('click', openProfileEditor);
  $('#link-terms').addEventListener('click', e => { e.preventDefault(); showTermsModal(); });
  $('#link-privacy').addEventListener('click', e => { e.preventDefault(); showPrivacyModal(); });
}

/* ==================== PARKS ==================== */
function renderParks() {
  const root = $('#view-parks');
  const pickedParks = PARKS.filter(p => state.parks.includes(p.id));
  if (!selectedParkId && pickedParks[0]) selectedParkId = pickedParks[0].id;

  const parkListHtml = pickedParks.map(p => `
    <div class="park-card ${p.id===selectedParkId?'selected':''}" data-park="${p.id}" style="--park-accent:${p.color};">
      <div class="park-emoji">${p.emoji}</div>
      <div style="flex:1;min-width:0;">
        <div class="park-name">${p.name[state.lang]}</div>
        <div class="park-sub">${p.operator==='disney'?'🏰 Disney':'🎬 Universal'} · ${ATTRACTIONS.filter(a=>a.parkId===p.id).length} ${state.lang==='pt'?'atrações':'attractions'}</div>
      </div>
      <div style="color:var(--text-mute);font-size:20px;">›</div>
    </div>
  `).join('');

  const park = PARKS.find(p => p.id === selectedParkId);
  const gpsInfo = gpsPos && park ? `<div class="tiny muted">${t('distanceTo')} ${park.name[state.lang]}: <strong>${formatDistance(haversineKm(gpsPos, park.center))}</strong></div>` : '';

  const crowdToday = park ? getCrowdLevel(park.id, new Date().toISOString().slice(0,10)) : null;
  const crowdBadge = crowdToday ? `<span class="badge ${crowdClass(crowdToday)}">${state.lang==='pt'?'Lotação hoje':'Crowd today'}: ${crowdToday}/10</span>` : '';

  const filterSeg = `
    <div class="seg" style="margin:10px 0;">
      <label><input type="radio" name="pfilter" value="all" ${parkFilter==='all'?'checked':''}><span>${t('filterAll')}</span></label>
      <label><input type="radio" name="pfilter" value="thrill" ${parkFilter==='thrill'?'checked':''}><span>${t('filterThrill')}</span></label>
      <label><input type="radio" name="pfilter" value="family" ${parkFilter==='family'?'checked':''}><span>${t('filterFamily')}</span></label>
      <label><input type="radio" name="pfilter" value="kids" ${parkFilter==='kids'?'checked':''}><span>${t('filterKids')}</span></label>
      <label><input type="radio" name="pfilter" value="show" ${parkFilter==='show'?'checked':''}><span>${t('filterShow')}</span></label>
    </div>
    <div class="chipbox" style="margin-bottom:8px;">
      <label><input type="checkbox" id="hide-restricted" ${hideRestricted?'checked':''}><span>📏 ${t('hideRestricted')}</span></label>
    </div>
  `;

  const prof = activeProfile();
  let attrsHtml = '';
  if (park) {
    let list = ATTRACTIONS.filter(a => a.parkId === park.id);
    if (parkFilter !== 'all') list = list.filter(a => a.type === parkFilter);
    if (hideRestricted && prof && prof.heightCm) list = list.filter(a => !(a.heightCm > 0 && a.heightCm > prof.heightCm));
    list.sort((a, b) => a.priority - b.priority);
    if (!list.length) attrsHtml = `<div class="card muted center" style="padding:20px;">${t('noAttrForProfile')}</div>`;
    else attrsHtml = list.map(a => renderAttrRow(a, prof)).join('');
  }

  root.innerHTML = `
    <div class="screen">
      <div class="stack" style="margin-bottom:14px;">${parkListHtml}</div>
      ${park ? `
        <div class="card" style="margin-bottom:12px;border-left:4px solid ${park.color};">
          <div class="row between" style="flex-wrap:wrap;gap:8px;">
            <strong>${park.emoji} ${park.name[state.lang]}</strong>
            ${crowdBadge}
          </div>
          <div class="tiny muted" style="margin-top:6px;">${park.tip[state.lang]}</div>
          ${gpsInfo}
        </div>
        ${filterSeg}
        <div class="card" style="padding:0;">${attrsHtml}</div>
      ` : ''}
    </div>
  `;

  $$('[data-park]', root).forEach(el => el.addEventListener('click', () => { selectedParkId = el.dataset.park; renderParks(); }));
  $$('[name=pfilter]', root).forEach(el => el.addEventListener('change', () => { parkFilter = el.value; renderParks(); }));
  const hr = $('#hide-restricted', root);
  if (hr) hr.addEventListener('change', () => { hideRestricted = hr.checked; renderParks(); });
  $$('[data-fav]', root).forEach(btn => btn.addEventListener('click', e => { e.stopPropagation(); toggleFav(btn.dataset.fav); }));
  $$('[data-done]', root).forEach(btn => btn.addEventListener('click', e => { e.stopPropagation(); toggleDone(btn.dataset.done); }));
  $$('[data-attr-open]', root).forEach(el => el.addEventListener('click', () => openAttrModal(el.dataset.attrOpen)));
}

function renderAttrRow(a, prof) {
  const fav = !!state.favorites[a.id];
  const done = !!state.done[a.id];
  const heightOk = !(a.heightCm > 0 && prof && prof.heightCm && prof.heightCm < a.heightCm);
  const heightBadge = a.heightCm > 0
    ? `<span class="badge" style="${!heightOk?'background:rgba(248,113,113,.2);color:#fca5a5;border-color:rgba(248,113,113,.4)':''}">${a.heightCm}cm${!heightOk?' ⚠️':''}</span>`
    : '';
  const typeEmoji = { thrill:'🎢', family:'👨‍👩‍👧', kids:'🧒', show:'🎭' };
  const typeBadge = `<span class="badge ${a.type}">${typeEmoji[a.type]||'🎢'} ${a.type}</span>`;
  const llBadge = a.LL ? `<span class="badge ll">${t('llLabel')}</span>` : '';
  const prioBadge = a.priority === 1 ? `<span class="badge accent">★ ${t('mustHave')}</span>` : '';
  const waitBadge = a.waitPeak ? `<span class="badge">⏱${a.waitPeak}m</span>` : '';

  return `
    <div class="attr ${done?'done':''}" data-attr-open="${a.id}">
      <div class="meta">
        <div class="name">${attrName(a)}</div>
        <div class="tiny muted">${a.area || ''}</div>
        <div class="tags">${prioBadge}${typeBadge}${heightBadge}${llBadge}${waitBadge}</div>
      </div>
      <div class="actions">
        <button class="star-btn ${fav?'on':''}" data-fav="${a.id}">★</button>
        <button class="btn small ghost" data-done="${a.id}">${done?t('unmarkDone'):t('markDone')}</button>
      </div>
    </div>
  `;
}

function toggleFav(id) {
  if (state.favorites[id]) delete state.favorites[id];
  else state.favorites[id] = true;
  saveState();
  renderActiveView();
  toast(state.favorites[id] ? t('favorited') : t('unfavorited'));
}
function toggleDone(id) {
  if (state.done[id]) delete state.done[id];
  else state.done[id] = true;
  saveState();
  renderActiveView();
}
window.toggleFav = toggleFav;
window.toggleDone = toggleDone;

function openAttrModal(id) {
  const a = ATTRACTIONS.find(x => x.id === id);
  if (!a) return;
  const prof = activeProfile();
  const park = PARKS.find(p => p.id === a.parkId);
  const heightOk = !(a.heightCm > 0 && prof && prof.heightCm && prof.heightCm < a.heightCm);
  const heightLine = a.heightCm > 0
    ? `<div class="row" style="margin-bottom:6px;gap:8px;flex-wrap:wrap;"><span>📏 ${a.heightCm} cm</span> ${prof ? (heightOk ? `<span class="badge family">${t('heightOk')}</span>` : `<span class="badge thrill">${t('heightNo')}</span>`) : ''}</div>`
    : `<div class="tiny muted" style="margin-bottom:6px;">📏 ${state.lang==='pt'?'Sem restrição de altura':'No height restriction'}</div>`;

  const accessLabel = { yes: t('accessYes'), transfer: t('accessTransfer'), assisted: t('accessAssisted') };
  const accessBadge = a.accessible ? `<span class="badge">${accessLabel[a.accessible]||''}</span>` : '';

  const waitInfo = a.waitPeak ? `
    <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px;">
      <span class="badge crowd-high">⏱ ${t('waitPeak')}: ${a.waitPeak}m</span>
      <span class="badge crowd-low">⏱ ${t('waitOff')}: ${a.waitOff}m</span>
    </div>
  ` : '';

  const mapsUrl = park ? `https://maps.google.com/?q=${park.center.lat},${park.center.lng}` : '#';
  const fav = state.favorites[a.id];
  const done = state.done[a.id];

  showModal(`
    <button class="close" onclick="closeModal()">×</button>
    <h3>${attrName(a)}</h3>
    <div class="muted" style="margin-bottom:10px;">${park ? park.emoji + ' ' + park.name[state.lang] : ''} · ${a.area || ''}</div>
    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
      <span class="badge ${a.type}">${a.type}</span>
      ${a.LL ? `<span class="badge ll">${t('llLabel')}</span>` : ''}
      <span class="badge">${a.durationMin} min</span>
      ${accessBadge}
    </div>
    ${heightLine}
    ${waitInfo}
    <p style="margin-top:8px;font-size:14px;color:var(--text-dim);">${attrDesc(a)}</p>
    <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap;">
      <button class="btn ${fav?'primary':'ghost'}" onclick="toggleFav('${a.id}');closeModal();">${fav?'★':'☆'} ${t('mustHave')}</button>
      <button class="btn ghost" onclick="toggleDone('${a.id}');closeModal();">${done?t('unmarkDone'):t('markDone')}</button>
      <a class="btn ghost" href="${mapsUrl}" target="_blank" rel="noopener">📍 ${t('openIn')} ${t('mapsApp')}</a>
    </div>
  `);
}

/* ==================== ITINERARY ==================== */
function renderItinerary() {
  const root = $('#view-itin');
  const dates = dateRange(state.trip.arrive, state.trip.depart);
  if (!dates.length) {
    root.innerHTML = `<div class="screen"><div class="card center" style="padding:32px;">${t('noItin')}</div></div>`;
    return;
  }

  const pickedParks = PARKS.filter(p => state.parks.includes(p.id));
  const hasHopper = state.tickets.type === 'hopper';

  const dayBlocks = dates.map((iso, idx) => {
    const plan = state.itinerary[idx] || { segments: [{ parkId: null, slots: [] }] };
    const segments = plan.segments || [{ parkId: null, slots: [] }];
    const crowd = getDayCrowdSummary(iso);
    const crowdBadge = crowd ? `<span class="badge ${crowdClass(crowd.avg)}">${crowd.avg}/10</span>` : '';

    // Park selector(s)
    const parkOpts = `<option value="">— ${t('dayOff')} —</option>` +
      pickedParks.map(px => `<option value="${px.id}">${px.emoji} ${px.name[state.lang]}</option>`).join('');

    const segmentSelectors = segments.map((seg, sIdx) => {
      const selOpts = `<option value="">— ${t('dayOff')} —</option>` +
        pickedParks.map(px => `<option value="${px.id}" ${seg.parkId===px.id?'selected':''}>${px.emoji} ${px.name[state.lang]}</option>`).join('');
      const removeBtn = sIdx > 0 ? `<button class="btn small ghost" data-remove-seg="${idx}_${sIdx}" style="color:var(--danger);">✕</button>` : '';
      return `<div class="day-park-add"><select class="select" data-dayselect="${idx}_${sIdx}" style="max-width:220px;background:var(--surface-2);min-height:44px;">${selOpts}</select>${removeBtn}</div>`;
    }).join('');

    const addParkBtn = (hasHopper && segments.length < 2)
      ? `<button class="btn small ghost" data-add-seg="${idx}">+ ${t('addPark')}</button>` : '';

    // Render time slots grouped by segment
    const slotsHtml = segments.map((seg, sIdx) => {
      const park = seg.parkId ? PARKS.find(x => x.id === seg.parkId) : null;
      const parkHeader = seg.parkId && segments.length > 1 ? `
        <div class="park-segment-header">
          <span class="seg-park">${park ? park.emoji + ' ' + park.name[state.lang] : ''}</span>
          <span class="seg-time">${sIdx === 0 ? t('morningPark') : t('afternoonPark')}</span>
        </div>
      ` : '';
      const slots = (seg.slots || []).map(s => {
        const a = s.attractionId ? ATTRACTIONS.find(x => x.id === s.attractionId) : null;
        const ap = a ? PARKS.find(x => x.id === a.parkId) : null;
        return `<div class="time-slot">
          <div class="t">${s.time || '--:--'}</div>
          <div class="activity">
            <strong>${a ? attrName(a) : (s.label || '')}</strong>
            <div class="sub">${a ? (ap ? ap.emoji + ' ' : '') + (a.area || '') : ''}</div>
          </div>
        </div>`;
      }).join('') || `<div class="tiny muted" style="padding:8px 4px;">${seg.parkId ? t('freeDay') : '—'}</div>`;
      return parkHeader + slots;
    }).join('');

    return `
      <div class="day-block">
        <div class="day-head">
          <div><strong>${t('day')} ${idx + 1}</strong> · ${fmtDate(iso)}</div>
          ${crowdBadge}
        </div>
        ${segmentSelectors}
        ${addParkBtn}
        ${slotsHtml}
      </div>
    `;
  }).join('');

  root.innerHTML = `
    <div class="screen">
      <div class="row between" style="margin-bottom:12px;">
        <div class="tiny muted">${t('pickParkPerDay')}</div>
        <button class="btn small primary" id="btn-autogen">${t('autoSchedule')}</button>
      </div>
      ${dayBlocks}
      <div class="app-footer">
        <a href="#" id="itin-terms">${t('termsLink')}</a>
        <a href="#" id="itin-privacy">${t('privacyLink')}</a>
      </div>
    </div>
  `;

  // Day park select handlers
  $$('[data-dayselect]', root).forEach(sel => {
    sel.addEventListener('change', () => {
      const [dayIdx, segIdx] = sel.dataset.dayselect.split('_').map(Number);
      if (!state.itinerary[dayIdx]) state.itinerary[dayIdx] = { segments: [] };
      if (!state.itinerary[dayIdx].segments) state.itinerary[dayIdx].segments = [];
      while (state.itinerary[dayIdx].segments.length <= segIdx) {
        state.itinerary[dayIdx].segments.push({ parkId: null, slots: [] });
      }
      state.itinerary[dayIdx].segments[segIdx].parkId = sel.value || null;
      if (!sel.value) state.itinerary[dayIdx].segments[segIdx].slots = [];
      saveState();
      renderItinerary();
    });
  });

  // Add segment
  $$('[data-add-seg]', root).forEach(btn => {
    btn.addEventListener('click', () => {
      const dayIdx = Number(btn.dataset.addSeg);
      if (!state.itinerary[dayIdx]) state.itinerary[dayIdx] = { segments: [] };
      if (!state.itinerary[dayIdx].segments) state.itinerary[dayIdx].segments = [{ parkId: null, slots: [] }];
      state.itinerary[dayIdx].segments.push({ parkId: null, slots: [] });
      saveState();
      renderItinerary();
    });
  });

  // Remove segment
  $$('[data-remove-seg]', root).forEach(btn => {
    btn.addEventListener('click', () => {
      const [dayIdx, segIdx] = btn.dataset.removeSeg.split('_').map(Number);
      if (state.itinerary[dayIdx] && state.itinerary[dayIdx].segments) {
        state.itinerary[dayIdx].segments.splice(segIdx, 1);
        saveState();
        renderItinerary();
      }
    });
  });

  $('#btn-autogen').addEventListener('click', () => {
    generateItinerary();
    toast(t('generateTitle'));
    renderItinerary();
  });
  const tl = $('#itin-terms', root), pl = $('#itin-privacy', root);
  if (tl) tl.addEventListener('click', e => { e.preventDefault(); showTermsModal(); });
  if (pl) pl.addEventListener('click', e => { e.preventDefault(); showPrivacyModal(); });
}

/* ==================== DINING ==================== */
function renderDining() {
  const root = $('#view-dine');
  const seg = `
    <div class="seg" style="margin:6px 0 14px;">
      <label><input type="radio" name="dfilter" value="all" ${dineFilter==='all'?'checked':''}><span>${t('filterAll')}</span></label>
      <label><input type="radio" name="dfilter" value="character" ${dineFilter==='character'?'checked':''}><span>${t('dineCharacter')}</span></label>
      <label><input type="radio" name="dfilter" value="table" ${dineFilter==='table'?'checked':''}><span>${t('dineTableLab')}</span></label>
      <label><input type="radio" name="dfilter" value="quick" ${dineFilter==='quick'?'checked':''}><span>${t('dineQuickLab')}</span></label>
    </div>
  `;
  let list = DINING;
  if (dineFilter !== 'all') list = list.filter(d => d.type === dineFilter);

  const items = list.map(d => {
    const park = PARKS.find(p => p.id === d.parkId);
    const icon = d.type==='character'?'🐭':d.type==='table'?'🍽️':'🍔';
    return `<div class="card" style="margin-bottom:10px;">
      <div class="row between" style="flex-wrap:wrap;gap:8px;">
        <div>
          <strong>${icon} ${d.name}</strong>
          <div class="tiny muted">${d.park} · ${d.price}</div>
        </div>
        <span class="badge ${d.type==='character'?'accent':''}">${d.type}</span>
      </div>
      <div class="muted" style="margin-top:6px;font-size:14px;">${(d.note[state.lang]||d.note.pt)}</div>
    </div>`;
  }).join('');

  root.innerHTML = `
    <div class="screen">
      <div class="card hero" style="margin-bottom:12px;">
        <div class="tiny" style="font-size:13px;">ℹ️ ${t('reserveTip')}</div>
      </div>
      ${seg}
      ${items}
    </div>
  `;
  $$('[name=dfilter]', root).forEach(el => el.addEventListener('change', () => { dineFilter = el.value; renderDining(); }));
}

/* ==================== SETTINGS ==================== */
function renderSettings() {
  const root = $('#view-settings');
  root.innerHTML = `
    <div class="screen">
      <div class="card" style="margin-bottom:12px;">
        <strong>${t('language')}</strong>
        <div class="seg" style="margin-top:8px;">
          <label><input type="radio" name="setlang" value="pt" ${state.lang==='pt'?'checked':''}><span>🇧🇷 Português</span></label>
          <label><input type="radio" name="setlang" value="en" ${state.lang==='en'?'checked':''}><span>🇺🇸 English</span></label>
        </div>
      </div>

      <div class="card" style="margin-bottom:12px;">
        <strong>${t('editProfile')}</strong>
        <div class="stack" style="margin-top:8px;">
          ${state.profiles.map(p => `
            <button class="profile-pill" data-edit-profile="${p.id}" style="justify-content:space-between;width:100%;max-width:100%;padding:12px 16px;">
              <span>${(p.age&&p.age<12)?'🧒':'🧑'} ${p.name||'—'}</span>
              <span class="tiny muted">${p.heightCm?p.heightCm+'cm · ':''}${p.age||'?'}y · ${t('clickToEdit')}</span>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="card" style="margin-bottom:12px;">
        <strong>📱 ${t('installTitle')}</strong>
        <div class="muted" style="margin-top:6px;font-size:13px;">${t('pwaInstallHint')}</div>
      </div>

      <div class="card" style="margin-bottom:12px;">
        <strong>⚠️ ${t('resetAll')}</strong>
        <button class="btn ghost block" id="btn-reset" style="margin-top:10px;border-color:var(--danger);color:var(--danger);">${t('resetAll')}</button>
      </div>

      <div class="center" style="margin-top:20px;">
        <div class="otp-mark" style="justify-content:center;">
          <span class="otp-logo">OTP</span>
          <span style="font-weight:800;">Orlando Trip Planner</span>
        </div>
        <div class="tiny muted" style="margin-top:8px;">v2.0 · ${state.lang==='pt'?'Feito com 💜 pra famílias':'Made with 💜 for families'}</div>
      </div>

      <div class="app-footer">
        <a href="#" id="set-terms">${t('termsLink')}</a>
        <a href="#" id="set-privacy">${t('privacyLink')}</a>
      </div>
    </div>
  `;

  $$('[name=setlang]', root).forEach(el => el.addEventListener('change', () => { state.lang = el.value; saveState(); translate(); renderActiveView(); refreshHeader(); }));
  $$('[data-edit-profile]', root).forEach(btn => btn.addEventListener('click', () => openProfileDetail(btn.dataset.editProfile)));
  $('#btn-reset').addEventListener('click', () => {
    if (confirm(t('confirmReset'))) { localStorage.removeItem(STORAGE_KEY); location.reload(); }
  });
  const st = $('#set-terms', root), sp = $('#set-privacy', root);
  if (st) st.addEventListener('click', e => { e.preventDefault(); showTermsModal(); });
  if (sp) sp.addEventListener('click', e => { e.preventDefault(); showPrivacyModal(); });
}

function openProfileDetail(id) {
  const p = state.profiles.find(x => x.id === id);
  if (!p) return;
  showModal(`
    <button class="close" onclick="closeModal()">×</button>
    <h3>${(p.age&&p.age<12)?'🧒':'🧑'} ${t('profileName')}</h3>
    <div class="stack" style="margin-top:10px;">
      <label class="field"><span class="lab">${t('name')}</span>
        <input class="input" id="pe-name" value="${p.name||''}" placeholder="${t('name')}…" />
      </label>
      <div class="row" style="gap:10px;">
        <label class="field" style="flex:1;"><span class="lab">${t('age')}</span>
          <input class="input" id="pe-age" type="number" value="${p.age||''}" min="0" max="120" inputmode="numeric" />
        </label>
        <label class="field" style="flex:1;"><span class="lab">${t('heightCm')}</span>
          <input class="input" id="pe-h" type="number" value="${p.heightCm||''}" min="50" max="220" inputmode="numeric" />
        </label>
      </div>
      <div class="chipbox">
        <label><input type="checkbox" id="pe-t" ${p.prefs&&p.prefs.thrill?'checked':''}><span>🎢 ${t('prefIntense')}</span></label>
        <label><input type="checkbox" id="pe-f" ${p.prefs&&p.prefs.family?'checked':''}><span>👨‍👩‍👧 ${t('prefFamily')}</span></label>
        <label><input type="checkbox" id="pe-s" ${p.prefs&&p.prefs.show?'checked':''}><span>🎭 ${t('prefShow')}</span></label>
        <label><input type="checkbox" id="pe-c" ${p.prefs&&p.prefs.character?'checked':''}><span>🐭 ${t('prefCharacter')}</span></label>
        <label><input type="checkbox" id="pe-m" ${p.mobility?'checked':''}><span>♿ ${t('mobility')}</span></label>
      </div>
      <div style="display:flex;gap:8px;margin-top:6px;">
        <button class="btn primary block" id="pe-save">${t('save')}</button>
        <button class="btn ghost" id="pe-del" style="color:var(--danger);border-color:var(--danger);">${t('deleteProfile')}</button>
      </div>
    </div>
  `);
  $('#pe-save').addEventListener('click', () => {
    p.name = $('#pe-name').value.trim() || p.name;
    p.age = Number($('#pe-age').value) || p.age;
    p.heightCm = Number($('#pe-h').value) || null;
    p.prefs = { thrill: $('#pe-t').checked, family: $('#pe-f').checked, show: $('#pe-s').checked, character: $('#pe-c').checked };
    p.mobility = $('#pe-m').checked;
    saveState(); closeModal(); refreshHeader(); renderActiveView();
    toast(t('profileSaved'));
  });
  $('#pe-del').addEventListener('click', () => {
    if (state.profiles.length <= 1) { toast('🙅'); return; }
    state.profiles = state.profiles.filter(x => x.id !== id);
    if (state.activeProfileId === id) state.activeProfileId = state.profiles[0].id;
    saveState(); closeModal(); refreshHeader(); renderActiveView();
  });
}

function openProfileEditor() { selectTab('settings'); }

function openProfileSwitcher() {
  const items = state.profiles.map(p => `
    <button class="btn ${p.id===state.activeProfileId?'primary':'ghost'} block" data-pick="${p.id}" style="margin-bottom:8px;text-align:left;justify-content:flex-start;">
      ${(p.age&&p.age<12)?'🧒':'🧑'} ${p.name||'—'} <span class="tiny muted" style="margin-left:auto;">${p.heightCm?p.heightCm+'cm':''}</span>
    </button>
  `).join('');
  showModal(`
    <button class="close" onclick="closeModal()">×</button>
    <h3>${t('switchProfile')}</h3>
    ${items}
    <button class="btn ghost block" id="pw-edit" style="margin-top:8px;">⚙️ ${t('editProfile')}</button>
  `);
  $$('[data-pick]').forEach(b => b.addEventListener('click', () => {
    state.activeProfileId = b.dataset.pick; saveState(); refreshHeader(); renderActiveView(); closeModal();
  }));
  $('#pw-edit').addEventListener('click', () => { closeModal(); selectTab('settings'); });
}

/* ==================== TERMS & PRIVACY ==================== */
function showTermsModal() {
  const pt = state.lang === 'pt';
  showModal(`
    <button class="close" onclick="closeModal()">×</button>
    <h3>${t('termsTitle')}</h3>
    <div style="font-size:14px;color:var(--text-dim);line-height:1.6;">
      ${pt ? `
        <p><strong>1. Uso pessoal</strong><br>O Orlando Trip Planner (OTP) é um aplicativo gratuito para uso pessoal no planejamento de viagens a parques temáticos de Orlando, EUA.</p>
        <p><strong>2. Sem afiliação</strong><br>O OTP não é afiliado, patrocinado nem endossado pela The Walt Disney Company, Universal Parks & Resorts, NBCUniversal, nem por qualquer operadora dos parques mencionados. Todos os nomes de parques, atrações e personagens são propriedade de seus respectivos detentores.</p>
        <p><strong>3. Sem garantias</strong><br>As informações fornecidas (horários, alturas mínimas, previsão de lotação, dados históricos) são baseadas em fontes públicas e podem não refletir a realidade atual. O desenvolvedor não se responsabiliza por decisões tomadas com base nestas informações.</p>
        <p><strong>4. Dados de terceiros</strong><br>Dados de previsão de lotação são baseados em dados históricos públicos (Touring Plans, Orlando Informer) e são estimativas aproximadas.</p>
        <p><strong>5. Limitação de responsabilidade</strong><br>O uso do aplicativo é por conta e risco do usuário. Não nos responsabilizamos por danos diretos ou indiretos decorrentes do uso do app.</p>
      ` : `
        <p><strong>1. Personal use</strong><br>Orlando Trip Planner (OTP) is a free app for personal use in planning trips to Orlando theme parks.</p>
        <p><strong>2. No affiliation</strong><br>OTP is not affiliated with, sponsored by, or endorsed by The Walt Disney Company, Universal Parks & Resorts, NBCUniversal, or any park operator. All park, attraction, and character names are property of their respective owners.</p>
        <p><strong>3. No warranties</strong><br>Information provided (hours, height requirements, crowd forecasts, historical data) is based on public sources and may not reflect current reality. The developer is not responsible for decisions made based on this information.</p>
        <p><strong>4. Third-party data</strong><br>Crowd forecast data is based on public historical data (Touring Plans, Orlando Informer) and is approximate.</p>
        <p><strong>5. Limitation of liability</strong><br>Use of this app is at your own risk. We are not liable for any direct or indirect damages from use of the app.</p>
      `}
    </div>
    <button class="btn primary block" onclick="closeModal()" style="margin-top:16px;">${t('close')}</button>
  `);
}

function showPrivacyModal() {
  const pt = state.lang === 'pt';
  showModal(`
    <button class="close" onclick="closeModal()">×</button>
    <h3>${t('privacyTitle')}</h3>
    <div style="font-size:14px;color:var(--text-dim);line-height:1.6;">
      ${pt ? `
        <p><strong>🔒 Seus dados ficam só no seu celular</strong><br>O OTP não coleta, transmite nem armazena nenhum dado em servidores externos. Todas as informações (perfis, datas da viagem, roteiro, favoritos) são salvas exclusivamente no armazenamento local do seu dispositivo (localStorage).</p>
        <p><strong>🍪 Sem cookies de rastreamento</strong><br>Não utilizamos cookies de rastreamento, pixels de marketing, Google Analytics, nem qualquer outra tecnologia de monitoramento de comportamento.</p>
        <p><strong>📍 GPS</strong><br>A localização por GPS é utilizada apenas localmente, para mostrar o parque mais próximo e calcular distâncias. Sua posição nunca é enviada a servidores.</p>
        <p><strong>🗑️ Exclusão de dados</strong><br>Para apagar todos os dados do OTP, vá em Configurações → "Resetar o app". Isso remove completamente todos os dados do seu dispositivo.</p>
        <p><strong>👶 Crianças</strong><br>O OTP não coleta dados pessoais de nenhuma pessoa, incluindo menores. Os perfis de crianças ficam armazenados apenas localmente no dispositivo.</p>
        <p><strong>📧 Contato</strong><br>Dúvidas? Entre em contato via GitHub: github.com/diegomaier/orlandotrip</p>
      ` : `
        <p><strong>🔒 Your data stays on your device</strong><br>OTP does not collect, transmit, or store any data on external servers. All information (profiles, trip dates, itinerary, favorites) is saved exclusively in your device's local storage (localStorage).</p>
        <p><strong>🍪 No tracking cookies</strong><br>We do not use tracking cookies, marketing pixels, Google Analytics, or any behavior monitoring technology.</p>
        <p><strong>📍 GPS</strong><br>GPS location is used only locally, to show the nearest park and calculate distances. Your position is never sent to any server.</p>
        <p><strong>🗑️ Data deletion</strong><br>To delete all OTP data, go to Settings → "Reset the app". This completely removes all data from your device.</p>
        <p><strong>👶 Children</strong><br>OTP does not collect personal data from any person, including minors. Children's profiles are stored only locally on the device.</p>
        <p><strong>📧 Contact</strong><br>Questions? Contact via GitHub: github.com/diegomaier/orlandotrip</p>
      `}
    </div>
    <button class="btn primary block" onclick="closeModal()" style="margin-top:16px;">${t('close')}</button>
  `);
}

/* ==================== TRANSLATE ==================== */
function translate() {
  $$('[data-t]').forEach(el => {
    const key = el.getAttribute('data-t');
    const txt = t(key);
    if (txt && txt !== key) el.textContent = txt;
  });
  document.documentElement.lang = state.lang === 'pt' ? 'pt-BR' : 'en';
  const flag = $('#ob-langflag');
  if (flag) flag.textContent = state.lang === 'pt' ? '🇧🇷' : '🇺🇸';
}

/* ==================== ONBOARDING RENDERING ==================== */
function renderProfiles() {
  const root = $('#profiles-container');
  if (!root) return;
  root.innerHTML = '';
  state.profiles.forEach((p, idx) => {
    const isKid = idx < state.group.kids;
    const wrap = document.createElement('div');
    wrap.className = 'profile-card';
    wrap.innerHTML = `
      <h4>${isKid?'🧒':'🧑'} ${t('profileName')} ${idx+1} ${isKid?'(kid)':''}</h4>
      <div class="row-2" style="margin-bottom:10px;">
        <label class="field"><span class="lab">${t('name')}</span>
          <input class="input" type="text" data-pf="name" data-idx="${idx}" value="${p.name||''}" placeholder="${t('name')}…" />
        </label>
        <label class="field"><span class="lab">${t('age')}</span>
          <input class="input" type="number" data-pf="age" data-idx="${idx}" value="${p.age||''}" min="0" max="120" inputmode="numeric" />
        </label>
      </div>
      <label class="field" style="margin-bottom:10px;"><span class="lab">${t('heightCm')}</span>
        <input class="input" type="number" data-pf="heightCm" data-idx="${idx}" value="${p.heightCm||''}" min="50" max="220" inputmode="numeric" />
      </label>
      <div class="chipbox">
        <label><input type="checkbox" data-pf="prefs.thrill" data-idx="${idx}" ${p.prefs&&p.prefs.thrill?'checked':''}><span>🎢 ${t('prefIntense')}</span></label>
        <label><input type="checkbox" data-pf="prefs.family" data-idx="${idx}" ${p.prefs&&p.prefs.family?'checked':''}><span>👨‍👩‍👧 ${t('prefFamily')}</span></label>
        <label><input type="checkbox" data-pf="prefs.show" data-idx="${idx}" ${p.prefs&&p.prefs.show?'checked':''}><span>🎭 ${t('prefShow')}</span></label>
        <label><input type="checkbox" data-pf="prefs.character" data-idx="${idx}" ${p.prefs&&p.prefs.character?'checked':''}><span>🐭 ${t('prefCharacter')}</span></label>
        <label><input type="checkbox" data-pf="mobility" data-idx="${idx}" ${p.mobility?'checked':''}><span>♿ ${t('mobility')}</span></label>
      </div>
    `;
    root.appendChild(wrap);
  });
  $$('[data-pf]', root).forEach(el => {
    const update = () => {
      const path = el.dataset.pf, idx = Number(el.dataset.idx);
      const val = el.type==='checkbox' ? el.checked : el.type==='number' ? Number(el.value) : el.value;
      const target = state.profiles[idx];
      if (!target) return;
      if (path.includes('.')) { const [a,b]=path.split('.'); target[a]=target[a]||{}; target[a][b]=val; }
      else target[path] = val;
      saveState();
    };
    el.addEventListener('change', update);
    el.addEventListener('input', update);
  });
}

function renderParksPick() {
  const root = $('#parks-pick');
  if (!root) return;
  root.innerHTML = PARKS.map(p => `
    <label>
      <input type="checkbox" name="parkpick" value="${p.id}" ${state.parks.includes(p.id)?'checked':''}>
      <span>${p.emoji} ${p.name[state.lang]}</span>
    </label>
  `).join('');
}

window.selectTab = selectTab;
window.openProfileSwitcher = openProfileSwitcher;
window.showTermsModal = showTermsModal;
window.showPrivacyModal = showPrivacyModal;
window.renderProfiles = renderProfiles;
window.renderParksPick = renderParksPick;
