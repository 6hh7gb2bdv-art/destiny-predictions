/* Destiny Sports — Interface décision rapide (4 onglets natifs iOS, zéro appel API auto) */

const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "destiny_sports_bets_v1";

/* ================= DICTIONNAIRE COMPLET POUR LES "?" (31 TERMES) ================= */
const GLOSSARY = {
  marge: {
    title: "Marge du site (Vig)",
    body: "C'est la commission cachée prise par le site de paris sur chaque match. Pour cela, il propose des cotes légèrement plus basses que les vraies probabilités.",
    example: "Exemple : si une pièce a 50% de chances de tomber sur Pile et Face, la vraie cote est 2,00 / 2,00. Un site qui affiche 1,90 / 1,90 garde environ 5,3% de marge."
  },
  mouvement: {
    title: "Évolution de la cote",
    body: "La flèche montre comment la cote a bougé entre son ouverture et maintenant. Une cote qui baisse signifie que beaucoup d'argent arrive dessus.",
    example: "Exemple : « ↘ 2,40 » à côté de 2,15 veut dire que la cote a fortement baissé (signe fréquent d'une info importante ou de parieurs sérieux)."
  },
  cote_decimale: {
    title: "Cote décimale (format européen)",
    body: "C'est la cote classique utilisée en France. Elle indique combien tu récupères au total (mise comprise) pour 1 € misé si le pari gagne.",
    example: "Exemple : 10 € misés sur une cote à 2,10 te rapportent 21,00 € au total, soit 11,00 € de bénéfice net."
  },
  cote_americaine: {
    title: "Cote américaine (+150 / -110)",
    body: "C'est le format utilisé aux États-Unis. L'application la convertit automatiquement en cote décimale française.",
    example: "Exemple : +150 = 2,50 en décimal (tu gagnes 150 € pour 100 € misés). -200 = 1,50 (il faut miser 200 € pour gagner 100 €)."
  },
  proba_estimee: {
    title: "Mes chances estimées (%)",
    body: "C'est ton estimation réaliste du nombre de fois que ce pari passerait si on rejouait exactement le même match 100 fois.",
    example: "Exemple : 54% veut dire que tu estimes que l'équipe gagne 54 fois sur 100 (soit un peu plus d'une fois sur deux)."
  },
  erreur_modele: {
    title: "Marge d'erreur (±)",
    body: "Personne ne connaît la probabilité exacte d'un match. Ce seuil de sécurité t'évite de parier quand l'écart est trop petit et peut n'être que du hasard.",
    example: "Exemple : si tu règles 2%, le pari est bloqué tant que ton avantage ne dépasse pas 2 points de pourcentage."
  },
  capital: {
    title: "Capital total (Bankroll)",
    body: "C'est la somme totale que tu acceptes de réserver uniquement aux paris sportifs (argent dont tu n'as pas besoin pour vivre).",
    example: "Exemple : avec un capital de 1 000 €, une mise de 2% représente exactement 20 €."
  },
  kelly: {
    title: "Formule de mise prudente (Kelly)",
    body: "Une formule mathématique qui adapte ta mise à la taille de ton avantage. Plus ton avantage est grand, plus elle mise — mais la version « pleine » varie trop violemment.",
    example: "Exemple : on conseille le Quart de Kelly (0,25×). Tu obtiens une croissance solide tout en évitant les grosses pertes brutales."
  },
  unite: {
    title: "Unité (u)",
    body: "Une unité permet de suivre tes gains facilement sans parler en euros. En général, 1 unité = 1% de ton capital.",
    example: "Exemple : si ton capital est de 1 000 €, alors 1 u = 10 €. Si tu fais +15 u dans le mois, tu as gagné +150 € (+15%)."
  },
  ev: {
    title: "Gain moyen attendu (EV)",
    body: "C'est le pourcentage moyen que tu peux espérer gagner (ou perdre) sur ce pari si tu le répétais un grand nombre de fois à cette même cote.",
    example: "Exemple : une EV de +8% signifie qu'en moyenne, sur 100 € misés à ce type de cote, tu gagnes 8 € sur le long terme."
  },
  edge: {
    title: "Avantage réel (Edge)",
    body: "C'est la différence entre tes chances estimées et les chances impliquées par la cote du site. S'il est positif et plus grand que ta marge d'erreur, le pari est intéressant.",
    example: "Exemple : une cote de 2,00 correspond à 50%. Si tu estimes les chances à 56%, ton avantage (Edge) est de +6%."
  },
  cote_juste: {
    title: "Cote juste (sans marge)",
    body: "C'est la cote « honnête » calculée sans commission, simplement en faisant 1 ÷ probabilité.",
    example: "Exemple : si une équipe a 50% de chances de gagner, sa cote juste est 2,00. Si le site propose 2,15, c'est une bonne affaire !"
  },
  clv: {
    title: "Écart avec la cote de clôture (CLV)",
    body: "Compare la cote que tu as prise avec la dernière cote juste avant le coup d'envoi. C'est le meilleur signe qu'un parieur bat vraiment les sites sur la durée.",
    example: "Exemple : tu paries à 2,10 et la cote descend à 1,95 avant le match → tu as battu la clôture de +7,7% !"
  },
  courbe_kelly: {
    title: "Courbe de risque (Kelly)",
    body: "Elle montre à quelle vitesse ton capital grandit selon la taille de ta mise. Le sommet est « Kelly plein ». Si tu mises plus du double, tu finis par perdre de l'argent même avec de bons pronostics.",
    example: "Exemple : rester autour du point vert (Quart de Kelly) offre un excellent équilibre entre gains et tranquillité d'esprit."
  },
  xg: {
    title: "Buts attendus (xG / λ)",
    body: "Nombre moyen de buts que tu estimes qu'une équipe va marquer sur ce match, selon son attaque et la défense adverse.",
    example: "Exemple : dans un match de Ligue 1 équilibré, les équipes tournent souvent autour de 1,45 but à domicile et 1,15 à l'extérieur."
  },
  dixon_coles: {
    title: "Correction petits scores (Dixon-Coles)",
    body: "En football, les scores faibles (0-0, 1-0, 0-1, 1-1) arrivent légèrement plus souvent que prévu par un calcul simple. Ce réglage affine ces résultats.",
    example: "Exemple : laisser -0,05 donne des prévisions plus fidèles aux vrais matchs de championnat."
  },
  plus_moins: {
    title: "Plus / Moins de 2,5 buts",
    body: "« Plus de 2,5 buts » gagne s'il y a au moins 3 buts dans le match (ex : 2-1, 3-0). « Moins de 2,5 » gagne s'il y a 0, 1 ou 2 buts (ex : 0-0, 1-0, 1-1, 2-0).",
    example: "Exemple : le demi-but (.5) évite tout match nul possible sur ce pari."
  },
  btts: {
    title: "Les 2 équipes marquent (BTTS)",
    body: "Ce pari gagne uniquement si les deux équipes marquent au moins 1 but chacune pendant le temps réglementaire.",
    example: "Exemple : 1-1 ou 3-1 = Gagné. 2-0 ou 0-0 = Perdu."
  },
  dnb: {
    title: "Remboursé si match nul (DNB)",
    body: "Si ton équipe gagne, tu gagnes ton pari. S'il y a match nul, ta mise t'est simplement remboursée en intégralité.",
    example: "Exemple : très utile pour sécuriser un pari sur une équipe légèrement favorite."
  },
  monte_carlo: {
    title: "Simulation virtuelle (Monte Carlo)",
    body: "Au lieu de deviner un seul score, l'ordinateur rejoue le match des milliers de fois avec des aléas réalistes pour voir toutes les issues possibles.",
    example: "Exemple : si ton pari passe dans 6 200 matchs simulés sur 10 000, ta probabilité est d'environ 62%."
  },
  ecart_type: {
    title: "Variation habituelle (Écart-type)",
    body: "Mesure à quel point un score ou un joueur est régulier. Plus ce chiffre est grand, plus les résultats varient fortement d'un match à l'autre.",
    example: "Exemple : en NFL, une équipe marque souvent avec une variation autour de 10 points ; en football, les scores varient beaucoup moins."
  },
  handicap: {
    title: "Handicap (Spread)",
    body: "Donne une avance ou un retard virtuel à une équipe avant le match. Un handicap de -2,5 signifie qu'elle doit gagner par au moins 3 points d'écart.",
    example: "Exemple : si tu joues Lions -2,5 et qu'ils gagnent 27-24 (+3), le pari est gagné. S'ils gagnent 27-25 (+2), il est perdu."
  },
  pari_joueur: {
    title: "Pari sur un joueur (Prop)",
    body: "Pari individuel sur la performance d'un joueur précis : nombre de points, rebonds, passes, tirs cadrés, yards gagnés ou buts.",
    example: "Exemple : « Plus de 24,5 points » gagne si le joueur marque 25 points ou plus."
  },
  methode_puissance: {
    title: "Méthode Puissance (Sans marge)",
    body: "Une façon plus précise d'enlever la commission du site que la simple division. Les sites prennent en général plus de marge sur les gros outsiders (grosses cotes).",
    example: "Exemple : sur un 1-N-2, la méthode Puissance réduit un peu plus les chances estimées de l'outsider pour se rapprocher de la réalité."
  },
  combine: {
    title: "Pari combiné",
    body: "Plusieurs paris réunis sur un seul ticket : les cotes se multiplient, mais un seul mauvais résultat fait tout perdre. Attention : les marges des sites se multiplient aussi !",
    example: "Exemple : combiner deux paris à 2,00 avec 5% de marge chacun fait presque doubler la commission cachée du site."
  },
  yield: {
    title: "Rentabilité (Yield / ROI)",
    body: "C'est ton bénéfice net divisé par tout l'argent que tu as misé. C'est la vraie mesure de ta performance en paris sportifs.",
    example: "Exemple : si tu as misé 1 000 € au total et que tu as +60 € de bénéfice, ton Yield est de +6% (un très bon score)."
  },
  brier: {
    title: "Précision des pronostics (Brier)",
    body: "Note de 0 à 1 qui mesure l'honnêteté de tes pourcentages. Plus le chiffre est proche de 0, meilleur tu es. Dire toujours 50% donne un score de 0,250.",
    example: "Exemple : si tu descends régulièrement sous 0,210 sur beaucoup de matchs, tes estimations sont très solides."
  },
  drawdown: {
    title: "Pire chute (Drawdown 1/20)",
    body: "Même un très bon parieur subit des séries de défaites. Ce chiffre indique la baisse maximale à laquelle tu dois t'attendre environ 1 fois sur 20.",
    example: "Exemple : un Drawdown de 30% veut dire que ton capital de 1 000 € peut temporairement tomber vers 700 € avant de remonter."
  },
  bayesien: {
    title: "Ajustement selon les infos (Bayésien)",
    body: "Méthode logique pour partir d'un chiffre de base, puis faire monter ou descendre la probabilité à chaque vraie nouvelle concrète.",
    example: "Exemple : si tu vois que le meilleur buteur est forfait, tu ajoutes cette info au lieu de deviner un nouveau pourcentage au hasard."
  },
  beta: {
    title: "Correction des petites séries (Beta)",
    body: "Évite de se laisser tromper par un petit nombre de paris. 7 victoires sur 10 peuvent juste être de la chance.",
    example: "Exemple : l'outil ajoute 2 victoires et 2 défaites fictives pour prudence → 7/10 (70%) devient 9/14 (64,3%), plus réaliste."
  },
  mcp: {
    title: "Serveur IA (MCP)",
    body: "Un connecteur qui permet à ton assistant IA (Claude, Cursor…) d'appeler directement les vrais outils de calcul et les vraies cotes au lieu d'inventer des réponses.",
    example: "Exemple : tu pourras lui demander « Analyse PSG-OM et calcule ma mise idéale » et il utilisera ce moteur automatiquement."
  },
  commission: {
    title: "Commission du site (%)",
    body: "Frais prélevés sur le gain ou le contrat (0% sur un bookmaker classique comme Unibet, mais 2% à 5% sur une bourse de paris ou un marché de prédiction).",
    example: "Exemple : si tu paies 2% de commission, ton avantage réel baisse d'autant."
  },
  rendement_annuel: {
    title: "Rendement annualisé",
    body: "Ton argent bloqué pendant 6 mois rapporte moins vite que le même gain en 1 jour. Cet indicateur permet de comparer un pari court terme et un pari long terme.",
    example: "Exemple : gagner +3% en 30 jours équivaut à ~46%/an, mais +3% en 300 jours n'est que ~3,9%/an !"
  },
  plafond_theme: {
    title: "Plafond par match / thème",
    body: "5 paris sur le même match (ex : PSG gagne + Mbappé marque + Over 2,5) ne sont pas indépendants : c'est presque le même pari ! Ce plafond évite de tout perdre d'un coup.",
    example: "Exemple : si tu as déjà misé 10% sur un événement et que le plafond est à 15%, il ne reste que 5% autorisés."
  },
  niveaux_preuve: {
    title: "Les 4 niveaux de preuve",
    body: "Un bon taux de réussite ne prouve rien si tu joues des cotes à 1,05. Monte en mise seulement quand tu franchis les niveaux : Réussite < Bénéfice < Avantage prouvé (t > 3) < Battre la clôture (CLV).",
    example: "Exemple : 19 victoires sur 20 à cote 1,05 donnent 95% de réussite mais 0 € de bénéfice !"
  },
  bonferroni: {
    title: "Correction des idées testées (Bonferroni)",
    body: "Si tu testes 100 stratégies au hasard, une finira par paraître géniale juste par chance. Plus tu testes d'idées, plus le seuil de preuve doit être élevé.",
    example: "Exemple : 1 idée testée demande t > 2,0. 100 idées testées demandent t > 3,5 !"
  },
  t_stat: {
    title: "Score t (Test du hasard)",
    body: "Mesure si tes résultats s'expliquent par la chance ou par un vrai talent. Au-dessus de 2,0, ça commence à devenir sérieux ; au-dessus de 3,0, c'est très solide.",
    example: "Exemple : un score t de 0,5 sur 20 paris veut dire que c'est très probablement du hasard."
  },
  sample_size: {
    title: "Nombre de paris nécessaires",
    body: "Plus ton avantage par pari est petit, plus il faut de paris pour prouver que tu n'as pas juste eu de la chance.",
    example: "Exemple : avec 10% d'avantage, ~110 paris suffisent. Avec 2% d'avantage, il en faut près de 2 750 !"
  },
  log_loss: {
    title: "Log Loss (Pénalité des grosses erreurs)",
    body: "Comme le score de Brier, mais punit très durement quand tu es sûr à 99% et que tu te trompes. Plus c'est bas, mieux c'est.",
    example: "Exemple : dire toujours 50% donne 0,693."
  },
  calibration: {
    title: "Diagramme de calibration",
    body: "Compare ce que tu as annoncé avec ce qui est vraiment arrivé. Si tes points suivent la diagonale, tes pourcentages sont honnêtes.",
    example: "Exemple : si à chaque fois que tu dis 80% le pari ne gagne que 60% du temps, tu es trop confiant."
  },
  longshot: {
    title: "Biais Favoris vs Outsiders",
    body: "Historiquement, les très grosses cotes (outsiders) sont souvent surévaluées par le public et les favoris légèrement sous-évalués. Vérifie ici tes propres tranches de cotes.",
    example: "Exemple : une valeur négative sur les grosses cotes indique qu'elles te coûtent de l'argent sur la durée."
  }
};

/* ================= UTILITAIRES ================= */
function showToast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2500);
}
function fmtPct(v, d = 1) { return (v === null || v === undefined || Number.isNaN(v)) ? "—" : `${(v * 100).toFixed(d).replace(".", ",")}%`; }
function fmtSigned(v, d = 2, s = "%") { return (v === null || v === undefined || Number.isNaN(v)) ? "—" : `${v >= 0 ? "+" : ""}${v.toFixed(d).replace(".", ",")}${s}`; }
function fmtDec(v, d = 2) { return (v === null || v === undefined || Number.isNaN(v)) ? "—" : v.toFixed(d).replace(".", ","); }

function amToDec(val) {
  if (val === null || val === undefined || val === "") return null;
  const s = String(val).trim().toUpperCase();
  if (s === "EVEN") return 2.0;
  const n = parseFloat(s.replace("+", ""));
  if (Number.isNaN(n) || n === 0) return null;
  return n > 0 ? +(1 + n / 100).toFixed(3) : +(1 + 100 / Math.abs(n)).toFixed(3);
}
function decToAm(d) {
  if (!d || d <= 1) return 0;
  return d >= 2 ? Math.round((d - 1) * 100) : Math.round(-100 / (d - 1));
}
function translateStatus(raw) {
  if (!raw) return "À venir";
  const s = String(raw).toLowerCase();
  if (s.includes("final") || s.includes("ft")) return "Terminé";
  if (s.includes("half") || s === "ht") return "Mi-temps";
  if (s.includes("scheduled") || s.includes("pre")) return "À venir";
  if (s.includes("postponed")) return "Reporté";
  if (s.includes("in progress") || s.includes("'") || s.includes("qtr")) return "En cours";
  return raw;
}
function setupCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.parentElement.getBoundingClientRect();
  const w = Math.max(220, rect.width);
  const h = Math.max(180, rect.height);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}

/* ================= NAVIGATION 4 ONGLETS + HISTORIQUE RETOUR ================= */
const tabHistory = [];
let activeTab = "opps";

function updateHeaderBack() {
  const showBack = tabHistory.length > 0;
  $("btn-mobile-back").classList.toggle("visible", showBack);
  $("mobile-brand-mark").style.display = showBack ? "none" : "grid";
}

function switchTab(name, { pushHistory = false, openToolId = null } = {}) {
  if (pushHistory && name !== activeTab) tabHistory.push(activeTab);
  activeTab = name;
  updateHeaderBack();

  document.querySelectorAll("[data-tab]").forEach((b) => {
    const isAct = b.dataset.tab === name;
    b.classList.toggle("active", isAct);
    if (isAct && b.dataset.title) $("mobile-page-title").textContent = b.dataset.title;
  });
  document.querySelectorAll(".tab-view").forEach((v) => v.classList.toggle("active", v.id === `tab-${name}`));
  window.scrollTo({ top: 0, behavior: "smooth" });

  if (openToolId && $(openToolId)) {
    $(openToolId).open = true;
    setTimeout(() => $(openToolId).scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }
  if (name === "opps") { renderQuotaAndSummary(); renderOppsFeed(); }
  if (name === "journal") renderJournal();
  if (name === "tools") { updateValueBet(); updatePoisson(); updateGameSim(); updatePropSim(); updateNoVig(); updateParlay(); updateBayes(); updateBeta(); }
  if (name === "audit") { renderAuditStats(); loadRealBacktestReport(); }
}

document.querySelectorAll("[data-tab]").forEach((btn) => {
  btn.addEventListener("click", () => {
    tabHistory.length = 0;
    switchTab(btn.dataset.tab);
  });
});
$("btn-mobile-back").addEventListener("click", () => {
  if (!tabHistory.length) return;
  switchTab(tabHistory.pop(), { pushHistory: false });
});

/* ================= MODALES (API / AIDE "?" / INFOS MATCH) ================= */
function openSettings() {
  const s = window.DestinyApi.getSettings();
  $("set-odds-key").value = s.oddsApiKey;
  $("set-fb-key").value = s.apiFootballKey;
  $("set-proxy-url").value = s.workerProxyUrl;
  $("set-admin-token").value = s.adminToken;
  $("set-bookmakers").value = s.bookmakers;
  $("settings-modal-backdrop").classList.add("open");
}
function closeSettings() { $("settings-modal-backdrop").classList.remove("open"); }
$("btn-open-settings").addEventListener("click", openSettings);
$("btn-mobile-settings").addEventListener("click", openSettings);
$("settings-modal-close").addEventListener("click", closeSettings);
$("settings-modal-backdrop").addEventListener("click", (e) => { if (e.target === $("settings-modal-backdrop")) closeSettings(); });

$("btn-save-settings").addEventListener("click", () => {
  window.DestinyApi.saveSettings({
    oddsApiKey: $("set-odds-key").value,
    apiFootballKey: $("set-fb-key").value,
    workerProxyUrl: $("set-proxy-url").value,
    adminToken: $("set-admin-token").value,
    bookmakers: $("set-bookmakers").value,
  });
  closeSettings();
  renderQuotaAndSummary();
  showToast("Réglages API enregistrés.");
});
$("btn-clear-keys").addEventListener("click", () => {
  if (confirm("Effacer toutes les clés API stockées localement ?")) {
    window.DestinyApi.clearKeys();
    openSettings();
    showToast("Clés locales supprimées.");
  }
});

function closeHelp() { $("help-modal-backdrop").classList.remove("open"); }
$("help-modal-close").addEventListener("click", closeHelp);
$("help-modal-backdrop").addEventListener("click", (e) => { if (e.target === $("help-modal-backdrop")) closeHelp(); });
document.addEventListener("click", (e) => {
  const btn = e.target.closest(".help-btn");
  if (!btn) return;
  const g = GLOSSARY[btn.dataset.term];
  if (!g) return;
  e.preventDefault(); e.stopPropagation();
  $("help-modal-title").textContent = g.title;
  $("help-modal-body").textContent = g.body;
  $("help-modal-example").textContent = g.example;
  $("help-modal-backdrop").classList.add("open");
});

function closeMatchModal() { $("match-modal-backdrop").classList.remove("open"); }
$("match-modal-close").addEventListener("click", closeMatchModal);
$("match-modal-backdrop").addEventListener("click", (e) => { if (e.target === $("match-modal-backdrop")) closeMatchModal(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeSettings(); closeHelp(); closeMatchModal(); } });

/* ================= GESTION QUOTAS, PACING & SCAN ================= */
const selectedOddsLeagues = new Set(["soccer_france_ligue_one", "soccer_epl"]);
let oppFilter = "value";
let cooldownTimer = null;

function getSelectedMarkets() {
  const m = ["h2h"];
  if ($("mkt-totals")?.checked) m.push("totals");
  if ($("mkt-spreads")?.checked) m.push("spreads");
  return m;
}

function updateScanCostPreview() {
  const btn = $("btn-run-odds-scan");
  if (!btn) return;
  const cost = selectedOddsLeagues.size * getSelectedMarkets().length;
  const incFoot = Boolean($("chk-include-foot")?.checked);
  const today = new Date().toISOString().slice(0, 10);
  const footAlready = window.DestinyApi.state.matchContext.fixtures_date === today;
  const footTag = $("foot-opt-tag");
  if (footTag) {
    footTag.textContent = footAlready ? "En cache (0 req)" : "+1 req";
    footTag.className = `chk-tag ${footAlready ? "ok" : ""}`;
  }
  const footExtra = incFoot && !footAlready ? " + 1 Foot" : "";
  const cd = window.DestinyApi.checkCooldown();
  if (cd > 0) {
    btn.disabled = true;
    btn.textContent = `Pause anti-double-clic (${cd}s)…`;
  } else {
    btn.disabled = cost === 0 && !(incFoot && !footAlready);
    btn.textContent = `Scanner les cotes (${cost} crédit${cost > 1 ? "s" : ""}${footExtra})`;
  }
}

function renderQuotaAndSummary() {
  const api = window.DestinyApi;
  const qo = api.state.quota.odds_api;
  const qf = api.state.quota.api_football;
  const pacing = api.getPacingPerDay();
  const remO = qo.remaining;
  const remF = qf.remaining !== null ? qf.remaining : Math.max(0, (qf.limit || 100) - (qf.used_today || 0));

  const sumLine = $("scanner-summary-line");
  sumLine.textContent = `${selectedOddsLeagues.size} ligue${selectedOddsLeagues.size > 1 ? "s" : ""} · Odds ${remO ?? "—"}/${qo.limit || 500} · Foot ${remF}/${qf.limit || 100}`;
  sumLine.classList.toggle("danger", (remO !== null && remO < 20) || remF < 10);

  $("quota-odds-val").textContent = `${remO ?? "—"} / ${qo.limit || 500}`;
  $("quota-odds-bar").style.width = `${remO !== null ? Math.min(100, (remO / (qo.limit || 500)) * 100) : 100}%`;
  $("quota-odds-pacing").textContent = pacing !== null ? `${fmtDec(pacing, 1)}/j` : `${api.remainingDaysInMonth()} j`;
  $("quota-odds-updated").textContent = qo.last_updated ? new Date(qo.last_updated).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "Cache local";
  $("quota-odds-pill").classList.toggle("danger", remO !== null && remO < 20);

  $("quota-fb-val").textContent = `${remF} / ${qf.limit || 100}`;
  $("quota-fb-bar").style.width = `${Math.min(100, (remF / (qf.limit || 100)) * 100)}%`;
  $("quota-fb-cache").textContent = api.state.matchContext.fixtures_date || "Non sync.";
  $("quota-fb-updated").textContent = qf.last_updated ? new Date(qf.last_updated).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "Cache local";
  $("quota-fb-pill").classList.toggle("danger", remF < 10);

  const alerts = [];
  if (remO !== null && remO < 20) alerts.push(`Quota Odds API bas (${remO} restants)`);
  if (remF < 10) alerts.push(`Quota API-Football bas (${remF} restants)`);
  const banner = $("quota-alert-banner");
  banner.style.display = alerts.length ? "block" : "none";
  banner.textContent = alerts.join(" · ");
  updateScanCostPreview();
}

function renderLeagueCheckboxes() {
  const wrap = $("odds-league-checks");
  const api = window.DestinyApi;
  wrap.innerHTML = "";
  api.ODDS_LEAGUES.forEach((lg) => {
    const age = api.leagueAgeMinutes(lg.key);
    const isFresh = age !== null && age < 10;
    const pre = api.state.prefilterEvents[lg.key];
    if (isFresh || pre === 0) selectedOddsLeagues.delete(lg.key);
    const tag = isFresh ? `<span class="chk-tag ok">Frais (${Math.max(1, Math.floor(age))}m)</span>`
      : pre === 0 ? `<span class="chk-tag">0 match</span>`
      : typeof pre === "number" ? `<span class="chk-tag ok">${pre} m.</span>` : "";

    const lab = document.createElement("label");
    lab.className = "chk-pill";
    lab.innerHTML = `<span class="chk-pill-left"><input type="checkbox" ${selectedOddsLeagues.has(lg.key) ? "checked" : ""} /><span>${lg.label}</span></span>${tag}`;
    lab.querySelector("input").addEventListener("change", (e) => {
      if (e.target.checked) selectedOddsLeagues.add(lg.key); else selectedOddsLeagues.delete(lg.key);
      renderQuotaAndSummary();
    });
    wrap.appendChild(lab);
  });
  renderQuotaAndSummary();
}

function startCooldownUI() {
  if (cooldownTimer) clearInterval(cooldownTimer);
  cooldownTimer = setInterval(() => {
    updateScanCostPreview();
    if (window.DestinyApi.checkCooldown() <= 0) { clearInterval(cooldownTimer); cooldownTimer = null; }
  }, 1000);
}

["mkt-totals", "mkt-spreads", "chk-include-foot"].forEach((id) => {
  if ($(id)) $(id).addEventListener("change", updateScanCostPreview);
});

$("btn-prefilter-events").addEventListener("click", async () => {
  $("scan-status-msg").textContent = "Pré-filtre gratuit en cours (0 crédit)…";
  try {
    await window.DestinyApi.prefilterUpcomingEvents(72);
    renderLeagueCheckboxes();
    $("scan-status-msg").textContent = "Pré-filtre 72h terminé (0 crédit).";
    showToast("Ligues vides décochées (0 crédit).");
  } catch (e) { $("scan-status-msg").textContent = e.message; }
});

$("btn-run-odds-scan").addEventListener("click", async () => {
  const leagues = [...selectedOddsLeagues];
  const markets = getSelectedMarkets();
  const cost = leagues.length * markets.length;
  const incFoot = Boolean($("chk-include-foot")?.checked);
  const today = new Date().toISOString().slice(0, 10);
  const needFoot = incFoot && window.DestinyApi.state.matchContext.fixtures_date !== today;

  if (!leagues.length && !needFoot) {
    $("scanner-panel").open = true;
    showToast("Sélectionne au moins une ligue ou API-Football.");
    return;
  }

  const parts = [];
  if (leagues.length) parts.push(`${cost} crédit(s) Odds API (${leagues.length} ligue(s) × ${markets.join(", ")})`);
  if (needFoot) parts.push(`1 req API-Football (calendrier du ${today})`);
  if (!confirm(`Confirmer le scan manuel ?\nCoût exact : ${parts.join(" + ")}.`)) return;

  $("scan-status-msg").textContent = "Scan en cours…";
  const msgs = [];
  try {
    if (needFoot) {
      const fRes = await window.DestinyApi.syncDailyFixtures(today);
      msgs.push(`Foot : ${fRes.matchedLeagues} matchs`);
    }
    if (leagues.length) {
      const res = await window.DestinyApi.scanSelectedLeagues(leagues, markets);
      msgs.push(`Odds : ${res.successCount} ligue(s), ${res.totalValueBets} opportunités`);
    }
    renderLeagueCheckboxes();
    renderOppsFeed();
    renderProbsFeed();
    startCooldownUI();
    $("scan-status-msg").textContent = `OK — ${msgs.join(" · ")}`;
    showToast(msgs.join(" · "));
  } catch (e) {
    startCooldownUI();
    $("scan-status-msg").textContent = `Erreur (cache conservé) : ${e.message}`;
    showToast("Erreur API — cache conservé.");
  }
});

async function triggerGroupedCLV() {
  const openBets = loadBets().filter((b) => b.status === "pending" && b.leagueKey);
  if (!openBets.length) { showToast("Aucun pari ouvert lié à une ligue Odds API."); return; }
  const lgs = [...new Set(openBets.map((b) => b.leagueKey))];
  if (!confirm(`Snapshot CLV groupé sur ${lgs.length} ligue(s) (Coût : ${lgs.length} crédit(s)) ?`)) return;
  try {
    const res = await window.DestinyApi.snapshotCLVForOpenBets(openBets);
    const bets = loadBets();
    let updated = 0;
    bets.forEach((b) => {
      if (b.status === "pending" && b.oddsKey && res.closingFairById[b.oddsKey]) {
        b.closeOdd = res.closingFairById[b.oddsKey]; updated++;
      }
    });
    saveBets(bets);
    renderQuotaAndSummary();
    renderJournal();
    startCooldownUI();
    showToast(`CLV mise à jour sur ${updated} pari(s) !`);
  } catch (e) { showToast(e.message); }
}

$("btn-snapshot-clv").addEventListener("click", triggerGroupedCLV);
$("btn-journal-clv").addEventListener("click", triggerGroupedCLV);

$("btn-sync-fixtures").addEventListener("click", async () => {
  const today = new Date().toISOString().slice(0, 10);
  const already = window.DestinyApi.state.matchContext.fixtures_date === today;
  if (!confirm(already ? `Calendrier du ${today} déjà en cache. Forcer (1 req) ?` : `Synchroniser le calendrier API-Football du ${today} (1 req) ?`)) return;
  try {
    const res = await window.DestinyApi.syncDailyFixtures(today);
    renderQuotaAndSummary();
    renderOppsFeed();
    renderProbsFeed();
    showToast(`Calendrier : ${res.matchedLeagues} matchs liés.`);
  } catch (e) { showToast(`API-Football : ${e.message}`); }
});

$("btn-export-snapshot").addEventListener("click", () => {
  window.DestinyApi.exportSnapshots();
  showToast("Snapshot JSON exporté !");
});

/* ================= FLUX D'OPPORTUNITÉS (ACCUEIL DÉCISION 3 SECONDES) ================= */
let espnDeals = [];

const FREE_ESPN_LEAGUES = [
  { path: "soccer/fra.1", label: "Ligue 1" },
  { path: "soccer/eng.1", label: "Premier League" },
  { path: "soccer/esp.1", label: "Liga" },
  { path: "soccer/ita.1", label: "Serie A" },
  { path: "soccer/ger.1", label: "Bundesliga" },
  { path: "football/nfl", label: "NFL" },
  { path: "basketball/nba", label: "NBA" },
];

/* ================= VUE SEGMENTÉE : VALUE BETS | PROBABILITÉS ================= */
let activeSubView = "vb";
const BAYES_ADJ_KEY = "destiny_bayes_adj_v1";
let espnRawMatches = []; // Tous les matchs à venir ESPN (gratuits)

function getBayesAdj(matchId) {
  try { return parseFloat((JSON.parse(localStorage.getItem(BAYES_ADJ_KEY) || "{}"))[matchId] || 0); }
  catch { return 0; }
}
function setBayesAdj(matchId, val) {
  try {
    const map = JSON.parse(localStorage.getItem(BAYES_ADJ_KEY) || "{}");
    map[matchId] = val;
    localStorage.setItem(BAYES_ADJ_KEY, JSON.stringify(map));
  } catch { /* ignore */ }
}

function setSubView(mode) {
  activeSubView = mode;
  $("seg-vb").classList.toggle("active", mode === "vb");
  $("seg-vb").setAttribute("aria-selected", String(mode === "vb"));
  $("seg-probs").classList.toggle("active", mode === "probs");
  $("seg-probs").setAttribute("aria-selected", String(mode === "probs"));
  $("subview-vb").style.display = mode === "vb" ? "block" : "none";
  $("subview-probs").style.display = mode === "probs" ? "block" : "none";
  if (mode === "probs") renderProbsFeed();
}
$("seg-vb").addEventListener("click", () => setSubView("vb"));
$("seg-probs").addEventListener("click", () => setSubView("probs"));
$("prob-sort").addEventListener("change", renderProbsFeed);
$("prob-league").addEventListener("change", renderProbsFeed);

function normTeamSimple(s) {
  const clean = (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s-]/g, " ").replace(/\s+/g, " ").trim();
  const aliases = window.DestinyApi.state.teamMapping?.aliases || {};
  return aliases[clean] || clean;
}
function teamsMatchSimple(a, b) {
  const na = normTeamSimple(a), nb = normTeamSimple(b);
  if (!na || !nb) return false;
  if (na === nb || na.includes(nb) || nb.includes(na)) return true;
  const ta = new Set(na.split(" ").filter((t) => t.length >= 3));
  const tb = new Set(nb.split(" ").filter((t) => t.length >= 3));
  let hit = 0; ta.forEach((t) => { if (tb.has(t)) hit++; });
  return hit >= 1 && hit / Math.max(1, Math.min(ta.size, tb.size)) >= 0.6;
}

function computePoisson1x2(lh, la, rho = -0.05) {
  const mat = Array.from({ length: 9 }, () => Array(9).fill(0));
  let sum = 0;
  for (let h = 0; h <= 8; h++) {
    const ph = poissonPmf(h, lh);
    for (let a = 0; a <= 8; a++) {
      let p = ph * poissonPmf(a, la);
      if (h === 0 && a === 0) p *= Math.max(0, 1 - lh * la * rho);
      else if (h === 0 && a === 1) p *= Math.max(0, 1 + lh * rho);
      else if (h === 1 && a === 0) p *= Math.max(0, 1 + la * rho);
      else if (h === 1 && a === 1) p *= Math.max(0, 1 - rho);
      mat[h][a] = p; sum += p;
    }
  }
  let pH = 0, pD = 0, pA = 0;
  for (let h = 0; h <= 8; h++) for (let a = 0; a <= 8; a++) {
    const p = mat[h][a] / sum;
    if (h > a) pH += p; else if (h === a) pD += p; else pA += p;
  }
  return [pH, pD, pA];
}

function estimateLambdasFromCache(leaguePath, homeName, awayName) {
  const parsed = standingsCache[leaguePath];
  if (!parsed || !parsed.teams.length) return null;
  const ht = parsed.teams.find((t) => teamsMatchSimple(t.name, homeName) || teamsMatchSimple(t.fullName, homeName));
  const at = parsed.teams.find((t) => teamsMatchSimple(t.name, awayName) || teamsMatchSimple(t.fullName, awayName));
  if (!ht || !at) return null;
  const avg = Math.max(0.5, parsed.avgGF);
  const lh = Math.max(0.3, Math.min(4.2, avg * ((ht.gf / ht.gp) / avg) * ((at.ga / at.gp) / avg) * 1.1));
  const la = Math.max(0.3, Math.min(4.2, avg * ((at.gf / at.gp) / avg) * ((ht.ga / ht.gp) / avg) * 0.9));
  return [lh, la];
}

function applyLogOddsShift(probs, bestIdx, deltaLogOdds) {
  if (!deltaLogOdds || Math.abs(deltaLogOdds) < 0.005) return probs;
  const p0 = Math.min(0.995, Math.max(0.005, probs[bestIdx]));
  const newLo = Math.log(p0 / (1 - p0)) + deltaLogOdds;
  const newP = 1 / (1 + Math.exp(-newLo));
  const restOld = Math.max(1e-6, 1 - p0);
  const restNew = 1 - newP;
  return probs.map((p, i) => (i === bestIdx ? newP : p * (restNew / restOld)));
}

function findCachedPinnacleAndBestFR(match) {
  const leagues = window.DestinyApi.state.liveOdds?.leagues || {};
  let pinProbs = null;
  let bestFR = { odds: [0, 0, 0] };
  let oddsKeyBase = null;
  let leagueKeyFound = null;

  Object.entries(leagues).forEach(([lk, entry]) => {
    const ev = (entry?.events || []).find((e) => teamsMatchSimple(e.home_team, match.homeTeam) && teamsMatchSimple(e.away_team, match.awayTeam));
    if (!ev) return;
    oddsKeyBase = ev.id;
    leagueKeyFound = lk;
    const bms = ev.bookmakers || [];
    const pin = bms.find((b) => b.key === "pinnacle");
    const pinM = pin?.markets?.find((m) => m.key === "h2h");
    if (pinM && pinM.outcomes?.length >= 2) {
      const oH = pinM.outcomes.find((o) => teamsMatchSimple(o.name, ev.home_team));
      const oD = pinM.outcomes.find((o) => o.name.toLowerCase() === "draw");
      const oA = pinM.outcomes.find((o) => teamsMatchSimple(o.name, ev.away_team));
      const arr = oD ? [oH?.price, oD?.price, oA?.price] : [oH?.price, oA?.price];
      if (arr.every((x) => Number(x) > 1)) {
        const fair = removeVigPower(arr.map(Number));
        pinProbs = oD ? fair : [fair[0], 0, fair[1]];
      }
    }
    bms.filter((b) => b.key !== "pinnacle").forEach((bm) => {
      const m = bm.markets?.find((x) => x.key === "h2h");
      if (!m) return;
      const oH = Number(m.outcomes.find((o) => teamsMatchSimple(o.name, ev.home_team))?.price || 0);
      const oD = Number(m.outcomes.find((o) => o.name.toLowerCase() === "draw")?.price || 0);
      const oA = Number(m.outcomes.find((o) => teamsMatchSimple(o.name, ev.away_team))?.price || 0);
      if (oH > bestFR.odds[0]) { bestFR.odds[0] = oH; bestFR.bookH = bm.title || bm.key; bestFR.nameH = ev.home_team; }
      if (oD > bestFR.odds[1]) { bestFR.odds[1] = oD; bestFR.bookD = bm.title || bm.key; bestFR.nameD = "Draw"; }
      if (oA > bestFR.odds[2]) { bestFR.odds[2] = oA; bestFR.bookA = bm.title || bm.key; bestFR.nameA = ev.away_team; }
    });
  });

  return { pinProbs, bestFR, oddsKeyBase, leagueKeyFound };
}

function findCachedFixtureId(match) {
  const fixtures = window.DestinyApi.state.matchContext?.fixtures || [];
  return fixtures.find((f) => teamsMatchSimple(f.home, match.homeTeam) && teamsMatchSimple(f.away, match.awayTeam))?.id || null;
}

function buildConsolidatedMatch(m) {
  const isSoccer = m.leaguePath.startsWith("soccer/");
  let espnProbs = null;
  let espnSrc = "ESPN Poisson";
  if (isSoccer) {
    const lams = estimateLambdasFromCache(m.leaguePath, m.homeTeam, m.awayTeam);
    if (lams) espnProbs = computePoisson1x2(lams[0], lams[1]);
  }
  if (!espnProbs && m.dkOdds && m.dkOdds.length >= 2) {
    const raw = removeVigProportional(m.dkOdds.map((x) => x.odd));
    espnProbs = isSoccer && raw.length === 3 ? raw : [raw[0], 0, raw[1]];
    espnSrc = "ESPN / DK";
  }
  if (!espnProbs) return null;

  const { pinProbs, bestFR, oddsKeyBase, leagueKeyFound } = findCachedPinnacleAndBestFR(m);
  let fused = pinProbs
    ? [0.7 * pinProbs[0] + 0.3 * espnProbs[0], 0.7 * pinProbs[1] + 0.3 * espnProbs[1], 0.7 * pinProbs[2] + 0.3 * espnProbs[2]]
    : [...espnProbs];
  const fSum = fused.reduce((a, b) => a + b, 0);
  fused = fused.map((p) => p / fSum);

  let baseBestIdx = 0;
  if (fused[2] > fused[baseBestIdx]) baseBestIdx = 2;
  if (isSoccer && fused[1] > fused[baseBestIdx]) baseBestIdx = 1;

  const adj = getBayesAdj(m.eventId);
  const finalProbs = applyLogOddsShift(fused, baseBestIdx, adj);
  const maxIdx = baseBestIdx;
  const maxProb = finalProbs[maxIdx];

  const frOdd = bestFR.odds[maxIdx] > 1 ? bestFR.odds[maxIdx] : 0;
  const dkMatch = m.dkOdds?.find((x) => x.idx === maxIdx)?.odd || 0;
  const marketOdd = frOdd || dkMatch;
  const marketBook = frOdd ? (maxIdx === 0 ? bestFR.bookH : maxIdx === 1 ? bestFR.bookD : bestFR.bookA) : (dkMatch ? "DraftKings" : null);
  const edge = marketOdd > 1 ? (maxProb - 1 / marketOdd) * 100 : null;

  const fixtureId = findCachedFixtureId(m);
  const inj = fixtureId ? window.DestinyApi.state.matchContext.injuries?.[String(fixtureId)] : null;
  const lin = fixtureId ? window.DestinyApi.state.matchContext.lineups?.[String(fixtureId)] : null;

  return {
    ...m, isSoccer, espnProbs, espnSrc, pinProbs, finalProbs, maxIdx, maxProb,
    adj, marketOdd, marketBook, edge, fixtureId, inj, lin, oddsKeyBase, leagueKeyFound,
    outcomeName: maxIdx === 0 ? m.homeTeam : maxIdx === 1 ? "Match nul" : m.awayTeam,
    oddsOutcomeKey: oddsKeyBase ? `${oddsKeyBase}_${maxIdx === 0 ? bestFR.nameH : maxIdx === 1 ? "Draw" : bestFR.nameA}` : null,
  };
}

function renderProbsFeed() {
  const list = $("prob-list");
  if (!list) return;
  const sortMode = $("prob-sort").value;
  const lgFilter = $("prob-league").value;
  const api = window.DestinyApi;

  let items = espnRawMatches.map(buildConsolidatedMatch).filter(Boolean);
  if (lgFilter !== "all") items = items.filter((x) => x.leagueLabel === lgFilter);
  if (sortMode === "time") items.sort((a, b) => new Date(a.commenceTime || 0) - new Date(b.commenceTime || 0));
  else items.sort((a, b) => b.maxProb - a.maxProb);

  $("prob-status").textContent = items.length
    ? `${items.length} match(s) · Fusion 70% Pinnacle (si cache) + 30% ESPN · tri ${sortMode === "time" ? "par heure" : "par probabilité"}`
    : "Chargement des matchs et classements ESPN…";

  list.innerHTML = "";
  items.slice(0, 24).forEach((m) => {
    const dt = m.commenceTime ? new Date(m.commenceTime).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
    const pH = m.finalProbs[0] * 100, pD = m.finalProbs[1] * 100, pA = m.finalProbs[2] * 100;
    const srcTags = `<span class="src-tag">ESPN</span>${m.pinProbs ? `<span class="src-tag pin">+Pinnacle</span>` : ""}${m.inj ? `<span class="src-tag ctx">+Blessures</span>` : ""}${m.lin ? `<span class="src-tag ctx">+Compos</span>` : ""}`;

    let guardHtml = `<span class="dim">Aucune cote dispo</span>`;
    if (m.marketOdd > 1 && m.edge !== null) {
      const bdg = m.edge >= 1.5 ? `<span class="badge badge-emerald">Value ${fmtSigned(m.edge, 1, "%")}</span>`
        : m.edge <= -1.5 ? `<span class="badge badge-orange">Trop cher</span>`
        : `<span class="badge badge-muted">Prix juste</span>`;
      guardHtml = `<span><strong>${m.marketBook}</strong> · <span class="mono">${fmtDec(m.marketOdd)}</span></span>${bdg}`;
    }

    const lockMin = api.lineupMinutesUntilUnlock(m.commenceTime);
    const note = api.getEvidenceNote(m.eventId);
    let ctxDetail = "";
    if (m.inj) ctxDetail += m.inj.items.length ? `<div><strong>Blessures :</strong> ${m.inj.items.slice(0, 4).map((x) => x.player).join(", ")}</div>` : `<div class="muted">${m.inj.warning || "Aucune blessure."}</div>`;
    if (m.lin) ctxDetail += m.lin.teams.length ? `<div><strong>Compos :</strong> ${m.lin.teams.map((t) => `${t.team} (${t.formation || "?"})`).join(" · ")}</div>` : `<div class="muted">${m.lin.warning || "Compos non publiées."}</div>`;

    const card = document.createElement("div");
    card.className = `opp-card ${m.edge !== null && m.edge >= 1.5 ? "is-value" : ""}`;
    card.innerHTML = `
      <div class="opp-head">
        <div style="min-width:0;"><div class="opp-title">${m.homeTeam} vs ${m.awayTeam}</div><div class="opp-meta">${m.leagueLabel} · ${dt}</div></div>
        <div class="src-badges">${srcTags}</div>
      </div>
      <div class="prob-hero">
        <span class="prob-hero-main">${m.outcomeName}</span>
        <span class="prob-hero-pct">${Math.round(m.maxProb * 100)}%</span>
      </div>
      <div class="prob-bar">
        <div class="prob-seg-h" style="width:${pH.toFixed(1)}%"></div>
        ${m.isSoccer ? `<div class="prob-seg-d" style="width:${pD.toFixed(1)}%"></div>` : ""}
        <div class="prob-seg-a" style="width:${pA.toFixed(1)}%"></div>
      </div>
      <div class="prob-mini-row">
        <span>${m.homeTeam} ${Math.round(pH)}%</span>
        ${m.isSoccer ? `<span>Nul ${Math.round(pD)}%</span>` : ""}
        <span>${m.awayTeam} ${Math.round(pA)}%</span>
      </div>
      <div class="prob-guard">${guardHtml}</div>
      <button class="card-fold-btn" data-act="toggle">Détail sources & Vérif API ▾</button>
      <div class="opp-details" data-role="details" style="display:none;">
        <div class="bayes-mini">
          <div><strong>${m.espnSrc} :</strong> ${Math.round(m.espnProbs[0]*100)}% ${m.isSoccer ? `/ ${Math.round(m.espnProbs[1]*100)}% ` : ""}/ ${Math.round(m.espnProbs[2]*100)}%</div>
          ${m.pinProbs ? `<div><strong>Pinnacle No-Vig :</strong> ${Math.round(m.pinProbs[0]*100)}% ${m.isSoccer ? `/ ${Math.round(m.pinProbs[1]*100)}% ` : ""}/ ${Math.round(m.pinProbs[2]*100)}%</div>` : `<div class="dim">Pinnacle non scanné (100% ESPN utilisé)</div>`}
          <div style="margin-top:7px;">
            <div style="display:flex;justify-content:space-between;"><span>Ajustement bayésien (${m.outcomeName})</span><span class="mono text-violet" data-role="adj-lbl">${fmtSigned(m.adj, 2, " lo")}</span></div>
            <input type="range" min="-1.2" max="1.2" step="0.05" value="${m.adj}" data-role="adj-slider" />
          </div>
          <input class="evidence-note-input" type="text" placeholder="Note bayésienne (ex : buteur absent)" value="${note.replace(/"/g, "&quot;")}" />
        </div>
        ${ctxDetail ? `<div class="ctx-info">${ctxDetail}</div>` : ""}
        ${m.isSoccer ? `<div class="ctx-row">
          <button class="btn btn-xs" data-act="inj" ${!m.fixtureId ? "disabled" : ""}>Blessures (1 req)</button>
          <button class="btn btn-xs" data-act="lin" ${(!m.fixtureId || lockMin > 0) ? "disabled" : ""}>${lockMin > 0 ? `Compos H-60 (${lockMin}m)` : "Compos H-60 (1 req)"}</button>
        </div>` : ""}
        <div class="opp-actions">
          <button class="btn btn-primary btn-sm" style="flex:1;" data-act="log" ${!(m.marketOdd > 1) ? "disabled" : ""}>Enregistrer le pari</button>
          <button class="btn btn-sm" data-act="info">Infos</button>
        </div>
      </div>
    `;

    card.querySelector('[data-act="toggle"]').addEventListener("click", (e) => {
      const det = card.querySelector('[data-role="details"]');
      const open = det.style.display === "none";
      det.style.display = open ? "flex" : "none";
      e.target.textContent = open ? "Masquer les détails ▴" : "Détail sources & Vérif API ▾";
    });
    card.querySelector('[data-role="adj-slider"]').addEventListener("change", (e) => {
      setBayesAdj(m.eventId, parseFloat(e.target.value));
      renderProbsFeed();
    });
    card.querySelector(".evidence-note-input").addEventListener("input", (e) => api.setEvidenceNote(m.eventId, e.target.value));
    card.querySelector('[data-act="info"]').addEventListener("click", () => openMatchDetails(m.leaguePath, m.eventId, m.homeTeam, m.awayTeam));
    card.querySelector('[data-act="log"]').addEventListener("click", () => {
      if (!(m.marketOdd > 1)) return;
      quickLogBet({
        label: `${m.homeTeam} vs ${m.awayTeam} — ${m.outcomeName} (${m.marketBook || "Marché"})`,
        odd: m.marketOdd, prob: m.maxProb, evPct: (m.maxProb * m.marketOdd - 1) * 100, stakeFrac: 0.015,
        leagueKey: m.leagueKeyFound, oddsKey: m.oddsOutcomeKey,
      });
    });
    const bInj = card.querySelector('[data-act="inj"]');
    if (bInj) bInj.addEventListener("click", async () => {
      if (!confirm("Charger Blessures & Suspensions (1 req API-Football) ?")) return;
      try { await api.fetchFixtureInjuries(m.fixtureId); renderQuotaAndSummary(); renderProbsFeed(); } catch (e) { showToast(e.message); }
    });
    const bLin = card.querySelector('[data-act="lin"]');
    if (bLin) bLin.addEventListener("click", async () => {
      if (!confirm("Charger Compositions officielles (1 req API-Football) ?")) return;
      try { await api.fetchFixtureLineups(m.fixtureId, m.commenceTime); renderQuotaAndSummary(); renderProbsFeed(); } catch (e) { showToast(e.message); }
    });

    list.appendChild(card);
  });
}

async function loadFreeEspnSignals() {
  await Promise.allSettled(
    ["soccer/fra.1", "soccer/eng.1", "soccer/esp.1", "soccer/ita.1", "soccer/ger.1"].map((lp) => loadStandingsForPoisson(lp))
  );
  const resAll = await Promise.allSettled(
    FREE_ESPN_LEAGUES.map((lg) =>
      fetch(`https://site.api.espn.com/apis/site/v2/sports/${lg.path}/scoreboard`)
        .then((r) => r.json())
        .then((d) => ({ lg, events: d.events || [] }))
    )
  );
  const out = [];
  const rawMatches = [];
  resAll.forEach((r) => {
    if (r.status !== "fulfilled") return;
    const { lg, events } = r.value;
    events.forEach((ev) => {
      const comp = (ev.competitions || [])[0] || {};
      const statusFr = translateStatus(ev.status?.type?.description || ev.status?.type?.shortDetail);
      if (statusFr === "Terminé") return;
      const comps = comp.competitors || [];
      const home = comps.find((c) => c.homeAway === "home") || comps[0];
      const away = comps.find((c) => c.homeAway === "away") || comps[1];
      if (!home || !away) return;
      const hName = home.team?.shortDisplayName || home.team?.displayName || "Dom.";
      const aName = away.team?.shortDisplayName || away.team?.displayName || "Ext.";
      const o = (comp.odds || [])[0];
      const ml = o?.moneyline || {};
      const hC = amToDec(ml.home?.close?.odds), hO = amToDec(ml.home?.open?.odds);
      const aC = amToDec(ml.away?.close?.odds), aO = amToDec(ml.away?.open?.odds);
      const dC = amToDec(o?.drawOdds?.moneyLine);
      const dkOdds = [];
      if (hC && hC > 1) dkOdds.push({ idx: 0, odd: hC });
      if (dC && dC > 1) dkOdds.push({ idx: 1, odd: dC });
      if (aC && aC > 1) dkOdds.push({ idx: 2, odd: aC });

      rawMatches.push({
        eventId: String(ev.id), leaguePath: lg.path, leagueLabel: lg.label,
        homeTeam: hName, awayTeam: aName, commenceTime: ev.date, dkOdds,
      });

      if (!o) return;
      const mls = [hC, dC, aC].filter((x) => x && x > 1);
      if (mls.length < 2) return;
      const vig = (mls.reduce((s, x) => s + 1 / x, 0) - 1) * 100;
      const fair = removeVigProportional(mls);
      const cands = [];
      let fi = 0;
      if (hC) cands.push({ pick: `Victoire ${hName} (1)`, odd: hC, open: hO, fairP: fair[fi++] });
      if (dC) cands.push({ pick: "Match nul (N)", odd: dC, open: null, fairP: fair[fi++] });
      if (aC) cands.push({ pick: `Victoire ${aName} (2)`, odd: aC, open: aO, fairP: fair[fi++] });
      cands.forEach((c) => {
        const dropPts = c.open && c.open > 1 ? ((1 / c.odd - 1 / c.open) * 100) : 0;
        if (dropPts < 1.5 && vig >= 6.0) return;
        out.push({
          eventId: ev.id, leaguePath: lg.path, leagueLabel: lg.label,
          homeTeam: hName, awayTeam: aName, matchLabel: `${hName} vs ${aName}`,
          dateStr: ev.date ? new Date(ev.date).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "",
          pick: c.pick, odd: c.odd, openOdd: c.open, fairP: c.fairP, vig, dropPts,
        });
      });
    });
  });
  out.sort((a, b) => b.dropPts - a.dropPts || a.vig - b.vig);
  espnDeals = out;
  espnRawMatches = rawMatches;
  renderOppsFeed();
  if (activeSubView === "probs") renderProbsFeed();
}

function quickLogBet({ label, odd, prob, evPct, stakeFrac, leagueKey = null, oddsKey = null }) {
  const bk = parseFloat($("vb-bk")?.value) || 1000;
  const bets = loadBets();
  const sFrac = Math.max(0.005, stakeFrac || 0.01);
  bets.unshift({
    id: `pari_${Date.now()}`, label, odd, prob, evPct,
    stakeFrac: sFrac, stakeEur: Math.max(1, +(sFrac * bk).toFixed(2)),
    closeOdd: null, leagueKey, oddsKey, status: "pending",
  });
  saveBets(bets);
  showToast("Pari enregistré dans le Journal !");
}

function openValueCalculator(label, decOdd, fairProb, meta = null) {
  pendingBetMeta = meta || { leagueKey: null, oddsKey: null };
  $("vb-label").value = label;
  $("vb-odds").value = decOdd.toFixed(2);
  $("vb-am").value = decToAm(decOdd);
  const p = fairProb !== null ? fairProb : Math.min(0.95, Math.max(0.05, 1 / decOdd));
  $("vb-prob").value = (p * 100).toFixed(1);
  $("vb-prob-range").value = (p * 100).toFixed(1);
  switchTab("tools", { pushHistory: true, openToolId: "tool-value" });
}

function renderOppsFeed() {
  const api = window.DestinyApi;
  const vbs = api.state.liveOdds?.value_bets || [];
  const pinned = api.getPinned();
  const list = $("opp-list");
  list.innerHTML = "";

  if (oppFilter === "espn") {
    $("opp-status").textContent = `${espnDeals.length} signal(aux) gratuit(s) ESPN / DraftKings`;
    if (!espnDeals.length) {
      list.innerHTML = `<div class="card muted">Chargement des signaux gratuits ESPN…</div>`;
      return;
    }
    espnDeals.slice(0, 16).forEach((d) => {
      const card = document.createElement("div");
      card.className = "opp-card";
      const badge = d.dropPts >= 1.5 ? `<span class="badge badge-violet">↘ +${fmtDec(d.dropPts, 1)} pts</span>` : `<span class="badge badge-muted">Marge ${fmtDec(d.vig, 1)}%</span>`;
      card.innerHTML = `
        <div class="opp-head">
          <div><div class="opp-title">${d.matchLabel}</div><div class="opp-meta">${d.leagueLabel} · ${d.dateStr}</div></div>
          ${badge}
        </div>
        <div class="decision-pick">${d.pick}</div>
        <div class="decision-grid">
          <div class="d-cell"><span>DraftKings</span><strong class="text-emerald">${fmtDec(d.odd)}</strong></div>
          <div class="d-cell"><span>Proba juste</span><strong class="text-violet">${fmtPct(d.fairP, 0)}</strong></div>
          <div class="d-cell"><span>Ouverture</span><strong class="muted">${d.openOdd ? fmtDec(d.openOdd) : "—"}</strong></div>
        </div>
        <div class="opp-actions">
          <button class="btn btn-primary btn-sm" style="flex:1;" data-act="calc">Analyser</button>
          <button class="btn btn-sm" data-act="info">Infos</button>
        </div>
      `;
      card.querySelector('[data-act="calc"]').addEventListener("click", () => openValueCalculator(`${d.matchLabel} — ${d.pick}`, d.odd, d.fairP));
      card.querySelector('[data-act="info"]').addEventListener("click", () => openMatchDetails(d.leaguePath, d.eventId, d.homeTeam, d.awayTeam));
      list.appendChild(card);
    });
    return;
  }

  // Opportunités The Odds API (Pinnacle vs FR), triées par edge_net décroissant
  const sorted = [...vbs].sort((a, b) => (pinned.has(b.id) ? 1 : 0) - (pinned.has(a.id) ? 1 : 0) || b.edgeNet - a.edgeNet);
  const shown = oppFilter === "value" ? sorted.filter((v) => v.edgeNet > 0 || pinned.has(v.id)) : sorted;

  $("opp-status").textContent = vbs.length
    ? `${shown.length} match(s) · triés par Edge net décroissant`
    : "Aucun scan The Odds API en cache. Appuie sur « Scanner les cotes » ou consulte « Signaux gratuits ESPN ».";

  if (!shown.length) {
    list.innerHTML = `<div class="card">
      <div style="font-weight:700; margin-bottom:4px;">${vbs.length ? "Aucun Value Bet positif sur ce scan" : "Prêt à scanner tes cotes FR"}</div>
      <p class="muted" style="font-size:13px; margin:0 0 12px;">${vbs.length ? "Passe sur « Tout afficher » pour voir les écarts proches de zéro." : "Configure ta clé dans ⚙ API puis appuie sur « Scanner les cotes », ou regarde les signaux gratuits ESPN."}</p>
      <div class="grid-2" style="gap:8px;">
        <button class="btn btn-primary btn-sm" id="btn-empty-show">${vbs.length ? "Tout afficher" : "Signaux gratuits ESPN"}</button>
        <button class="btn btn-sm" id="btn-empty-api">⚙ Réglages API</button>
      </div>
    </div>`;
    $("btn-empty-show").addEventListener("click", () => {
      oppFilter = vbs.length ? "all" : "espn";
      document.querySelectorAll("#opp-filters .chip").forEach((c) => c.classList.toggle("active", c.dataset.filter === oppFilter));
      renderOppsFeed();
    });
    $("btn-empty-api").addEventListener("click", openSettings);
    return;
  }

  shown.slice(0, 20).forEach((v) => {
    const isVal = v.edgeNet > 0;
    const isPin = pinned.has(v.id);
    const dt = v.commenceTime ? new Date(v.commenceTime).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
    const inj = v.fixtureId ? api.state.matchContext.injuries?.[String(v.fixtureId)] : null;
    const lin = v.fixtureId ? api.state.matchContext.lineups?.[String(v.fixtureId)] : null;
    const lockMin = api.lineupMinutesUntilUnlock(v.commenceTime);
    const note = api.getEvidenceNote(v.id);

    const badge = isVal
      ? `<span class="badge badge-emerald">VALUE ${fmtSigned(v.edgeNet * 100, 1, "%")}</span>`
      : `<span class="badge badge-muted">${fmtSigned(v.edgeNet * 100, 1, "%")}</span>`;

    let ctxBlock = "";
    if ((isVal || isPin) && v.isSoccer) {
      let info = "";
      if (inj) info += inj.items.length ? `<div><strong>Absents :</strong> ${inj.items.slice(0, 4).map((x) => x.player).join(", ")}</div>` : `<div class="muted">${inj.warning || "Aucune blessure."}</div>`;
      if (lin) info += lin.teams.length ? `<div><strong>Compos :</strong> ${lin.teams.map((t) => `${t.team} (${t.formation || "?"})`).join(" · ")}</div>` : `<div class="muted">${lin.warning || "Compos non publiées."}</div>`;
      ctxBlock = `
        <div class="opp-details">
          <div class="ctx-row">
            <button class="btn btn-xs" data-act="inj" ${!v.fixtureId ? "disabled" : ""}>Blessures (1 req)</button>
            <button class="btn btn-xs" data-act="lin" ${(!v.fixtureId || lockMin > 0) ? "disabled" : ""}>${lockMin > 0 ? `Compos H-60 (${lockMin}m)` : "Compos H-60 (1 req)"}</button>
          </div>
          ${info ? `<div class="ctx-info">${info}</div>` : ""}
          <input class="evidence-note-input" type="text" placeholder="Note bayésienne (ex : absent clé)" value="${note.replace(/"/g, "&quot;")}" />
        </div>`;
    }

    const card = document.createElement("div");
    card.className = `opp-card ${isVal ? "is-value" : ""}`;
    card.innerHTML = `
      <div class="opp-head">
        <div style="min-width:0;"><div class="opp-title">${v.matchLabel}</div><div class="opp-meta">${v.leagueLabel} · ${dt}</div></div>
        <div class="opp-head-right">
          ${badge}
          <button class="pin-btn ${isPin ? "pinned" : ""}" data-act="pin" aria-label="Épingler">${isPin ? "★" : "☆"}</button>
        </div>
      </div>
      <div class="decision-pick">${v.outcome}</div>
      <div class="decision-grid">
        <div class="d-cell"><span>${v.bestBook}</span><strong class="text-emerald">${fmtDec(v.bestOdd)}</strong></div>
        <div class="d-cell"><span>Fair Pin.</span><strong class="text-violet">${fmtPct(v.fairProb, 0)}</strong></div>
        <div class="d-cell"><span>Kelly ¼</span><strong class="text-cyan">${fmtPct(v.kellyFrac, 1)}</strong></div>
      </div>
      <div class="opp-actions">
        <button class="btn btn-primary btn-sm" style="flex:1;" data-act="log">Enregistrer le pari</button>
        <button class="btn btn-sm" data-act="calc">Détails</button>
      </div>
      ${ctxBlock}
    `;

    card.querySelector('[data-act="pin"]').addEventListener("click", () => { api.togglePinned(v.id); renderOppsFeed(); });
    card.querySelector('[data-act="log"]').addEventListener("click", () => {
      quickLogBet({
        label: `${v.matchLabel} — ${v.outcome} (${v.bestBook})`,
        odd: v.bestOdd, prob: v.fairProb, evPct: v.evPct, stakeFrac: v.kellyFrac,
        leagueKey: v.leagueKey, oddsKey: `${v.eventId}_${v.outcome}`,
      });
    });
    card.querySelector('[data-act="calc"]').addEventListener("click", () => {
      openValueCalculator(`${v.matchLabel} — ${v.outcome} (${v.bestBook})`, v.bestOdd, v.fairProb, { leagueKey: v.leagueKey, oddsKey: `${v.eventId}_${v.outcome}` });
    });
    const bInj = card.querySelector('[data-act="inj"]');
    if (bInj) bInj.addEventListener("click", async () => {
      if (!confirm("Charger Blessures & Suspensions (1 req API-Football) ?")) return;
      try { await api.fetchFixtureInjuries(v.fixtureId); renderQuotaAndSummary(); renderOppsFeed(); }
      catch (e) { showToast(e.message); }
    });
    const bLin = card.querySelector('[data-act="lin"]');
    if (bLin) bLin.addEventListener("click", async () => {
      if (!confirm("Charger Compositions officielles (1 req API-Football) ?")) return;
      try { await api.fetchFixtureLineups(v.fixtureId, v.commenceTime); renderQuotaAndSummary(); renderOppsFeed(); }
      catch (e) { showToast(e.message); }
    });
    const nIn = card.querySelector(".evidence-note-input");
    if (nIn) nIn.addEventListener("input", (e) => api.setEvidenceNote(v.id, e.target.value));
    list.appendChild(card);
  });
}

document.querySelectorAll("#opp-filters .chip").forEach((c) => {
  c.addEventListener("click", () => {
    oppFilter = c.dataset.filter;
    document.querySelectorAll("#opp-filters .chip").forEach((x) => x.classList.toggle("active", x === c));
    renderOppsFeed();
  });
});

/* ================= FICHE INFOS & JOUEURS (ESPN SUMMARY) ================= */
async function openMatchDetails(leaguePath, eventId, homeName, awayName) {
  $("match-modal-title").textContent = `${homeName} vs ${awayName}`;
  $("match-modal-content").innerHTML = `<div class="muted">Chargement…</div>`;
  $("match-modal-backdrop").classList.add("open");
  try {
    const resp = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${leaguePath}/summary?event=${eventId}`);
    const data = await resp.json();
    let html = "";
    (data.lastFiveGames || []).forEach((tb) => {
      const tName = tb.team?.shortDisplayName || tb.team?.displayName || "";
      const dots = (tb.events || []).slice(0, 5).map((g) => {
        const r = (g.gameResult || "").toUpperCase();
        const col = r === "W" ? "var(--emerald)" : r === "D" ? "var(--amber)" : "var(--rose)";
        return `<span style="display:inline-grid;place-items:center;width:22px;height:22px;border-radius:6px;background:rgba(255,255,255,0.06);color:${col};font-weight:700;font-size:11px;">${r === "W" ? "V" : r === "D" ? "N" : "D"}</span>`;
      }).join(" ");
      html += `<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid var(--border);"><strong>${tName}</strong><div>${dots}</div></div>`;
    });
    if (leaguePath.startsWith("soccer/")) {
      html += `<button class="btn btn-primary btn-block" id="btn-m-po" style="margin-top:12px;">Ouvrir Modèle Football (auto-λ)</button>`;
    }
    $("match-modal-content").innerHTML = html || `<div class="muted">Pas de données supplémentaires.</div>`;
    const bp = $("btn-m-po");
    if (bp) bp.addEventListener("click", () => {
      closeMatchModal();
      openPoissonWithMatch(leaguePath, homeName, awayName);
    });
  } catch (e) {
    $("match-modal-content").innerHTML = `<div class="alert alert-amber">${e.message}</div>`;
  }
}

/* ================= JOURNAL (LOCALSTORAGE) ================= */
function loadBets() { try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { return []; } }
function saveBets(b) { localStorage.setItem(STORAGE_KEY, JSON.stringify(b)); }

function computeJournalStats() {
  const bets = loadBets();
  let profit = 0, staked = 0, wins = 0, settled = 0, brierSum = 0, mktBrierSum = 0, llSum = 0, clvSum = 0, clvCount = 0, clvWins = 0;
  const wl = [], edges = [];
  bets.forEach((b) => {
    if (b.closeOdd && b.closeOdd > 1) {
      const c = (b.odd / b.closeOdd - 1) * 100;
      clvSum += c; clvCount++; if (c > 0) clvWins++;
    }
    if (b.status === "win" || b.status === "loss") {
      const o = b.status === "win" ? 1 : 0;
      const imp = 1 / b.odd;
      const f = Math.min(0.999, Math.max(0.001, b.prob));
      brierSum += Math.pow(f - o, 2); mktBrierSum += Math.pow(imp - o, 2);
      llSum += -(o * Math.log(f) + (1 - o) * Math.log(1 - f));
      edges.push(o - imp); wl.push(b);
      profit += o === 1 ? b.stakeEur * (b.odd - 1) : -b.stakeEur;
      staked += b.stakeEur; if (o === 1) wins++; settled++;
    } else if (b.status === "push") settled++;
  });
  return { bets, profit, staked, wins, settled, wl, edges, brierSum, mktBrierSum, llSum, clvSum, clvCount, clvWins };
}

function renderJournal() {
  const s = computeJournalStats();
  const unitVal = (parseFloat($("vb-bk")?.value) || 1000) * ((parseFloat($("vb-unit")?.value) || 1) / 100);
  $("tr-profit").textContent = `${s.profit >= 0 ? "+" : ""}${fmtDec(s.profit, 2)} €`;
  $("tr-profit").className = `kpi-val ${s.profit >= 0 ? "text-emerald" : "text-rose"}`;
  $("tr-units").textContent = `${fmtDec(s.profit / (unitVal || 10), 2)} u · ${s.settled} réglé`;
  $("tr-yield").textContent = s.staked > 0 ? fmtSigned((s.profit / s.staked) * 100, 1, "%") : "—";
  $("tr-yield").className = `kpi-val ${s.profit >= 0 ? "text-emerald" : "text-rose"}`;
  $("tr-winrate").textContent = s.settled > 0 ? `Réussite : ${fmtPct(s.wins / s.settled, 0)}` : "Réussite : —";
  $("tr-clv").textContent = s.clvCount > 0 ? fmtSigned(s.clvSum / s.clvCount, 2, "%") : "—";
  $("tr-clv-rate").textContent = s.clvCount > 0 ? `Battu ${fmtPct(s.clvWins / s.clvCount, 0)}` : "Objectif > +1,5%";
  const nWL = s.wl.length;
  $("tr-brier").textContent = nWL > 0 ? fmtDec(s.brierSum / nWL, 3) : "—";
  $("tr-bss").textContent = nWL > 0 && s.mktBrierSum > 0 ? `Skill ${fmtSigned(1 - s.brierSum / s.mktBrierSum, 2, "")}` : "Hasard = 0,250";

  const box = $("journal-cards");
  if (!s.bets.length) {
    box.innerHTML = `<div class="muted" style="font-size:13px;">Aucun pari enregistré. Utilise « Enregistrer le pari » depuis Opportunités.</div>`;
    return;
  }
  box.innerHTML = "";
  s.bets.forEach((b, idx) => {
    const clvTxt = b.closeOdd ? ` · CLV ${fmtSigned((b.odd / b.closeOdd - 1) * 100, 1, "%")}` : "";
    const statusUI = b.status === "win" ? `<span class="badge badge-emerald">Gagné</span>`
      : b.status === "loss" ? `<span class="badge badge-rose">Perdu</span>`
      : b.status === "push" ? `<span class="badge badge-amber">Remb.</span>`
      : `<div style="display:flex;gap:5px;"><button class="btn btn-xs btn-primary" data-act="win">Gagné</button><button class="btn btn-xs btn-rose" data-act="loss">Perdu</button><button class="btn btn-xs" data-act="push">Remb.</button></div>`;
    const row = document.createElement("div");
    row.style.cssText = "padding:11px 0; border-bottom:1px solid var(--border); display:flex; flex-direction:column; gap:7px;";
    row.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
        <strong style="font-size:13.5px;">${b.label}</strong>
        <span class="mono text-emerald" style="font-weight:700;">${fmtDec(b.odd)}</span>
      </div>
      <div class="muted mono" style="font-size:11.5px;">${fmtDec(b.stakeEur)} € · ${fmtPct(b.prob, 0)} · EV ${fmtSigned(b.evPct, 1, "%")}${clvTxt}</div>
      <div>${statusUI}</div>
    `;
    row.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        const list = loadBets(); list[idx].status = btn.dataset.act; saveBets(list); renderJournal();
      });
    });
    box.appendChild(row);
  });
}

$("btn-export-bets").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(loadBets(), null, 2)], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "destiny-journal.json"; a.click();
});
$("btn-clear-bets").addEventListener("click", () => {
  if (confirm("Vider le journal de paris ?")) { localStorage.removeItem(STORAGE_KEY); renderJournal(); }
});

/* ================= OUTILS : VALUE BET & KELLY ================= */
let lastVb = null;
let pendingBetMeta = { leagueKey: null, oddsKey: null };

function updateValueBet() {
  const odd = Math.max(1.01, parseFloat($("vb-odds").value) || 2.0);
  const prob = Math.min(0.99, Math.max(0.01, (parseFloat($("vb-prob").value) || 50) / 100));
  const err = (parseFloat($("vb-err").value) || 0) / 100;
  const bk = parseFloat($("vb-bk").value) || 1000;
  const km = parseFloat($("vb-km").value) || 0.25;
  const cap = (parseFloat($("vb-cap").value) || 5) / 100;
  const unitPct = parseFloat($("vb-unit").value) || 1.0;
  const comm = (parseFloat($("vb-comm").value) || 0) / 100;
  const days = Math.max(0.05, parseFloat($("vb-days").value) || 1);
  const themeUsed = (parseFloat($("vb-theme-used").value) || 0) / 100;
  const themeCap = (parseFloat($("vb-theme-cap").value) || 15) / 100;
  const closeOdd = parseFloat($("vb-close").value);

  const netOdd = 1 + (odd - 1) * (1 - comm);
  $("lbl-vb-prob").textContent = fmtPct(prob, 1);
  $("lbl-vb-km").textContent = `${fmtDec(km, 2)}×`;

  const edge = prob - 1 / netOdd;
  const evFrac = prob * netOdd - 1;
  const evPct = evFrac * 100;
  const b = Math.max(1e-6, netOdd - 1);
  const fullK = Math.max(0, (b * prob - (1 - prob)) / b);
  const passes = edge > err && evPct > 0;
  const recStake = passes ? Math.min(cap, Math.max(0, themeCap - themeUsed), fullK * km) : 0;
  const clv = closeOdd && closeOdd > 1 ? ((odd / closeOdd) - 1) * 100 : null;

  let annTxt = "—";
  if (evFrac > 0) {
    const lg = (365 / days) * Math.log1p(evFrac);
    annTxt = lg > 25 ? "> 1e10%" : `${fmtDec(Math.expm1(lg) * 100, 0)}%`;
  }

  lastVb = { label: $("vb-label").value, odd, prob, evPct, stakeFrac: recStake, stakeEur: recStake * bk, closeOdd: closeOdd > 1 ? closeOdd : null, leagueKey: pendingBetMeta.leagueKey, oddsKey: pendingBetMeta.oddsKey };

  $("kpi-vb-ev").textContent = fmtSigned(evPct, 1, "%");
  $("kpi-vb-ev").className = `kpi-val ${evPct > 0 ? "text-emerald" : "text-rose"}`;
  $("kpi-vb-edge").textContent = `Edge ${fmtSigned(edge * 100, 1, "%")}`;
  $("kpi-vb-fair").textContent = fmtDec(1 / prob);
  $("kpi-vb-imp").textContent = `Site ${fmtPct(1 / odd, 1)}`;
  $("kpi-vb-stake").textContent = fmtPct(recStake, 2);
  $("kpi-vb-euro").textContent = `${fmtDec(recStake * bk, 0)} € · ${fmtDec((recStake * 100) / unitPct, 1)} u`;
  $("kpi-vb-ann").textContent = annTxt;
  $("kpi-vb-clv").textContent = clv !== null ? `CLV ${fmtSigned(clv, 1, "%")}` : "CLV —";
  $("vb-reason").textContent = passes ? "Avantage supérieur à la marge d'erreur." : "Avantage insuffisant — passe ce pari.";
  const sc = Math.max(12, Math.abs(edge * 100) * 1.4, err * 100 * 1.4);
  $("vb-bar").style.width = `${Math.max(0, Math.min(100, ((edge * 100) / sc) * 100))}%`;
  $("vb-bar").style.background = passes ? "var(--emerald)" : "var(--rose)";
  $("vb-marker").style.left = `${Math.max(0, Math.min(100, ((err * 100) / sc) * 100))}%`;

  drawKellyChart(netOdd, prob, recStake, fullK);
}

function drawKellyChart(odd, prob, recStake, fullK) {
  const { ctx, w, h } = setupCanvas($("chart-kelly"));
  const pad = { l: 42, r: 14, t: 18, b: 26 }, pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
  if (fullK <= 0) {
    ctx.fillStyle = "#66738c"; ctx.font = "12.5px Inter, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("EV ≤ 0 — aucun pari recommandé", w / 2, h / 2); return;
  }
  const b = odd - 1, maxX = Math.min(0.6, Math.max(fullK * 2.2, 0.15)), pts = [];
  for (let i = 0; i <= 45; i++) {
    const f = (maxX * i) / 45;
    pts.push({ f, g: (prob * Math.log(Math.max(1e-9, 1 + f * b)) + (1 - prob) * Math.log(Math.max(1e-9, 1 - f))) * 100 });
  }
  const minY = Math.min(0, ...pts.map((p) => p.g)) * 1.1, maxY = Math.max(0.05, ...pts.map((p) => p.g)) * 1.25;
  const xp = (x) => pad.l + (x / maxX) * pw, yp = (y) => pad.t + ph - ((y - minY) / (maxY - minY || 1)) * ph;
  ctx.strokeStyle = "rgba(255,255,255,0.2)"; ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(pad.l, yp(0)); ctx.lineTo(w - pad.r, yp(0)); ctx.stroke(); ctx.setLineDash([]);
  ctx.beginPath(); pts.forEach((p, i) => (i === 0 ? ctx.moveTo(xp(p.f), yp(p.g)) : ctx.lineTo(xp(p.f), yp(p.g))));
  ctx.strokeStyle = "#10b981"; ctx.lineWidth = 2.4; ctx.stroke();
  const fkPt = pts.reduce((a, c) => (Math.abs(c.f - fullK) < Math.abs(a.f - fullK) ? c : a));
  ctx.fillStyle = "#f59e0b"; ctx.beginPath(); ctx.arc(xp(fkPt.f), yp(fkPt.g), 5, 0, Math.PI * 2); ctx.fill();
  if (recStake > 0) {
    const cp = pts.reduce((a, c) => (Math.abs(c.f - recStake) < Math.abs(a.f - recStake) ? c : a));
    ctx.fillStyle = "#10b981"; ctx.beginPath(); ctx.arc(xp(cp.f), yp(cp.g), 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.fillStyle = "#93a0b5"; ctx.font = "11px JetBrains Mono, monospace";
  ctx.textAlign = "right"; ctx.fillText(`${maxY.toFixed(1)}%`, pad.l - 5, pad.t + 8); ctx.fillText("0%", pad.l - 5, yp(0) + 4);
  ctx.textAlign = "center"; ctx.fillText("0%", pad.l, h - 8); ctx.fillText(`${(maxX * 100).toFixed(0)}%`, w - pad.r - 6, h - 8);
}

$("vb-odds").addEventListener("input", () => { $("vb-am").value = decToAm(parseFloat($("vb-odds").value)); updateValueBet(); });
$("vb-am").addEventListener("input", () => { const d = amToDec($("vb-am").value); if (d) $("vb-odds").value = d.toFixed(2); updateValueBet(); });
$("vb-prob-range").addEventListener("input", (e) => { $("vb-prob").value = e.target.value; updateValueBet(); });
["vb-prob", "vb-err", "vb-bk", "vb-km", "vb-cap", "vb-unit", "vb-comm", "vb-days", "vb-theme-used", "vb-theme-cap", "vb-close"].forEach((id) => {
  $(id).addEventListener("input", () => { if (id === "vb-prob") $("vb-prob-range").value = $("vb-prob").value; updateValueBet(); });
});
$("btn-log-bet").addEventListener("click", () => {
  if (!lastVb) return;
  quickLogBet({ label: lastVb.label, odd: lastVb.odd, prob: lastVb.prob, evPct: lastVb.evPct, stakeFrac: lastVb.stakeFrac, leagueKey: lastVb.leagueKey, oddsKey: lastVb.oddsKey });
});

/* ================= OUTILS : POISSON + AUTO-λ ESPN ================= */
const standingsCache = {};
function poissonPmf(k, lam) { let f = 1; for (let i = 2; i <= k; i++) f *= i; return (Math.pow(lam, k) * Math.exp(-lam)) / f; }

let lastPo = null;
function updatePoisson() {
  const lh = parseFloat($("po-lh").value), la = parseFloat($("po-la").value), rho = parseFloat($("po-rho").value);
  const home = $("po-home").value || "Dom.", away = $("po-away").value || "Ext.";
  $("lbl-po-lh").textContent = fmtDec(lh); $("lbl-po-la").textContent = fmtDec(la); $("lbl-po-rho").textContent = fmtDec(rho);
  const mat = Array.from({ length: 9 }, () => Array(9).fill(0));
  let sum = 0;
  for (let h = 0; h <= 8; h++) {
    const ph = poissonPmf(h, lh);
    for (let a = 0; a <= 8; a++) {
      let p = ph * poissonPmf(a, la);
      if (h === 0 && a === 0) p *= Math.max(0, 1 - lh * la * rho);
      else if (h === 0 && a === 1) p *= Math.max(0, 1 + lh * rho);
      else if (h === 1 && a === 0) p *= Math.max(0, 1 + la * rho);
      else if (h === 1 && a === 1) p *= Math.max(0, 1 - rho);
      mat[h][a] = p; sum += p;
    }
  }
  let p1 = 0, px = 0, p2 = 0, o25 = 0, btts = 0;
  const scores = [];
  for (let h = 0; h <= 8; h++) for (let a = 0; a <= 8; a++) {
    const p = mat[h][a] / sum; mat[h][a] = p;
    if (h > a) p1 += p; else if (h === a) px += p; else p2 += p;
    if (h + a >= 3) o25 += p; if (h >= 1 && a >= 1) btts += p;
    scores.push({ s: `${h}-${a}`, p });
  }
  scores.sort((x, y) => y.p - x.p);
  const dnb = p1 / (p1 + p2);
  lastPo = { home, away, p1, px, p2, o25, btts };
  $("po-p1").textContent = fmtPct(p1, 0); $("po-o1").textContent = fmtDec(1 / p1);
  $("po-px").textContent = fmtPct(px, 0); $("po-ox").textContent = fmtDec(1 / px);
  $("po-p2").textContent = fmtPct(p2, 0); $("po-o2").textContent = fmtDec(1 / p2);
  $("po-o25").textContent = fmtPct(o25, 0); $("po-fo25").textContent = fmtDec(1 / o25);
  $("po-u25").textContent = fmtPct(1 - o25, 0); $("po-fu25").textContent = fmtDec(1 / (1 - o25));
  $("po-btts").textContent = fmtPct(btts, 0); $("po-fbtts").textContent = fmtDec(1 / btts);
  $("po-dnb").textContent = fmtPct(dnb, 0); $("po-fdnb").textContent = fmtDec(1 / dnb);
  $("po-top-scores").innerHTML = scores.slice(0, 6).map((x) => `<div class="kpi" style="padding:7px;text-align:center;"><div class="mono" style="font-weight:700;">${x.s}</div><div class="dim mono" style="font-size:11px;">${fmtPct(x.p, 1)}</div></div>`).join("");
  let maxC = 0; for (let h = 0; h <= 5; h++) for (let a = 0; a <= 5; a++) if (mat[h][a] > maxC) maxC = mat[h][a];
  let html = `<table class="heatmap-table"><thead><tr><th></th>${[0, 1, 2, 3, 4, 5].map((a) => `<th>${a}</th>`).join("")}</tr></thead><tbody>`;
  for (let h = 0; h <= 5; h++) {
    html += `<tr><th>${h}</th>`;
    for (let a = 0; a <= 5; a++) {
      const p = mat[h][a], k = Math.min(1, p / (maxC || 1));
      const bg = h > a ? `rgba(16,185,129,${(0.12 + k * 0.72).toFixed(2)})` : h === a ? `rgba(245,158,11,${(0.1 + k * 0.65).toFixed(2)})` : `rgba(139,92,246,${(0.12 + k * 0.72).toFixed(2)})`;
      html += `<td><div class="heatmap-cell" style="background:${bg}">${(p * 100).toFixed(0)}%</div></td>`;
    }
    html += `</tr>`;
  }
  $("po-heatmap").innerHTML = html + `</tbody></table>`;
}

async function loadStandingsForPoisson(leaguePath) {
  if (standingsCache[leaguePath]) return standingsCache[leaguePath];
  try {
    const r = await fetch(`https://site.api.espn.com/apis/v2/sports/${leaguePath}/standings`);
    const d = await r.json();
    const entries = ((d.children || [])[0]?.standings?.entries) || [];
    let totGF = 0, totGP = 0;
    const teams = [];
    entries.forEach((e) => {
      const m = {}; (e.stats || []).forEach((s) => { m[s.name] = parseFloat(s.value); });
      if ((m.gamesPlayed || 0) <= 0) return;
      totGF += m.pointsFor || 0; totGP += m.gamesPlayed;
      teams.push({ name: e.team?.shortDisplayName || e.team?.displayName || "", fullName: e.team?.displayName || "", gp: m.gamesPlayed, gf: m.pointsFor || 0, ga: m.pointsAgainst || 0 });
    });
    const parsed = { avgGF: totGP > 0 ? totGF / totGP : 1.35, teams };
    standingsCache[leaguePath] = parsed;
    const opts = teams.map((t) => `<option value="${t.name}">${t.name}</option>`).join("");
    $("po-sel-home").innerHTML = opts; $("po-sel-away").innerHTML = opts;
    if (teams.length > 1) $("po-sel-away").selectedIndex = 1;
    $("po-auto-status").textContent = `${teams.length} équipes chargées.`;
    return parsed;
  } catch { $("po-auto-status").textContent = "Classement indisponible."; return null; }
}

function applyAutoLambdas(parsed, hName, aName) {
  if (!parsed) return false;
  const f = (q) => parsed.teams.find((t) => t.name.toLowerCase() === (q || "").toLowerCase() || t.fullName.toLowerCase().includes((q || "").toLowerCase()));
  const ht = f(hName), at = f(aName); if (!ht || !at) return false;
  const avg = Math.max(0.5, parsed.avgGF);
  const lh = Math.max(0.3, Math.min(4.2, avg * ((ht.gf / ht.gp) / avg) * ((at.ga / at.gp) / avg) * 1.1));
  const la = Math.max(0.3, Math.min(4.2, avg * ((at.gf / at.gp) / avg) * ((ht.ga / ht.gp) / avg) * 0.9));
  $("po-home").value = ht.name; $("po-away").value = at.name;
  $("po-lh").value = lh.toFixed(2); $("po-la").value = la.toFixed(2);
  $("po-auto-status").textContent = `Auto ESPN : ${ht.name} (${fmtDec(lh)}) vs ${at.name} (${fmtDec(la)})`;
  updatePoisson(); return true;
}

async function openPoissonWithMatch(lp, h, a) {
  if ([...$("po-league").options].some((o) => o.value === lp)) $("po-league").value = lp;
  switchTab("tools", { pushHistory: true, openToolId: "tool-poisson" });
  const p = await loadStandingsForPoisson($("po-league").value);
  if (!applyAutoLambdas(p, h, a)) { $("po-home").value = h; $("po-away").value = a; updatePoisson(); }
}

$("po-league").addEventListener("change", () => loadStandingsForPoisson($("po-league").value));
$("btn-po-autofill").addEventListener("click", async () => {
  const p = await loadStandingsForPoisson($("po-league").value);
  if (applyAutoLambdas(p, $("po-sel-home").value, $("po-sel-away").value)) showToast("λ mis à jour !");
});
["po-home", "po-away", "po-lh", "po-la", "po-rho"].forEach((id) => $(id).addEventListener("input", updatePoisson));
$("po-card-1").addEventListener("click", () => lastPo && openValueCalculator(`${lastPo.home} vs ${lastPo.away} — 1`, Math.max(1.05, +(1 / lastPo.p1 + 0.1).toFixed(2)), lastPo.p1));
$("po-card-x").addEventListener("click", () => lastPo && openValueCalculator(`${lastPo.home} vs ${lastPo.away} — N`, Math.max(1.05, +(1 / lastPo.px + 0.15).toFixed(2)), lastPo.px));
$("po-card-2").addEventListener("click", () => lastPo && openValueCalculator(`${lastPo.home} vs ${lastPo.away} — 2`, Math.max(1.05, +(1 / lastPo.p2 + 0.15).toFixed(2)), lastPo.p2));
$("po-card-o25").addEventListener("click", () => lastPo && openValueCalculator(`${lastPo.home} vs ${lastPo.away} — +2,5 buts`, Math.max(1.05, +(1 / lastPo.o25 + 0.1).toFixed(2)), lastPo.o25));
$("po-card-btts").addEventListener("click", () => lastPo && openValueCalculator(`${lastPo.home} vs ${lastPo.away} — BTTS Oui`, Math.max(1.05, +(1 / lastPo.btts + 0.1).toFixed(2)), lastPo.btts));

/* ================= OUTILS : SIMULATEUR, NO-VIG, COMBINÉ, BAYÉSIEN, ESPN ================= */
function randn() { let u = 0, v = 0; while (u === 0) u = Math.random(); while (v === 0) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

function drawHist(id, vals, thr) {
  const { ctx, w, h } = setupCanvas($(id));
  const pad = { l: 16, r: 14, t: 22, b: 26 }, pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
  const minX = Math.min(...vals), maxX = Math.max(...vals), nB = 20, step = (maxX - minX) / nB || 1;
  const counts = Array(nB).fill(0);
  vals.forEach((v) => counts[Math.min(nB - 1, Math.floor((v - minX) / step))]++);
  const maxC = Math.max(1, ...counts), bw = pw / nB;
  counts.forEach((c, i) => {
    const mid = minX + (i + 0.5) * step, bh = (c / maxC) * ph;
    ctx.fillStyle = mid > thr ? "rgba(16,185,129,0.78)" : "rgba(139,92,246,0.36)";
    ctx.fillRect(pad.l + i * bw + 1, pad.t + ph - bh, Math.max(2, bw - 2), bh);
  });
  ctx.fillStyle = "#93a0b5"; ctx.font = "11px JetBrains Mono, monospace";
  ctx.textAlign = "left"; ctx.fillText(fmtDec(minX, 0), pad.l, h - 8);
  ctx.textAlign = "right"; ctx.fillText(fmtDec(maxX, 0), w - pad.r, h - 8);
}

function updateGameSim() {
  const hm = parseFloat($("gs-hmean").value) || 24, am = parseFloat($("gs-amean").value) || 21;
  const std = Math.max(0.5, parseFloat($("gs-std").value) || 10.5);
  const spread = parseFloat($("gs-spread").value) || 0, total = parseFloat($("gs-total").value) || 45;
  const rho = 0.15, N = 4000; let wins = 0, cov = 0, ov = 0; const ms = [];
  for (let i = 0; i < N; i++) {
    const z1 = randn(), z2 = rho * z1 + Math.sqrt(1 - rho * rho) * randn();
    const hs = Math.max(0, hm + std * z1), as = Math.max(0, am + std * z2), m = hs - as;
    ms.push(m); if (m > 0) wins++; if (m + spread > 0) cov++; if (hs + as > total) ov++;
  }
  $("kpi-gs-win").textContent = fmtPct(wins / N, 0); $("kpi-gs-cov").textContent = fmtPct(cov / N, 0); $("kpi-gs-ovr").textContent = fmtPct(ov / N, 0);
  drawHist("chart-game", ms, -spread);
}
function updatePropSim() {
  const line = parseFloat($("ps-line").value) || 91.5, mean = parseFloat($("ps-mean").value) || 102, std = Math.max(0.5, parseFloat($("ps-std").value) || 22);
  const N = 4000; let ov = 0; const ds = [];
  for (let i = 0; i < N; i++) { const v = Math.max(0, mean + std * randn()); ds.push(v); if (v > line) ov++; }
  const op = Math.round((ov / N) * 100);
  $("kpi-ps-over").textContent = `${op}%`; $("kpi-ps-under").textContent = `${100 - op}%`;
  drawHist("chart-prop", ds, line);
}
["gs-hmean", "gs-amean", "gs-std", "gs-spread", "gs-total"].forEach((id) => $(id).addEventListener("input", updateGameSim));
["ps-line", "ps-mean", "ps-std"].forEach((id) => $(id).addEventListener("input", updatePropSim));

let nvOdds = [2.10, 3.40, 3.60];
let parlayLegs = [{ label: "Match 1", odd: 1.85, prob: 57 }, { label: "Match 2", odd: 2.10, prob: 50 }];
function removeVigProportional(odds) { const r = odds.map((o) => 1 / o), s = r.reduce((a, b) => a + b, 0); return r.map((p) => p / s); }
function removeVigPower(odds) {
  const r = odds.map((o) => 1 / o), s = r.reduce((a, b) => a + b, 0); if (Math.abs(s - 1) < 1e-6) return r;
  let lo = s > 1 ? 1 : 0.05, hi = s > 1 ? 10 : 1;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (r.reduce((a, p) => a + Math.pow(p, m), 0) - 1 > 0) lo = m; else hi = m; }
  const k = (lo + hi) / 2; return r.map((p) => Math.pow(p, k));
}
function renderNoVig() {
  const w = $("novig-inputs"); w.innerHTML = "";
  nvOdds.forEach((v, i) => {
    const row = document.createElement("div"); row.className = "row-card-top"; row.style.marginBottom = "7px";
    row.innerHTML = `<span class="muted mono" style="width:52px;">${nvOdds.length === 3 ? ["1", "N", "2"][i] : `#${i + 1}`}</span><input type="number" step="0.01" min="1.02" value="${v}" /><button class="btn-icon">×</button>`;
    row.querySelector("input").addEventListener("input", (e) => { nvOdds[i] = parseFloat(e.target.value) || 2; updateNoVig(); });
    row.querySelector("button").addEventListener("click", () => { if (nvOdds.length > 2) { nvOdds.splice(i, 1); renderNoVig(); updateNoVig(); } });
    w.appendChild(row);
  });
}
function updateNoVig() {
  const v = nvOdds.filter((o) => o > 1.01); if (v.length < 2) return;
  const vig = (v.reduce((s, o) => s + 1 / o, 0) - 1) * 100, pr = removeVigProportional(v), pw = removeVigPower(v);
  $("novig-output").innerHTML = `<span class="badge badge-amber" style="margin-bottom:8px;">Marge : ${fmtDec(vig, 1)}%</span>
    <div class="table-wrap"><table><thead><tr><th>#</th><th>Site</th><th>Simple</th><th>Power</th></tr></thead><tbody>
    ${v.map((o, i) => `<tr><td>${v.length === 3 ? ["1", "N", "2"][i] : i + 1}</td><td class="mono">${fmtDec(o)}</td><td class="mono text-cyan">${fmtPct(pr[i], 0)}</td><td class="mono text-emerald">${fmtPct(pw[i], 0)}</td></tr>`).join("")}
    </tbody></table></div>`;
}
function renderParlay() {
  const w = $("parlay-inputs"); w.innerHTML = "";
  parlayLegs.forEach((l, i) => {
    const r = document.createElement("div"); r.className = "row-card";
    r.innerHTML = `<div class="row-card-top"><input type="text" value="${l.label}" /><button class="btn-icon">×</button></div>
      <div class="row-card-bottom"><div class="mini-field"><span>Cote</span><input type="number" step="0.01" min="1.02" value="${l.odd}" /></div><div class="mini-field"><span>Chances %</span><input type="number" step="0.5" min="1" max="99" value="${l.prob}" /></div></div>`;
    const ins = r.querySelectorAll("input");
    ins[0].addEventListener("input", (e) => { parlayLegs[i].label = e.target.value; });
    ins[1].addEventListener("input", (e) => { parlayLegs[i].odd = parseFloat(e.target.value) || 1.5; updateParlay(); });
    ins[2].addEventListener("input", (e) => { parlayLegs[i].prob = parseFloat(e.target.value) || 50; updateParlay(); });
    r.querySelector("button").addEventListener("click", () => { if (parlayLegs.length > 1) { parlayLegs.splice(i, 1); renderParlay(); updateParlay(); } });
    w.appendChild(r);
  });
}
function updateParlay() {
  let co = 1, cp = 1; parlayLegs.forEach((l) => { co *= Math.max(1.01, l.odd); cp *= Math.min(0.99, Math.max(0.01, l.prob / 100)); });
  const ev = (cp * co - 1) * 100;
  $("parlay-output").innerHTML = `<div class="grid-3"><div class="kpi"><div class="kpi-label">Cote</div><div class="kpi-val text-violet" style="font-size:16px;">${fmtDec(co)}</div></div><div class="kpi"><div class="kpi-label">Juste</div><div class="kpi-val" style="font-size:16px;">${fmtDec(1 / cp)}</div></div><div class="kpi"><div class="kpi-label">EV%</div><div class="kpi-val ${ev > 0 ? "text-emerald" : "text-rose"}" style="font-size:16px;">${fmtSigned(ev, 1, "%")}</div></div></div>`;
}
$("btn-add-odd").addEventListener("click", () => { nvOdds.push(3.5); renderNoVig(); updateNoVig(); });
$("btn-add-leg").addEventListener("click", () => { parlayLegs.push({ label: `Match ${parlayLegs.length + 1}`, odd: 1.9, prob: 54 }); renderParlay(); updateParlay(); });

let evs = [{ name: "Buteur absent", pt: 0.72, pf: 0.35 }, { name: "Cote en baisse", pt: 0.65, pf: 0.42 }];
function renderBayes() {
  const w = $("by-inputs"); w.innerHTML = "";
  evs.forEach((e, i) => {
    const r = document.createElement("div"); r.className = "row-card";
    r.innerHTML = `<div class="row-card-top"><input type="text" value="${e.name}" /><button class="btn-icon">×</button></div>
      <div class="row-card-bottom"><div class="mini-field"><span>Si vrai</span><input type="number" step="0.01" min="0.01" max="0.99" value="${e.pt}" /></div><div class="mini-field"><span>Si faux</span><input type="number" step="0.01" min="0.01" max="0.99" value="${e.pf}" /></div></div>`;
    const ins = r.querySelectorAll("input");
    ins[0].addEventListener("input", (ev) => { evs[i].name = ev.target.value; });
    ins[1].addEventListener("input", (ev) => { evs[i].pt = parseFloat(ev.target.value) || 0.5; updateBayes(); });
    ins[2].addEventListener("input", (ev) => { evs[i].pf = parseFloat(ev.target.value) || 0.5; updateBayes(); });
    r.querySelector("button").addEventListener("click", () => { evs.splice(i, 1); renderBayes(); updateBayes(); });
    w.appendChild(r);
  });
}
function updateBayes() {
  const b = Math.min(0.99, Math.max(0.01, (parseFloat($("by-base").value) || 50) / 100));
  let lo = Math.log(b / (1 - b)); evs.forEach((e) => { if (e.pt > 0 && e.pf > 0) lo += Math.log(e.pt / e.pf); });
  $("by-post").textContent = fmtPct(1 / (1 + Math.exp(-lo)), 1);
}
function updateBeta() {
  const w = parseInt($("bt-w").value, 10) || 0, l = parseInt($("bt-l").value, 10) || 0;
  $("bt-raw").textContent = w + l > 0 ? fmtPct(w / (w + l), 1) : "—";
  $("bt-shrunk").textContent = fmtPct((2 + w) / (4 + w + l), 1);
}
$("btn-add-ev").addEventListener("click", () => { evs.push({ name: "Nouvelle info", pt: 0.65, pf: 0.45 }); renderBayes(); updateBayes(); });
$("by-base").addEventListener("input", updateBayes);
["bt-w", "bt-l"].forEach((id) => $(id).addEventListener("input", updateBeta));

async function loadEspnByLeague(lp) {
  document.querySelectorAll("#league-pills .chip").forEach((c) => c.classList.toggle("active", c.dataset.league === lp));
  const box = $("espn-list"); box.innerHTML = `<div class="muted">Chargement…</div>`;
  try {
    const d = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${lp}/scoreboard`).then((r) => r.json());
    box.innerHTML = "";
    (d.events || []).forEach((ev) => {
      const comp = (ev.competitions || [])[0] || {}, cs = comp.competitors || [];
      const h = cs.find((c) => c.homeAway === "home") || cs[0], a = cs.find((c) => c.homeAway === "away") || cs[1];
      if (!h || !a) return;
      const hn = h.team?.shortDisplayName || "", an = a.team?.shortDisplayName || "";
      const st = translateStatus(ev.status?.type?.description || "");
      const sc = st === "À venir" ? "vs" : `${h.score ?? ""}–${a.score ?? ""}`;
      const o = (comp.odds || [])[0], ml = o?.moneyline || {};
      const hc = amToDec(ml.home?.close?.odds), dc = amToDec(o?.drawOdds?.moneyLine), ac = amToDec(ml.away?.close?.odds);
      const btns = [];
      if (hc) btns.push({ l: `1`, v: hc }); if (dc) btns.push({ l: "N", v: dc }); if (ac) btns.push({ l: `2`, v: ac });
      const card = document.createElement("div"); card.className = "opp-card";
      card.innerHTML = `<div class="opp-head"><strong>${hn} ${sc} ${an}</strong><span class="badge badge-cyan">${st}</span></div>
        ${btns.length ? `<div class="odds-strip">${btns.map((b) => `<button class="odd-btn" data-l="${b.l}" data-v="${b.v}"><span class="lbl">${b.l}</span><span class="val">${fmtDec(b.v)}</span></button>`).join("")}</div>` : ""}`;
      card.querySelectorAll(".odd-btn").forEach((b) => b.addEventListener("click", () => openValueCalculator(`${hn} vs ${an} — ${b.dataset.l}`, parseFloat(b.dataset.v), null)));
      box.appendChild(card);
    });
  } catch (e) { box.innerHTML = `<div class="muted">${e.message}</div>`; }
}
document.querySelectorAll("#league-pills .chip").forEach((c) => c.addEventListener("click", () => loadEspnByLeague(c.dataset.league)));

/* ================= AUDIT : PREUVES, CALIBRATION, BACKTEST PINNACLE & MC ================= */
function renderAuditStats() {
  const s = computeJournalStats();
  const trials = Math.max(1, parseInt($("tr-trials").value, 10) || 1);
  const nWL = s.wl.length;
  const avgE = nWL > 0 ? s.edges.reduce((a, b) => a + b, 0) / nWL : null;
  let tStat = null;
  if (nWL >= 2) {
    const std = Math.sqrt(s.edges.reduce((acc, e) => acc + Math.pow(e - avgE, 2), 0) / (nWL - 1));
    tStat = std > 0 ? avgE / (std / Math.sqrt(nWL)) : 0;
  }
  const reqT = trials === 1 ? 2.0 : trials < 10 ? 2.6 : 3.5;
  $("tr-tstat").textContent = tStat !== null ? fmtDec(tStat, 2) : "—";
  $("tr-bonf").textContent = `Seuil t > ${fmtDec(reqT, 1)}`;
  $("tr-avg-edge").textContent = avgE !== null ? fmtSigned(avgE * 100, 1, "%") : "—";
  $("tr-logloss").textContent = nWL > 0 ? fmtDec(s.llSum / nWL, 3) : "—";
  $("tr-needed").textContent = (avgE !== null && avgE > 0.005) ? `~${Math.ceil(Math.pow((2.33 * 0.45) / avgE, 2))}` : "—";
  let lv = 1;
  if (s.profit > 0 && nWL >= 5) lv = 2;
  if (tStat !== null && tStat > Math.max(3, reqT)) lv = 3;
  if (s.clvCount >= 10 && s.clvSum > 0) lv = 4;
  [1, 2, 3, 4].forEach((k) => $(`ev-${k}`).classList.toggle("active", k <= lv));

  const { ctx, w, h } = setupCanvas($("chart-cal"));
  const pad = { l: 38, r: 16, t: 16, b: 24 }, pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
  const xp = (x) => pad.l + x * pw, yp = (y) => pad.t + ph - y * ph;
  ctx.strokeStyle = "rgba(255,255,255,0.28)"; ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(xp(0), yp(0)); ctx.lineTo(xp(1), yp(1)); ctx.stroke(); ctx.setLineDash([]);
  if (!nWL) { ctx.fillStyle = "#66738c"; ctx.font = "12px Inter, sans-serif"; ctx.textAlign = "center"; ctx.fillText("Règle quelques paris pour tracer ta courbe", w / 2, h / 2); }
  else {
    const bins = [];
    for (let i = 0; i < 5; i++) {
      const lo = i * 0.2, hi = (i + 1) * 0.2;
      const g = s.wl.filter((b) => (b.prob >= lo && b.prob < hi) || (i === 4 && b.prob === 1));
      if (!g.length) continue;
      bins.push({ f: g.reduce((a, b) => a + b.prob, 0) / g.length, o: g.reduce((a, b) => a + (b.status === "win" ? 1 : 0), 0) / g.length });
    }
    if (bins.length >= 2) {
      ctx.beginPath(); bins.forEach((b, i) => (i ? ctx.lineTo(xp(b.f), yp(b.o)) : ctx.moveTo(xp(b.f), yp(b.o))));
      ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2.2; ctx.stroke();
    }
    bins.forEach((b) => { ctx.fillStyle = "#10b981"; ctx.beginPath(); ctx.arc(xp(b.f), yp(b.o), 5, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.2; ctx.stroke(); });
  }

  const bks = [{ n: "Outsider > 4,0", lo: 0, hi: 0.25 }, { n: "2,2 – 4,0", lo: 0.25, hi: 0.45 }, { n: "1,55 – 2,2", lo: 0.45, hi: 0.65 }, { n: "Favori < 1,55", lo: 0.65, hi: 1.01 }];
  $("bias-table").innerHTML = `<table><thead><tr><th>Tranche</th><th>Paris</th><th>Écart moy.</th></tr></thead><tbody>${bks.map((bk) => {
    const g = s.wl.filter((b) => { const p = 1 / b.odd; return p >= bk.lo && p < bk.hi; });
    if (!g.length) return `<tr><td>${bk.n}</td><td class="dim">0</td><td class="dim">—</td></tr>`;
    const avg = g.reduce((acc, b) => acc + ((b.status === "win" ? 1 : 0) - 1 / b.odd), 0) / g.length;
    return `<tr><td>${bk.n}</td><td class="mono">${g.length}</td><td class="mono ${avg >= 0 ? "text-emerald" : "text-rose"}">${fmtSigned(avg * 100, 1, "%")}</td></tr>`;
  }).join("")}</tbody></table>`;
}
$("tr-trials").addEventListener("input", renderAuditStats);

async function loadRealBacktestReport() {
  try {
    const rep = await fetch("data/backtest_report.json?v=8").then((r) => r.json());
    const hs = rep.holdout_summary, trials = rep.strategy_trials || [];
    $("bt-real-meta").textContent = `${hs.n_in_sample} In-Sample · ${hs.n_holdout} Holdout (${hs.holdout_range})`;
    $("bt-real-brier").textContent = `${fmtDec(hs.brier_model, 3)} / ${fmtDec(hs.brier_pinnacle_open, 3)}`;
    $("bt-real-bss").textContent = `BSS ${fmtSigned(hs.bss_vs_pinnacle_open, 4, "")}`;
    $("bt-real-clv").textContent = fmtSigned(hs.clv_mean_pct, 2, "%");
    $("bt-real-clv").className = `kpi-val ${(hs.clv_mean_pct || 0) > 0 ? "text-emerald" : "text-rose"}`;
    $("bt-real-clvt").textContent = `t = ${fmtDec(hs.clv_t_stat, 2)}`;
    $("bt-real-yield").textContent = fmtSigned(hs.yield_pct, 1, "%");
    $("bt-real-trades").textContent = `${hs.n_trades} trades`;
    $("bt-real-bonf").textContent = hs.passes_bonferroni ? "OUI" : "NON";
    $("bt-real-dsr").textContent = `M=${hs.total_trials_m}`;
    $("bt-real-verdict").textContent = `CLV négative (${fmtSigned(hs.clv_mean_pct, 2, "%")}) face à Pinnacle : le modèle buts seuls ne bat pas encore la clôture Pinnacle. Utilise la comparaison Pinnacle sans marge vs FR.`;
    $("bt-trials-table").innerHTML = `<table><thead><tr><th>Essai</th><th>Stratégie</th><th>BSS</th><th>CLV%</th><th>Bonf.</th></tr></thead><tbody>${trials.map((t) => `<tr><td class="mono dim">${t.trial_id}</td><td class="mono" style="font-size:11px;">${t.strategy_name}</td><td class="mono">${fmtSigned(t.bss_vs_pinnacle_open, 3, "")}</td><td class="mono ${t.clv_mean_pct > 0 ? "text-emerald" : "text-rose"}">${fmtSigned(t.clv_mean_pct, 1, "%")}</td><td><span class="badge ${t.passes_bonferroni ? "badge-emerald" : "badge-rose"}">${t.passes_bonferroni ? "OUI" : "NON"}</span></td></tr>`).join("")}</tbody></table>`;
  } catch { /* ignore */ }
}

function runMC() {
  const wr = (parseFloat($("mc-wr").value) || 55) / 100, odd = parseFloat($("mc-odd").value) || 1.95, st = (parseFloat($("mc-stake").value) || 2) / 100;
  const N = Math.min(1000, Math.max(50, parseInt($("mc-n").value, 10) || 300)), P = 600, paths = [], mdds = [];
  for (let p = 0; p < P; p++) {
    let eq = 1, pk = 1, md = 0; const arr = [1];
    for (let t = 1; t <= N; t++) { eq *= Math.max(1e-4, Math.random() < wr ? 1 + st * (odd - 1) : 1 - st); if (eq > pk) pk = eq; md = Math.max(md, (pk - eq) / pk); arr.push(eq); }
    paths.push(arr); mdds.push(md);
  }
  const q = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor((p / 100) * a.length))];
  $("mc-med").textContent = `${fmtDec(q(paths.map((p) => p[N]), 50))}×`;
  $("mc-p5").textContent = `${fmtDec(q(paths.map((p) => p[N]), 5))}×`;
  $("mc-dd").textContent = fmtPct(q(mdds, 95), 0);
  const { ctx, w, h } = setupCanvas($("chart-mc"));
  const pad = { l: 38, r: 12, t: 16, b: 24 }, pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
  const steps = []; for (let t = 0; t <= N; t += Math.max(1, Math.floor(N / 24))) { const c = paths.map((p) => p[t]); steps.push({ t, p5: q(c, 5), p50: q(c, 50), p95: q(c, 95) }); }
  const maxY = Math.max(1.4, ...steps.map((s) => s.p95)) * 1.05, minY = Math.min(0.7, ...steps.map((s) => s.p5)) * 0.92;
  const xp = (t) => pad.l + (t / N) * pw, yp = (y) => pad.t + ph - ((y - minY) / (maxY - minY || 1)) * ph;
  ctx.beginPath(); steps.forEach((s, i) => (i ? ctx.lineTo(xp(s.t), yp(s.p95)) : ctx.moveTo(xp(s.t), yp(s.p95))));
  for (let i = steps.length - 1; i >= 0; i--) ctx.lineTo(xp(steps[i].t), yp(steps[i].p5));
  ctx.closePath(); ctx.fillStyle = "rgba(139,92,246,0.2)"; ctx.fill();
  ctx.beginPath(); steps.forEach((s, i) => (i ? ctx.lineTo(xp(s.t), yp(s.p50)) : ctx.moveTo(xp(s.t), yp(s.p50))));
  ctx.strokeStyle = "#10b981"; ctx.lineWidth = 2.4; ctx.stroke();
}
$("btn-run-mc").addEventListener("click", runMC);
$("btn-copy-mcp").addEventListener("click", async () => { await navigator.clipboard.writeText($("mcp-pre").textContent); showToast("Config MCP copiée !"); });

/* ================= DÉMARRAGE (ZÉRO APPEL API PAYANTE) ================= */
$("glossary-grid").innerHTML = Object.values(GLOSSARY).map((g) => `<div class="glossary-card"><strong>${g.title}</strong><p>${g.body}</p></div>`).join("");
renderNoVig(); renderParlay(); renderBayes(); updateHeaderBack();
window.DestinyApi.loadLocalCache().then(() => {
  renderLeagueCheckboxes();
  renderQuotaAndSummary();
  renderOppsFeed();
});
loadFreeEspnSignals();
loadEspnByLeague("soccer/fra.1");
loadStandingsForPoisson("soccer/fra.1");
updateValueBet(); updatePoisson(); updateGameSim(); updatePropSim();
