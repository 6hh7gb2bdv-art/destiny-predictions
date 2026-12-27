/* Destiny Sports — Client Options B (The Odds API v4) & C (API-Football v3)
 * Règles absolues :
 * - Zéro appel automatique aux APIs payantes (uniquement sur clic + confirmation).
 * - Aucune clé codée en dur (localStorage uniquement ou proxy Cloudflare Worker).
 * - Protection anti-régression : une erreur réseau/CORS/quota n'écrase JAMAIS le dernier snapshot valide.
 */

window.DestinyApi = (() => {
  const KEYS = {
    settings: "destiny_api_settings_v1",
    liveOdds: "destiny_live_odds_cache_v1",
    matchCtx: "destiny_match_context_cache_v1",
    quota: "destiny_quota_meta_v1",
    pinned: "destiny_pinned_matches_v1",
    evidenceNotes: "destiny_evidence_notes_v1",
  };

  const DEFAULT_BOOKMAKERS = "pinnacle,unibet_fr,betclic_fr,winamax_fr,parionssport_fr,pmu_fr";

  const ODDS_LEAGUES = [
    { key: "soccer_france_ligue_one", label: "Ligue 1", apiFootballId: 61, isSoccer: true },
    { key: "soccer_epl", label: "Premier League", apiFootballId: 39, isSoccer: true },
    { key: "soccer_spain_la_liga", label: "Liga", apiFootballId: 140, isSoccer: true },
    { key: "soccer_italy_serie_a", label: "Serie A", apiFootballId: 135, isSoccer: true },
    { key: "soccer_germany_bundesliga", label: "Bundesliga", apiFootballId: 78, isSoccer: true },
    { key: "mma_mixed_martial_arts", label: "MMA / UFC", apiFootballId: null, isSoccer: false },
  ];

  const FR_LEAGUE_IDS = new Set([61, 39, 140, 135, 78]);

  const state = {
    teamMapping: { aliases: {}, league_ids: {} },
    liveOdds: { updated_at: null, source: "none", leagues: {}, value_bets: [] },
    matchContext: { updated_at: null, fixtures_date: null, fixtures: [], injuries: {}, lineups: {} },
    quota: {
      odds_api: { remaining: null, used: null, limit: 500, last_updated: null },
      api_football: { remaining: null, limit: 100, used_today: 0, utc_day: null, last_updated: null },
    },
    prefilterEvents: {}, // { leagueKey: countIn72h }
    cooldownUntil: 0,
  };

  function utcToday() {
    return new Date().toISOString().slice(0, 10);
  }

  function safeReadLS(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function safeWriteLS(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      /* ignore quota error */
    }
  }

  function getSettings() {
    const s = safeReadLS(KEYS.settings, {});
    const rawBooks = (s.bookmakers || DEFAULT_BOOKMAKERS)
      .split(",")
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 10); // Plafond strict de 10 clés
    return {
      oddsApiKey: (s.oddsApiKey || "").trim(),
      apiFootballKey: (s.apiFootballKey || "").trim(),
      workerProxyUrl: (s.workerProxyUrl || "").trim().replace(/\/+$/, ""),
      adminToken: (s.adminToken || "").trim(),
      bookmakers: rawBooks.length ? rawBooks.join(",") : DEFAULT_BOOKMAKERS,
    };
  }

  function saveSettings(partial) {
    const cur = safeReadLS(KEYS.settings, {});
    const books = (partial.bookmakers ?? cur.bookmakers ?? DEFAULT_BOOKMAKERS)
      .split(",")
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 10)
      .join(",");
    const next = {
      oddsApiKey: (partial.oddsApiKey ?? cur.oddsApiKey ?? "").trim(),
      apiFootballKey: (partial.apiFootballKey ?? cur.apiFootballKey ?? "").trim(),
      workerProxyUrl: (partial.workerProxyUrl ?? cur.workerProxyUrl ?? "").trim().replace(/\/+$/, ""),
      adminToken: (partial.adminToken ?? cur.adminToken ?? "").trim(),
      bookmakers: books || DEFAULT_BOOKMAKERS,
    };
    safeWriteLS(KEYS.settings, next);
    return next;
  }

  function clearKeys() {
    localStorage.removeItem(KEYS.settings);
  }

  function getPinned() {
    return new Set(safeReadLS(KEYS.pinned, []));
  }

  function togglePinned(matchId) {
    const set = getPinned();
    if (set.has(matchId)) set.delete(matchId);
    else set.add(matchId);
    safeWriteLS(KEYS.pinned, [...set]);
    return set.has(matchId);
  }

  function getEvidenceNote(matchId) {
    const map = safeReadLS(KEYS.evidenceNotes, {});
    return map[matchId] || "";
  }

  function setEvidenceNote(matchId, text) {
    const map = safeReadLS(KEYS.evidenceNotes, {});
    map[matchId] = text;
    safeWriteLS(KEYS.evidenceNotes, map);
  }

  /* Chargement initial STRICTEMENT local (localStorage -> fallback JSON statique). ZÉRO API payante. */
  async function loadLocalCache() {
    try {
      const mResp = await fetch("data/team_mapping.json");
      if (mResp.ok) state.teamMapping = await mResp.json();
    } catch { /* ignore */ }

    const lsOdds = safeReadLS(KEYS.liveOdds, null);
    if (lsOdds && lsOdds.leagues) {
      state.liveOdds = lsOdds;
    } else {
      try {
        const r = await fetch("data/live_odds.json");
        if (r.ok) state.liveOdds = await r.json();
      } catch { /* ignore */ }
    }

    const lsCtx = safeReadLS(KEYS.matchCtx, null);
    if (lsCtx && Array.isArray(lsCtx.fixtures)) {
      state.matchContext = lsCtx;
    } else {
      try {
        const r = await fetch("data/match_context.json");
        if (r.ok) state.matchContext = await r.json();
      } catch { /* ignore */ }
    }

    const lsQuota = safeReadLS(KEYS.quota, null);
    if (lsQuota && lsQuota.odds_api) {
      state.quota = lsQuota;
    } else {
      try {
        const r = await fetch("data/quota_meta.json");
        if (r.ok) state.quota = await r.json();
      } catch { /* ignore */ }
    }

    // Remise à zéro quotidienne à minuit UTC du compteur local API-Football
    const today = utcToday();
    if (state.quota.api_football.utc_day !== today) {
      state.quota.api_football.utc_day = today;
      state.quota.api_football.used_today = 0;
      safeWriteLS(KEYS.quota, state.quota);
    }
    return state;
  }

  function remainingDaysInMonth() {
    const now = new Date();
    const lastDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate();
    return Math.max(1, lastDay - now.getUTCDate() + 1);
  }

  function getPacingPerDay() {
    const rem = state.quota.odds_api.remaining;
    const days = remainingDaysInMonth();
    if (rem === null || rem === undefined) return null;
    return rem / days;
  }

  function checkCooldown() {
    const left = Math.ceil((state.cooldownUntil - Date.now()) / 1000);
    return left > 0 ? left : 0;
  }

  function startCooldown(seconds = 30) {
    state.cooldownUntil = Date.now() + seconds * 1000;
  }

  function leagueAgeMinutes(leagueKey) {
    const entry = state.liveOdds.leagues?.[leagueKey];
    if (!entry || !entry.fetched_at) return null;
    return (Date.now() - new Date(entry.fetched_at).getTime()) / 60000;
  }

  function buildOddsUrl(path, params) {
    const s = getSettings();
    const qs = new URLSearchParams(params);
    if (s.workerProxyUrl) {
      return {
        url: `${s.workerProxyUrl}/odds-api${path}?${qs.toString()}`,
        headers: { Authorization: `Bearer ${s.adminToken}`, Accept: "application/json" },
        viaProxy: true,
      };
    }
    if (!s.oddsApiKey) throw new Error("Clé ODDS_API_KEY manquante. Ouvre « Réglages API ».");
    qs.set("apiKey", s.oddsApiKey);
    return {
      url: `https://api.the-odds-api.com${path}?${qs.toString()}`,
      headers: { Accept: "application/json" },
      viaProxy: false,
    };
  }

  function buildFootballUrl(path, params) {
    const s = getSettings();
    const qs = new URLSearchParams(params);
    if (s.workerProxyUrl) {
      return {
        url: `${s.workerProxyUrl}/api-football${path}?${qs.toString()}`,
        headers: { Authorization: `Bearer ${s.adminToken}`, Accept: "application/json" },
        viaProxy: true,
      };
    }
    if (!s.apiFootballKey) throw new Error("Clé API_FOOTBALL_KEY manquante. Ouvre « Réglages API ».");
    return {
      url: `https://v3.football.api-sports.io${path}?${qs.toString()}`,
      headers: { "x-apisports-key": s.apiFootballKey, Accept: "application/json" },
      viaProxy: false,
    };
  }

  function recordOddsHeaders(resp) {
    const rem = resp.headers.get("x-requests-remaining");
    const used = resp.headers.get("x-requests-used");
    if (rem !== null && !Number.isNaN(parseInt(rem, 10))) {
      state.quota.odds_api.remaining = parseInt(rem, 10);
    }
    if (used !== null && !Number.isNaN(parseInt(used, 10))) {
      state.quota.odds_api.used = parseInt(used, 10);
    }
    state.quota.odds_api.last_updated = new Date().toISOString();
    safeWriteLS(KEYS.quota, state.quota);
  }

  function recordFootballHeaders(resp) {
    const today = utcToday();
    if (state.quota.api_football.utc_day !== today) {
      state.quota.api_football.utc_day = today;
      state.quota.api_football.used_today = 0;
    }
    const rem = resp.headers.get("x-ratelimit-requests-remaining");
    if (rem !== null && !Number.isNaN(parseInt(rem, 10))) {
      state.quota.api_football.remaining = parseInt(rem, 10);
    } else if (state.quota.api_football.remaining !== null) {
      state.quota.api_football.remaining = Math.max(0, state.quota.api_football.remaining - 1);
    }
    state.quota.api_football.used_today += 1;
    state.quota.api_football.last_updated = new Date().toISOString();
    safeWriteLS(KEYS.quota, state.quota);
  }

  /* ====== Normalisation & Matching flou d'équipes (0 requête /teams) ====== */
  function normalizeTeam(name) {
    const clean = (name || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9\s-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const aliases = state.teamMapping?.aliases || {};
    return aliases[clean] || clean;
  }

  function teamsMatch(a, b) {
    const na = normalizeTeam(a);
    const nb = normalizeTeam(b);
    if (!na || !nb) return false;
    if (na === nb || na.includes(nb) || nb.includes(na)) return true;
    const tokA = new Set(na.split(" ").filter((t) => t.length >= 3));
    const tokB = new Set(nb.split(" ").filter((t) => t.length >= 3));
    if (!tokA.size || !tokB.size) return false;
    let inter = 0;
    tokA.forEach((t) => { if (tokB.has(t)) inter++; });
    return inter >= 1 && inter / Math.min(tokA.size, tokB.size) >= 0.6;
  }

  function findFixtureForMatch(leagueKey, homeTeam, awayTeam, commenceTime) {
    const leagueId = state.teamMapping?.league_ids?.[leagueKey];
    const targetDate = (commenceTime || "").slice(0, 10);
    const fixtures = state.matchContext.fixtures || [];
    return fixtures.find((f) => {
      if (leagueId && f.league_id && f.league_id !== leagueId) return false;
      const dateOk = !targetDate || !f.date || f.date.slice(0, 10) === targetDate ||
        Math.abs(new Date(f.date) - new Date(commenceTime)) < 36 * 3600 * 1000;
      if (!dateOk) return false;
      return teamsMatch(f.home, homeTeam) && teamsMatch(f.away, awayTeam);
    }) || null;
  }

  /* ====== Calcul Value Bets Pinnacle (No-Vig Power) vs Bookmakers FR ====== */
  function removeVigPowerLocal(oddsList) {
    const raw = oddsList.map((o) => 1 / o);
    const s = raw.reduce((a, b) => a + b, 0);
    if (Math.abs(s - 1) < 1e-6) return raw;
    let lo = s > 1 ? 1.0 : 0.05;
    let hi = s > 1 ? 10.0 : 1.0;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      const val = raw.reduce((a, p) => a + Math.pow(p, mid), 0) - 1;
      if (val > 0) lo = mid; else hi = mid;
    }
    const k = (lo + hi) / 2;
    return raw.map((p) => Math.pow(p, k));
  }

  function computeValueBetsFromLeagues(leaguesMap, opts = {}) {
    const modelError = opts.modelError ?? 0.015;
    const kellyMult = opts.kellyMultiplier ?? 0.25;
    const maxStake = opts.maxStake ?? 0.05;
    const vbs = [];

    Object.entries(leaguesMap || {}).forEach(([leagueKey, entry]) => {
      const lgMeta = ODDS_LEAGUES.find((l) => l.key === leagueKey);
      const events = entry?.events || [];
      events.forEach((ev) => {
        const bms = ev.bookmakers || [];
        const pinnacle = bms.find((b) => b.key === "pinnacle");
        if (!pinnacle) return;

        const pinH2h = (pinnacle.markets || []).find((m) => m.key === "h2h");
        if (!pinH2h || !pinH2h.outcomes || pinH2h.outcomes.length < 2) return;

        const pinOdds = pinH2h.outcomes.map((o) => Number(o.price)).filter((x) => x > 1);
        if (pinOdds.length !== pinH2h.outcomes.length) return;
        const fairProbs = removeVigPowerLocal(pinOdds);
        const fairMap = {};
        const pinPriceMap = {};
        const vigPct = (pinOdds.reduce((s, o) => s + 1 / o, 0) - 1) * 100;
        pinH2h.outcomes.forEach((o, i) => {
          fairMap[o.name] = fairProbs[i];
          pinPriceMap[o.name] = Number(o.price);
        });

        // Meilleure cote parmi les bookmakers FR (hors Pinnacle)
        const frBooks = bms.filter((b) => b.key !== "pinnacle");
        pinH2h.outcomes.forEach((o) => {
          const outcomeName = o.name;
          const fairP = fairMap[outcomeName];
          if (!fairP || fairP <= 0 || fairP >= 1) return;
          let bestBook = null;
          let bestOdd = 0;
          frBooks.forEach((bm) => {
            const m = (bm.markets || []).find((x) => x.key === "h2h");
            const found = m?.outcomes?.find((x) => x.name === outcomeName);
            if (found && Number(found.price) > bestOdd) {
              bestOdd = Number(found.price);
              bestBook = bm.title || bm.key;
            }
          });
          if (!bestBook || bestOdd <= 1.01) return;

          const fairOdd = 1 / fairP;
          const edgeGross = fairP - 1 / bestOdd;
          const edgeNet = edgeGross - modelError;
          const evPct = (fairP * bestOdd - 1) * 100;
          const b = bestOdd - 1;
          const fullKelly = Math.max(0, (b * fairP - (1 - fairP)) / b);
          const kellyFrac = edgeNet > 0 && evPct > 0 ? Math.min(maxStake, fullKelly * kellyMult) : 0;

          const fixture = findFixtureForMatch(leagueKey, ev.home_team, ev.away_team, ev.commence_time);
          vbs.push({
            id: `${ev.id}_${outcomeName}`,
            eventId: ev.id,
            fixtureId: fixture ? fixture.id : null,
            leagueKey,
            leagueLabel: lgMeta ? lgMeta.label : leagueKey,
            isSoccer: lgMeta ? lgMeta.isSoccer : false,
            commenceTime: ev.commence_time,
            homeTeam: ev.home_team,
            awayTeam: ev.away_team,
            matchLabel: `${ev.home_team} vs ${ev.away_team}`,
            outcome: outcomeName,
            pinnacleOdd: pinPriceMap[outcomeName],
            pinnacleVigPct: +vigPct.toFixed(2),
            fairProb: fairP,
            fairOdd,
            bestBook,
            bestOdd,
            edgeGross,
            edgeNet,
            evPct,
            fullKelly,
            kellyFrac,
          });
        });
      });
    });

    vbs.sort((a, b) => b.evPct - a.evPct || b.edgeNet - a.edgeNet);
    return vbs;
  }

  /* ====== 1. Pré-filtre GRATUIT The Odds API (0 crédit) ====== */
  async function prefilterUpcomingEvents(hoursAhead = 72) {
    const now = Date.now();
    const cutoff = now + hoursAhead * 3600 * 1000;
    const counts = {};
    for (const lg of ODDS_LEAGUES) {
      try {
        const { url, headers } = buildOddsUrl(`/v4/sports/${lg.key}/events`, {});
        const resp = await fetch(url, { headers });
        if (!resp.ok) {
          counts[lg.key] = null;
          continue;
        }
        const arr = await resp.json();
        const inWindow = (arr || []).filter((e) => {
          const t = new Date(e.commence_time).getTime();
          return t >= now - 2 * 3600 * 1000 && t <= cutoff;
        });
        counts[lg.key] = inWindow.length;
      } catch {
        counts[lg.key] = null;
      }
    }
    state.prefilterEvents = counts;
    return counts;
  }

  /* ====== 2. Scan manuel The Odds API (/odds, 1 crédit par ligue/marché) ====== */
  async function scanSelectedLeagues(leagueKeys, markets = ["h2h"]) {
    const cd = checkCooldown();
    if (cd > 0) throw new Error(`Patiente ${cd}s avant de relancer un scan.`);
    if (!leagueKeys.length) throw new Error("Sélectionne au moins une ligue.");

    const s = getSettings();
    const marketStr = markets.length ? markets.join(",") : "h2h";
    const updatedLeagues = { ...(state.liveOdds.leagues || {}) };
    const errors = [];
    let successCount = 0;

    for (const lk of leagueKeys) {
      try {
        const { url, headers } = buildOddsUrl(`/v4/sports/${lk}/odds`, {
          bookmakers: s.bookmakers,
          markets: marketStr,
          oddsFormat: "decimal",
        });
        const resp = await fetch(url, { headers });
        recordOddsHeaders(resp);
        if (!resp.ok) {
          const txt = await resp.text().catch(() => resp.statusText);
          errors.push(`${lk}: HTTP ${resp.status} (${txt.slice(0, 80)})`);
          continue;
        }
        const events = await resp.json();
        updatedLeagues[lk] = { fetched_at: new Date().toISOString(), markets: marketStr, events };
        successCount++;
      } catch (err) {
        errors.push(`${lk}: ${err.message}`);
      }
    }

    startCooldown(30);

    // Anti-régression : si rien n'a réussi, NE JAMAIS écraser le dernier cache valide
    if (successCount === 0) {
      throw new Error(errors.join(" | ") || "Échec du scan (dernier snapshot conservé).");
    }

    state.liveOdds = {
      updated_at: new Date().toISOString(),
      source: s.workerProxyUrl ? "the_odds_api_proxy" : "the_odds_api_direct",
      leagues: updatedLeagues,
      value_bets: computeValueBetsFromLeagues(updatedLeagues),
    };
    safeWriteLS(KEYS.liveOdds, state.liveOdds);
    return { successCount, errors, totalValueBets: state.liveOdds.value_bets.length };
  }

  /* ====== 3. Snapshot CLV groupé par ligue (1 req / ligue concernée) ====== */
  async function snapshotCLVForOpenBets(openBets) {
    const cd = checkCooldown();
    if (cd > 0) throw new Error(`Patiente ${cd}s avant de relancer.`);
    const leaguesNeeded = [...new Set(openBets.map((b) => b.leagueKey).filter(Boolean))];
    if (!leaguesNeeded.length) {
      throw new Error("Aucun pari ouvert avec une ligue The Odds API associée.");
    }
    const res = await scanSelectedLeagues(leaguesNeeded, ["h2h"]);
    const updatedMap = {};
    (state.liveOdds.value_bets || []).forEach((vb) => {
      updatedMap[`${vb.eventId}_${vb.outcome}`] = vb.fairOdd;
    });
    return { ...res, closingFairById: updatedMap, leaguesScanned: leaguesNeeded };
  }

  /* ====== 4. API-Football : Calendrier du jour (1 req, cache 24h) ====== */
  async function syncDailyFixtures(dateStr = utcToday()) {
    const { url, headers } = buildFootballUrl("/fixtures", { date: dateStr });
    const resp = await fetch(url, { headers });
    recordFootballHeaders(resp);
    if (!resp.ok) {
      throw new Error(`API-Football HTTP ${resp.status}. Dernier calendrier conservé.`);
    }
    const payload = await resp.json();
    const rawList = payload.response || [];
    if (payload.errors && Object.keys(payload.errors).length > 0 && !rawList.length) {
      const msg = Object.values(payload.errors).join(" · ");
      throw new Error(`API-Football: ${msg}`);
    }
    const filtered = rawList
      .filter((f) => FR_LEAGUE_IDS.has(f.league?.id))
      .map((f) => ({
        id: f.fixture?.id,
        date: f.fixture?.date,
        status: f.fixture?.status?.short,
        league_id: f.league?.id,
        league_name: f.league?.name,
        home: f.teams?.home?.name,
        away: f.teams?.away?.name,
      }));

    state.matchContext = {
      ...state.matchContext,
      updated_at: new Date().toISOString(),
      fixtures_date: dateStr,
      fixtures: filtered,
    };
    safeWriteLS(KEYS.matchCtx, state.matchContext);
    // Recalcule les fixture_id liés aux value bets
    state.liveOdds.value_bets = computeValueBetsFromLeagues(state.liveOdds.leagues || {});
    safeWriteLS(KEYS.liveOdds, state.liveOdds);
    return { totalApi: rawList.length, matchedLeagues: filtered.length, dateStr };
  }

  /* ====== 5. API-Football : Blessures & Suspensions (1 req / Value Bet) ====== */
  async function fetchFixtureInjuries(fixtureId) {
    const { url, headers } = buildFootballUrl("/injuries", { fixture: fixtureId });
    const resp = await fetch(url, { headers });
    recordFootballHeaders(resp);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const payload = await resp.json();
    const items = (payload.response || []).map((x) => ({
      team: x.team?.name || "",
      player: x.player?.name || "Joueur",
      type: x.player?.type || "Indisponible",
      reason: x.player?.reason || "",
    }));
    const warning = payload.errors && Object.keys(payload.errors).length
      ? Object.values(payload.errors).join(" · ")
      : (!items.length ? "Aucune blessure signalée (ou non couverte par le plan gratuit)." : null);

    state.matchContext.injuries[String(fixtureId)] = {
      fetched_at: new Date().toISOString(),
      items,
      warning,
    };
    state.matchContext.updated_at = new Date().toISOString();
    safeWriteLS(KEYS.matchCtx, state.matchContext);
    return state.matchContext.injuries[String(fixtureId)];
  }

  /* ====== 6. API-Football : Compositions officielles (verrou H-60 min) ====== */
  function lineupMinutesUntilUnlock(commenceTime) {
    if (!commenceTime) return 9999;
    const diffMin = (new Date(commenceTime).getTime() - Date.now()) / 60000;
    return Math.max(0, Math.ceil(diffMin - 65));
  }

  async function fetchFixtureLineups(fixtureId, commenceTime) {
    const lockMin = lineupMinutesUntilUnlock(commenceTime);
    if (lockMin > 0) {
      throw new Error(`Verrou H-60 actif : déblocage dans ${lockMin} min.`);
    }
    const { url, headers } = buildFootballUrl("/fixtures/lineups", { fixture: fixtureId });
    const resp = await fetch(url, { headers });
    recordFootballHeaders(resp);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const payload = await resp.json();
    const teams = (payload.response || []).map((t) => ({
      team: t.team?.name || "",
      formation: t.formation || "",
      coach: t.coach?.name || "",
      startXI: (t.startXI || []).map((p) => p.player?.name || "").filter(Boolean),
    }));
    const warning = payload.errors && Object.keys(payload.errors).length
      ? Object.values(payload.errors).join(" · ")
      : (!teams.length ? "Compositions non publiées pour l'instant." : null);

    state.matchContext.lineups[String(fixtureId)] = {
      fetched_at: new Date().toISOString(),
      teams,
      warning,
    };
    state.matchContext.updated_at = new Date().toISOString();
    safeWriteLS(KEYS.matchCtx, state.matchContext);
    return state.matchContext.lineups[String(fixtureId)];
  }

  /* ====== Export snapshot JSON pour commit manuel dans docs/data/ ====== */
  function exportSnapshots() {
    const bundle = {
      exported_at: new Date().toISOString(),
      live_odds: state.liveOdds,
      match_context: state.matchContext,
      quota_meta: state.quota,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `destiny-snapshot-${utcToday()}.json`;
    a.click();
  }

  return {
    ODDS_LEAGUES,
    DEFAULT_BOOKMAKERS,
    state,
    getSettings,
    saveSettings,
    clearKeys,
    getPinned,
    togglePinned,
    getEvidenceNote,
    setEvidenceNote,
    loadLocalCache,
    getPacingPerDay,
    remainingDaysInMonth,
    checkCooldown,
    leagueAgeMinutes,
    prefilterUpcomingEvents,
    scanSelectedLeagues,
    snapshotCLVForOpenBets,
    syncDailyFixtures,
    fetchFixtureInjuries,
    fetchFixtureLineups,
    lineupMinutesUntilUnlock,
    exportSnapshots,
  };
})();
