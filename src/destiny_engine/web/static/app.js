/* Destiny Sports Engine — 100% Standalone Client-Side Quant Engine + Live ESPN/DraftKings Odds */

const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "destiny_sports_bets_v1";

function showToast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2600);
}

function fmtPct(v, d = 1) { return (v === null || v === undefined || Number.isNaN(v)) ? "—" : `${(v * 100).toFixed(d)}%`; }
function fmtSigned(v, d = 2, suffix = "%") {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return `${v >= 0 ? "+" : ""}${v.toFixed(d)}${suffix}`;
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

/* Navigation */
function switchView(name) {
  document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === name));
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${name}`));
  if (name === "live") loadLeague(currentLeague);
  if (name === "value") updateValueBet();
  if (name === "poisson") updatePoisson();
  if (name === "sims") { updateGameSim(); updatePropSim(); }
  if (name === "novig") { updateNoVig(); updateParlay(); }
  if (name === "tracker") { renderTracker(); runMC(); }
  if (name === "mcp") { updateBayes(); updateBeta(); }
}

document.querySelectorAll(".nav-btn").forEach((btn) => btn.addEventListener("click", () => switchView(btn.dataset.view)));

/* ================= 1. LIVE MATCHES & ODDS (ESPN CORS: *) ================= */
let currentLeague = "soccer/fra.1";

function movementTag(openDec, closeDec) {
  if (!openDec || !closeDec) return "";
  const diff = closeDec - openDec;
  if (Math.abs(diff) < 0.02) return `<span class="mov dim">stable</span>`;
  const arrow = diff < 0 ? "↘" : "↗";
  const cls = diff < 0 ? "text-emerald" : "text-rose";
  return `<span class="mov ${cls}">${arrow} ${openDec.toFixed(2)}</span>`;
}

function sendToValueBet(label, decOdd, fairProb = null) {
  $("vb-label").value = label;
  $("vb-odds").value = decOdd.toFixed(2);
  $("vb-am").value = decToAm(decOdd);
  const p = fairProb !== null ? fairProb : Math.min(0.95, Math.max(0.05, 1 / decOdd));
  $("vb-prob").value = (p * 100).toFixed(1);
  $("vb-prob-range").value = (p * 100).toFixed(1);
  switchView("value");
  showToast(`Cote ${decOdd.toFixed(2)} chargée dans Value Bet.`);
}

async function loadLeague(leaguePath) {
  currentLeague = leaguePath;
  document.querySelectorAll("#league-pills .pill").forEach((p) => p.classList.toggle("active", p.dataset.league === leaguePath));
  $("live-status").textContent = "Chargement des matchs et cotes en direct...";
  const box = $("matches-container");
  box.innerHTML = "";
  try {
    const resp = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${leaguePath}/scoreboard`);
    const data = await resp.json();
    const events = data.events || [];
    $("live-status").textContent = `${events.length} match(s) trouvé(s) · Source: ESPN / DraftKings`;
    if (!events.length) {
      box.innerHTML = `<div class="card muted">Aucun match programmé aujourd'hui pour cette ligue.</div>`;
      return;
    }
    events.forEach((ev) => {
      const comp = (ev.competitions || [])[0] || {};
      const competitors = comp.competitors || [];
      const home = competitors.find((c) => c.homeAway === "home") || competitors[0];
      const away = competitors.find((c) => c.homeAway === "away") || competitors[1];
      if (!home || !away) return;

      const hName = home.team?.shortDisplayName || home.team?.displayName || "Dom";
      const aName = away.team?.shortDisplayName || away.team?.displayName || "Ext";
      const hScore = home.score !== undefined && home.score !== "" ? home.score : "";
      const aScore = away.score !== undefined && away.score !== "" ? away.score : "";
      const status = ev.status?.type?.shortDetail || ev.status?.type?.description || "";
      const dateStr = ev.date ? new Date(ev.date).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";

      const o = (comp.odds || [])[0];
      let oddsHtml = `<div class="dim" style="font-size:12px;">Cotes non publiées pour ce match</div>`;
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

        if (hClose) buttons.push({ lbl: `1 · ${hName}`, val: hClose, open: hOpen, fair: fairList[fIdx++] ?? null, desc: `${hName} vs ${aName} — 1` });
        if (dClose) buttons.push({ lbl: "X · Nul", val: dClose, open: null, fair: fairList[fIdx++] ?? null, desc: `${hName} vs ${aName} — Nul` });
        if (aClose) buttons.push({ lbl: `2 · ${aName}`, val: aClose, open: aOpen, fair: fairList[fIdx++] ?? null, desc: `${hName} vs ${aName} — 2` });
        if (line && overDec) buttons.push({ lbl: `Over ${line}`, val: overDec, open: null, fair: null, desc: `${hName} vs ${aName} — Over ${line}` });
        if (line && underDec) buttons.push({ lbl: `Under ${line}`, val: underDec, open: null, fair: null, desc: `${hName} vs ${aName} — Under ${line}` });

        const vigBadge = vig !== null ? `<span class="badge ${vig < 5 ? "badge-emerald" : "badge-amber"}">Vig ${vig.toFixed(1)}%</span>` : "";
        oddsHtml = `
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:7px;">
            <span class="dim" style="font-size:11px;">${o.provider?.name || "DraftKings"} ${o.details ? "· " + o.details : ""}</span>
            ${vigBadge}
          </div>
          <div class="odds-strip">
            ${buttons.map((b, i) => `<button class="odd-btn" data-idx="${i}"><span class="lbl">${b.lbl}</span><span class="val">${b.val.toFixed(2)}</span>${movementTag(b.open, b.val)}</button>`).join("")}
          </div>
        `;
      }

      const card = document.createElement("div");
      card.className = "match-card";
      card.innerHTML = `
        <div class="match-meta"><span>${dateStr}</span><span class="badge badge-cyan">${status}</span></div>
        <div class="match-teams">
          <div class="team-name">${hName}</div>
          <div class="team-score">${hScore !== "" ? `${hScore} – ${aScore}` : "vs"}</div>
          <div class="team-name" style="text-align:right;">${aName}</div>
        </div>
        ${oddsHtml}
      `;
      card.querySelectorAll(".odd-btn").forEach((b) => {
        b.addEventListener("click", () => {
          const item = buttons[parseInt(b.dataset.idx, 10)];
          sendToValueBet(item.desc, item.val, item.fair);
        });
      });
      box.appendChild(card);
    });
  } catch (e) {
    $("live-status").textContent = `Erreur réseau: ${e.message}`;
  }
}

document.querySelectorAll("#league-pills .pill").forEach((p) => p.addEventListener("click", () => loadLeague(p.dataset.league)));
$("btn-refresh-live").addEventListener("click", () => loadLeague(currentLeague));

/* ================= 2. VALUE BET & KELLY ================= */
function drawKellyChart(odd, prob, recStake, fullK) {
  const { ctx, w, h } = setupCanvas($("chart-kelly"));
  const pad = { l: 48, r: 20, t: 22, b: 30 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  if (fullK <= 0) {
    ctx.fillStyle = "#5c677d"; ctx.font = "13px Inter, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("EV ≤ 0 — aucun pari recommandé sur cette cote", w / 2, h / 2);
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
  ctx.fillText(`Full ${(fullK * 100).toFixed(1)}%`, xp(fullK), pad.t + 11);

  if (recStake > 0) {
    const curPt = pts.reduce((a, c) => (Math.abs(c.f - recStake) < Math.abs(a.f - recStake) ? c : a));
    ctx.fillStyle = "#10b981"; ctx.beginPath(); ctx.arc(xp(curPt.f), yp(curPt.g), 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.stroke();
  }

  ctx.fillStyle = "#8f9bb0"; ctx.textAlign = "right";
  ctx.fillText(`${maxY.toFixed(2)}%`, pad.l - 6, pad.t + 8);
  ctx.fillText("0%", pad.l - 6, yp(0) + 4);
  ctx.textAlign = "center";
  ctx.fillText("0%", pad.l, h - 10);
  ctx.fillText(`${(maxX * 100).toFixed(0)}%`, w - pad.r, h - 10);
}

let lastVb = null;
function updateValueBet() {
  const odd = Math.max(1.01, parseFloat($("vb-odds").value) || 2.0);
  const prob = Math.min(0.99, Math.max(0.01, (parseFloat($("vb-prob").value) || 50) / 100));
  const err = (parseFloat($("vb-err").value) || 0) / 100;
  const bk = parseFloat($("vb-bk").value) || 1000;
  const km = parseFloat($("vb-km").value) || 0.25;
  const cap = (parseFloat($("vb-cap").value) || 5) / 100;
  const unitPct = parseFloat($("vb-unit").value) || 1.0;
  const closeOdd = parseFloat($("vb-close").value);

  $("lbl-vb-prob").textContent = `${(prob * 100).toFixed(1)}%`;
  $("lbl-vb-km").textContent = `${km.toFixed(2)}x${km === 0.25 ? " (Quart)" : km === 0.5 ? " (Demi)" : km === 1 ? " (Plein)" : ""}`;

  const implied = 1 / odd;
  const fair = 1 / prob;
  const edge = prob - implied;
  const evPct = (prob * odd - 1) * 100;
  const b = odd - 1;
  const fullK = Math.max(0, (b * prob - (1 - prob)) / b);
  const passes = edge > err && evPct > 0;
  const recStake = passes ? Math.min(cap, fullK * km) : 0;
  const clv = closeOdd && closeOdd > 1 ? ((odd / closeOdd) - 1) * 100 : null;

  lastVb = { label: $("vb-label").value, odd, prob, evPct, stakeFrac: recStake, stakeEur: recStake * bk, closeOdd: closeOdd > 1 ? closeOdd : null, clv };

  $("vb-badge").className = `badge ${passes ? "badge-emerald" : "badge-rose"}`;
  $("vb-badge").textContent = passes ? "VALUE BET VALIDE" : "PAS DE VALUE / BRUIT";

  $("kpi-vb-ev").textContent = fmtSigned(evPct, 2, "%");
  $("kpi-vb-ev").className = `kpi-val ${evPct > 0 ? "text-emerald" : "text-rose"}`;
  $("kpi-vb-edge").textContent = `Edge: ${fmtSigned(edge * 100, 1, "%")}`;

  $("kpi-vb-fair").textContent = fair.toFixed(2);
  $("kpi-vb-imp").textContent = `Implicite book: ${(implied * 100).toFixed(1)}%`;

  $("kpi-vb-stake").textContent = `${(recStake * 100).toFixed(2)}%`;
  $("kpi-vb-euro").textContent = `${(recStake * bk).toFixed(2)} € · ${((recStake * 100) / unitPct).toFixed(2)} u`;

  $("kpi-vb-fk").textContent = `${(fullK * 100).toFixed(1)}%`;
  $("kpi-vb-clv").textContent = clv !== null ? `CLV: ${fmtSigned(clv, 2, "%")}` : "CLV: —";

  $("vb-reason").textContent = passes
    ? `Edge (${(edge * 100).toFixed(1)}%) > erreur modèle (${(err * 100).toFixed(1)}%). Cote supérieure à la cote juste.`
    : `Edge (${(edge * 100).toFixed(1)}%) insuffisante face à l'erreur modèle (${(err * 100).toFixed(1)}%). Passer ce pari.`;
  $("vb-gate-lbl").textContent = `Seuil: ${(err * 100).toFixed(1)}%`;

  const scale = Math.max(12, Math.abs(edge * 100) * 1.4, err * 100 * 1.4);
  $("vb-bar").style.width = `${Math.max(0, Math.min(100, ((edge * 100) / scale) * 100))}%`;
  $("vb-bar").style.background = passes ? "var(--emerald)" : "var(--rose)";
  $("vb-marker").style.left = `${Math.max(0, Math.min(100, ((err * 100) / scale) * 100))}%`;

  drawKellyChart(odd, prob, recStake, fullK);
}

$("vb-odds").addEventListener("input", () => { $("vb-am").value = decToAm(parseFloat($("vb-odds").value)); updateValueBet(); });
$("vb-am").addEventListener("input", () => { const d = amToDec($("vb-am").value); if (d) $("vb-odds").value = d.toFixed(2); updateValueBet(); });
$("vb-prob-range").addEventListener("input", (e) => { $("vb-prob").value = e.target.value; updateValueBet(); });
["vb-prob", "vb-err", "vb-bk", "vb-km", "vb-cap", "vb-unit", "vb-close"].forEach((id) => {
  $(id).addEventListener("input", () => { if (id === "vb-prob") $("vb-prob-range").value = $("vb-prob").value; updateValueBet(); });
});

/* ================= 3. FOOTBALL POISSON / DIXON-COLES ================= */
function poissonPmf(k, lam) {
  let f = 1;
  for (let i = 2; i <= k; i++) f *= i;
  return (Math.pow(lam, k) * Math.exp(-lam)) / f;
}

let lastPo = null;
function updatePoisson() {
  const lh = parseFloat($("po-lh").value);
  const la = parseFloat($("po-la").value);
  const rho = parseFloat($("po-rho").value);
  const home = $("po-home").value || "Domicile";
  const away = $("po-away").value || "Extérieur";
  $("lbl-po-lh").textContent = lh.toFixed(2);
  $("lbl-po-la").textContent = la.toFixed(2);
  $("lbl-po-rho").textContent = rho.toFixed(2);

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
      mat[h][a] = p;
      sum += p;
    }
  }

  let p1 = 0, px = 0, p2 = 0, o25 = 0, btts = 0;
  const scores = [];
  for (let h = 0; h <= maxG; h++) {
    for (let a = 0; a <= maxG; a++) {
      const p = mat[h][a] / sum;
      mat[h][a] = p;
      if (h > a) p1 += p; else if (h === a) px += p; else p2 += p;
      if (h + a >= 3) o25 += p;
      if (h >= 1 && a >= 1) btts += p;
      scores.push({ s: `${h}-${a}`, p });
    }
  }
  scores.sort((x, y) => y.p - x.p);
  const dnb = p1 / (p1 + p2);
  lastPo = { home, away, p1, px, p2, o25, btts };

  $("po-p1").textContent = fmtPct(p1, 1); $("po-o1").textContent = `Cote juste: ${(1 / p1).toFixed(2)} · Cliquer →`;
  $("po-px").textContent = fmtPct(px, 1); $("po-ox").textContent = `Cote juste: ${(1 / px).toFixed(2)} · Cliquer →`;
  $("po-p2").textContent = fmtPct(p2, 1); $("po-o2").textContent = `Cote juste: ${(1 / p2).toFixed(2)} · Cliquer →`;
  $("po-o25").textContent = fmtPct(o25, 1); $("po-fo25").textContent = `Juste ${(1 / o25).toFixed(2)}`;
  $("po-u25").textContent = fmtPct(1 - o25, 1); $("po-fu25").textContent = `Juste ${(1 / (1 - o25)).toFixed(2)}`;
  $("po-btts").textContent = fmtPct(btts, 1); $("po-fbtts").textContent = `Juste ${(1 / btts).toFixed(2)}`;
  $("po-dnb").textContent = fmtPct(dnb, 1); $("po-fdnb").textContent = `Juste ${(1 / dnb).toFixed(2)}`;

  $("po-top-scores").innerHTML = scores.slice(0, 6).map((x) =>
    `<div class="kpi" style="padding:8px; text-align:center;"><div class="mono" style="font-weight:700; font-size:15px;">${x.s}</div><div class="dim mono" style="font-size:11px;">${fmtPct(x.p, 1)}</div></div>`
  ).join("");

  let maxCell = 0;
  for (let h = 0; h <= 5; h++) for (let a = 0; a <= 5; a++) if (mat[h][a] > maxCell) maxCell = mat[h][a];
  let html = `<table class="heatmap-table"><thead><tr><th></th>${[0, 1, 2, 3, 4, 5].map((a) => `<th>${a}</th>`).join("")}</tr></thead><tbody>`;
  for (let h = 0; h <= 5; h++) {
    html += `<tr><th>${h}</th>`;
    for (let a = 0; a <= 5; a++) {
      const p = mat[h][a];
      const intensity = Math.min(1, p / (maxCell || 1));
      const bg = h > a
        ? `rgba(16, 185, 129, ${(0.12 + intensity * 0.72).toFixed(2)})`
        : h === a
        ? `rgba(245, 158, 11, ${(0.10 + intensity * 0.65).toFixed(2)})`
        : `rgba(139, 92, 246, ${(0.12 + intensity * 0.72).toFixed(2)})`;
      html += `<td><div class="heatmap-cell" style="background:${bg}">${(p * 100).toFixed(1)}%</div></td>`;
    }
    html += `</tr>`;
  }
  $("po-heatmap").innerHTML = html + `</tbody></table>`;
}

["po-home", "po-away", "po-lh", "po-la", "po-rho"].forEach((id) => $(id).addEventListener("input", updatePoisson));
$("po-card-1").addEventListener("click", () => lastPo && sendToValueBet(`${lastPo.home} vs ${lastPo.away} — 1`, Math.max(1.05, +(1 / lastPo.p1 + 0.1).toFixed(2)), lastPo.p1));
$("po-card-x").addEventListener("click", () => lastPo && sendToValueBet(`${lastPo.home} vs ${lastPo.away} — Nul`, Math.max(1.05, +(1 / lastPo.px + 0.15).toFixed(2)), lastPo.px));
$("po-card-2").addEventListener("click", () => lastPo && sendToValueBet(`${lastPo.home} vs ${lastPo.away} — 2`, Math.max(1.05, +(1 / lastPo.p2 + 0.15).toFixed(2)), lastPo.p2));
$("po-card-o25").addEventListener("click", () => lastPo && sendToValueBet(`${lastPo.home} vs ${lastPo.away} — Over 2.5`, Math.max(1.05, +(1 / lastPo.o25 + 0.1).toFixed(2)), lastPo.o25));
$("po-card-btts").addEventListener("click", () => lastPo && sendToValueBet(`${lastPo.home} vs ${lastPo.away} — BTTS Oui`, Math.max(1.05, +(1 / lastPo.btts + 0.1).toFixed(2)), lastPo.btts));

/* ================= 4. MONTE CARLO SPORTS & PROPS ================= */
function randn() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function drawHistogram(canvasId, vals, threshold, label) {
  const { ctx, w, h } = setupCanvas($(canvasId));
  const pad = { l: 24, r: 16, t: 30, b: 28 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;
  const minX = Math.min(...vals), maxX = Math.max(...vals);
  const nBins = 24;
  const step = (maxX - minX) / nBins || 1;
  const counts = Array(nBins).fill(0);
  vals.forEach((v) => { const idx = Math.min(nBins - 1, Math.floor((v - minX) / step)); counts[idx]++; });
  const maxC = Math.max(1, ...counts);
  const bw = pw / nBins;

  counts.forEach((c, i) => {
    const mid = minX + (i + 0.5) * step;
    const bh = (c / maxC) * ph;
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
  ctx.fillStyle = "#8f9bb0"; ctx.font = "11px JetBrains Mono, monospace";
  ctx.textAlign = "left"; ctx.fillText(minX.toFixed(1), pad.l, h - 9);
  ctx.textAlign = "right"; ctx.fillText(maxX.toFixed(1), w - pad.r, h - 9);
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
    const hs = Math.max(0, hm + std * z1), as = Math.max(0, am + std * z2);
    const m = hs - as;
    margins.push(m);
    if (m > 0) wins++;
    if (m + spread > 0) covers++;
    if (hs + as > total) overs++;
  }
  lastGsProb = covers / N;
  $("kpi-gs-win").textContent = fmtPct(wins / N, 1);
  $("kpi-gs-cov").textContent = fmtPct(covers / N, 1);
  $("kpi-gs-ovr").textContent = fmtPct(overs / N, 1);
  drawHistogram("chart-game", margins, -spread, `Spread ${spread}`);
}

function updatePropSim() {
  const line = parseFloat($("ps-line").value) || 91.5;
  const mean = parseFloat($("ps-mean").value) || 102;
  const std = Math.max(0.5, parseFloat($("ps-std").value) || 22);
  const N = 6000;
  let overs = 0;
  const draws = [];
  for (let i = 0; i < N; i++) {
    const v = Math.max(0, mean + std * randn());
    draws.push(v);
    if (v > line) overs++;
  }
  const overPct = Math.round((overs / N) * 1000) / 10;
  lastPsProb = overs / N;
  $("kpi-ps-over").textContent = `${overPct.toFixed(1)}%`;
  $("kpi-ps-under").textContent = `${(100 - overPct).toFixed(1)}%`;
  drawHistogram("chart-prop", draws, line, `Ligne ${line}`);
}

["gs-hmean", "gs-amean", "gs-std", "gs-spread", "gs-total"].forEach((id) => $(id).addEventListener("input", updateGameSim));
["ps-line", "ps-mean", "ps-std"].forEach((id) => $(id).addEventListener("input", updatePropSim));
$("btn-gs-vb").addEventListener("click", () => sendToValueBet(`${$("gs-home").value} (${$("gs-spread").value}) vs ${$("gs-away").value}`, 1.91, lastGsProb));
$("btn-ps-vb").addEventListener("click", () => sendToValueBet(`${$("ps-player").value} Over ${$("ps-line").value} ${$("ps-stat").value}`, 1.91, lastPsProb));

/* ================= 5. NO-VIG & PARLAY ================= */
let nvOdds = [2.10, 3.40, 3.60];
let parlayLegs = [
  { label: "Sélection 1", odd: 1.85, prob: 57 },
  { label: "Sélection 2", odd: 2.10, prob: 50 },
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
    if ((s > 1 && val > 0) || (s < 1 && val > 0)) lo = mid; else hi = mid;
  }
  const k = (lo + hi) / 2;
  return raw.map((p) => Math.pow(p, k));
}

function renderNoVigInputs() {
  const wrap = $("novig-inputs");
  wrap.innerHTML = "";
  const names = nvOdds.length === 3 ? ["1 (Dom)", "X (Nul)", "2 (Ext)"] : nvOdds.map((_, i) => `Issue ${i + 1}`);
  nvOdds.forEach((v, i) => {
    const row = document.createElement("div");
    row.className = "list-row";
    row.innerHTML = `<span class="muted mono" style="width:74px;">${names[i] || `Issue ${i + 1}`}</span>
      <input type="number" step="0.01" min="1.02" value="${v}" style="flex:1;" />
      <button class="btn-icon">×</button>`;
    row.querySelector("input").addEventListener("input", (e) => { nvOdds[i] = parseFloat(e.target.value) || 2.0; updateNoVig(); });
    row.querySelector("button").addEventListener("click", () => { if (nvOdds.length > 2) { nvOdds.splice(i, 1); renderNoVigInputs(); updateNoVig(); } });
    wrap.appendChild(row);
  });
}

function updateNoVig() {
  const valid = nvOdds.filter((o) => o > 1.01);
  if (valid.length < 2) return;
  const vig = (valid.reduce((s, o) => s + 1 / o, 0) - 1) * 100;
  const prop = removeVigProportional(valid);
  const pwr = removeVigPower(valid);
  const badge = vig < 0
    ? `<span class="badge badge-emerald">ARBITRAGE (${fmtSigned(-vig, 2, "%")})</span>`
    : `<span class="badge badge-amber">Marge bookmaker: ${vig.toFixed(2)}%</span>`;
  $("novig-output").innerHTML = `
    <div style="margin-bottom:10px;">${badge}</div>
    <table><thead><tr><th>Issue</th><th>Cote book</th><th>Prop. (Juste)</th><th>Power (Juste)</th></tr></thead><tbody>
      ${valid.map((o, i) => `<tr><td>Issue ${i + 1}</td><td class="mono">${o.toFixed(2)}</td>
        <td class="mono text-cyan">${fmtPct(prop[i], 1)} (${(1 / prop[i]).toFixed(2)})</td>
        <td class="mono text-emerald">${fmtPct(pwr[i], 1)} (${(1 / pwr[i]).toFixed(2)})</td></tr>`).join("")}
    </tbody></table>
  `;
}

function renderParlayInputs() {
  const wrap = $("parlay-inputs");
  wrap.innerHTML = "";
  parlayLegs.forEach((leg, i) => {
    const row = document.createElement("div");
    row.className = "list-row";
    row.innerHTML = `<input type="text" value="${leg.label}" style="flex:1.4;" />
      <input type="number" step="0.01" min="1.02" value="${leg.odd}" style="width:78px;" title="Cote" />
      <input type="number" step="0.5" min="1" max="99" value="${leg.prob}" style="width:78px;" title="Proba %" />
      <button class="btn-icon">×</button>`;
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
      <div class="kpi"><div class="kpi-label">Cote totale</div><div class="kpi-val text-violet" style="font-size:18px;">${cOdd.toFixed(2)}</div></div>
      <div class="kpi"><div class="kpi-label">Cote juste</div><div class="kpi-val" style="font-size:18px;">${(1 / cProb).toFixed(2)}</div></div>
      <div class="kpi"><div class="kpi-label">EV combiné</div><div class="kpi-val ${ev > 0 ? "text-emerald" : "text-rose"}" style="font-size:18px;">${fmtSigned(ev, 1, "%")}</div></div>
    </div>
  `;
}

$("btn-add-odd").addEventListener("click", () => { nvOdds.push(3.50); renderNoVigInputs(); updateNoVig(); });
$("btn-add-leg").addEventListener("click", () => { parlayLegs.push({ label: `Sélection ${parlayLegs.length + 1}`, odd: 1.90, prob: 54 }); renderParlayInputs(); updateParlay(); });

/* ================= 6. TRACKER (LOCALSTORAGE) & MONTE CARLO ================= */
function loadBets() { try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { return []; } }
function saveBets(bets) { localStorage.setItem(STORAGE_KEY, JSON.stringify(bets)); }

$("btn-log-bet").addEventListener("click", () => {
  if (!lastVb) return;
  const bets = loadBets();
  bets.unshift({
    id: `bet_${Date.now()}`,
    label: lastVb.label || "Pari",
    odd: lastVb.odd,
    prob: lastVb.prob,
    evPct: lastVb.evPct,
    stakeEur: Math.max(1, +lastVb.stakeEur.toFixed(2)),
    stakeFrac: lastVb.stakeFrac || 0.01,
    closeOdd: lastVb.closeOdd,
    status: "pending", // pending | win | loss | push
  });
  saveBets(bets);
  showToast("Pari enregistré dans le Journal !");
});

function renderTracker() {
  const bets = loadBets();
  let profit = 0, staked = 0, wins = 0, settled = 0, brierSum = 0, clvSum = 0, clvCount = 0;
  bets.forEach((b) => {
    if (b.closeOdd && b.closeOdd > 1) { clvSum += (b.odd / b.closeOdd - 1) * 100; clvCount++; }
    if (b.status === "win") { profit += b.stakeEur * (b.odd - 1); staked += b.stakeEur; wins++; settled++; brierSum += Math.pow(b.prob - 1, 2); }
    else if (b.status === "loss") { profit -= b.stakeEur; staked += b.stakeEur; settled++; brierSum += Math.pow(b.prob - 0, 2); }
    else if (b.status === "push") { settled++; }
  });
  const unitVal = (parseFloat($("vb-bk").value) || 1000) * ((parseFloat($("vb-unit").value) || 1) / 100);
  $("tr-profit").textContent = `${profit >= 0 ? "+" : ""}${profit.toFixed(2)} €`;
  $("tr-profit").className = `kpi-val ${profit >= 0 ? "text-emerald" : "text-rose"}`;
  $("tr-units").textContent = `${(profit / (unitVal || 10)).toFixed(2)} u · ${settled} pari(s) réglé(s)`;
  $("tr-yield").textContent = staked > 0 ? fmtSigned((profit / staked) * 100, 2, "%") : "—";
  $("tr-yield").className = `kpi-val ${profit >= 0 ? "text-emerald" : "text-rose"}`;
  $("tr-winrate").textContent = settled > 0 ? `Win rate: ${fmtPct(wins / settled, 1)}` : "Win rate: —";
  $("tr-clv").textContent = clvCount > 0 ? fmtSigned(clvSum / clvCount, 2, "%") : "—";
  const brierDenom = bets.filter((b) => b.status === "win" || b.status === "loss").length;
  $("tr-brier").textContent = brierDenom > 0 ? (brierSum / brierDenom).toFixed(3) : "—";

  const tb = $("tracker-tbody");
  if (!bets.length) {
    tb.innerHTML = `<tr><td colspan="7" class="muted">Aucun pari enregistré. Utilise l'onglet « Value Bet & Kelly » pour ajouter tes paris.</td></tr>`;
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
    tr.innerHTML = `<td>${b.label}</td><td class="mono">${b.odd.toFixed(2)}</td><td class="mono">${fmtPct(b.prob, 1)}</td>
      <td class="mono ${b.evPct >= 0 ? "text-emerald" : "text-rose"}">${fmtSigned(b.evPct, 1, "%")}</td>
      <td class="mono">${b.stakeEur.toFixed(2)} €</td><td class="mono text-cyan">${clvTxt}</td><td>${statusBadge}</td>`;
    tr.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        const list = loadBets(); list[idx].status = btn.dataset.act; saveBets(list); renderTracker();
      });
    });
    tb.appendChild(tr);
  });
}

$("btn-export-bets").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(loadBets(), null, 2)], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "destiny-paris-journal.json"; a.click();
});
$("btn-clear-bets").addEventListener("click", () => {
  if (confirm("Supprimer tout l'historique du journal ?")) { localStorage.removeItem(STORAGE_KEY); renderTracker(); }
});

function runMC() {
  const wr = (parseFloat($("mc-wr").value) || 55) / 100;
  const odd = parseFloat($("mc-odd").value) || 1.95;
  const stake = (parseFloat($("mc-stake").value) || 2) / 100;
  const N = Math.min(1000, Math.max(50, parseInt($("mc-n").value, 10) || 300));
  const pathsCount = 600;
  const paths = Array.from({ length: pathsCount }, () => [1.0]);
  const maxDDs = [];

  for (let p = 0; p < pathsCount; p++) {
    let eq = 1.0, peak = 1.0, mdd = 0;
    for (let t = 1; t <= N; t++) {
      eq *= Math.max(1e-4, Math.random() < wr ? 1 + stake * (odd - 1) : 1 - stake);
      if (eq > peak) peak = eq;
      const dd = (peak - eq) / peak;
      if (dd > mdd) mdd = dd;
      paths[p].push(eq);
    }
    maxDDs.push(mdd);
  }
  const pct = (arr, q) => { const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor((q / 100) * s.length))]; };
  const finals = paths.map((p) => p[N]);
  $("mc-med").textContent = `${pct(finals, 50).toFixed(2)}x`;
  $("mc-p5").textContent = `${pct(finals, 5).toFixed(2)}x`;
  $("mc-dd").textContent = fmtPct(pct(maxDDs, 95), 1);

  const steps = [];
  const inc = Math.max(1, Math.floor(N / 28));
  for (let t = 0; t <= N; t += inc) {
    const col = paths.map((p) => p[t]);
    steps.push({ t, p5: pct(col, 5), p25: pct(col, 25), p50: pct(col, 50), p75: pct(col, 75), p95: pct(col, 95) });
  }
  drawFanChart(steps);
}

function drawFanChart(steps) {
  const { ctx, w, h } = setupCanvas($("chart-mc"));
  const pad = { l: 44, r: 16, t: 18, b: 28 };
  const pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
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

  ctx.fillStyle = "#8f9bb0"; ctx.font = "11px JetBrains Mono, monospace";
  ctx.textAlign = "right"; ctx.fillText(`${maxY.toFixed(1)}x`, pad.l - 6, pad.t + 8); ctx.fillText("1.0x", pad.l - 6, yp(1) + 4);
  ctx.textAlign = "center"; ctx.fillText("0", pad.l, h - 9); ctx.fillText(`${maxT} paris`, w - pad.r - 24, h - 9);
}

$("btn-run-mc").addEventListener("click", runMC);

/* ================= 7. BAYESIAN, BETA & MCP ================= */
let evs = [
  { name: "Buteur titulaire absent", pt: 0.72, pf: 0.35 },
  { name: "Sharp money (cote en baisse)", pt: 0.65, pf: 0.42 },
];
let lastByPost = 0.6;

function renderBayes() {
  const wrap = $("by-inputs"); wrap.innerHTML = "";
  evs.forEach((e, i) => {
    const row = document.createElement("div"); row.className = "list-row";
    row.innerHTML = `<input type="text" value="${e.name}" style="flex:2;" />
      <input type="number" step="0.01" min="0.01" max="0.99" value="${e.pt}" style="width:74px;" title="P(E|H)" />
      <input type="number" step="0.01" min="0.01" max="0.99" value="${e.pf}" style="width:74px;" title="P(E|~H)" />
      <button class="btn-icon">×</button>`;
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
$("btn-by-vb").addEventListener("click", () => sendToValueBet("Pari ajusté (Bayésien)", 2.0, lastByPost));
["bt-w", "bt-l", "bt-a", "bt-b"].forEach((id) => $(id).addEventListener("input", updateBeta));
$("btn-copy-mcp").addEventListener("click", async () => { await navigator.clipboard.writeText($("mcp-pre").textContent); showToast("Configuration MCP copiée !"); });

/* Boot */
renderNoVigInputs();
renderParlayInputs();
renderBayes();
loadLeague(currentLeague);
updateValueBet();
updatePoisson();
window.addEventListener("resize", () => {
  const active = document.querySelector(".view.active")?.id?.replace("view-", "");
  if (active === "value") updateValueBet();
  if (active === "sims") { updateGameSim(); updatePropSim(); }
  if (active === "tracker") runMC();
});
