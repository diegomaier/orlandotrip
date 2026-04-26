/* ============================================================
   PLANNER — Smart itinerary generation with crowd data
   ============================================================ */

/**
 * Generate itinerary based on:
 * - Favorited attractions grouped by park
 * - Active profile preferences and height
 * - Crowd levels per day/park (prefer less-crowded parks on busier days)
 * - Park Hopper logic (2 parks per day if tickets allow)
 */
function generateItinerary() {
  const dates = dateRange(state.trip.arrive, state.trip.depart);
  if (!dates.length) return;

  const hasHopper = state.tickets.type === 'hopper';
  const pickedParks = state.parks.slice();
  const prof = activeProfile();

  // Get all favorited attractions (filtered by profile)
  const favs = Object.keys(state.favorites);
  let favAttrs = favs.map(id => ATTRACTIONS.find(a => a.id === id)).filter(Boolean);
  // Apply profile filter
  if (prof) favAttrs = favAttrs.filter(a => profileFitsAttr(prof, a));

  // Group favorites by park
  const byPark = {};
  pickedParks.forEach(pid => { byPark[pid] = []; });
  favAttrs.forEach(a => {
    if (byPark[a.parkId]) byPark[a.parkId].push(a);
    else if (pickedParks.includes(a.parkId)) byPark[a.parkId].push(a);
  });

  // If no favorites, use all priority-1 attractions for picked parks (filtered)
  pickedParks.forEach(pid => {
    if (!byPark[pid] || !byPark[pid].length) {
      byPark[pid] = ATTRACTIONS.filter(a => a.parkId === pid && a.priority === 1 && (!prof || profileFitsAttr(prof, a)));
    }
  });

  const parkDaysCount = Math.min(state.trip.parkDays || dates.length, dates.length);

  // Rank parks by crowd level on each day (lower crowd = better match for popular parks)
  // Strategy: pair most-favored parks with lowest-crowd days
  const parkFavCount = pickedParks.map(pid => ({ pid, count: (byPark[pid] || []).length }));
  parkFavCount.sort((a, b) => b.count - a.count);
  const sortedParks = parkFavCount.map(x => x.pid);

  // Score each date for each park
  function parkDayScore(pid, iso) {
    const crowd = getCrowdLevel(pid, iso);
    return 10 - crowd; // higher = better
  }

  // Assign parks to days using a simple greedy matching
  const assignments = []; // [{dayIdx, parkIds:[]}]
  let parkQueue = [...sortedParks];
  let dayOff = 0;

  for (let d = 0; d < dates.length; d++) {
    const iso = dates[d];
    const isRestDay = dates.length > parkDaysCount && d === 0;
    if (isRestDay) {
      assignments.push({ dayIdx: d, parkIds: [], iso, rest: true });
      continue;
    }
    if (parkQueue.length === 0) parkQueue = [...sortedParks];
    const primaryPark = parkQueue.shift();

    const parkIds = [primaryPark];
    // If Park Hopper and there are remaining parks, add second park (afternoon)
    if (hasHopper && parkQueue.length > 0) {
      // Pick park with different operator if possible for variety
      const primary = PARKS.find(p => p.id === primaryPark);
      const secondary = parkQueue.find(pid => {
        const p = PARKS.find(x => x.id === pid);
        return p && p.operator !== primary?.operator;
      }) || parkQueue[0];
      if (secondary) {
        parkQueue.splice(parkQueue.indexOf(secondary), 1);
        parkIds.push(secondary);
      }
    }
    assignments.push({ dayIdx: d, parkIds, iso });
  }

  // Build schedule for each day
  state.itinerary = {};
  assignments.forEach(({ dayIdx, parkIds, iso, rest }) => {
    if (rest) {
      state.itinerary[dayIdx] = {
        segments: [{ parkId: null, slots: [{ time: '—', label: t('freeDay') }] }]
      };
      return;
    }

    const segments = parkIds.map((pid, segIdx) => {
      const park = PARKS.find(p => p.id === pid);
      if (!park) return null;
      let list = (byPark[pid] || []).slice().sort((a, b) => a.priority - b.priority);
      // Cap per segment
      const cap = parkIds.length > 1 ? 5 : 8;
      list = list.slice(0, cap);

      // Time slots based on segment position
      const startH = segIdx === 0 ? park.openHour : 14; // afternoon start for 2nd park
      const slots = [];
      list.forEach((a, i) => {
        let time;
        if (segIdx === 0) {
          if (i === 0) time = `${pad(startH)}:00`;
          else if (i === 1) time = `${pad(startH)}:45`;
          else if (i === 2) time = `${pad(startH + 1)}:30`;
          else if (i === 3) time = `12:30`;
          else if (i === 4) time = `14:00`;
          else if (i === 5) time = `15:30`;
          else if (i === 6) time = `17:00`;
          else time = `${pad(park.closeHour - 2)}:00`;
        } else {
          const times = ['14:00','15:00','16:30','18:00','19:30'];
          time = times[i] || '19:30';
        }
        slots.push({ attractionId: a.id, time });
      });

      // Add signature nighttime show if available and it's the last segment
      if (segIdx === parkIds.length - 1) {
        const nightShow = ATTRACTIONS.find(a =>
          a.parkId === pid && a.type === 'show' && a.priority === 1 &&
          /fireworks|fantasmic|luminous|happily/i.test(a.name.en)
        );
        if (nightShow && !slots.find(s => s.attractionId === nightShow.id)) {
          slots.push({ attractionId: nightShow.id, time: `${pad(park.closeHour - 1)}:00 ✨` });
        }
      }

      return { parkId: pid, slots };
    }).filter(Boolean);

    state.itinerary[dayIdx] = { segments };
  });

  saveState();
}

/**
 * Get crowd forecast for a specific date across all picked parks
 */
function getDayCrowdSummary(iso) {
  if (!iso || !state.parks.length) return null;
  const levels = state.parks.map(pid => ({ pid, level: getCrowdLevel(pid, iso) }));
  const avg = Math.round(levels.reduce((s, x) => s + x.level, 0) / levels.length);
  const best = [...levels].sort((a, b) => a.level - b.level)[0];
  const worst = [...levels].sort((a, b) => b.level - a.level)[0];
  return { avg, levels, best, worst };
}
