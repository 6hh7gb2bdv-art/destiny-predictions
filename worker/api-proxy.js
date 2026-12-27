/**
 * Proxy Cloudflare Worker minimal pour Destiny Sports (Options B & C).
 *
 * Déploiement :
 *   1. Créer un Worker dans le dashboard Cloudflare (ou `wrangler deploy`).
 *   2. Ajouter les secrets : ODDS_API_KEY, API_FOOTBALL_KEY, ADMIN_TOKEN.
 *   3. Copier l'URL du Worker + ADMIN_TOKEN dans "Réglages API" de l'app.
 *
 * Sécurité :
 *   - CORS strictement restreint à https://6hh7gb2bdv-art.github.io
 *   - Authentification obligatoire via Authorization: Bearer <ADMIN_TOKEN>
 *   - Routes autorisées uniquement : /odds-api/* et /api-football/*
 *   - Relais explicite des headers de quota via Access-Control-Expose-Headers
 */

const ALLOWED_ORIGIN = "https://6hh7gb2bdv-art.github.io";
const EXPOSED_HEADERS = [
  "x-requests-remaining",
  "x-requests-used",
  "x-requests-last",
  "x-ratelimit-requests-remaining",
  "x-ratelimit-requests-limit",
].join(", ");

function corsHeaders(origin) {
  const allowed = origin === ALLOWED_ORIGIN ? origin : ALLOWED_ORIGIN;
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Expose-Headers": EXPOSED_HEADERS,
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function jsonError(status, message, origin) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders(origin),
    },
  });
}

function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const url = new URL(request.url);

    // Pré-vol CORS
    if (request.method === "OPTIONS") {
      if (origin && origin !== ALLOWED_ORIGIN) {
        return new Response(null, { status: 403 });
      }
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (request.method !== "GET") {
      return jsonError(405, "Méthode non autorisée (GET uniquement).", origin);
    }

    // Bloque toute origine non autorisée lorsqu'un header Origin est présent
    if (origin && origin !== ALLOWED_ORIGIN) {
      return jsonError(403, "Origine CORS refusée.", origin);
    }

    // Vérification du token administrateur
    const authHeader = request.headers.get("Authorization") || "";
    const expected = `Bearer ${env.ADMIN_TOKEN || ""}`;
    if (!env.ADMIN_TOKEN || !timingSafeEqual(authHeader, expected)) {
      return jsonError(401, "Token administrateur invalide ou manquant.", origin);
    }

    let upstreamUrl;
    const upstreamHeaders = new Headers({ Accept: "application/json" });

    if (url.pathname.startsWith("/odds-api/")) {
      if (!env.ODDS_API_KEY) {
        return jsonError(500, "ODDS_API_KEY non configuré sur le Worker.", origin);
      }
      const subPath = url.pathname.replace(/^\/odds-api/, "");
      upstreamUrl = new URL(`https://api.the-odds-api.com${subPath}`);
      url.searchParams.forEach((v, k) => {
        if (k.toLowerCase() !== "apikey") upstreamUrl.searchParams.set(k, v);
      });
      upstreamUrl.searchParams.set("apiKey", env.ODDS_API_KEY);
    } else if (url.pathname.startsWith("/api-football/")) {
      if (!env.API_FOOTBALL_KEY) {
        return jsonError(500, "API_FOOTBALL_KEY non configuré sur le Worker.", origin);
      }
      const subPath = url.pathname.replace(/^\/api-football/, "");
      upstreamUrl = new URL(`https://v3.football.api-sports.io${subPath}`);
      url.searchParams.forEach((v, k) => upstreamUrl.searchParams.set(k, v));
      upstreamHeaders.set("x-apisports-key", env.API_FOOTBALL_KEY);
    } else {
      return jsonError(404, "Route non autorisée. Utiliser /odds-api/* ou /api-football/*.", origin);
    }

    try {
      const upstreamResp = await fetch(upstreamUrl.toString(), {
        method: "GET",
        headers: upstreamHeaders,
      });

      const respHeaders = new Headers(corsHeaders(origin));
      respHeaders.set("Content-Type", upstreamResp.headers.get("Content-Type") || "application/json");
      for (const h of [
        "x-requests-remaining",
        "x-requests-used",
        "x-requests-last",
        "x-ratelimit-requests-remaining",
        "x-ratelimit-requests-limit",
      ]) {
        const val = upstreamResp.headers.get(h);
        if (val !== null) respHeaders.set(h, val);
      }

      return new Response(upstreamResp.body, {
        status: upstreamResp.status,
        headers: respHeaders,
      });
    } catch (err) {
      return jsonError(502, `Erreur relais upstream : ${err.message}`, origin);
    }
  },
};
