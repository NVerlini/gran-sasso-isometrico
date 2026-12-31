/**
 * Sistema Timbri CAI per i sentieri e le mete del Gran Sasso d'Italia.
 * Collezione timbri: salvataggio locale,
 * verifica GPS in quota, gradi alpini IT/EN, icone SVG e condivisione testuale.
 * Tutte le coordinate provengono da OpenStreetMap (luoghi.json / sentieri.json).
 * Copyright (c) 2026 Nicola Verlini (MIT)
 */

export const CHIAVE_TIMBRI = "gran-sasso-isometrico:timbri";

/** Raggio e precisione GPS tarati per l'alta montagna (cime, rifugi, selle). */
export const RAGGIO_M = 80;
export const PRECISIONE_MAX_M = 35;

/** 12 timbri CAI legati a mete e sentieri reali OSM del Gran Sasso. */
export const TIMBRI_GS = [
  {
    id: "corno-grande",
    luogoId: "corno-grande",
    sentieroId: "cai-103",
    ref: "CAI 103 · 154",
    nome: "Corno Grande",
    nomeEn: "Corno Grande",
    sottotitolo: "Vetta Occidentale · 2.912 m",
    sottotitoloEn: "Western Summit · 2,912 m",
    quotaM: 2912,
    lat: 42.4693738,
    lon: 13.5650596,
    icona: "vetta",
  },
  {
    id: "corno-piccolo",
    luogoId: "corno-piccolo",
    sentieroId: "ferrata-danesi",
    ref: "CAI 107 · 150",
    nome: "Corno Piccolo",
    nomeEn: "Corno Piccolo",
    sottotitolo: "Cima · 2.655 m",
    sottotitoloEn: "Peak · 2,655 m",
    quotaM: 2655,
    lat: 42.4791316,
    lon: 13.5599814,
    icona: "guglia",
  },
  {
    id: "ghiacciaio-del-calderone",
    luogoId: "ghiacciaio-del-calderone",
    sentieroId: "ferrata-calderone",
    ref: "CAI 153",
    nome: "Calderone",
    nomeEn: "Calderone",
    sottotitolo: "Ghiacciaio · 2.713 m",
    sottotitoloEn: "Glacier · 2,713 m",
    quotaM: 2713,
    lat: 42.4709474,
    lon: 13.5670793,
    icona: "ghiacciaio",
  },
  {
    id: "rifugio-duca-degli-abruzzi",
    luogoId: "rifugio-duca-degli-abruzzi",
    sentieroId: "cai-161",
    ref: "CAI 161",
    nome: "Rif. Duca degli Abruzzi",
    nomeEn: "Duca degli Abruzzi Refuge",
    sottotitolo: "Rifugio CAI · 2.388 m",
    sottotitoloEn: "CAI Refuge · 2,388 m",
    quotaM: 2388,
    lat: 42.448125,
    lon: 13.5520855,
    icona: "rifugio",
  },
  {
    id: "rifugio-carlo-franchetti",
    luogoId: "rifugio-carlo-franchetti",
    sentieroId: "cai-103",
    ref: "CAI 103",
    nome: "Rif. Carlo Franchetti",
    nomeEn: "Carlo Franchetti Refuge",
    sottotitolo: "Rifugio CAI · 2.433 m",
    sottotitoloEn: "CAI Refuge · 2,433 m",
    quotaM: 2433,
    lat: 42.4771239,
    lon: 13.5652101,
    icona: "rifugio",
  },
  {
    id: "rifugio-garibaldi",
    luogoId: "rifugio-garibaldi",
    sentieroId: "cai-101",
    ref: "CAI 101",
    nome: "Rif. Garibaldi",
    nomeEn: "Garibaldi Refuge",
    sottotitolo: "Rifugio CAI · 2.230 m",
    sottotitoloEn: "CAI Refuge · 2,230 m",
    quotaM: 2230,
    lat: 42.4607519,
    lon: 13.5503519,
    icona: "rifugio",
  },
  {
    id: "campo-imperatore",
    luogoId: "campo-imperatore",
    sentieroId: "cai-102",
    ref: "CAI 101 · 102",
    nome: "Campo Imperatore",
    nomeEn: "Campo Imperatore",
    sottotitolo: "Altopiano e Funivia · 2.130 m",
    sottotitoloEn: "Plateau & Cable Car · 2,130 m",
    quotaM: 2130,
    lat: 42.4428307,
    lon: 13.5577089,
    icona: "funivia",
  },
  {
    id: "monte-aquila",
    luogoId: "monte-aquila",
    sentieroId: "cai-215",
    ref: "CAI 215",
    nome: "Monte Aquila",
    nomeEn: "Monte Aquila",
    sottotitolo: "Cima · 2.494 m",
    sottotitoloEn: "Peak · 2,494 m",
    quotaM: 2494,
    lat: 42.4563854,
    lon: 13.5685503,
    icona: "vetta",
  },
  {
    id: "sella-di-monte-aquila",
    luogoId: "sella-di-monte-aquila",
    sentieroId: "cai-161",
    ref: "CAI 161 · 103",
    nome: "Sella di M. Aquila",
    nomeEn: "Sella di M. Aquila",
    sottotitolo: "Sella · 2.335 m",
    sottotitoloEn: "Saddle · 2,335 m",
    quotaM: 2335,
    lat: 42.4547788,
    lon: 13.5590372,
    icona: "valico",
  },
  {
    id: "monte-portella",
    luogoId: "monte-portella",
    sentieroId: "cai-161",
    ref: "CAI 161",
    nome: "Monte Portella",
    nomeEn: "Monte Portella",
    sottotitolo: "Cresta · 2.385 m",
    sottotitoloEn: "Ridge · 2,385 m",
    quotaM: 2385,
    lat: 42.4475451,
    lon: 13.5460252,
    icona: "cresta",
  },
  {
    id: "passo-del-cannone",
    luogoId: "passo-del-cannone",
    sentieroId: "ferrata-bafile",
    ref: "CAI 103 · 104",
    nome: "Passo del Cannone",
    nomeEn: "Passo del Cannone",
    sottotitolo: "Valico alpino · 2.679 m",
    sottotitoloEn: "Alpine Pass · 2,679 m",
    quotaM: 2679,
    lat: 42.4728787,
    lon: 13.5639983,
    icona: "ferrata",
  },
  {
    id: "fonte-cerreto",
    luogoId: "fonte-cerreto",
    sentieroId: "cai-102",
    ref: "CAI 102",
    nome: "Fonte Cerreto",
    nomeEn: "Fonte Cerreto",
    sottotitolo: "Base Sentiero 102 · 1.125 m",
    sottotitoloEn: "Trail 102 Base · 1,125 m",
    quotaM: 1125,
    lat: 42.4260147,
    lon: 13.5291097,
    icona: "sentiero",
  },
];

/** Mappa sentiero CAI -> timbro principale collegato. */
export const TIMBRO_PER_SENTIERO = {
  "cai-101": "rifugio-garibaldi",
  "cai-102": "fonte-cerreto",
  "cai-103": "corno-grande",
  "cai-154": "corno-grande",
  "cai-161": "rifugio-duca-degli-abruzzi",
  "cai-170": "campo-imperatore",
  "cai-215": "monte-aquila",
  "ferrata-bafile": "passo-del-cannone",
  "ferrata-ricci": "corno-grande",
  "ferrata-calderone": "ghiacciaio-del-calderone",
  "ferrata-danesi": "corno-piccolo",
  "ferrata-ginepri": "corno-piccolo",
};

export const GRADI_GS = [
  { da: 0, nome: "Escursionista", nomeEn: "Hiker" },
  { da: 2, nome: "Camminatore", nomeEn: "Trail Walker" },
  { da: 5, nome: "Alpinista del Gran Sasso", nomeEn: "Gran Sasso Mountaineer" },
  { da: 8, nome: "Custode del Corno Grande", nomeEn: "Corno Grande Keeper" },
  { da: 12, nome: "Maestro del Gran Sasso", nomeEn: "Gran Sasso Master" },
];

export function gradoTimbri(conto, lang = "it") {
  const n = Math.max(0, Number(conto) || 0);
  let g = GRADI_GS[0];
  for (const voce of GRADI_GS) if (n >= voce.da) g = voce;
  const i = GRADI_GS.indexOf(g);
  const prox = GRADI_GS[i + 1] ?? null;
  const en = lang === "en";
  return {
    da: g.da,
    nome: en ? g.nomeEn : g.nome,
    prossimo: prox ? { da: prox.da, nome: en ? prox.nomeEn : prox.nome } : null,
  };
}

export function trovaTimbroPerLuogo(luogoId) {
  return TIMBRI_GS.find((t) => t.luogoId === luogoId || t.id === luogoId) ?? null;
}

export function trovaTimbroPerSentiero(sentieroId) {
  const id = TIMBRO_PER_SENTIERO[sentieroId];
  return id ? TIMBRI_GS.find((t) => t.id === id) ?? null : null;
}

export function distanzaMetri(lat1, lon1, lat2, lon2) {
  const r = 6371008.8;
  const f1 = (lat1 * Math.PI) / 180;
  const f2 = (lat2 * Math.PI) / 180;
  const df = f2 - f1;
  const dl = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(df / 2) ** 2 + Math.cos(f1) * Math.cos(f2) * Math.sin(dl / 2) ** 2;
  return 2 * r * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Esito di un timbro dalla posizione GPS letta: ok, impreciso o lontano. */
export function esitoTimbro(meta, pos, raggio = RAGGIO_M, precisioneMax = PRECISIONE_MAX_M) {
  if (!meta || !pos || !Number.isFinite(pos.lat) || !Number.isFinite(pos.lon)) return { esito: "impreciso" };
  if (!(pos.accuracy <= precisioneMax * 3)) return { esito: "impreciso" };
  const d = distanzaMetri(pos.lat, pos.lon, meta.lat, meta.lon);
  if (d <= raggio + Math.min(pos.accuracy, precisioneMax)) return { esito: "ok", metri: Math.round(d) };
  if (pos.accuracy > precisioneMax) return { esito: "impreciso", metri: Math.round(d) };
  return { esito: "lontano", metri: Math.round(d) };
}

/** Formatta una distanza in metri o km per l'avviso GPS. */
export function formattaDistanza(metri, lang = "it") {
  if (!Number.isFinite(metri)) return "";
  if (metri < 1000) return Math.round(metri) + " m";
  const km = (metri / 1000).toFixed(1);
  return (lang === "en" ? km : km.replace(".", ",")) + " km";
}

/** Testo condivisibile dei progressi timbri (IT/EN). */
export function testoCondivisioneTimbri(timbriSalvati, lang = "it") {
  const presi = TIMBRI_GS.filter((t) => Boolean(timbriSalvati?.[t.id])).length;
  const g = gradoTimbri(presi, lang);
  if (lang === "en") {
    return "Gran Sasso Isometrico: " + presi + "/" + TIMBRI_GS.length + " CAI trail stamps collected · " + g.nome;
  }
  return "Gran Sasso Isometrico: " + presi + "/" + TIMBRI_GS.length + " timbri CAI raccolti · " + g.nome;
}

/** Icone SVG 24x24 coerenti con lo stile inciso dei timbri alpini. */
const SVG_ICONE = {
  vetta: '<path d="M3 19L10.5 6L15 13L17.5 9.5L21 19Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.5 9.8L10.5 11.5L12.5 9.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
  guglia: '<path d="M4 19L12 4L20 19Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 4V19" stroke="currentColor" stroke-width="1.3" stroke-dasharray="2 2"/>',
  ghiacciaio: '<path d="M12 3V21M4.5 7.5L19.5 16.5M19.5 7.5L4.5 16.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="12" cy="12" r="2.2" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  rifugio: '<path d="M4 11.5L12 5L20 11.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M6.5 10.5V19H17.5V10.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M10.5 19V14.5H13.5V19" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  funivia: '<path d="M3 7L21 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M12 5.5V10" stroke="currentColor" stroke-width="1.6"/><rect x="7" y="10" width="10" height="8" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M7 14H17" stroke="currentColor" stroke-width="1.4"/>',
  valico: '<path d="M2 18L7.5 9L12 13.5L16.5 9L22 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  cresta: '<path d="M2 18L7 10L11 13L16 7L22 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  ferrata: '<path d="M7 4V20M17 4V20M7 8H17M7 12H17M7 16H17" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  sentiero: '<path d="M6 19C6 15 11 15 11 11.5C11 8.5 17 8.5 17 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="6" cy="19" r="1.6" fill="currentColor"/><circle cx="17" cy="5" r="1.6" fill="currentColor"/>',
};

export function svgIconaTimbro(nome, size = 22) {
  const corpo = SVG_ICONE[nome] || SVG_ICONE.vetta;
  return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" aria-hidden="true">' + corpo + "</svg>";
}
