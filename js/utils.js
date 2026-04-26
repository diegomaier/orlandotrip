/* ============================================================
   UTILITIES
   ============================================================ */
function $(sel, root) { return (root || document).querySelector(sel); }
function $$(sel, root) { return Array.from((root || document).querySelectorAll(sel)); }

function toast(msg, duration) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._to);
  el._to = setTimeout(() => el.classList.remove('show'), duration || 1800);
}

function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso + 'T12:00:00');
  return d.toLocaleDateString(state.lang === 'pt' ? 'pt-BR' : 'en-US',
    { weekday: 'short', day: '2-digit', month: 'short' });
}

function fmtDateShort(iso) {
  if (!iso) return '—';
  const d = new Date(iso + 'T12:00:00');
  return d.toLocaleDateString(state.lang === 'pt' ? 'pt-BR' : 'en-US',
    { day: '2-digit', month: 'short' });
}

function dateRange(aIso, bIso) {
  if (!aIso || !bIso) return [];
  const a = new Date(aIso + 'T12:00:00');
  const b = new Date(bIso + 'T12:00:00');
  const out = [];
  let d = new Date(a);
  while (d <= b) { out.push(d.toISOString().slice(0, 10)); d.setDate(d.getDate() + 1); }
  return out;
}

function daysUntil(iso) {
  if (!iso) return null;
  const now = new Date(); now.setHours(0,0,0,0);
  const d = new Date(iso + 'T00:00:00');
  return Math.round((d - now) / 86400000);
}

function haversineKm(a, b) {
  if (!a || !b) return null;
  const R = 6371;
  const dLat = (b.lat - a.lat) * Math.PI / 180;
  const dLng = (b.lng - a.lng) * Math.PI / 180;
  const la1 = a.lat * Math.PI / 180, la2 = b.lat * Math.PI / 180;
  const h = Math.sin(dLat/2)**2 + Math.sin(dLng/2)**2 * Math.cos(la1) * Math.cos(la2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function formatDistance(km) {
  if (km == null) return '—';
  if (km < 1) return Math.round(km * 1000) + ' ' + t('m');
  return km.toFixed(1) + ' ' + t('km');
}

function pad(n) { return String(Math.floor(n)).padStart(2, '0'); }

function getRandomTip() {
  const tips = state.lang === 'pt' ? [
    'Chegue 30-40 min antes da abertura. Os primeiros 90 minutos valem horas depois.',
    'Baixe o My Disney Experience e o Universal Orlando Resort antes de viajar.',
    'Quinta e sexta são os dias mais cheios. Magic Kingdom na terça é bem mais tranquilo.',
    'Na Epcot, faça atrações de manhã e o World Showcase à tarde.',
    'Epic Universe está lotado em 2025/2026 — chegue no rope drop e vá logo pro Nintendo World.',
    'Avatar Flight of Passage: Lightning Lane esgota cedo. Reserve assim que o parque abre.',
    "Hagrid's Magical Creatures: fila começa a crescer 1h antes da abertura. Chegue cedo!",
    'Reserve restaurantes com 60 dias de antecedência no My Disney Experience.',
    'Guardar lugar pro Happily Ever After? 45 min antes, área próxima ao castelo.',
    'Universal Express Pass compensa muito nos dias de alta temporada (verão, feriados).',
    'Setembro pós-Labor Day é o mês mais tranquilo do ano nos parques de Orlando.',
    'Parques Disney com Park Hopper: vá ao parque principal de manhã, mude após as 14h.'
  ] : [
    'Arrive 30-40 min before rope drop. First 90 min equals hours later in the day.',
    'Download My Disney Experience and Universal Orlando Resort apps before traveling.',
    "Thursdays and Fridays are busiest. Magic Kingdom on Tuesday is much calmer.",
    'At Epcot, do rides in the morning and World Showcase in the afternoon.',
    'Epic Universe is packed in 2025/2026 — arrive at rope drop and head to Nintendo World first.',
    "Avatar Flight of Passage Lightning Lane sells out early. Book right when the park opens.",
    "Hagrid's Magical Creatures: lines start forming 1h before open. Arrive early!",
    'Book dining 60 days ahead via My Disney Experience.',
    'Saving a spot for Happily Ever After? 45 min early near the castle area.',
    'Universal Express Pass is very worth it during peak season (summer, holidays).',
    'Post-Labor Day September is the quietest month of the year in Orlando parks.',
    'Disney Park Hopper: visit primary park in AM, hop to second park after 2 PM.'
  ];
  return tips[Math.floor(Math.random() * tips.length)];
}

function ensureProfilesMatch() {
  const target = state.group.total;
  if (state.profiles.length > target) state.profiles = state.profiles.slice(0, target);
  while (state.profiles.length < target) {
    const idx = state.profiles.length;
    const isKid = idx < state.group.kids;
    state.profiles.push({
      id: 'p' + Date.now() + '_' + idx,
      name: '',
      age: isKid ? 7 : 30,
      heightCm: isKid ? 120 : 170,
      prefs: { thrill: !isKid, family: true, show: true, character: isKid },
      mobility: false
    });
  }
  if (!state.activeProfileId && state.profiles[0]) state.activeProfileId = state.profiles[0].id;
}
