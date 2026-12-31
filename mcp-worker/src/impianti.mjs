/**
 * Bollettino live impianti e piste del Gran Sasso / Campo Imperatore (GET /api/impianti).
 * Fonte ufficiale: https://www.ilgransasso.it/piste-e-impianti/
 * Cache 15 minuti, fallback stale fino a 6 ore.
 * Copyright (c) 2026 Nicola Verlini (MIT)
 */

import { UA, TIMEOUT_MS } from "./config.mjs";
import { EDGE_ORIGIN, leggiEdge, scriviEdge } from "./edge-cache.mjs";
import { fetchTesto } from "./upstream.mjs";

export const URL_IMPIANTI = "https://www.ilgransasso.it/piste-e-impianti/";
export const URL_PISTE = URL_IMPIANTI;
export const TTL_IMPIANTI_MS = 15 * 60_000;
export const STALE_IMPIANTI_MS = 6 * 60 * 60_000;

const pulisciTesto = (html) =>
  String(html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&agrave;/gi, "à")
    .replace(/&egrave;/gi, "è")
    .replace(/&eacute;/gi, "é")
    .replace(/&igrave;/gi, "ì")
    .replace(/&ograve;/gi, "ò")
    .replace(/&ugrave;/gi, "ù")
    .replace(/\s+/g, " ")
    .trim();

const parseNumIt = (s) => {
  const m = String(s || "").replace(/\./g, "").match(/\d+/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : null;
};

function tabella(html, classe) {
  const re = new RegExp("<table[^>]*class=\"[^\"]*" + classe + "[^\"]*\"[^>]*>([\\s\\S]*?)</table>", "i");
  const m = String(html || "").match(re);
  return m ? m[1] : "";
}

function celle(row) {
  const out = [];
  const re = /<td\b[^>]*>([\s\S]*?)<\/td>/gi;
  let m;
  while ((m = re.exec(row)) !== null) out.push(m[1]);
  return out;
}

function statoDaCella(html) {
  const cls = String(html || "");
  const testo = pulisciTesto(cls).toLowerCase();
  if (/class="[^"]*apert/i.test(cls) || /^apert/.test(testo)) return true;
  return false;
}

function siglaDaNome(nome) {
  const n = nome.toLowerCase();
  if (n.includes("funivia")) return "FU";
  if (n.includes("fontari")) return "FO";
  if (n.includes("scindarella")) return "SC";
  return null;
}

export function parseImpiantiHtml(html) {
  const corpo = tabella(html, "gransassoimpianti") || html;
  const impianti = [];
  const rowRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let m;
  while ((m = rowRe.exec(corpo)) !== null) {
    const row = m[1];
    if (/columnheader|class="intesta"/i.test(row)) continue;
    const td = celle(row);
    if (td.length < 5) continue;
    const nome = pulisciTesto(td[0]);
    if (!nome) continue;
    const aperto = statoDaCella(td[4]);
    const tipo = /funivia/i.test(nome) || /funivia/i.test(td[0]) ? "funivia" : "seggiovia";
    impianti.push({
      sigla: siglaDaNome(nome),
      nome,
      tipo,
      posti: tipo === "funivia" ? "cabina" : /esaposto/i.test(nome) ? "6" : /quadriposto/i.test(nome) ? "4" : null,
      stato: aperto ? "APERTO" : "CHIUSO",
      aperto,
      lunghezzaM: parseNumIt(pulisciTesto(td[3])),
      portata: pulisciTesto(td[2]) || null,
    });
  }
  const testoPagina = pulisciTesto(html);
  const orarioM = testoPagina.match(/orari[oi]?[^\d]{0,40}(\d{1,2}[:.]\d{2})\s*(?:[\u2013\u2014\-–—]|alle)\s*(\d{1,2}[:.]\d{2})/i);
  const orarioImpianti = orarioM
    ? orarioM[1].replace(".", ":") + " – " + orarioM[2].replace(".", ":")
    : null;
  const impiantiAperti = impianti.filter((i) => i.aperto).length;
  return {
    stazioneAperta: impiantiAperti > 0,
    orarioImpianti,
    statoTesto: impiantiAperti > 0 ? "Aperto" : "Chiuso",
    impiantiAperti,
    impiantiTotali: impianti.length,
    impianti,
  };
}

const NOMI_PISTE = new Set([
  "genziana",
  "genziana variante",
  "osservatorio",
  "del parco",
  "narciso",
  "mirtillo",
  "aquila bianca",
  "variante aquila bianca",
  "compressione",
]);

export function parsePisteHtml(html) {
  const corpo = tabella(html, "gransassopiste") || html;
  const piste = [];
  const rowRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let m;
  while ((m = rowRe.exec(corpo)) !== null) {
    const row = m[1];
    if (/columnheader|class="intesta"/i.test(row)) continue;
    const td = celle(row);
    if (td.length < 7) continue;
    const nome = pulisciTesto(td[0]);
    if (!NOMI_PISTE.has(nome.toLowerCase())) continue;
    const icona = td[5] || "";
    let difficolta = "media";
    if (/blue|blu/i.test(icona)) difficolta = "facile";
    else if (/black|ner/i.test(icona)) difficolta = "difficile";
    else if (/red|ross/i.test(icona)) difficolta = "media";
    const aperta = statoDaCella(td[6]);
    piste.push({
      nome,
      difficolta,
      stato: aperta ? "APERTA" : "CHIUSA",
      aperta,
      quotaPartenzaM: parseNumIt(pulisciTesto(td[1])),
      quotaArrivoM: parseNumIt(pulisciTesto(td[2])),
      dislivelloM: parseNumIt(pulisciTesto(td[3])),
      lunghezzaM: parseNumIt(pulisciTesto(td[4])),
    });
  }
  return piste;
}

const mem = { dati: null, salvatoIl: 0 };

export async function ottieniImpianti({ fetchFn = (...a) => fetch(...a), oraMs = Date.now() } = {}) {
  if (mem.dati && oraMs - mem.salvatoIl < TTL_IMPIANTI_MS) return mem.dati;
  const edgeKey = EDGE_ORIGIN + "/_cache/impianti-gs-v1";
  const daEdge = await leggiEdge(edgeKey, TTL_IMPIANTI_MS);
  if (daEdge) {
    mem.dati = daEdge;
    mem.salvatoIl = oraMs;
    return daEdge;
  }
  try {
    const html = await fetchTesto(fetchFn, URL_IMPIANTI, { headers: { "user-agent": UA }, timeoutMs: TIMEOUT_MS, fonte: "ilgransasso.it/piste-e-impianti" });
    const parsedImp = parseImpiantiHtml(html);
    const piste = parsePisteHtml(html);
    const risultato = {
      ...parsedImp,
      pisteAperte: piste.filter((p) => p.aperta).length,
      pisteTotali: piste.length,
      piste,
      aggiornatoIl: new Date(oraMs).toISOString(),
      fonte: URL_IMPIANTI,
      fontePiste: URL_PISTE,
      stale: false,
    };
    mem.dati = risultato;
    mem.salvatoIl = oraMs;
    await scriviEdge(edgeKey, risultato, TTL_IMPIANTI_MS / 1000);
    return risultato;
  } catch (err) {
    if (mem.dati && oraMs - mem.salvatoIl < STALE_IMPIANTI_MS) return { ...mem.dati, stale: true };
    const staleEdge = await leggiEdge(edgeKey, STALE_IMPIANTI_MS);
    if (staleEdge) return { ...staleEdge, stale: true };
    throw err;
  }
}

export async function rispostaImpianti(ctx, cors) {
  try {
    const dati = await ottieniImpianti(ctx);
    return new Response(JSON.stringify(dati), {
      status: 200,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300", ...cors },
    });
  } catch (err) {
    return new Response(JSON.stringify({
      errore: "Bollettino impianti temporaneamente non raggiungibile",
      dettaglio: err?.message || "Errore upstream",
      fonte: URL_IMPIANTI,
    }), {
      status: 503,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...cors },
    });
  }
}
