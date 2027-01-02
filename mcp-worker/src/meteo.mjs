/**
 * Proxy con cache condivisa per Open-Meteo Forecast (/api/meteo) e Air Quality (/api/aria).
 * Cache memoria + Cloudflare Edge (10 min meteo, 15 min aria) con fallback stale fino a 2 ore su 429/5xx.
 * Copyright (c) 2026 Nicola Verlini (MIT)
 */

import { EDGE_ORIGIN, leggiEdge, scriviEdge } from "./edge-cache.mjs";

export const TTL_METEO_MS = 10 * 60_000;
export const TTL_ARIA_MS = 15 * 60_000;
export const STALE_MAX_MS = 2 * 60 * 60_000;

export const URL_METEO_PIANA =
  "https://api.open-meteo.com/v1/forecast?latitude=42.4264502&longitude=13.5284647&elevation=1120" +
  "&current=temperature_2m,weather_code,wind_speed_10m,wind_gusts_10m,snow_depth,cloud_cover&daily=sunrise,sunset&timezone=Europe%2FRome&forecast_days=1";

export const URL_METEO_QUOTA =
  "https://api.open-meteo.com/v1/forecast?latitude=42.4428307&longitude=13.5577089&elevation=2130" +
  "&current=temperature_2m,wind_speed_10m,snow_depth&hourly=freezing_level_height,wind_speed_10m,wind_gusts_10m,wind_direction_10m,snowfall&timezone=Europe%2FRome&forecast_days=2";

export const URL_METEO_VETTA =
  "https://api.open-meteo.com/v1/forecast?latitude=42.4693738&longitude=13.5650596&elevation=2912" +
  "&current=temperature_2m,wind_speed_10m,snow_depth&timezone=Europe%2FRome&forecast_days=1";

export const URL_ARIA_GS =
  "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=42.4264502&longitude=13.5284647" +
  "&current=european_aqi,pm10,pm2_5,nitrogen_dioxide,ozone,uv_index,alder_pollen,birch_pollen,grass_pollen,mugwort_pollen,olive_pollen,ragweed_pollen&daily=uv_index_max&forecast_days=1&timezone=Europe%2FRome";

const mem = new Map();

export function resetCacheMeteo() {
  mem.clear();
}

const validaMeteo = (d) => Boolean(d && d.piana?.current);
const validaAria = (d) => Boolean(d && (Array.isArray(d) ? d[0]?.current : d.current));

async function fetchJson(fetchFn, url) {
  const r = await fetchFn(url, { headers: { accept: "application/json" } });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}

export async function rispostaMeteo({ fetchFn = fetch, now = Date.now } = {}, cors = {}) {
  const chiave = "meteo-gs";
  const edgeKey = EDGE_ORIGIN + "/_cache/" + chiave;
  const adesso = now();
  const c = mem.get(chiave);
  if (c && adesso - c.t < TTL_METEO_MS) {
    return new Response(JSON.stringify(c.dati), {
      status: 200,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300", "x-cache": "hit", ...cors },
    });
  }
  const daEdge = await leggiEdge(edgeKey, TTL_METEO_MS, validaMeteo);
  if (daEdge) {
    mem.set(chiave, { dati: daEdge, t: adesso });
    return new Response(JSON.stringify(daEdge), {
      status: 200,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300", "x-cache": "edge", ...cors },
    });
  }
  try {
    const [piana, quota, vetta] = await Promise.all([
      fetchJson(fetchFn, URL_METEO_PIANA),
      fetchJson(fetchFn, URL_METEO_QUOTA).catch(() => null),
      fetchJson(fetchFn, URL_METEO_VETTA).catch(() => null),
    ]);
    const dati = { piana, quota, vetta, fonte: "Open-Meteo", aggiornato: new Date(adesso).toISOString() };
    if (!validaMeteo(dati)) throw new Error("Formato Open-Meteo non valido");
    mem.set(chiave, { dati, t: adesso });
    await scriviEdge(edgeKey, dati, Math.round(STALE_MAX_MS / 1000));
    return new Response(JSON.stringify(dati), {
      status: 200,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300", "x-cache": "miss", ...cors },
    });
  } catch {
    if (c && adesso - c.t < STALE_MAX_MS) {
      return new Response(JSON.stringify(c.dati), {
        status: 200,
        headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=60", "x-cache": "stale", ...cors },
      });
    }
    const staleEdge = await leggiEdge(edgeKey, STALE_MAX_MS, validaMeteo);
    if (staleEdge) {
      mem.set(chiave, { dati: staleEdge, t: adesso - TTL_METEO_MS });
      return new Response(JSON.stringify(staleEdge), {
        status: 200,
        headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=60", "x-cache": "stale", ...cors },
      });
    }
    return new Response(JSON.stringify({ errore: "Open-Meteo non disponibile" }), {
      status: 502,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...cors },
    });
  }
}

export async function rispostaAria({ fetchFn = fetch, now = Date.now } = {}, cors = {}) {
  const chiave = "aria-gs";
  const edgeKey = EDGE_ORIGIN + "/_cache/" + chiave;
  const adesso = now();
  const c = mem.get(chiave);
  if (c && adesso - c.t < TTL_ARIA_MS) {
    return new Response(JSON.stringify(c.dati), {
      status: 200,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300", "x-cache": "hit", ...cors },
    });
  }
  const daEdge = await leggiEdge(edgeKey, TTL_ARIA_MS, validaAria);
  if (daEdge) {
    mem.set(chiave, { dati: daEdge, t: adesso });
    return new Response(JSON.stringify(daEdge), {
      status: 200,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300", "x-cache": "edge", ...cors },
    });
  }
  try {
    const dati = await fetchJson(fetchFn, URL_ARIA_GS);
    if (!validaAria(dati)) throw new Error("Formato Air Quality non valido");
    mem.set(chiave, { dati, t: adesso });
    await scriviEdge(edgeKey, dati, Math.round(STALE_MAX_MS / 1000));
    return new Response(JSON.stringify(dati), {
      status: 200,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300", "x-cache": "miss", ...cors },
    });
  } catch {
    if (c && adesso - c.t < STALE_MAX_MS) {
      return new Response(JSON.stringify(c.dati), {
        status: 200,
        headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=60", "x-cache": "stale", ...cors },
      });
    }
    const staleEdge = await leggiEdge(edgeKey, STALE_MAX_MS, validaAria);
    if (staleEdge) {
      mem.set(chiave, { dati: staleEdge, t: adesso - TTL_ARIA_MS });
      return new Response(JSON.stringify(staleEdge), {
        status: 200,
        headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=60", "x-cache": "stale", ...cors },
      });
    }
    return new Response(JSON.stringify({ errore: "Open-Meteo Air Quality non disponibile" }), {
      status: 502,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...cors },
    });
  }
}
