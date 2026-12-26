/**
 * 5 webcam ufficiali del Gran Sasso (GET /api/webcam)
 * + proxy HTTPS delle immagini (GET /api/webcam/img/:id, cache 60 s).
 * Fonte ufficiale: https://www.ilgransasso.it/webcam/
 * Le immagini ufficiali sono pubblicate in HTTP: il proxy le serve in HTTPS.
 * Copyright (c) 2026 Nicola Verlini (MIT)
 */

import { UA } from "./config.mjs";

export const FONTE_WEBCAM = "https://www.ilgransasso.it/webcam/";

export const WEBCAM_UFFICIALI = [
  { id: "wc-duca-abruzzi", nome: "Rifugio Duca degli Abruzzi", nomeEn: "Rifugio Duca degli Abruzzi", luogo: "Rifugio Duca degli Abruzzi", altitudineM: 2388, lat: 42.448125, lon: 13.5520855, tipo: "ctgs", urlImmagine: "http://109.239.247.74:83/snap.jpeg", urlLive: FONTE_WEBCAM },
  { id: "wc-funivia", nome: "Funivia", nomeEn: "Cable car", luogo: "Stazione a monte della funivia", altitudineM: 2130, lat: 42.44315, lon: 13.55705, tipo: "ctgs", urlImmagine: "http://109.239.247.74:84/snap.jpeg", urlLive: FONTE_WEBCAM },
  { id: "wc-scindarella", nome: "Scindarella", nomeEn: "Scindarella", luogo: "Stazione a monte della seggiovia Scindarella", altitudineM: 2191, lat: 42.4321446, lon: 13.573854, tipo: "ctgs", urlImmagine: "http://109.239.247.74:85/snap.jpeg", urlLive: FONTE_WEBCAM },
  { id: "wc-panoramica", nome: "Panoramica", nomeEn: "Panoramic", luogo: "Campo Imperatore", altitudineM: 2130, lat: 42.44205, lon: 13.56015, tipo: "ctgs", urlImmagine: "http://109.239.247.74:86/snap.jpeg", urlLive: FONTE_WEBCAM },
  { id: "wc-motrice-scindarella", nome: "Motrice Scindarella", nomeEn: "Scindarella drive station", luogo: "Stazione a valle della seggiovia Scindarella", altitudineM: 1892, lat: 42.4404745, lon: 13.5760008, tipo: "ctgs", urlImmagine: "http://109.239.247.74:88/snap.jpeg", urlLive: FONTE_WEBCAM },
];

export function ottieniWebcam() {
  return { fonte: FONTE_WEBCAM, totale: WEBCAM_UFFICIALI.length, webcam: WEBCAM_UFFICIALI };
}

export function rispostaWebcam(cors) {
  return new Response(JSON.stringify(ottieniWebcam()), {
    status: 200,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=3600", ...cors },
  });
}

export async function rispostaWebcamImg(id, { fetchFn = (...a) => fetch(...a) }, cors) {
  const cam = WEBCAM_UFFICIALI.find((w) => w.id === id);
  if (!cam) {
    return new Response(JSON.stringify({ errore: "Webcam non trovata" }), {
      status: 404,
      headers: { "content-type": "application/json; charset=utf-8", ...cors },
    });
  }
  try {
    const r = await fetchFn(cam.urlImmagine, {
      headers: { "user-agent": UA, accept: "image/jpeg,image/webp,image/*;q=0.8" },
      signal: AbortSignal.timeout(7000),
    });
    if (!r.ok) {
      return new Response(JSON.stringify({ errore: "Upstream webcam HTTP " + r.status }), {
        status: 502,
        headers: { "content-type": "application/json; charset=utf-8", ...cors },
      });
    }
    const ct = r.headers.get("content-type") || "image/jpeg";
    return new Response(r.body, {
      status: 200,
      headers: { "content-type": ct, "cache-control": "public, max-age=60", ...cors },
    });
  } catch {
    return new Response(JSON.stringify({ errore: "Webcam temporaneamente non raggiungibile" }), {
      status: 503,
      headers: { "content-type": "application/json; charset=utf-8", ...cors },
    });
  }
}
