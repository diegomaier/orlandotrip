/* ============================================================
   STATE MANAGEMENT
   ============================================================ */
const STORAGE_KEY = 'orlandoTripState.v2';

function defaultState() {
  return {
    lang: 'pt',
    onboardingDone: false,
    trip: { arrive: null, depart: null, parkDays: 0 },
    group: { total: 1, kids: 0 },
    profiles: [],
    activeProfileId: null,
    parks: [],
    hotel: { type: 'hotel', name: '' },
    tickets: { type: 'undecided', fastpass: 'explain' },
    gpsEnabled: true,
    dining: { styles: [], restrictions: '' },
    favorites: {},
    done: {},
    // itinerary[dayIdx] = { segments: [{parkId, slots:[{attractionId,time,label}]}] }
    itinerary: {}
  };
}

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const base = defaultState();
    const merged = Object.assign(base, parsed);
    // Migrate old itinerary format (parkId -> segments)
    Object.keys(merged.itinerary).forEach(idx => {
      const day = merged.itinerary[idx];
      if (day && !day.segments) {
        merged.itinerary[idx] = {
          segments: [{ parkId: day.parkId || null, slots: day.slots || [] }]
        };
      }
    });
    return merged;
  } catch(e) {
    console.warn('State load failed', e);
    return defaultState();
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch(e) {
    console.warn('State save failed', e);
  }
}

function t(key) {
  return (I18N[state.lang] || I18N.pt)[key] ?? I18N.pt[key] ?? key;
}

function parkName(id) {
  const p = PARKS.find(x => x.id === id);
  return p ? (p.name[state.lang] || p.name.pt) : id;
}

function attrName(attr) {
  return attr.name[state.lang] || attr.name.pt;
}

function attrDesc(attr) {
  return (attr.desc && (attr.desc[state.lang] || attr.desc.pt)) || '';
}

function activeProfile() {
  return state.profiles.find(p => p.id === state.activeProfileId) || state.profiles[0] || null;
}

function profileFitsAttr(profile, attr) {
  if (!profile) return true;
  if (attr.heightCm > 0 && profile.heightCm && profile.heightCm < attr.heightCm) return false;
  if (profile.mobility && attr.accessible === 'transfer') return false; // respect wheelchair
  return true;
}

function getCrowdLevel(parkId, dateIso) {
  if (!dateIso || !CROWD_MONTHLY[parkId]) return 5;
  const m = new Date(dateIso + 'T12:00:00').getMonth(); // 0-indexed
  let base = CROWD_MONTHLY[parkId][m] || 5;
  // Check events
  const week = Math.ceil(new Date(dateIso + 'T12:00:00').getDate() / 7);
  CROWD_EVENTS.forEach(ev => {
    if (ev.month === m + 1 && ev.parks.includes(parkId) && week >= ev.weekRange[0] && week <= ev.weekRange[1]) {
      base = Math.min(10, base + ev.boost);
    }
  });
  return Math.max(1, Math.min(10, base));
}

function crowdClass(level) {
  if (level <= 3) return 'crowd-low';
  if (level <= 6) return 'crowd-med';
  return 'crowd-high';
}

function crowdLabel(level, lang) {
  if (level <= 3) return t('crowdLow');
  if (level <= 6) return t('crowdMed');
  return t('crowdHigh');
}
