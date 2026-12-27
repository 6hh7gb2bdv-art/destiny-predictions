/* Destiny Sports — Application 100% en français, optimisée iPhone + PC, infobulles "?" intégrées */

const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "destiny_sports_bets_v1";

/* ================= DICTIONNAIRE SIMPLE POUR LES "?" ================= */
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
  setTimeout(() => el.classList.remove("show"), 2600);
}

function fmtPct(v, d = 1) { return (v === null || v === undefined || Number.isNaN(v)) ? "—" : `${(v * 100).toFixed(d).replace(".", ",")}%`; }
function fmtSigned(v, d = 2, suffix = "%") {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return `${v >= 0 ? "+" : ""}${v.toFixed(d).replace(".", ",")}${suffix}`;
}
function fmtDec(v, d = 2) {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return v.toFixed(d).replace(".", ",");
}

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
  if (s.includes("in progress") || s.includes("'") || s.includes("qtr") || s.includes("1st") || s.includes("2nd")) return "En cours";
  return raw;
}

function setupCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.parentElement.getBoundingClientRect();
  const w = Math.max(240, rect.width);
  const h = Math.max(180, rect.height);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}

/* ================= MENU TIROIR MOBILE (iPhone) ================= */
function openDrawer() {
  $("sidebar").classList.add("open");
  $("drawer-overlay").classList.add("open");
}
function closeDrawer() {
  $("sidebar").classList.remove("open");
  $("drawer-overlay").classList.remove("open");
}
$("btn-menu-open").addEventListener("click", openDrawer);
$("btn-menu-close").addEventListener("click", closeDrawer);
$("drawer-overlay").addEventListener("click", closeDrawer);
$("btn-mobile-guide").addEventListener("click", () => switchView("guide"));

/* ================= FENÊTRE D'AIDE "?" ================= */
function openHelp(termKey) {
  const entry = GLOSSARY[termKey];
  if (!entry) return;
  $("help-modal-title").textContent = entry.title;
  $("help-modal-body").textContent = entry.body;
  $("help-modal-example").textContent = entry.example;
  $("help-modal-backdrop").classList.add("open");
}
function closeHelp() {
  $("help-modal-backdrop").classList.remove("open");
}
$("help-modal-close").addEventListener("click", closeHelp);
$("help-modal-backdrop").addEventListener("click", (e) => {
  if (e.target === $("help-modal-backdrop")) closeHelp();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { closeHelp(); closeDrawer(); closeMatchModal(); closeSettingsModal(); }
});
document.addEventListener("click", (e) => {
  const btn = e.target.closest(".help-btn");
  if (btn) {
    e.preventDefault();
    e.stopPropagation();
    openHelp(btn.dataset.term);
  }
});

function renderGlossaryGrid() {
  const grid = $("glossary-grid");
  if (!grid) return;
  grid.innerHTML = Object.values(GLOSSARY)
    .map((g) => `<div class="glossary-card"><strong>${g.title}</strong><p>${g.body}</p></div>`)
    .join("");
}

/* ================= NAVIGATION AVEC HISTORIQUE & BOUTON RETOUR ================= */
const viewHistory = [];
let activeView = "deals";

function updateMobileHeaderButtons() {
  const backBtn = $("btn-mobile-back");
  const menuBtn = $("btn-menu-open");
  const mark = $("mobile-brand-mark");
  const showBack = viewHistory.length > 0;
  backBtn.classList.toggle("visible", showBack);
  menuBtn.style.display = showBack ? "none" : "grid";
  mark.style.display = showBack ? "none" : "grid";
}

function goBack() {
  if (!viewHistory.length) return;
  const prev = viewHistory.pop();
  switchView(prev, { pushHistory: false });
}

$("btn-mobile-back").addEventListener("click", goBack);

function switchView(name, { pushHistory = true } = {}) {
  closeDrawer();
  if (pushHistory && name !== activeView) {
    viewHistory.push(activeView);
  }
  activeView = name;
  updateMobileHeaderButtons();

  document.querySelectorAll(".nav-btn").forEach((b) => {
    const isAct = b.dataset.view === name;
    b.classList.toggle("active", isAct);
    if (isAct && b.dataset.title) $("mobile-page-title").textContent = b.dataset.title;
  });
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${name}`));
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (name === "deals" && !allDeals.length) scanAllLeagues();
  if (name === "live") loadLeague(currentLeague);
  if (name === "value") updateValueBet();
  if (name === "poisson") { loadStandingsForPoisson($("po-league")?.value || "soccer/fra.1"); updatePoisson(); }
  if (name === "sims") { updateGameSim(); updatePropSim(); }
  if (name === "novig") { updateNoVig(); updateParlay(); }
  if (name === "tracker") { renderTracker(); runMC(); loadRealBacktestReport(); }
  if (name === "bayes") { updateBayes(); updateBeta(); }
}

document.querySelectorAll(".nav-btn").forEach((btn) => btn.addEventListener("click", () => {
  // Clic depuis le menu latéral = reset de l'historique (navigation principale)
  viewHistory.length = 0;
  switchView(btn.dataset.view, { pushHistory: false });
}));

/* ================= 0. MEILLEURES OCCASIONS DU JOUR ================= */
const SCAN_LEAGUES = [
  { path: "soccer/fra.1", label: "Ligue 1", sport: "soccer" },
  { path: "soccer/eng.1", label: "Premier League", sport: "soccer" },
  { path: "soccer/uefa.champions", label: "Ligue des Champions", sport: "soccer" },
  { path: "soccer/esp.1", label: "Liga", sport: "soccer" },
  { path: "soccer/ita.1", label: "Serie A", sport: "soccer" },
  { path: "soccer/ger.1", label: "Bundesliga", sport: "soccer" },
  { path: "football/nfl", label: "NFL", sport: "us" },
  { path: "basketball/nba", label: "NBA", sport: "us" },
  { path: "hockey/nhl", label: "NHL", sport: "us" },
];

let allDeals = [];
let dealsFilter = "all";

async function scanAllLeagues() {
  $("deals-status").textContent = "Analyse des 9 championnats en cours…";
  $("deals-container").innerHTML = "";
  const results = await Promise.allSettled(
    SCAN_LEAGUES.map((lg) =>
      fetch(`https://site.api.espn.com/apis/site/v2/sports/${lg.path}/scoreboard`)
        .then((r) => r.json())
        .then((data) => ({ lg, events: data.events || [] }))
    )
  );

  let totalMatches = 0;
  let bestDropPct = 0;
  let bestVig = 999;
  const deals = [];

  results.forEach((res) => {
    if (res.status !== "fulfilled") return;
    const { lg, events } = res.value;
    totalMatches += events.length;

    events.forEach((ev) => {
      const comp = (ev.competitions || [])[0] || {};
      const competitors = comp.competitors || [];
      const home = competitors.find((c) => c.homeAway === "home") || competitors[0];
      const away = competitors.find((c) => c.homeAway === "away") || competitors[1];
      if (!home || !away) return;

      const rawStatus = String(ev.status?.type?.description || ev.status?.type?.shortDetail || "");
      const statusFr = translateStatus(rawStatus);
      // Ignorer les matchs déjà terminés dans les meilleures occasions du jour
      if (statusFr === "Terminé") return;

      const o = (comp.odds || [])[0];
      if (!o) return;

      const hName = home.team?.shortDisplayName || home.team?.displayName || "Domicile";
      const aName = away.team?.shortDisplayName || away.team?.displayName || "Extérieur";
      const dateStr = ev.date ? new Date(ev.date).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";

      const ml = o.moneyline || {};
      const hClose = amToDec(ml.home?.close?.odds);
      const hOpen = amToDec(ml.home?.open?.odds);
      const aClose = amToDec(ml.away?.close?.odds);
      const aOpen = amToDec(ml.away?.open?.odds);
      const dClose = amToDec(o.drawOdds?.moneyLine);

      const mls = [hClose, dClose, aClose].filter((x) => x && x > 1);
      if (mls.length < 2) return;
      const vig = (mls.reduce((s, x) => s + 1 / x, 0) - 1) * 100;
      if (vig < bestVig) bestVig = vig;
      const fairProbs = removeVigProportional(mls);

      const candidates = [];
      let fi = 0;
      if (hClose) candidates.push({ side: `Victoire ${hName} (1)`, odd: hClose, open: hOpen, fairP: fairProbs[fi++] });
      if (dClose) candidates.push({ side: "Match nul (N)", odd: dClose, open: null, fairP: fairProbs[fi++] });
      if (aClose) candidates.push({ side: `Victoire ${aName} (2)`, odd: aClose, open: aOpen, fairP: fairProbs[fi++] });

      candidates.forEach((c) => {
        // Calcul de la baisse en probabilité implicite (ex: 2.40 -> 2.10 = +6.0 pts de confiance)
        const openImp = c.open && c.open > 1 ? 1 / c.open : null;
        const closeImp = 1 / c.odd;
        const dropPct = openImp !== null ? ((closeImp - openImp) * 100) : 0; // > 0 = cote a baissé (argent malin)
        const oddDiff = c.open ? c.odd - c.open : 0;
        if (dropPct > bestDropPct) bestDropPct = dropPct;

        // Score de pertinence sur 100 (mouvement + faible marge)
        let score = 45;
        if (dropPct > 0) score += Math.min(35, dropPct * 6.5);
        if (vig < 5) score += 20;
        else if (vig < 7) score += 10;
        score = Math.min(98, Math.round(score));

        const isStrongDrop = dropPct >= 1.5;
        const isLowVig = vig < 6.0;
        if (!isStrongDrop && !isLowVig) return;

        let reason = "";
        let tag = "Marge basse";
        let tagCls = "badge-cyan";
        if (isStrongDrop && isLowVig) {
          reason = `Forte baisse de cote (${fmtDec(c.open)} → ${fmtDec(c.odd)}, +${fmtDec(dropPct, 1)} pts de confiance) sur un marché à faible marge (${fmtDec(vig, 1)}%).`;
          tag = "Signal fort";
          tagCls = "badge-emerald";
        } else if (isStrongDrop) {
          reason = `La cote a nettement baissé depuis l'ouverture (${fmtDec(c.open)} → ${fmtDec(c.odd)}, +${fmtDec(dropPct, 1)} pts). Le marché fait de plus en plus confiance à ce choix.`;
          tag = "Cote en baisse";
          tagCls = "badge-violet";
        } else {
          reason = `Marge du site réduite (${fmtDec(vig, 1)}%) : cote proche de la vraie probabilité (${fmtPct(c.fairP, 1)}).`;
        }

        deals.push({
          eventId: ev.id,
          leaguePath: lg.path,
          leagueLabel: lg.label,
          sport: lg.sport,
          dateStr,
          statusFr,
          matchLabel: `${hName} vs ${aName}`,
          homeTeam: hName,
          awayTeam: aName,
          pick: c.side,
          odd: c.odd,
          openOdd: c.open,
          oddDiff,
          dropPct,
          fairP: c.fairP,
          fairOdd: 1 / c.fairP,
          vig,
          score,
          tag,
          tagCls,
          reason,
          isStrongDrop,
          isLowVig,
        });
      });
    });
  });

  deals.sort((a, b) => b.score - a.score || b.dropPct - a.dropPct || a.vig - b.vig);
  allDeals = deals;

  $("deals-total-matches").textContent = String(totalMatches);
  $("deals-total-picks").textContent = String(deals.length);
  $("deals-best-drop").textContent = bestDropPct > 0 ? `+${fmtDec(bestDropPct, 1)} pts` : "Stable";
  $("deals-best-vig").textContent = bestVig < 999 ? `${fmtDec(bestVig, 1)}%` : "—";

  renderDeals();
}

function renderDeals() {
  const box = $("deals-container");
  const filtered = allDeals.filter((d) => {
    if (dealsFilter === "drop") return d.isStrongDrop;
    if (dealsFilter === "lowvig") return d.isLowVig;
    if (dealsFilter === "soccer") return d.sport === "soccer";
    return true;
  });

  $("deals-status").textContent = filtered.length
    ? `${filtered.length} occasion(s) affichée(s) · classées par précision du signal`
    : "Aucune occasion ne correspond à ce filtre pour le moment.";

  box.innerHTML = "";
  if (!filtered.length) {
    box.innerHTML = `<div class="card muted">Essaie le filtre « Toutes les occasions » ou clique sur « Matchs & Cotes en direct » pour consulter tous les matchs.</div>`;
    return;
  }

  filtered.slice(0, 18).forEach((d) => {
    const card = document.createElement("div");
    card.className = "deal-card";
    const movTxt = d.openOdd ? `${fmtDec(d.openOdd)} → ${fmtDec(d.odd)}` : "Stable";
    card.innerHTML = `
      <div class="deal-head">
        <span class="dim" style="font-size:11.5px;">${d.leagueLabel} · ${d.dateStr}</span>
        <span class="badge ${d.tagCls}">${d.tag} · ${d.score}/100</span>
      </div>
      <div>
        <div class="deal-pick">${d.pick}</div>
        <div class="deal-match">${d.matchLabel} · ${d.statusFr}</div>
      </div>
      <div class="deal-stats">
        <div class="deal-stat"><span>Cote actuelle</span><strong class="text-emerald">${fmtDec(d.odd)}</strong></div>
        <div class="deal-stat"><span>Cote juste</span><strong class="text-violet">${fmtDec(d.fairOdd)}</strong></div>
        <div class="deal-stat"><span>Mouvement</span><strong class="muted" style="font-size:12px;">${movTxt}</strong></div>
      </div>
      <div class="deal-reason">${d.reason}</div>
      <div class="deal-actions">
        <button class="btn btn-primary btn-sm" style="flex:1;" data-act="analyze">Analyser ce pari →</button>
        <button class="btn btn-sm" data-act="details">Infos & Joueurs</button>
      </div>
    `;
    card.querySelector('[data-act="analyze"]').addEventListener("click", () => {
      sendToValueBet(`${d.matchLabel} — ${d.pick}`, d.odd, d.fairP);
    });
    card.querySelector('[data-act="details"]').addEventListener("click", () => {
      openMatchDetails(d.leaguePath, d.eventId, d.homeTeam, d.awayTeam);
    });
    box.appendChild(card);
  });
}

document.querySelectorAll("#deals-filters .pill").forEach((p) => {
  p.addEventListener("click", () => {
    dealsFilter = p.dataset.filter;
    document.querySelectorAll("#deals-filters .pill").forEach((x) => x.classList.toggle("active", x === p));
    renderDeals();
  });
});
$("btn-scan-deals").addEventListener("click", scanAllLeagues);

/* ================= FICHE DÉTAILS & JOUEURS DU MATCH (ESPN SUMMARY) ================= */
function closeMatchModal() { $("match-modal-backdrop").classList.remove("open"); }
$("match-modal-close").addEventListener("click", closeMatchModal);
$("match-modal-backdrop").addEventListener("click", (e) => { if (e.target === $("match-modal-backdrop")) closeMatchModal(); });

async function openMatchDetails(leaguePath, eventId, homeName, awayName) {
  $("match-modal-title").textContent = `${homeName} vs ${awayName}`;
  $("match-modal-content").innerHTML = `<div class="muted">Chargement des stats, forme et joueurs clés…</div>`;
  $("match-modal-backdrop").classList.add("open");
  try {
    const resp = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${leaguePath}/summary?event=${eventId}`);
    const data = await resp.json();
    let html = "";

    // Forme récente (5 derniers matchs)
    const lastFive = data.lastFiveGames || [];
    if (lastFive.length) {
      html += `<div style="margin-bottom:14px;"><strong style="color:#fff; font-size:13px;">Forme récente (5 derniers matchs)</strong>`;
      lastFive.forEach((teamBlock) => {
        const tName = teamBlock.team?.shortDisplayName || teamBlock.team?.displayName || "Équipe";
        const badges = (teamBlock.events || []).slice(0, 5).map((g) => {
          const res = (g.gameResult || "").toUpperCase();
          const cls = res === "W" ? "form-W" : res === "D" ? "form-D" : "form-L";
          const lbl = res === "W" ? "V" : res === "D" ? "N" : "D";
          return `<span class="form-dot ${cls}">${lbl}</span>`;
        }).join("");
        html += `<div class="form-row"><span>${tName}</span><div class="form-badges">${badges || "—"}</div></div>`;
      });
      html += `</div>`;
    }

    // Joueurs leaders
    const leaders = data.leaders || [];
    let leaderItems = "";
    leaders.slice(0, 2).forEach((teamL) => {
      const tName = teamL.team?.shortDisplayName || teamL.team?.displayName || "";
      (teamL.leaders || []).slice(0, 3).forEach((cat) => {
        const top = (cat.leaders || [])[0];
        if (!top) return;
        const athlete = top.athlete?.shortName || top.athlete?.displayName || "Joueur";
        const val = top.displayValue || "";
        const catName = cat.shortDisplayName || cat.displayName || "";
        leaderItems += `<div class="leader-item"><span><strong>${athlete}</strong> <span class="dim">(${tName})</span></span><span class="mono text-emerald">${catName} : ${val}</span></div>`;
      });
    });
    if (leaderItems) {
      html += `<div style="margin-bottom:14px;"><strong style="color:#fff; font-size:13px;">Joueurs clés (données publiques ESPN)</strong>${leaderItems}</div>`;
    }

    // Action rapide vers Modèle Football
    if (leaguePath.startsWith("soccer/")) {
      html += `<button class="btn btn-primary btn-block" id="btn-modal-to-poisson">Ouvrir dans le Modèle Football (1-N-2)</button>`;
    }
    html += `<p class="dim" style="font-size:11.8px; margin-top:10px; line-height:1.45;">Note : les cotes détaillées de type Unibet (buteurs, cartons, corners, MyMatch) ne sont pas diffusées en API publique gratuite.</p>`;

    $("match-modal-content").innerHTML = html || `<div class="muted">Peu de statistiques disponibles pour ce match pour le moment.</div>`;
    const btnPo = $("btn-modal-to-poisson");
    if (btnPo) {
      btnPo.addEventListener("click", () => {
        closeMatchModal();
        openPoissonWithMatch(leaguePath, homeName, awayName);
      });
    }
  } catch (e) {
    $("match-modal-content").innerHTML = `<div class="alert alert-amber">Impossible de charger les détails : ${e.message}</div>`;
  }
}

/* ================= 1. MATCHS & COTES EN DIRECT ================= */
let currentLeague = "soccer/fra.1";

function movementTag(openDec, closeDec) {
  if (!openDec || !closeDec) return "";
  const diff = closeDec - openDec;
  if (Math.abs(diff) < 0.02) return `<span class="mov dim">stable</span>`;
  const arrow = diff < 0 ? "↘" : "↗";
  const cls = diff < 0 ? "text-emerald" : "text-rose";
  return `<span class="mov ${cls}">${arrow} ${fmtDec(openDec)}</span>`;
}

function sendToValueBet(label, decOdd, fairProb = null, meta = null) {
  pendingBetMeta = meta || { leagueKey: null, oddsKey: null };
  $("vb-label").value = label;
  $("vb-odds").value = decOdd.toFixed(2);
  $("vb-am").value = decToAm(decOdd);
  const p = fairProb !== null ? fairProb : Math.min(0.95, Math.max(0.05, 1 / decOdd));
  $("vb-prob").value = (p * 100).toFixed(1);
  $("vb-prob-range").value = (p * 100).toFixed(1);
  switchView("value");
  showToast(`Cote ${fmtDec(decOdd)} chargée !`);
}

async function loadLeague(leaguePath) {
  currentLeague = leaguePath;
  document.querySelectorAll("#league-pills .pill").forEach((p) => p.classList.toggle("active", p.dataset.league === leaguePath));
  $("live-status").textContent = "Chargement des matchs et des cotes en direct…";
  const box = $("matches-container");
  box.innerHTML = "";
  try {
    const resp = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${leaguePath}/scoreboard`);
    const data = await resp.json();
    const events = data.events || [];
    $("live-status").textContent = `${events.length} match(s) trouvé(s) · Source : ESPN / DraftKings`;
    if (!events.length) {
      box.innerHTML = `<div class="card muted">Aucun match prévu aujourd'hui dans ce championnat.</div>`;
      return;
    }
    events.forEach((ev) => {
      const comp = (ev.competitions || [])[0] || {};
      const competitors = comp.competitors || [];
      const home = competitors.find((c) => c.homeAway === "home") || competitors[0];
      const away = competitors.find((c) => c.homeAway === "away") || competitors[1];
      if (!home || !away) return;

      const hName = home.team?.shortDisplayName || home.team?.displayName || "Domicile";
      const aName = away.team?.shortDisplayName || away.team?.displayName || "Extérieur";
      const hScore = home.score !== undefined && home.score !== "" ? home.score : "";
      const aScore = away.score !== undefined && away.score !== "" ? away.score : "";
      const rawStatus = String(ev.status?.type?.description || ev.status?.type?.shortDetail || "");
      const status = translateStatus(rawStatus);
      const isUpcoming = status === "À venir" || rawStatus.toLowerCase().includes("scheduled") || rawStatus.toLowerCase().includes("pre");
      const scoreDisplay = (!isUpcoming && hScore !== "" && aScore !== "") ? `${hScore} – ${aScore}` : "vs";
      const dateStr = ev.date ? new Date(ev.date).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";

      const o = (comp.odds || [])[0];
      let oddsHtml = `<div class="dim" style="font-size:12px;">Cotes pas encore publiées pour ce match</div>`;
      const buttons = [];

      if (o) {
        const ml = o.moneyline || {};
        const hClose = amToDec(ml.home?.close?.odds);
        const hOpen = amToDec(ml.home?.open?.odds);
        const aClose = amToDec(ml.away?.close?.odds);
        const aOpen = amToDec(ml.away?.open?.odds);
        const dClose = amToDec(o.drawOdds?.moneyLine);
        const overDec = amToDec(o.total?.over?.close?.odds);
        const underDec = amToDec(o.total?.under?.close?.odds);
        const line = o.overUnder;

        const mls = [hClose, dClose, aClose].filter((x) => x && x > 1);
        const vig = mls.length >= 2 ? (mls.reduce((s, x) => s + 1 / x, 0) - 1) * 100 : null;
        const fairList = mls.length >= 2 ? removeVigProportional(mls) : [];
        let fIdx = 0;

        if (hClose) buttons.push({ lbl: `1 · ${hName}`, val: hClose, open: hOpen, fair: fairList[fIdx++] ?? null, desc: `${hName} vs ${aName} — Victoire ${hName}` });
        if (dClose) buttons.push({ lbl: "N · Nul", val: dClose, open: null, fair: fairList[fIdx++] ?? null, desc: `${hName} vs ${aName} — Match nul` });
        if (aClose) buttons.push({ lbl: `2 · ${aName}`, val: aClose, open: aOpen, fair: fairList[fIdx++] ?? null, desc: `${hName} vs ${aName} — Victoire ${aName}` });
        if (line && overDec) buttons.push({ lbl: `Plus ${line}`, val: overDec, open: null, fair: null, desc: `${hName} vs ${aName} — Plus de ${line}` });
        if (line && underDec) buttons.push({ lbl: `Moins ${line}`, val: underDec, open: null, fair: null, desc: `${hName} vs ${aName} — Moins de ${line}` });

        const vigBadge = vig !== null ? `<span class="badge ${vig < 5 ? "badge-emerald" : "badge-amber"}">Marge ${fmtDec(vig, 1)}%</span>` : "";
        oddsHtml = `
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:7px; gap:6px;">
            <span class="dim" style="font-size:11px;">${o.provider?.name || "DraftKings"}</span>
            ${vigBadge}
          </div>
          <div class="odds-strip">
            ${buttons.map((b, i) => `<button class="odd-btn" data-idx="${i}"><span class="lbl">${b.lbl}</span><span class="val">${fmtDec(b.val)}</span>${movementTag(b.open, b.val)}</button>`).join("")}
          </div>
        `;
      }

      const card = document.createElement("div");
      card.className = "match-card";
      card.innerHTML = `
        <div class="match-meta"><span>${dateStr}</span><span class="badge badge-cyan">${status}</span></div>
        <div class="match-teams">
          <div class="team-name">${hName}</div>
          <div class="team-score">${scoreDisplay}</div>
          <div class="team-name" style="text-align:right;">${aName}</div>
        </div>
        ${oddsHtml}
        <div class="match-footer-actions">
          <button class="btn btn-sm" style="flex:1;" data-act="details">Infos & Joueurs</button>
          ${leaguePath.startsWith("soccer/") ? `<button class="btn btn-sm" data-act="poisson">Modèle 1-N-2</button>` : ""}
        </div>
      `;
      card.querySelectorAll(".odd-btn").forEach((b) => {
        b.addEventListener("click", () => {
          const item = buttons[parseInt(b.dataset.idx, 10)];
          sendToValueBet(item.desc, item.val, item.fair);
        });
      });
      card.querySelector('[data-act="details"]').addEventListener("click", () => {
        openMatchDetails(leaguePath, ev.id, hName, aName);
      });
      const bPo = card.querySelector('[data-act="poisson"]');
      if (bPo) {
        bPo.addEventListener("click", () => {
          openPoissonWithMatch(leaguePath, hName, aName);
        });
      }
      box.appendChild(card);
    });
  } catch (e) {
    $("live-status").textContent = `Impossible de charger les matchs : ${e.message}`;
  }
}

document.querySelectorAll("#league-pills .pill").forEach((p) => p.addEventListener("click", () => loadLeague(p.dataset.league)));
$("btn-refresh-live").addEventListener("click", () => loadLeague(currentLeague));

/* ================= 2. PARI RENTABLE & MISE ================= */
function drawKellyChart(odd, prob, recStake, fullK) {
  const { ctx, w, h } = setupCanvas($("chart-kelly"));
  const pad = { l: 48, r: 20, t: 22, b: 30 };
  const pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;

  if (fullK <= 0) {
    ctx.fillStyle = "#616d84"; ctx.font = "13px Inter, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("Gain attendu ≤ 0 : passe ce pari", w / 2, h / 2);
    return;
  }

  const b = odd - 1;
  const maxX = Math.min(0.6, Math.max(fullK * 2.3, 0.15));
  const pts = [];
  for (let i = 0; i <= 50; i++) {
    const f = (maxX * i) / 50;
    const g = (prob * Math.log(Math.max(1e-9, 1 + f * b)) + (1 - prob) * Math.log(Math.max(1e-9, 1 - f))) * 100;
    pts.push({ f, g });
  }
  const minY = Math.min(0, ...pts.map((p) => p.g)) * 1.15;
  const maxY = Math.max(0.05, ...pts.map((p) => p.g)) * 1.25;
  const xp = (x) => pad.l + (x / maxX) * pw;
  const yp = (y) => pad.t + ph - ((y - minY) / (maxY - minY || 1)) * ph;

  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  for (let i = 0; i <= 4; i++) { const y = pad.t + (ph / 4) * i; ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke(); }
  ctx.strokeStyle = "rgba(255,255,255,0.22)"; ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(pad.l, yp(0)); ctx.lineTo(w - pad.r, yp(0)); ctx.stroke(); ctx.setLineDash([]);

  const grad = ctx.createLinearGradient(0, pad.t, 0, h - pad.b);
  grad.addColorStop(0, "rgba(16,185,129,0.28)"); grad.addColorStop(1, "rgba(16,185,129,0.01)");
  ctx.beginPath(); ctx.moveTo(xp(0), yp(0));
  pts.forEach((p) => ctx.lineTo(xp(p.f), yp(p.g)));
  ctx.lineTo(xp(maxX), yp(0)); ctx.closePath(); ctx.fillStyle = grad; ctx.fill();

  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(xp(p.f), yp(p.g)) : ctx.lineTo(xp(p.f), yp(p.g))));
  ctx.strokeStyle = "#10b981"; ctx.lineWidth = 2.4; ctx.stroke();

  const fkPt = pts.reduce((a, c) => (Math.abs(c.f - fullK) < Math.abs(a.f - fullK) ? c : a));
  ctx.strokeStyle = "rgba(245,158,11,0.55)"; ctx.setLineDash([3, 3]);
  ctx.beginPath(); ctx.moveTo(xp(fullK), pad.t); ctx.lineTo(xp(fullK), h - pad.b); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = "#f59e0b"; ctx.beginPath(); ctx.arc(xp(fkPt.f), yp(fkPt.g), 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.font = "11px JetBrains Mono, monospace"; ctx.textAlign = "center";
  ctx.fillText(`Max ${(fullK * 100).toFixed(1)}%`, xp(fullK), pad.t + 11);

  if (recStake > 0) {
    const curPt = pts.reduce((a, c) => (Math.abs(c.f - recStake) < Math.abs(a.f - recStake) ? c : a));
    ctx.fillStyle = "#10b981"; ctx.beginPath(); ctx.arc(xp(curPt.f), yp(curPt.g), 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.stroke();
  }

  ctx.fillStyle = "#93a0b5"; ctx.textAlign = "right";
  ctx.fillText(`${maxY.toFixed(2)}%`, pad.l - 6, pad.t + 8);
  ctx.fillText("0%", pad.l - 6, yp(0) + 4);
  ctx.textAlign = "center";
  ctx.fillText("0%", pad.l, h - 10);
  ctx.fillText(`${(maxX * 100).toFixed(0)}%`, w - pad.r, h - 10);
}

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
  const commPct = (parseFloat($("vb-comm").value) || 0) / 100;
  const days = Math.max(0.05, parseFloat($("vb-days").value) || 1);
  const themeUsed = (parseFloat($("vb-theme-used").value) || 0) / 100;
  const themeCap = (parseFloat($("vb-theme-cap").value) || 15) / 100;
  const closeOdd = parseFloat($("vb-close").value);

  // Cote nette après commission éventuelle (ex : Betfair / Polymarket)
  const netOdd = 1 + (odd - 1) * (1 - commPct);

  $("lbl-vb-prob").textContent = fmtPct(prob, 1);
  $("lbl-vb-km").textContent = `${fmtDec(km, 2)}×${km === 0.25 ? " (Quart)" : km === 0.5 ? " (Demi)" : km === 1 ? " (Plein)" : ""}`;

  const implied = 1 / odd;
  const fair = 1 / prob;
  const edge = prob - (1 / netOdd);
  const evFrac = prob * netOdd - 1;
  const evPct = evFrac * 100;
  const b = Math.max(1e-6, netOdd - 1);
  const fullK = Math.max(0, (b * prob - (1 - prob)) / b);
  const passes = edge > err && evPct > 0;
  const remainingTheme = Math.max(0, themeCap - themeUsed);
  const recStake = passes ? Math.min(cap, remainingTheme, fullK * km) : 0;
  const clv = closeOdd && closeOdd > 1 ? ((odd / closeOdd) - 1) * 100 : null;

  // Rendement annualisé (pdf/1 §13)
  let annTxt = "—";
  if (evFrac > 0) {
    const logG = (365 / days) * Math.log1p(evFrac);
    if (logG > 25) annTxt = "> 1e10%";
    else annTxt = `${fmtDec((Math.expm1(logG)) * 100, 1)}% / an`;
  } else if (evFrac < 0) {
    annTxt = "Négatif";
  }

  lastVb = { label: $("vb-label").value, odd, prob, evPct, stakeFrac: recStake, stakeEur: recStake * bk, closeOdd: closeOdd > 1 ? closeOdd : null, clv, leagueKey: pendingBetMeta.leagueKey, oddsKey: pendingBetMeta.oddsKey };

  $("vb-badge").className = `badge ${passes ? "badge-emerald" : "badge-rose"}`;
  $("vb-badge").textContent = passes ? (remainingTheme <= 0 ? "PLAFOND ATTEINT" : "PARI RENTABLE") : "À ÉVITER / TROP JUSTE";

  $("kpi-vb-ev").textContent = fmtSigned(evPct, 2, "%");
  $("kpi-vb-ev").className = `kpi-val ${evPct > 0 ? "text-emerald" : "text-rose"}`;
  $("kpi-vb-edge").textContent = `Avantage : ${fmtSigned(edge * 100, 1, "%")}`;

  $("kpi-vb-fair").textContent = fmtDec(fair, 2);
  $("kpi-vb-imp").textContent = `Site : ${fmtPct(implied, 1)}`;

  $("kpi-vb-stake").textContent = fmtPct(recStake, 2);
  $("kpi-vb-euro").textContent = `${fmtDec(recStake * bk, 2)} € · ${fmtDec((recStake * 100) / unitPct, 2)} u`;

  $("kpi-vb-fk").textContent = fmtPct(fullK, 1);
  $("kpi-vb-clv").textContent = clv !== null ? `Clôture : ${fmtSigned(clv, 2, "%")}` : "Clôture : —";
  $("kpi-vb-ann").textContent = annTxt;

  $("vb-reason").textContent = !passes
    ? `Avantage (${fmtDec(edge * 100, 1)}%) trop faible face à ta marge d'erreur (${fmtDec(err * 100, 1)}%). Mieux vaut passer ce pari.`
    : remainingTheme <= 0
    ? `Plafond d'exposition du match/thème atteint (${fmtDec(themeCap * 100, 0)}%). N'ajoute pas de risque corrélé.`
    : `Ton avantage (${fmtDec(edge * 100, 1)}%) dépasse ta marge d'erreur (${fmtDec(err * 100, 1)}%). La cote est intéressante.`;
  $("vb-gate-lbl").textContent = `Seuil : ${fmtDec(err * 100, 1)}%`;

  const scale = Math.max(12, Math.abs(edge * 100) * 1.4, err * 100 * 1.4);
  $("vb-bar").style.width = `${Math.max(0, Math.min(100, ((edge * 100) / scale) * 100))}%`;
  $("vb-bar").style.background = passes ? "var(--emerald)" : "var(--rose)";
  $("vb-marker").style.left = `${Math.max(0, Math.min(100, ((err * 100) / scale) * 100))}%`;

  drawKellyChart(netOdd, prob, recStake, fullK);
}

$("vb-odds").addEventListener("input", () => { $("vb-am").value = decToAm(parseFloat($("vb-odds").value)); updateValueBet(); });
$("vb-am").addEventListener("input", () => { const d = amToDec($("vb-am").value); if (d) $("vb-odds").value = d.toFixed(2); updateValueBet(); });
$("vb-prob-range").addEventListener("input", (e) => { $("vb-prob").value = e.target.value; updateValueBet(); });
["vb-prob", "vb-err", "vb-bk", "vb-km", "vb-cap", "vb-unit", "vb-comm", "vb-days", "vb-theme-used", "vb-theme-cap", "vb-close"].forEach((id) => {
  $(id).addEventListener("input", () => { if (id === "vb-prob") $("vb-prob-range").value = $("vb-prob").value; updateValueBet(); });
});

/* ================= 3. MODÈLE FOOTBALL (POISSON) ================= */
function poissonPmf(k, lam) {
  let f = 1;
  for (let i = 2; i <= k; i++) f *= i;
  return (Math.pow(lam, k) * Math.exp(-lam)) / f;
}

let lastPo = null;
function updatePoisson() {
  const lh = parseFloat($("po-lh").value), la = parseFloat($("po-la").value), rho = parseFloat($("po-rho").value);
  const home = $("po-home").value || "Domicile", away = $("po-away").value || "Extérieur";
  $("lbl-po-lh").textContent = fmtDec(lh, 2);
  $("lbl-po-la").textContent = fmtDec(la, 2);
  $("lbl-po-rho").textContent = fmtDec(rho, 2);

  const maxG = 8;
  const mat = Array.from({ length: maxG + 1 }, () => Array(maxG + 1).fill(0));
  let sum = 0;
  for (let h = 0; h <= maxG; h++) {
    const ph = poissonPmf(h, lh);
    for (let a = 0; a <= maxG; a++) {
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
  for (let h = 0; h <= maxG; h++) {
    for (let a = 0; a <= maxG; a++) {
      const p = mat[h][a] / sum; mat[h][a] = p;
      if (h > a) p1 += p; else if (h === a) px += p; else p2 += p;
      if (h + a >= 3) o25 += p;
      if (h >= 1 && a >= 1) btts += p;
      scores.push({ s: `${h}-${a}`, p });
    }
  }
  scores.sort((x, y) => y.p - x.p);
  const dnb = p1 / (p1 + p2);
  lastPo = { home, away, p1, px, p2, o25, btts };

  $("po-p1").textContent = fmtPct(p1, 1); $("po-o1").textContent = `Cote juste : ${fmtDec(1 / p1)}`;
  $("po-px").textContent = fmtPct(px, 1); $("po-ox").textContent = `Cote juste : ${fmtDec(1 / px)}`;
  $("po-p2").textContent = fmtPct(p2, 1); $("po-o2").textContent = `Cote juste : ${fmtDec(1 / p2)}`;
  $("po-o25").textContent = fmtPct(o25, 1); $("po-fo25").textContent = `Juste ${fmtDec(1 / o25)}`;
  $("po-u25").textContent = fmtPct(1 - o25, 1); $("po-fu25").textContent = `Juste ${fmtDec(1 / (1 - o25))}`;
  $("po-btts").textContent = fmtPct(btts, 1); $("po-fbtts").textContent = `Juste ${fmtDec(1 / btts)}`;
  $("po-dnb").textContent = fmtPct(dnb, 1); $("po-fdnb").textContent = `Juste ${fmtDec(1 / dnb)}`;

  $("po-top-scores").innerHTML = scores.slice(0, 6).map((x) =>
    `<div class="kpi" style="padding:8px; text-align:center;"><div class="mono" style="font-weight:700; font-size:15px;">${x.s}</div><div class="dim mono" style="font-size:11px;">${fmtPct(x.p, 1)}</div></div>`
  ).join("");

  let maxCell = 0;
  for (let h = 0; h <= 5; h++) for (let a = 0; a <= 5; a++) if (mat[h][a] > maxCell) maxCell = mat[h][a];
  let html = `<table class="heatmap-table"><thead><tr><th></th>${[0, 1, 2, 3, 4, 5].map((a) => `<th>${a}</th>`).join("")}</tr></thead><tbody>`;
  for (let h = 0; h <= 5; h++) {
    html += `<tr><th>${h}</th>`;
    for (let a = 0; a <= 5; a++) {
      const p = mat[h][a], intensity = Math.min(1, p / (maxCell || 1));
      const bg = h > a
        ? `rgba(16, 185, 129, ${(0.12 + intensity * 0.72).toFixed(2)})`
        : h === a ? `rgba(245, 158, 11, ${(0.10 + intensity * 0.65).toFixed(2)})`
        : `rgba(139, 92, 246, ${(0.12 + intensity * 0.72).toFixed(2)})`;
      html += `<td><div class="heatmap-cell" style="background:${bg}">${(p * 100).toFixed(1).replace(".", ",")}%</div></td>`;
    }
    html += `</tr>`;
  }
  $("po-heatmap").innerHTML = html + `</tbody></table>`;
}

["po-home", "po-away", "po-lh", "po-la", "po-rho"].forEach((id) => $(id).addEventListener("input", updatePoisson));
$("po-card-1").addEventListener("click", () => lastPo && sendToValueBet(`${lastPo.home} vs ${lastPo.away} — Victoire (1)`, Math.max(1.05, +(1 / lastPo.p1 + 0.1).toFixed(2)), lastPo.p1));
$("po-card-x").addEventListener("click", () => lastPo && sendToValueBet(`${lastPo.home} vs ${lastPo.away} — Match nul (N)`, Math.max(1.05, +(1 / lastPo.px + 0.15).toFixed(2)), lastPo.px));
$("po-card-2").addEventListener("click", () => lastPo && sendToValueBet(`${lastPo.home} vs ${lastPo.away} — Victoire (2)`, Math.max(1.05, +(1 / lastPo.p2 + 0.15).toFixed(2)), lastPo.p2));
$("po-card-o25").addEventListener("click", () => lastPo && sendToValueBet(`${lastPo.home} vs ${lastPo.away} — Plus de 2,5 buts`, Math.max(1.05, +(1 / lastPo.o25 + 0.1).toFixed(2)), lastPo.o25));
$("po-card-btts").addEventListener("click", () => lastPo && sendToValueBet(`${lastPo.home} vs ${lastPo.away} — 2 équipes marquent`, Math.max(1.05, +(1 / lastPo.btts + 0.1).toFixed(2)), lastPo.btts));

/* ================= 4. SIMULATEUR & PARIS JOUEURS ================= */
function randn() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function drawHistogram(canvasId, vals, threshold, label) {
  const { ctx, w, h } = setupCanvas($(canvasId));
  const pad = { l: 24, r: 16, t: 30, b: 28 };
  const pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
  const minX = Math.min(...vals), maxX = Math.max(...vals);
  const nBins = 24, step = (maxX - minX) / nBins || 1;
  const counts = Array(nBins).fill(0);
  vals.forEach((v) => { const idx = Math.min(nBins - 1, Math.floor((v - minX) / step)); counts[idx]++; });
  const maxC = Math.max(1, ...counts), bw = pw / nBins;

  counts.forEach((c, i) => {
    const mid = minX + (i + 0.5) * step, bh = (c / maxC) * ph;
    ctx.fillStyle = mid > threshold ? "rgba(16,185,129,0.78)" : "rgba(139,92,246,0.36)";
    ctx.fillRect(pad.l + i * bw + 1, pad.t + ph - bh, Math.max(2, bw - 2), bh);
  });

  if (threshold >= minX && threshold <= maxX) {
    const tx = pad.l + ((threshold - minX) / (maxX - minX || 1)) * pw;
    ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(tx, pad.t - 4); ctx.lineTo(tx, h - pad.b); ctx.stroke(); ctx.setLineDash([]);
    ctx.font = "11px JetBrains Mono, monospace";
    const tw = ctx.measureText(label).width + 10;
    const lx = Math.max(pad.l, Math.min(w - pad.r - tw, tx - tw / 2));
    ctx.fillStyle = "#161d2c"; ctx.fillRect(lx, 6, tw, 17);
    ctx.strokeStyle = "rgba(245,158,11,0.55)"; ctx.lineWidth = 1; ctx.strokeRect(lx, 6, tw, 17);
    ctx.fillStyle = "#fcd34d"; ctx.textAlign = "center"; ctx.fillText(label, lx + tw / 2, 18);
  }
  ctx.fillStyle = "#93a0b5"; ctx.font = "11px JetBrains Mono, monospace";
  ctx.textAlign = "left"; ctx.fillText(minX.toFixed(1).replace(".", ","), pad.l, h - 9);
  ctx.textAlign = "right"; ctx.fillText(maxX.toFixed(1).replace(".", ","), w - pad.r, h - 9);
}

let lastGsProb = 0.6, lastPsProb = 0.68;
function updateGameSim() {
  const hm = parseFloat($("gs-hmean").value) || 24, am = parseFloat($("gs-amean").value) || 21;
  const std = Math.max(0.5, parseFloat($("gs-std").value) || 10.5);
  const spread = parseFloat($("gs-spread").value) || 0, total = parseFloat($("gs-total").value) || 45;
  const rho = 0.15, N = 6000;
  let wins = 0, covers = 0, overs = 0;
  const margins = [];
  for (let i = 0; i < N; i++) {
    const z1 = randn(), z2 = rho * z1 + Math.sqrt(1 - rho * rho) * randn();
    const hs = Math.max(0, hm + std * z1), as = Math.max(0, am + std * z2), m = hs - as;
    margins.push(m);
    if (m > 0) wins++;
    if (m + spread > 0) covers++;
    if (hs + as > total) overs++;
  }
  lastGsProb = covers / N;
  $("kpi-gs-win").textContent = fmtPct(wins / N, 1);
  $("kpi-gs-cov").textContent = fmtPct(covers / N, 1);
  $("kpi-gs-ovr").textContent = fmtPct(overs / N, 1);
  drawHistogram("chart-game", margins, -spread, `Handicap ${spread}`);
}

function updatePropSim() {
  const line = parseFloat($("ps-line").value) || 91.5, mean = parseFloat($("ps-mean").value) || 102;
  const std = Math.max(0.5, parseFloat($("ps-std").value) || 22);
  const N = 6000;
  let overs = 0;
  const draws = [];
  for (let i = 0; i < N; i++) { const v = Math.max(0, mean + std * randn()); draws.push(v); if (v > line) overs++; }
  const overPct = Math.round((overs / N) * 1000) / 10;
  lastPsProb = overs / N;
  $("kpi-ps-over").textContent = `${overPct.toFixed(1).replace(".", ",")}%`;
  $("kpi-ps-under").textContent = `${(100 - overPct).toFixed(1).replace(".", ",")}%`;
  drawHistogram("chart-prop", draws, line, `Seuil ${line}`);
}

["gs-hmean", "gs-amean", "gs-std", "gs-spread", "gs-total"].forEach((id) => $(id).addEventListener("input", updateGameSim));
["ps-line", "ps-mean", "ps-std"].forEach((id) => $(id).addEventListener("input", updatePropSim));
$("btn-gs-vb").addEventListener("click", () => sendToValueBet(`${$("gs-home").value} (${$("gs-spread").value}) vs ${$("gs-away").value}`, 1.91, lastGsProb));
$("btn-ps-vb").addEventListener("click", () => sendToValueBet(`${$("ps-player").value} + de ${$("ps-line").value} ${$("ps-stat").value}`, 1.91, lastPsProb));

/* ================= 5. VRAIES COTES & COMBINÉ ================= */
let nvOdds = [2.10, 3.40, 3.60];
let parlayLegs = [
  { label: "Match 1", odd: 1.85, prob: 57 },
  { label: "Match 2", odd: 2.10, prob: 50 },
];

function removeVigProportional(odds) {
  const raw = odds.map((o) => 1 / o);
  const s = raw.reduce((a, b) => a + b, 0);
  return raw.map((p) => p / s);
}

function removeVigPower(odds) {
  const raw = odds.map((o) => 1 / o);
  const s = raw.reduce((a, b) => a + b, 0);
  if (Math.abs(s - 1) < 1e-6) return raw;
  let lo = s > 1 ? 1.0 : 0.05, hi = s > 1 ? 10.0 : 1.0;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    const val = raw.reduce((a, p) => a + Math.pow(p, mid), 0) - 1;
    if (val > 0) lo = mid; else hi = mid;
  }
  const k = (lo + hi) / 2;
  return raw.map((p) => Math.pow(p, k));
}

function renderNoVigInputs() {
  const wrap = $("novig-inputs"); wrap.innerHTML = "";
  const names = nvOdds.length === 3 ? ["1 (Dom.)", "N (Nul)", "2 (Ext.)"] : nvOdds.map((_, i) => `Choix ${i + 1}`);
  nvOdds.forEach((v, i) => {
    const row = document.createElement("div"); row.className = "list-row";
    row.innerHTML = `<span class="muted mono" style="width:74px;">${names[i] || `Choix ${i + 1}`}</span>
      <input type="number" step="0.01" min="1.02" value="${v}" style="flex:1;" />
      <button class="btn-icon" aria-label="Supprimer">×</button>`;
    row.querySelector("input").addEventListener("input", (e) => { nvOdds[i] = parseFloat(e.target.value) || 2.0; updateNoVig(); });
    row.querySelector("button").addEventListener("click", () => { if (nvOdds.length > 2) { nvOdds.splice(i, 1); renderNoVigInputs(); updateNoVig(); } });
    wrap.appendChild(row);
  });
}

function updateNoVig() {
  const valid = nvOdds.filter((o) => o > 1.01);
  if (valid.length < 2) return;
  const vig = (valid.reduce((s, o) => s + 1 / o, 0) - 1) * 100;
  const prop = removeVigProportional(valid), pwr = removeVigPower(valid);
  const badge = vig < 0
    ? `<span class="badge badge-emerald">OPPORTUNITÉ D'ARBITRAGE (${fmtSigned(-vig, 2, "%")})</span>`
    : `<span class="badge badge-amber">Marge du site : ${fmtDec(vig, 2)}%</span>`;
  $("novig-output").innerHTML = `
    <div style="margin-bottom:10px;">${badge}</div>
    <div class="table-wrap"><table><thead><tr><th>Choix</th><th>Site</th><th>Simple</th><th>Puissance</th></tr></thead><tbody>
      ${valid.map((o, i) => `<tr><td>${valid.length === 3 ? ["1", "N", "2"][i] : `#${i + 1}`}</td><td class="mono">${fmtDec(o)}</td>
        <td class="mono text-cyan">${fmtPct(prop[i], 1)} (${fmtDec(1 / prop[i])})</td>
        <td class="mono text-emerald">${fmtPct(pwr[i], 1)} (${fmtDec(1 / pwr[i])})</td></tr>`).join("")}
    </tbody></table></div>
  `;
}

function renderParlayInputs() {
  const wrap = $("parlay-inputs"); wrap.innerHTML = "";
  parlayLegs.forEach((leg, i) => {
    const row = document.createElement("div"); row.className = "row-card";
    row.innerHTML = `
      <div class="row-card-top">
        <input type="text" value="${leg.label}" placeholder="Nom du match" />
        <button class="btn-icon" aria-label="Supprimer">×</button>
      </div>
      <div class="row-card-bottom">
        <div class="mini-field"><span>Cote décimale</span><input type="number" step="0.01" min="1.02" value="${leg.odd}" /></div>
        <div class="mini-field"><span>Mes chances (%)</span><input type="number" step="0.5" min="1" max="99" value="${leg.prob}" /></div>
      </div>`;
    const ins = row.querySelectorAll("input");
    ins[0].addEventListener("input", (e) => { parlayLegs[i].label = e.target.value; });
    ins[1].addEventListener("input", (e) => { parlayLegs[i].odd = parseFloat(e.target.value) || 1.5; updateParlay(); });
    ins[2].addEventListener("input", (e) => { parlayLegs[i].prob = parseFloat(e.target.value) || 50; updateParlay(); });
    row.querySelector("button").addEventListener("click", () => { if (parlayLegs.length > 1) { parlayLegs.splice(i, 1); renderParlayInputs(); updateParlay(); } });
    wrap.appendChild(row);
  });
}

function updateParlay() {
  let cOdd = 1, cProb = 1;
  parlayLegs.forEach((l) => { cOdd *= Math.max(1.01, l.odd); cProb *= Math.min(0.99, Math.max(0.01, l.prob / 100)); });
  const ev = (cProb * cOdd - 1) * 100;
  $("parlay-output").innerHTML = `
    <div class="grid-3">
      <div class="kpi"><div class="kpi-label">Cote totale</div><div class="kpi-val text-violet" style="font-size:17px;">${fmtDec(cOdd)}</div></div>
      <div class="kpi"><div class="kpi-label">Cote juste</div><div class="kpi-val" style="font-size:17px;">${fmtDec(1 / cProb)}</div></div>
      <div class="kpi"><div class="kpi-label">Gain att.</div><div class="kpi-val ${ev > 0 ? "text-emerald" : "text-rose"}" style="font-size:17px;">${fmtSigned(ev, 1, "%")}</div></div>
    </div>
  `;
}

$("btn-add-odd").addEventListener("click", () => { nvOdds.push(3.50); renderNoVigInputs(); updateNoVig(); });
$("btn-add-leg").addEventListener("click", () => { parlayLegs.push({ label: `Match ${parlayLegs.length + 1}`, odd: 1.90, prob: 54 }); renderParlayInputs(); updateParlay(); });

/* ================= 6. JOURNAL & RISQUE ================= */
function loadBets() { try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { return []; } }
function saveBets(bets) { localStorage.setItem(STORAGE_KEY, JSON.stringify(bets)); }

$("btn-log-bet").addEventListener("click", () => {
  if (!lastVb) return;
  const bets = loadBets();
  bets.unshift({
    id: `pari_${Date.now()}`, label: lastVb.label || "Pari", odd: lastVb.odd, prob: lastVb.prob,
    evPct: lastVb.evPct, stakeEur: Math.max(1, +lastVb.stakeEur.toFixed(2)),
    stakeFrac: lastVb.stakeFrac || 0.01, closeOdd: lastVb.closeOdd,
    leagueKey: lastVb.leagueKey || null, oddsKey: lastVb.oddsKey || null, status: "pending",
  });
  saveBets(bets);
  showToast("Pari ajouté au Journal !");
});

function drawCalibrationChart(settled) {
  const { ctx, w, h } = setupCanvas($("chart-cal"));
  const pad = { l: 42, r: 18, t: 18, b: 28 }, pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
  const xp = (x) => pad.l + x * pw, yp = (y) => pad.t + ph - y * ph;

  ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(xp(0), yp(0)); ctx.lineTo(xp(1), yp(1)); ctx.stroke(); ctx.setLineDash([]);

  if (!settled.length) {
    ctx.fillStyle = "#616d84"; ctx.font = "12.5px Inter, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("Règle quelques paris (G/P) pour afficher ta courbe", w / 2, h / 2);
    return;
  }

  const bins = [];
  for (let i = 0; i < 5; i++) {
    const lo = i * 0.2, hi = (i + 1) * 0.2;
    const grp = settled.filter((b) => (b.prob >= lo && b.prob < hi) || (i === 4 && b.prob === 1));
    if (!grp.length) continue;
    bins.push({
      f: grp.reduce((s, b) => s + b.prob, 0) / grp.length,
      o: grp.reduce((s, b) => s + (b.status === "win" ? 1 : 0), 0) / grp.length,
    });
  }
  if (bins.length >= 2) {
    ctx.beginPath(); bins.forEach((b, i) => (i === 0 ? ctx.moveTo(xp(b.f), yp(b.o)) : ctx.lineTo(xp(b.f), yp(b.o))));
    ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2.2; ctx.stroke();
  }
  bins.forEach((b) => {
    ctx.fillStyle = "#10b981"; ctx.beginPath(); ctx.arc(xp(b.f), yp(b.o), 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.2; ctx.stroke();
  });

  ctx.fillStyle = "#93a0b5"; ctx.font = "11px JetBrains Mono, monospace";
  ctx.textAlign = "right"; ctx.fillText("100%", pad.l - 5, pad.t + 8); ctx.fillText("0%", pad.l - 5, h - pad.b + 4);
  ctx.textAlign = "center"; ctx.fillText("Proba annoncée", pad.l + pw / 2, h - 8);
}

function renderTracker() {
  const bets = loadBets();
  const trials = Math.max(1, parseInt($("tr-trials")?.value, 10) || 1);
  let profit = 0, staked = 0, wins = 0, settled = 0, brierSum = 0, mktBrierSum = 0, llSum = 0, clvSum = 0, clvCount = 0, clvWins = 0;
  const wl = [];
  const edges = [];

  bets.forEach((b) => {
    if (b.closeOdd && b.closeOdd > 1) {
      const c = (b.odd / b.closeOdd - 1) * 100;
      clvSum += c; clvCount++; if (c > 0) clvWins++;
    }
    if (b.status === "win" || b.status === "loss") {
      const o = b.status === "win" ? 1 : 0;
      const imp = 1 / b.odd;
      const f = Math.min(0.999, Math.max(0.001, b.prob));
      brierSum += Math.pow(f - o, 2);
      mktBrierSum += Math.pow(imp - o, 2);
      llSum += -(o * Math.log(f) + (1 - o) * Math.log(1 - f));
      edges.push(o - imp);
      wl.push(b);
      profit += o === 1 ? b.stakeEur * (b.odd - 1) : -b.stakeEur;
      staked += b.stakeEur;
      if (o === 1) wins++;
      settled++;
    } else if (b.status === "push") {
      settled++;
    }
  });

  const unitVal = (parseFloat($("vb-bk").value) || 1000) * ((parseFloat($("vb-unit").value) || 1) / 100);
  $("tr-profit").textContent = `${profit >= 0 ? "+" : ""}${fmtDec(profit, 2)} €`;
  $("tr-profit").className = `kpi-val ${profit >= 0 ? "text-emerald" : "text-rose"}`;
  $("tr-units").textContent = `${fmtDec(profit / (unitVal || 10), 2)} u · ${settled} réglé(s)`;
  $("tr-yield").textContent = staked > 0 ? fmtSigned((profit / staked) * 100, 2, "%") : "—";
  $("tr-yield").className = `kpi-val ${profit >= 0 ? "text-emerald" : "text-rose"}`;
  $("tr-winrate").textContent = settled > 0 ? `Réussite : ${fmtPct(wins / settled, 1)}` : "Réussite : —";
  const avgClv = clvCount > 0 ? clvSum / clvCount : null;
  $("tr-clv").textContent = avgClv !== null ? fmtSigned(avgClv, 2, "%") : "—";
  $("tr-clv-rate").textContent = clvCount > 0 ? `Battu : ${fmtPct(clvWins / clvCount, 0)} (${clvCount})` : "Objectif : > +1,5%";

  const nWL = wl.length;
  const brier = nWL > 0 ? brierSum / nWL : null;
  const mktBrier = nWL > 0 ? mktBrierSum / nWL : null;
  const bss = (brier !== null && mktBrier && mktBrier > 0) ? 1 - (brier / mktBrier) : null;
  $("tr-brier").textContent = brier !== null ? fmtDec(brier, 3) : "—";
  $("tr-bss").textContent = bss !== null ? `Skill Score : ${fmtSigned(bss, 2, "")}` : "Hasard = 0,250";
  $("tr-logloss").textContent = nWL > 0 ? fmtDec(llSum / nWL, 3) : "—";

  // Score t, taille requise & seuil Bonferroni (pdf/1 §07-08)
  const avgEdge = nWL > 0 ? edges.reduce((a, b) => a + b, 0) / nWL : null;
  let tStat = null;
  if (nWL >= 2) {
    const varE = edges.reduce((s, e) => s + Math.pow(e - avgEdge, 2), 0) / (nWL - 1);
    const stdE = Math.sqrt(varE);
    tStat = stdE > 0 ? avgEdge / (stdE / Math.sqrt(nWL)) : 0;
  }
  const reqT = trials === 1 ? 2.0 : (trials < 10 ? 2.6 : (trials < 50 ? 3.2 : 3.5));
  $("tr-tstat").textContent = tStat !== null ? fmtDec(tStat, 2) : "—";
  $("tr-tstat").className = `kpi-val ${tStat !== null && tStat > reqT ? "text-emerald" : ""}`;
  $("tr-bonf").textContent = `Seuil (M=${trials}) : t > ${fmtDec(reqT, 1)}`;
  $("tr-avg-edge").textContent = avgEdge !== null ? fmtSigned(avgEdge * 100, 1, "%") : "—";
  $("tr-avg-edge").className = `kpi-val ${avgEdge !== null && avgEdge > 0 ? "text-emerald" : ""}`;
  const reqN = (avgEdge !== null && avgEdge > 0.005) ? Math.ceil(Math.pow((2.33 * 0.45) / avgEdge, 2)) : null;
  $("tr-needed").textContent = reqN !== null ? `~${reqN}` : "—";

  // Niveau de preuve (§17)
  let level = 1;
  if (profit > 0 && nWL >= 5) level = 2;
  if (tStat !== null && tStat > Math.max(3.0, reqT)) level = 3;
  if (avgClv !== null && avgClv > 0 && clvCount >= 10) level = 4;
  [1, 2, 3, 4].forEach((k) => { const el = $(`ev-${k}`); if (el) el.classList.toggle("active", k <= level); });

  // Calibration chart
  drawCalibrationChart(wl);

  // Favoris vs Outsiders (§06)
  const biasBuckets = [
    { name: "Gros outsider (> 4,00)", lo: 0, hi: 0.25 },
    { name: "Outsider (2,20 – 4,00)", lo: 0.25, hi: 0.45 },
    { name: "Équilibré (1,55 – 2,20)", lo: 0.45, hi: 0.65 },
    { name: "Favori (< 1,55)", lo: 0.65, hi: 1.01 },
  ];
  const rowsHtml = biasBuckets.map((bk) => {
    const grp = wl.filter((b) => { const p = 1 / b.odd; return p >= bk.lo && p < bk.hi; });
    if (!grp.length) return `<tr><td>${bk.name}</td><td class="mono dim">0</td><td class="mono dim">—</td></tr>`;
    const avg = grp.reduce((s, b) => s + ((b.status === "win" ? 1 : 0) - 1 / b.odd), 0) / grp.length;
    return `<tr><td>${bk.name}</td><td class="mono">${grp.length}</td><td class="mono ${avg >= 0 ? "text-emerald" : "text-rose"}">${fmtSigned(avg * 100, 1, "%")}</td></tr>`;
  }).join("");
  $("bias-table").innerHTML = `<table><thead><tr><th>Tranche</th><th>Paris</th><th>Écart moy.</th></tr></thead><tbody>${rowsHtml}</tbody></table>`;

  const tb = $("tracker-tbody");
  if (!bets.length) {
    tb.innerHTML = `<tr><td colspan="7" class="muted">Aucun pari enregistré pour l'instant. Passe par « Pari Rentable & Mise » pour ajouter ton premier pari.</td></tr>`;
    return;
  }
  tb.innerHTML = "";
  bets.forEach((b, idx) => {
    const clvTxt = b.closeOdd ? fmtSigned((b.odd / b.closeOdd - 1) * 100, 1, "%") : "—";
    const statusBadge = b.status === "win" ? `<span class="badge badge-emerald">Gagné</span>`
      : b.status === "loss" ? `<span class="badge badge-rose">Perdu</span>`
      : b.status === "push" ? `<span class="badge badge-amber">Remb.</span>`
      : `<div style="display:flex; gap:4px;"><button class="btn btn-xs btn-primary" data-act="win">G</button><button class="btn btn-xs btn-rose" data-act="loss">P</button><button class="btn btn-xs" data-act="push">R</button></div>`;
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${b.label}</td><td class="mono">${fmtDec(b.odd)}</td><td class="mono">${fmtPct(b.prob, 1)}</td>
      <td class="mono ${b.evPct >= 0 ? "text-emerald" : "text-rose"}">${fmtSigned(b.evPct, 1, "%")}</td>
      <td class="mono">${fmtDec(b.stakeEur)} €</td><td class="mono text-cyan">${clvTxt}</td><td>${statusBadge}</td>`;
    tr.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        const list = loadBets(); list[idx].status = btn.dataset.act; saveBets(list); renderTracker();
      });
    });
    tb.appendChild(tr);
  });
}

if ($("tr-trials")) $("tr-trials").addEventListener("input", renderTracker);

$("btn-export-bets").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(loadBets(), null, 2)], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "destiny-journal-paris.json"; a.click();
});
$("btn-clear-bets").addEventListener("click", () => {
  if (confirm("Supprimer tout ton journal de paris ?")) { localStorage.removeItem(STORAGE_KEY); renderTracker(); }
});

function runMC() {
  const wr = (parseFloat($("mc-wr").value) || 55) / 100, odd = parseFloat($("mc-odd").value) || 1.95;
  const stake = (parseFloat($("mc-stake").value) || 2) / 100;
  const N = Math.min(1000, Math.max(50, parseInt($("mc-n").value, 10) || 300));
  const pathsCount = 600, paths = Array.from({ length: pathsCount }, () => [1.0]), maxDDs = [];

  for (let p = 0; p < pathsCount; p++) {
    let eq = 1.0, peak = 1.0, mdd = 0;
    for (let t = 1; t <= N; t++) {
      eq *= Math.max(1e-4, Math.random() < wr ? 1 + stake * (odd - 1) : 1 - stake);
      if (eq > peak) peak = eq;
      const dd = (peak - eq) / peak; if (dd > mdd) mdd = dd;
      paths[p].push(eq);
    }
    maxDDs.push(mdd);
  }
  const pct = (arr, q) => { const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor((q / 100) * s.length))]; };
  const finals = paths.map((p) => p[N]);
  $("mc-med").textContent = `${fmtDec(pct(finals, 50))}×`;
  $("mc-p5").textContent = `${fmtDec(pct(finals, 5))}×`;
  $("mc-dd").textContent = fmtPct(pct(maxDDs, 95), 1);

  const steps = [], inc = Math.max(1, Math.floor(N / 28));
  for (let t = 0; t <= N; t += inc) {
    const col = paths.map((p) => p[t]);
    steps.push({ t, p5: pct(col, 5), p25: pct(col, 25), p50: pct(col, 50), p75: pct(col, 75), p95: pct(col, 95) });
  }
  drawFanChart(steps);
}

function drawFanChart(steps) {
  const { ctx, w, h } = setupCanvas($("chart-mc"));
  const pad = { l: 44, r: 16, t: 18, b: 28 }, pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
  const maxT = steps[steps.length - 1].t;
  const maxY = Math.max(1.5, ...steps.map((s) => s.p95)) * 1.05;
  const minY = Math.min(0.6, ...steps.map((s) => s.p5)) * 0.92;
  const xp = (t) => pad.l + (t / (maxT || 1)) * pw;
  const yp = (y) => pad.t + ph - ((y - minY) / (maxY - minY || 1)) * ph;

  ctx.beginPath(); steps.forEach((s, i) => (i === 0 ? ctx.moveTo(xp(s.t), yp(s.p95)) : ctx.lineTo(xp(s.t), yp(s.p95))));
  for (let i = steps.length - 1; i >= 0; i--) ctx.lineTo(xp(steps[i].t), yp(steps[i].p5));
  ctx.closePath(); ctx.fillStyle = "rgba(139,92,246,0.14)"; ctx.fill();

  ctx.beginPath(); steps.forEach((s, i) => (i === 0 ? ctx.moveTo(xp(s.t), yp(s.p75)) : ctx.lineTo(xp(s.t), yp(s.p75))));
  for (let i = steps.length - 1; i >= 0; i--) ctx.lineTo(xp(steps[i].t), yp(steps[i].p25));
  ctx.closePath(); ctx.fillStyle = "rgba(139,92,246,0.28)"; ctx.fill();

  ctx.strokeStyle = "rgba(255,255,255,0.22)"; ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(pad.l, yp(1)); ctx.lineTo(w - pad.r, yp(1)); ctx.stroke(); ctx.setLineDash([]);

  ctx.beginPath(); steps.forEach((s, i) => (i === 0 ? ctx.moveTo(xp(s.t), yp(s.p50)) : ctx.lineTo(xp(s.t), yp(s.p50))));
  ctx.strokeStyle = "#10b981"; ctx.lineWidth = 2.4; ctx.stroke();

  ctx.fillStyle = "#93a0b5"; ctx.font = "11px JetBrains Mono, monospace";
  ctx.textAlign = "right"; ctx.fillText(`${fmtDec(maxY, 1)}×`, pad.l - 6, pad.t + 8); ctx.fillText("1,0×", pad.l - 6, yp(1) + 4);
  ctx.textAlign = "center"; ctx.fillText("0", pad.l, h - 9); ctx.fillText(`${maxT} paris`, w - pad.r - 26, h - 9);
}

$("btn-run-mc").addEventListener("click", runMC);

/* ================= 7. AJUSTEMENT BAYÉSIEN, BETA & IA ================= */
let evs = [
  { name: "Buteur titulaire absent", pt: 0.72, pf: 0.35 },
  { name: "Cote en forte baisse", pt: 0.65, pf: 0.42 },
];
let lastByPost = 0.6;

function renderBayes() {
  const wrap = $("by-inputs"); wrap.innerHTML = "";
  evs.forEach((e, i) => {
    const row = document.createElement("div"); row.className = "row-card";
    row.innerHTML = `
      <div class="row-card-top">
        <input type="text" value="${e.name}" placeholder="Nouvelle information" />
        <button class="btn-icon" aria-label="Supprimer">×</button>
      </div>
      <div class="row-card-bottom">
        <div class="mini-field"><span>Prob. si vrai</span><input type="number" step="0.01" min="0.01" max="0.99" value="${e.pt}" /></div>
        <div class="mini-field"><span>Prob. si faux</span><input type="number" step="0.01" min="0.01" max="0.99" value="${e.pf}" /></div>
      </div>`;
    const ins = row.querySelectorAll("input");
    ins[0].addEventListener("input", (ev) => { evs[i].name = ev.target.value; });
    ins[1].addEventListener("input", (ev) => { evs[i].pt = parseFloat(ev.target.value) || 0.5; updateBayes(); });
    ins[2].addEventListener("input", (ev) => { evs[i].pf = parseFloat(ev.target.value) || 0.5; updateBayes(); });
    row.querySelector("button").addEventListener("click", () => { evs.splice(i, 1); renderBayes(); updateBayes(); });
    wrap.appendChild(row);
  });
}

function updateBayes() {
  const base = Math.min(0.99, Math.max(0.01, (parseFloat($("by-base").value) || 50) / 100));
  let lo = Math.log(base / (1 - base));
  evs.forEach((e) => { if (e.pt > 0 && e.pf > 0) lo += Math.log(e.pt / e.pf); });
  const post = 1 / (1 + Math.exp(-lo));
  lastByPost = post;
  $("by-post").textContent = fmtPct(post, 1);
}

function updateBeta() {
  const w = parseInt($("bt-w").value, 10) || 0, l = parseInt($("bt-l").value, 10) || 0;
  const a = parseFloat($("bt-a").value) || 2, b = parseFloat($("bt-b").value) || 2;
  $("bt-raw").textContent = w + l > 0 ? fmtPct(w / (w + l), 1) : "—";
  $("bt-shrunk").textContent = fmtPct((a + w) / (a + b + w + l), 1);
}

$("btn-add-ev").addEventListener("click", () => { evs.push({ name: "Nouvelle info", pt: 0.65, pf: 0.45 }); renderBayes(); updateBayes(); });
$("by-base").addEventListener("input", updateBayes);
$("btn-by-vb").addEventListener("click", () => sendToValueBet("Pari ajusté selon les infos", 2.0, lastByPost));
["bt-w", "bt-l", "bt-a", "bt-b"].forEach((id) => $(id).addEventListener("input", updateBeta));
$("btn-copy-mcp").addEventListener("click", async () => { await navigator.clipboard.writeText($("mcp-pre").textContent); showToast("Configuration copiée !"); });

/* ================= AUTO-REMPLISSAGE λ DEPUIS ESPN STANDINGS ================= */
const standingsCache = {};

async function loadStandingsForPoisson(leaguePath) {
  const selH = $("po-sel-home"), selA = $("po-sel-away"), st = $("po-auto-status");
  if (!selH || !selA) return null;
  if (standingsCache[leaguePath]) {
    populateStandingsDropdowns(standingsCache[leaguePath]);
    return standingsCache[leaguePath];
  }
  st.textContent = "Chargement…";
  try {
    const resp = await fetch(`https://site.api.espn.com/apis/v2/sports/${leaguePath}/standings`);
    const data = await resp.json();
    const entries = ((data.children || [])[0]?.standings?.entries) || [];
    const teams = [];
    let totGF = 0, totGP = 0;
    entries.forEach((e) => {
      const sMap = {};
      (e.stats || []).forEach((s) => { sMap[s.name] = parseFloat(s.value); });
      const gp = sMap.gamesPlayed || 0;
      const gf = sMap.pointsFor || 0;
      const ga = sMap.pointsAgainst || 0;
      if (gp <= 0) return;
      totGF += gf; totGP += gp;
      teams.push({
        name: e.team?.shortDisplayName || e.team?.displayName || "",
        fullName: e.team?.displayName || "",
        gp, gf, ga,
      });
    });
    const avgGF = totGP > 0 ? totGF / totGP : 1.35;
    const parsed = { avgGF, teams };
    standingsCache[leaguePath] = parsed;
    populateStandingsDropdowns(parsed);
    st.textContent = `${teams.length} équipes (moy. ${fmtDec(avgGF, 2)} buts/match)`;
    return parsed;
  } catch {
    st.textContent = "Classement indisponible";
    return null;
  }
}

function populateStandingsDropdowns(parsed) {
  const selH = $("po-sel-home"), selA = $("po-sel-away");
  if (!parsed || !parsed.teams.length) return;
  const opts = parsed.teams.map((t) => `<option value="${t.name}">${t.name}</option>`).join("");
  const prevH = selH.value, prevA = selA.value;
  selH.innerHTML = opts;
  selA.innerHTML = opts;
  if (prevH && parsed.teams.some((t) => t.name === prevH)) selH.value = prevH;
  if (prevA && parsed.teams.some((t) => t.name === prevA)) selA.value = prevA;
  else if (parsed.teams.length > 1) selA.selectedIndex = 1;
}

function applyAutoLambdas(parsed, homeName, awayName) {
  if (!parsed || !parsed.teams.length) return false;
  const findTeam = (q) => {
    const ql = (q || "").toLowerCase();
    return parsed.teams.find((t) => t.name.toLowerCase() === ql || t.fullName.toLowerCase().includes(ql) || ql.includes(t.name.toLowerCase()));
  };
  const ht = findTeam(homeName), at = findTeam(awayName);
  if (!ht || !at) return false;
  const avg = Math.max(0.5, parsed.avgGF);
  const atkH = (ht.gf / ht.gp) / avg, defH = (ht.ga / ht.gp) / avg;
  const atkA = (at.gf / at.gp) / avg, defA = (at.ga / at.gp) / avg;
  const lh = Math.max(0.3, Math.min(4.2, avg * atkH * defA * 1.10));
  const la = Math.max(0.3, Math.min(4.2, avg * atkA * defH * 0.90));
  $("po-home").value = ht.name;
  $("po-away").value = at.name;
  $("po-sel-home").value = ht.name;
  $("po-sel-away").value = at.name;
  $("po-lh").value = lh.toFixed(2);
  $("po-la").value = la.toFixed(2);
  $("po-auto-status").textContent = `Auto ESPN : ${ht.name} (${fmtDec(lh)}) vs ${at.name} (${fmtDec(la)})`;
  updatePoisson();
  return true;
}

async function openPoissonWithMatch(leaguePath, homeName, awayName) {
  $("po-home").value = homeName;
  $("po-away").value = awayName;
  if ($("po-league") && [...$("po-league").options].some((o) => o.value === leaguePath)) {
    $("po-league").value = leaguePath;
  }
  switchView("poisson");
  const parsed = await loadStandingsForPoisson($("po-league").value);
  if (applyAutoLambdas(parsed, homeName, awayName)) {
    showToast(`λ auto-remplis depuis le classement ESPN !`);
  }
}

if ($("po-league")) $("po-league").addEventListener("change", () => loadStandingsForPoisson($("po-league").value));
if ($("btn-po-autofill")) {
  $("btn-po-autofill").addEventListener("click", async () => {
    const parsed = await loadStandingsForPoisson($("po-league").value);
    if (applyAutoLambdas(parsed, $("po-sel-home").value, $("po-sel-away").value)) {
      showToast("λ calculés depuis les vraies stats ESPN !");
    }
  });
}

/* ================= BACKTEST HISTORIQUE PINNACLE & STRATEGY_TRIALS ================= */
async function loadRealBacktestReport() {
  const meta = $("bt-real-meta");
  if (!meta) return;
  try {
    const resp = await fetch("data/backtest_report.json?v=5");
    if (!resp.ok) throw new Error("Rapport introuvable");
    const rep = await resp.json();
    const hs = rep.holdout_summary;
    const trials = rep.strategy_trials || [];
    const latest = rep.latest_trial || {};

    meta.textContent = `${latest.strategy_name || "Modèle"} · In-Sample : ${hs.n_in_sample} matchs (${hs.in_sample_range}) · Holdout : ${hs.n_holdout} matchs (${hs.holdout_range})`;
    $("bt-real-brier").textContent = `${fmtDec(hs.brier_model, 4)} / ${fmtDec(hs.brier_pinnacle_open, 4)}`;
    $("bt-real-bss").textContent = `BSS ouv. ${fmtSigned(hs.bss_vs_pinnacle_open, 4, "")} · clôture ${fmtSigned(hs.bss_vs_pinnacle_close, 4, "")}`;

    const clvVal = hs.clv_mean_pct;
    $("bt-real-clv").textContent = clvVal !== null ? fmtSigned(clvVal, 2, "%") : "—";
    $("bt-real-clv").className = `kpi-val ${clvVal !== null && clvVal > 0 ? "text-emerald" : "text-rose"}`;
    $("bt-real-clvt").textContent = `t = ${fmtDec(hs.clv_t_stat, 2)} · battu ${fmtPct(hs.clv_positive_rate, 0)}`;

    $("bt-real-yield").textContent = fmtSigned(hs.yield_pct, 2, "%");
    $("bt-real-yield").className = `kpi-val ${hs.yield_pct >= 0 ? "text-emerald" : "text-rose"}`;
    $("bt-real-trades").textContent = `${hs.n_trades} trades · ${fmtSigned(hs.profit_units, 1, " u")}`;

    $("bt-real-bonf").textContent = hs.passes_bonferroni ? "VALIDÉ" : "NON VALIDÉ";
    $("bt-real-bonf").className = `kpi-val ${hs.passes_bonferroni ? "text-emerald" : "text-amber"}`;
    $("bt-real-dsr").textContent = `M=${hs.total_trials_m} · DSR ${fmtPct(hs.dsr_prob, 1)}`;

    const vBox = $("bt-real-verdict");
    if (hs.passes_bonferroni && (clvVal || 0) > 0 && hs.bss_vs_pinnacle_close > 0) {
      vBox.className = "alert alert-emerald";
      vBox.innerHTML = `<strong>Signal statistique solide :</strong> ce modèle bat la clôture Pinnacle hors-échantillon (CLV positive, Bonferroni validé).`;
    } else {
      vBox.className = "alert alert-amber";
      vBox.innerHTML = `<strong>Lecture honnête (pdf/1 §09 & §17) :</strong> la <strong>CLV est négative (${fmtSigned(clvVal, 2, "%")})</strong> face à la clôture Pinnacle. Même quand le yield est positif sur un petit échantillon, un modèle basé uniquement sur les buts historiques ne bat pas encore Pinnacle — d'où l'intérêt de l'<strong>Option B (Pinnacle sans marge vs Unibet / Betclic / Winamax)</strong>.`;
    }

    $("bt-trials-table").innerHTML = `<table><thead><tr><th>Essai</th><th>Stratégie</th><th>BSS (Pin.)</th><th>CLV%</th><th>t-CLV</th><th>Yield%</th><th>Bonf.</th></tr></thead><tbody>
      ${trials.map((t) => `<tr>
        <td class="mono dim">${t.trial_id}</td>
        <td class="mono" style="font-size:11.5px;">${t.strategy_name}</td>
        <td class="mono ${t.bss_vs_pinnacle_open > 0 ? "text-emerald" : "text-rose"}">${fmtSigned(t.bss_vs_pinnacle_open, 4, "")}</td>
        <td class="mono ${(t.clv_mean_pct || 0) > 0 ? "text-emerald" : "text-rose"}">${fmtSigned(t.clv_mean_pct, 2, "%")}</td>
        <td class="mono">${fmtDec(t.clv_t_stat, 2)}</td>
        <td class="mono ${t.yield_pct >= 0 ? "text-emerald" : "text-rose"}">${fmtSigned(t.yield_pct, 1, "%")}</td>
        <td><span class="badge ${t.passes_bonferroni ? "badge-emerald" : "badge-rose"}">${t.passes_bonferroni ? "OUI" : "NON"}</span></td>
      </tr>`).join("")}
    </tbody></table>`;
  } catch (e) {
    meta.textContent = `Backtest non chargé (${e.message})`;
  }
}

/* ================= OPTIONS B & C : QUOTA, PACING, PINNACLE VS FR & API-FOOTBALL ================= */
const selectedOddsLeagues = new Set(["soccer_france_ligue_one", "soccer_epl"]);

function openSettingsModal() {
  const s = window.DestinyApi.getSettings();
  $("set-odds-key").value = s.oddsApiKey;
  $("set-fb-key").value = s.apiFootballKey;
  $("set-proxy-url").value = s.workerProxyUrl;
  $("set-admin-token").value = s.adminToken;
  $("set-bookmakers").value = s.bookmakers;
  $("settings-modal-backdrop").classList.add("open");
}
function closeSettingsModal() { $("settings-modal-backdrop").classList.remove("open"); }

$("btn-open-settings").addEventListener("click", openSettingsModal);
$("btn-mobile-settings").addEventListener("click", openSettingsModal);
$("settings-modal-close").addEventListener("click", closeSettingsModal);
$("settings-modal-backdrop").addEventListener("click", (e) => { if (e.target === $("settings-modal-backdrop")) closeSettingsModal(); });

$("btn-save-settings").addEventListener("click", () => {
  window.DestinyApi.saveSettings({
    oddsApiKey: $("set-odds-key").value,
    apiFootballKey: $("set-fb-key").value,
    workerProxyUrl: $("set-proxy-url").value,
    adminToken: $("set-admin-token").value,
    bookmakers: $("set-bookmakers").value,
  });
  closeSettingsModal();
  renderQuotaBar();
  showToast("Réglages API enregistrés localement.");
});

$("btn-clear-keys").addEventListener("click", () => {
  if (confirm("Effacer toutes les clés API stockées dans ce navigateur ?")) {
    window.DestinyApi.clearKeys();
    openSettingsModal();
    showToast("Clés locales effacées.");
  }
});

$("btn-export-snapshot").addEventListener("click", () => {
  window.DestinyApi.exportSnapshots();
  showToast("Snapshot JSON téléchargé !");
});

function fmtLastUpdate(iso) {
  if (!iso) return "cache local";
  return new Date(iso).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function renderQuotaBar() {
  const api = window.DestinyApi;
  const qo = api.state.quota.odds_api;
  const qf = api.state.quota.api_football;
  const pacing = api.getPacingPerDay();

  const remO = qo.remaining;
  const pctO = remO !== null ? Math.min(100, Math.max(0, (remO / (qo.limit || 500)) * 100)) : 100;
  $("quota-odds-val").textContent = remO !== null ? `${remO} / ${qo.limit || 500} restantes` : `— / ${qo.limit || 500} restantes`;
  $("quota-odds-bar").style.width = `${pctO}%`;
  $("quota-odds-pacing").textContent = pacing !== null ? `Rythme : ${fmtDec(pacing, 1)}/j` : `Reste ${api.remainingDaysInMonth()} j`;
  $("quota-odds-updated").textContent = `Dernière maj : ${fmtLastUpdate(qo.last_updated)}${qo.used !== null ? ` · utilisé : ${qo.used}` : ""}`;
  $("quota-odds-pill").classList.toggle("danger", remO !== null && remO < 20);

  const remF = qf.remaining !== null ? qf.remaining : Math.max(0, (qf.limit || 100) - (qf.used_today || 0));
  const pctF = Math.min(100, Math.max(0, (remF / (qf.limit || 100)) * 100));
  $("quota-fb-val").textContent = `${remF} / ${qf.limit || 100} aujourd'hui`;
  $("quota-fb-bar").style.width = `${pctF}%`;
  const fixDate = api.state.matchContext.fixtures_date;
  $("quota-fb-cache").textContent = fixDate ? `Cal. : ${fixDate}` : "Cal. : non sync.";
  $("quota-fb-updated").textContent = `Dernière maj : ${fmtLastUpdate(qf.last_updated)}`;
  $("quota-fb-pill").classList.toggle("danger", remF < 10);

  const alerts = [];
  if (remO !== null && remO < 20) alerts.push(`Quota The Odds API critique (${remO} crédits restants).`);
  if (remF < 10) alerts.push(`Quota API-Football critique (${remF} requêtes restantes aujourd'hui).`);
  const banner = $("quota-alert-banner");
  if (alerts.length) { banner.style.display = "block"; banner.textContent = alerts.join(" · "); }
  else { banner.style.display = "none"; }
}

function getSelectedMarkets() {
  const m = ["h2h"];
  if ($("mkt-totals")?.checked) m.push("totals");
  if ($("mkt-spreads")?.checked) m.push("spreads");
  return m;
}

function updateScanCostPreview() {
  const btn = $("btn-run-odds-scan");
  if (!btn) return;
  const nLeagues = selectedOddsLeagues.size;
  const mMult = getSelectedMarkets().length;
  const cost = nLeagues * mMult;
  const cd = window.DestinyApi.checkCooldown();
  if (cd > 0) {
    btn.disabled = true;
    btn.textContent = `Pause anti-double-clic (${cd}s)…`;
  } else {
    btn.disabled = cost === 0;
    btn.textContent = `Lancer le scan — Coût : ${cost} crédit${cost > 1 ? "s" : ""}`;
  }
}

function renderLeagueCheckboxes() {
  const wrap = $("odds-league-checks");
  if (!wrap) return;
  const api = window.DestinyApi;
  wrap.innerHTML = "";
  api.ODDS_LEAGUES.forEach((lg) => {
    const ageMin = api.leagueAgeMinutes(lg.key);
    const isFresh = ageMin !== null && ageMin < 10;
    const preCount = api.state.prefilterEvents[lg.key];
    if (isFresh || preCount === 0) selectedOddsLeagues.delete(lg.key);

    let tagHtml = "";
    if (isFresh) tagHtml = `<span class="chk-tag ok">Frais (${Math.max(1, Math.floor(ageMin))}m)</span>`;
    else if (preCount === 0) tagHtml = `<span class="chk-tag">0 match</span>`;
    else if (typeof preCount === "number") tagHtml = `<span class="chk-tag ok">${preCount} m.</span>`;

    const lab = document.createElement("label");
    lab.className = "chk-pill";
    lab.innerHTML = `<span class="chk-pill-left"><input type="checkbox" ${selectedOddsLeagues.has(lg.key) ? "checked" : ""} /><span>${lg.label}</span></span>${tagHtml}`;
    lab.querySelector("input").addEventListener("change", (e) => {
      if (e.target.checked) selectedOddsLeagues.add(lg.key);
      else selectedOddsLeagues.delete(lg.key);
      updateScanCostPreview();
    });
    wrap.appendChild(lab);
  });
  updateScanCostPreview();
}

["mkt-totals", "mkt-spreads"].forEach((id) => {
  if ($(id)) $(id).addEventListener("change", updateScanCostPreview);
});

$("btn-prefilter-events").addEventListener("click", async () => {
  $("scan-status-msg").textContent = "Pré-filtre gratuit en cours (0 crédit)…";
  try {
    await window.DestinyApi.prefilterUpcomingEvents(72);
    renderLeagueCheckboxes();
    $("scan-status-msg").textContent = "Pré-filtre 72h terminé (0 crédit consommé).";
    showToast("Ligues sans match décochées (0 crédit).");
  } catch (e) {
    $("scan-status-msg").textContent = e.message;
  }
});

let cooldownTimer = null;
function startCooldownUI() {
  if (cooldownTimer) clearInterval(cooldownTimer);
  cooldownTimer = setInterval(() => {
    updateScanCostPreview();
    if (window.DestinyApi.checkCooldown() <= 0) { clearInterval(cooldownTimer); cooldownTimer = null; }
  }, 1000);
}

$("btn-run-odds-scan").addEventListener("click", async () => {
  const leagues = [...selectedOddsLeagues];
  const markets = getSelectedMarkets();
  const cost = leagues.length * markets.length;
  if (!leagues.length) return;
  if (!confirm(`Confirmer l'appel The Odds API ?\nCoût estimé : ${cost} crédit(s) (${leagues.length} ligue(s) × ${markets.length} marché(s)).`)) return;
  $("scan-status-msg").textContent = "Scan en cours…";
  try {
    const res = await window.DestinyApi.scanSelectedLeagues(leagues, markets);
    renderQuotaBar();
    renderLeagueCheckboxes();
    renderProValueBets();
    startCooldownUI();
    $("scan-status-msg").textContent = `OK : ${res.successCount} ligue(s), ${res.totalValueBets} opportunités.${res.errors.length ? " Erreurs : " + res.errors.join(", ") : ""}`;
    showToast(`${res.totalValueBets} Value Bets analysés !`);
  } catch (e) {
    startCooldownUI();
    $("scan-status-msg").textContent = `Erreur (cache conservé) : ${e.message}`;
    showToast("Erreur API — dernier snapshot conservé.");
  }
});

$("btn-snapshot-clv").addEventListener("click", async () => {
  const openBets = loadBets().filter((b) => b.status === "pending" && b.leagueKey);
  if (!openBets.length) {
    showToast("Aucun pari ouvert lié à une ligue Odds API.");
    return;
  }
  const uniqueLeagues = [...new Set(openBets.map((b) => b.leagueKey))];
  if (!confirm(`Snapshot CLV groupé sur ${uniqueLeagues.length} ligue(s) (Coût : ${uniqueLeagues.length} crédit(s), jamais par match individuel) ?`)) return;
  try {
    const res = await window.DestinyApi.snapshotCLVForOpenBets(openBets);
    const bets = loadBets();
    let updated = 0;
    bets.forEach((b) => {
      if (b.status === "pending" && b.oddsKey && res.closingFairById[b.oddsKey]) {
        b.closeOdd = res.closingFairById[b.oddsKey];
        updated++;
      }
    });
    saveBets(bets);
    renderQuotaBar();
    startCooldownUI();
    showToast(`CLV mise à jour sur ${updated} pari(s) !`);
  } catch (e) {
    showToast(e.message);
  }
});

$("btn-sync-fixtures").addEventListener("click", async () => {
  const today = new Date().toISOString().slice(0, 10);
  if (window.DestinyApi.state.matchContext.fixtures_date === today) {
    if (!confirm(`Le calendrier du ${today} est déjà en cache (24h). Forcer un nouvel appel (1 req) ?`)) return;
  } else {
    if (!confirm(`Synchroniser le calendrier API-Football du ${today} ? (Coût : 1 requête)`)) return;
  }
  try {
    const res = await window.DestinyApi.syncDailyFixtures(today);
    renderQuotaBar();
    renderProValueBets();
    showToast(`Calendrier sync : ${res.matchedLeagues} matchs dans tes 5 ligues.`);
  } catch (e) {
    showToast(`Erreur API-Football : ${e.message}`);
  }
});

function renderProValueBets() {
  const api = window.DestinyApi;
  const sec = $("pro-vb-section");
  const wrap = $("pro-vb-container");
  const vbs = api.state.liveOdds?.value_bets || [];
  if (!vbs.length) { sec.style.display = "none"; return; }
  sec.style.display = "block";
  const positive = vbs.filter((v) => v.edgeNet > 0);
  $("pro-vb-count").textContent = `${positive.length} value bet(s) / ${vbs.length}`;
  const pinned = api.getPinned();

  // Affiche d'abord les value bets positifs + épinglés (max 15)
  const display = [...vbs].sort((a, b) => (pinned.has(b.id) ? 1 : 0) - (pinned.has(a.id) ? 1 : 0) || b.evPct - a.evPct).slice(0, 15);
  wrap.innerHTML = "";

  display.forEach((v) => {
    const isPin = pinned.has(v.id);
    const unlocked = v.edgeNet > 0 || isPin;
    const inj = v.fixtureId ? api.state.matchContext.injuries?.[String(v.fixtureId)] : null;
    const lin = v.fixtureId ? api.state.matchContext.lineups?.[String(v.fixtureId)] : null;
    const lockMin = api.lineupMinutesUntilUnlock(v.commenceTime);
    const evNote = api.getEvidenceNote(v.id);

    let ctxHtml = "";
    if (unlocked && v.isSoccer) {
      let detailsHtml = "";
      if (inj) {
        detailsHtml += inj.items.length
          ? `<div style="margin-top:5px;"><strong>Blessures :</strong> ${inj.items.slice(0, 5).map((x) => `${x.player} (${x.team})`).join(", ")}</div>`
          : `<div class="muted" style="margin-top:5px;">${inj.warning || "Aucune blessure signalée."}</div>`;
      }
      if (lin) {
        detailsHtml += lin.teams.length
          ? `<div style="margin-top:5px;"><strong>Compos :</strong> ${lin.teams.map((t) => `${t.team} (${t.formation || "?"})`).join(" · ")}</div>`
          : `<div class="muted" style="margin-top:5px;">${lin.warning || "Compos indisponibles."}</div>`;
      }
      const noFixMsg = !v.fixtureId ? `<div class="dim" style="margin-top:4px;">Match non relié — lance « Calendrier API-Football (1 req) ».</div>` : "";
      ctxHtml = `
        <div class="ctx-box">
          <strong>Contexte & Alerte Bayésienne</strong>
          ${noFixMsg}
          <div class="ctx-actions">
            <button class="btn btn-xs" data-act="inj" ${!v.fixtureId ? "disabled" : ""}>Blessures (1 req)</button>
            <button class="btn btn-xs" data-act="lin" ${(!v.fixtureId || lockMin > 0) ? "disabled" : ""}>${lockMin > 0 ? `Compos H-60 (${lockMin}m)` : "Compos officielles (1 req)"}</button>
          </div>
          ${detailsHtml}
          <input class="evidence-note-input" type="text" placeholder="Note bayésienne (ex : buteur absent → ajuster proba)" value="${evNote.replace(/"/g, "&quot;")}" />
        </div>`;
    }

    const card = document.createElement("div");
    card.className = `vb-pro-card ${v.edgeNet > 0 ? "" : "negative"}`;
    card.innerHTML = `
      <div class="deal-head">
        <span class="dim" style="font-size:11.5px;">${v.leagueLabel} · ${v.bestBook}</span>
        <div style="display:flex; gap:6px; align-items:center;">
          <button class="pin-btn ${isPin ? "pinned" : ""}" data-act="pin" title="Épingler">${isPin ? "★" : "☆"}</button>
          <span class="badge ${v.edgeNet > 0 ? "badge-emerald" : "badge-amber"}">EV ${fmtSigned(v.evPct, 1, "%")}</span>
        </div>
      </div>
      <div>
        <div class="deal-pick">${v.outcome}</div>
        <div class="deal-match">${v.matchLabel}</div>
      </div>
      <div class="deal-stats">
        <div class="deal-stat"><span>${v.bestBook}</span><strong class="text-emerald">${fmtDec(v.bestOdd)}</strong></div>
        <div class="deal-stat"><span>Pin. juste</span><strong class="text-violet">${fmtDec(v.fairOdd)}</strong></div>
        <div class="deal-stat"><span>Kelly ¼</span><strong class="text-cyan">${fmtPct(v.kellyFrac, 1)}</strong></div>
      </div>
      ${ctxHtml}
      <button class="btn btn-primary btn-sm btn-block" data-act="analyze">Analyser ce pari →</button>
    `;

    card.querySelector('[data-act="pin"]').addEventListener("click", () => { api.togglePinned(v.id); renderProValueBets(); });
    card.querySelector('[data-act="analyze"]').addEventListener("click", () => {
      sendToValueBet(`${v.matchLabel} — ${v.outcome} (${v.bestBook})`, v.bestOdd, v.fairProb, {
        leagueKey: v.leagueKey,
        oddsKey: `${v.eventId}_${v.outcome}`,
      });
    });
    const bInj = card.querySelector('[data-act="inj"]');
    if (bInj) bInj.addEventListener("click", async () => {
      if (!confirm("Charger Blessures & Suspensions sur API-Football (Coût : 1 req) ?")) return;
      try { await api.fetchFixtureInjuries(v.fixtureId); renderQuotaBar(); renderProValueBets(); }
      catch (e) { showToast(`API-Football : ${e.message}`); }
    });
    const bLin = card.querySelector('[data-act="lin"]');
    if (bLin) bLin.addEventListener("click", async () => {
      if (!confirm("Charger Compositions officielles sur API-Football (Coût : 1 req) ?")) return;
      try { await api.fetchFixtureLineups(v.fixtureId, v.commenceTime); renderQuotaBar(); renderProValueBets(); }
      catch (e) { showToast(`API-Football : ${e.message}`); }
    });
    const noteIn = card.querySelector(".evidence-note-input");
    if (noteIn) noteIn.addEventListener("input", (e) => api.setEvidenceNote(v.id, e.target.value));

    wrap.appendChild(card);
  });
}

/* ================= DÉMARRAGE (ZÉRO APPEL API PAYANTE) ================= */
renderGlossaryGrid();
renderNoVigInputs();
renderParlayInputs();
renderBayes();
updateMobileHeaderButtons();
updateValueBet();
updatePoisson();
window.DestinyApi.loadLocalCache().then(() => {
  renderQuotaBar();
  renderLeagueCheckboxes();
  renderProValueBets();
});
scanAllLeagues();
window.addEventListener("resize", () => {
  const active = document.querySelector(".view.active")?.id?.replace("view-", "");
  if (active === "value") updateValueBet();
  if (active === "sims") { updateGameSim(); updatePropSim(); }
  if (active === "tracker") runMC();
});
