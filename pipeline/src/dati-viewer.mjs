/**
 * Genera i dati del viewer di Gran Sasso Isometrico in web/public/dati/:
 * area.json, luoghi.json, webcam.json, sentieri.json (con tracciati proiettati), piste.json (con tracciati proiettati),
 * impianti-linee.json (funivia + seggiovie con piloni OSM) e agenti.json.
 *
 * Copyright (c) 2026 Nicola Verlini (MIT)
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { apriDem } from "./dem.mjs";
import { creaQuadro } from "./geo.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CFG = JSON.parse(readFileSync(path.join(ROOT, "config/gran-sasso.json"), "utf8"));
const META = JSON.parse(readFileSync(path.join(ROOT, "data/derived/gran-sasso-base.json"), "utf8"));
const PIR = JSON.parse(readFileSync(path.join(ROOT, "data/derived/piramidi.json"), "utf8"));
const OUT = path.join(ROOT, "web/public/dati");
mkdirSync(OUT, { recursive: true });

const dem = await apriDem(path.join(ROOT, "data/raw/dem", CFG.dem.tile + ".tif"));
const quadro = creaQuadro(CFG);
const r1 = (v) => Math.round(v * 10) / 10;
const proj = (lat, lon, extra = 0) => {
  const q = dem.campione(lat, lon);
  const p = quadro.daGeo(lat, lon, q + extra);
  return { x: r1(p.x), y: r1(p.y), q };
};
const dentro = (lat, lon, m = 0.004) => lat >= CFG.bbox[0] - m && lat <= CFG.bbox[2] + m && lon >= CFG.bbox[1] - m && lon <= CFG.bbox[3] + m;

function distM(a, b) {
  const dx = (b.lon - a.lon) * Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180) * 111320;
  const dy = (b.lat - a.lat) * 111320;
  return Math.hypot(dx, dy);
}
function lunghezzaKm(linee) {
  let t = 0;
  for (const l of linee) for (let i = 1; i < l.length; i++) t += distM(l[i - 1], l[i]);
  return t / 1000;
}

// ---------- luoghi ----------
const luoghiCfg = JSON.parse(readFileSync(path.join(ROOT, "config/luoghi.json"), "utf8"));
const luoghi = luoghiCfg.luoghi.map((l) => {
  const qDem = Math.round(dem.campione(l.lat, l.lon));
  const p = proj(l.lat, l.lon);
  return { ...l, quotaDemM: qDem, quotaM: l.quotaOsmM ?? qDem, artX: p.x, artY: p.y };
});
writeFileSync(path.join(OUT, "luoghi.json"), JSON.stringify({ luoghi }, null, 1) + "\n");

// ---------- webcam ----------
const wcCfg = JSON.parse(readFileSync(path.join(ROOT, "config/webcam.json"), "utf8"));
const webcam = wcCfg.webcam.map((w) => {
  const p = proj(w.lat, w.lon);
  return { ...w, quotaDemM: Math.round(p.q), artX: p.x, artY: p.y };
});
writeFileSync(path.join(OUT, "webcam.json"), JSON.stringify({ fonte: wcCfg.fonte, webcam }, null, 1) + "\n");

// ---------- sentieri ----------
const osmSent = JSON.parse(readFileSync(path.join(ROOT, "data/raw/osm/gran-sasso-sentieri.json"), "utf8"));
const relById = new Map(osmSent.elements.filter((e) => e.type === "relation").map((e) => [e.id, e]));
const sentCfg = JSON.parse(readFileSync(path.join(ROOT, "config/sentieri.json"), "utf8"));
const sentieri = sentCfg.sentieri.map((st) => {
  const linee = [];
  for (const rid of st.relazioni) {
    const rel = relById.get(rid);
    if (!rel) continue;
    for (const m of rel.members || []) {
      if (m.type !== "way" || !Array.isArray(m.geometry)) continue;
      let cur = [];
      for (const g of m.geometry) {
        if (g && dentro(g.lat, g.lon, 0.001)) cur.push({ lat: g.lat, lon: g.lon });
        else { if (cur.length >= 2) linee.push(cur); cur = []; }
      }
      if (cur.length >= 2) linee.push(cur);
    }
  }
  const quote = [];
  const tracciati = linee.map((l) => l.map((g) => { const p = proj(g.lat, g.lon); quote.push(p.q); return [p.x, p.y]; }));
  // centro: punto mediano della linea più lunga
  const lunga = linee.reduce((a, b) => (lunghezzaKm([b]) > lunghezzaKm([a]) ? b : a), linee[0] || []);
  const mid = lunga[Math.floor(lunga.length / 2)] || { lat: CFG.centro.lat, lon: CFG.centro.lon };
  const pc = proj(mid.lat, mid.lon);
  const qmin = Math.round(Math.min(...quote)), qmax = Math.round(Math.max(...quote));
  return {
    ...st,
    osm: st.relazioni.map((r) => "relation/" + r).join(" "),
    lunghezzaKm: Math.round(lunghezzaKm(linee) * 100) / 100,
    quotaMinM: qmin,
    quotaMaxM: qmax,
    dislivelloM: qmax - qmin,
    centro: { lat: mid.lat, lon: mid.lon, artX: pc.x, artY: pc.y },
    tracciati,
  };
});
writeFileSync(path.join(OUT, "sentieri.json"), JSON.stringify({ fonte: sentCfg.fonte, sentieri }, null, 1) + "\n");

// ---------- piste ----------
const osmPiste = JSON.parse(readFileSync(path.join(ROOT, "data/raw/osm/gran-sasso-piste.json"), "utf8"));
const DIFF = { easy: "blu", intermediate: "rossa", advanced: "nera", novice: "verde" };
const piste = osmPiste.elements
  .filter((e) => e.type === "way" && e.tags?.["piste:type"] === "downhill" && Array.isArray(e.geometry))
  .filter((e) => e.geometry.some((g) => g && dentro(g.lat, g.lon, 0)))
  .map((e) => {
    const pts = e.geometry.filter(Boolean);
    const qs = pts.map((g) => dem.campione(g.lat, g.lon));
    return {
      id: "pista-" + e.id,
      osm: "way/" + e.id,
      difficolta: DIFF[e.tags["piste:difficulty"]] || "rossa",
      lunghezzaM: Math.round(lunghezzaKm([pts]) * 1000),
      quotaMaxM: Math.round(Math.max(...qs)),
      quotaMinM: Math.round(Math.min(...qs)),
      tracciato: pts.map((g) => { const p = proj(g.lat, g.lon); return [p.x, p.y]; }),
    };
  });
writeFileSync(path.join(OUT, "piste.json"), JSON.stringify({
  fonteGeometrie: "OpenStreetMap contributors (ODbL)",
  pisteUfficiali: [
    { nome: "Genziana", nomeEn: "Genziana", difficolta: "rossa", lunghezzaM: 1500, quotaPartenzaM: 2130, quotaArrivoM: 1935 },
    { nome: "Genziana variante", nomeEn: "Genziana variant", difficolta: "rossa", lunghezzaM: 650, quotaPartenzaM: 2130, quotaArrivoM: 1935 },
    { nome: "Osservatorio", nomeEn: "Osservatorio", difficolta: "rossa", lunghezzaM: 750, quotaPartenzaM: 2135, quotaArrivoM: 1935 },
    { nome: "Del Parco", nomeEn: "Del Parco", difficolta: "blu", lunghezzaM: 900, quotaPartenzaM: 2199, quotaArrivoM: 1949 },
    { nome: "Narciso", nomeEn: "Narciso", difficolta: "rossa", lunghezzaM: 720, quotaPartenzaM: 2199, quotaArrivoM: 1949 },
    { nome: "Mirtillo", nomeEn: "Mirtillo", difficolta: "rossa", lunghezzaM: 720, quotaPartenzaM: 2100, quotaArrivoM: 1949 },
    { nome: "Aquila Bianca", nomeEn: "Aquila Bianca", difficolta: "rossa", lunghezzaM: 1150, quotaPartenzaM: 2199, quotaArrivoM: 1880 },
    { nome: "Variante Aquila Bianca", nomeEn: "Aquila Bianca variant", difficolta: "nera", lunghezzaM: 620, quotaPartenzaM: 2060, quotaArrivoM: 1945 },
    { nome: "Compressione", nomeEn: "Compressione", difficolta: "rossa", lunghezzaM: 500, quotaPartenzaM: 2100, quotaArrivoM: 1949 },
  ],
  piste,
}, null, 1) + "\n");

// ---------- impianti ----------
const osmAw = JSON.parse(readFileSync(path.join(ROOT, "data/raw/osm/gran-sasso-aerialway.json"), "utf8"));
const IMPIANTI = [
  { way: 30259797, sigla: "FU", nome: "Funivia del Gran Sasso d'Italia", nomeEn: "Gran Sasso d'Italia Cable Car", tipo: "funivia", posti: 100, lunghezzaUfficialeM: 3173 },
  { way: 73030417, sigla: "FO", nome: "Seggiovia Esaposto Fontari", nomeEn: "Fontari 6-seat Chairlift", tipo: "seggiovia", posti: 6 },
  { way: 120331480, sigla: "SC", nome: "Seggiovia Quadriposto Scindarella", nomeEn: "Scindarella 4-seat Chairlift", tipo: "seggiovia", posti: 4 },
];
const nodiPiloni = osmAw.elements.filter((e) => e.type === "node" && e.tags?.aerialway === "pylon");
const nodiStazioni = osmAw.elements.filter((e) => e.type === "node" && (e.tags?.aerialway === "station"));
const impianti = IMPIANTI.map((def) => {
  const w = osmAw.elements.find((e) => e.type === "way" && e.id === def.way);
  const geom0 = w.geometry.filter(Boolean);
  const q0 = geom0.map((g) => dem.campione(g.lat, g.lon));
  const versoMonte = q0[q0.length - 1] >= q0[0];
  const geom = versoMonte ? geom0 : [...geom0].reverse();
  const qs = versoMonte ? q0 : [...q0].reverse();
  const hCavo = def.tipo === "funivia" ? 30 : 8;
  // per la funivia il cavo è molto alto: altezza interpolata fra le stazioni non nota; usiamo un valore medio crescente
  const puntiTerra = geom.map((g, i) => { const p = proj(g.lat, g.lon); return [p.x, p.y]; });
  const punti = geom.map((g, i) => {
    const h = def.tipo === "funivia" ? 12 : hCavo;
    const p = proj(g.lat, g.lon, h);
    return [p.x, p.y];
  });
  const tangente = (i) => {
    const a = punti[Math.max(0, i - 1)], b = punti[Math.min(punti.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  };
  const ids = new Set(w.nodes || []);
  const piloni = [];
  for (let i = 0; i < geom.length; i++) {
    const g = geom[i];
    const py = nodiPiloni.find((n) => distM(n, g) < 3.5);
    if (!py || distM(py, g) > 3.5) continue;
    const [dx, dy] = tangente(i);
    piloni.push({ xTerra: puntiTerra[i][0], yTerra: puntiTerra[i][1], xCavo: punti[i][0], yCavo: punti[i][1], perpX: Math.round(-dy * 1000) / 1000, perpY: Math.round(dx * 1000) / 1000, osm: "node/" + py.id });
  }
  const mk = (idx) => {
    const g = geom[idx];
    const st = nodiStazioni.find((n) => distM(n, g) < 25);
    const [dx, dy] = tangente(idx);
    return { xTerra: puntiTerra[idx][0], yTerra: puntiTerra[idx][1], xCavo: punti[idx][0], yCavo: punti[idx][1], dx: Math.round(dx * 1000) / 1000, dy: Math.round(dy * 1000) / 1000, osm: st ? "node/" + st.id : null };
  };
  return {
    id: "osm-way-" + def.way,
    osm: "way/" + def.way,
    nomeOsm: w.tags?.name || null,
    sigla: def.sigla,
    nome: def.nome,
    nomeEn: def.nomeEn,
    tipo: def.tipo,
    aerialway: w.tags?.aerialway,
    posti: def.posti,
    lunghezzaOsmM: Math.round(lunghezzaKm([geom]) * 1000),
    lunghezzaUfficialeM: def.lunghezzaUfficialeM ?? null,
    quotaValleM: Math.round(qs[0]),
    quotaMonteM: Math.round(qs[qs.length - 1]),
    altezzaCavoM: def.tipo === "funivia" ? 12 : hCavo,
    punti, puntiTerra, piloni,
    stazioni: { valle: mk(0), monte: mk(geom.length - 1) },
  };
});
writeFileSync(path.join(OUT, "impianti-linee.json"), JSON.stringify({
  fonteGeometrie: "OpenStreetMap contributors (ODbL)",
  fonteQuote: CFG.dem.licenza,
  fonteImpianti: "https://www.ilgransasso.it/piste-e-impianti/",
  sistemaCoordinate: "coordinate d'arte isometriche (artX/artY), identiche a quelle dei pin",
  impianti,
}, null, 1) + "\n");

// ---------- area ----------
const centroP = proj(CFG.centro.lat, CFG.centro.lon);
const area = {
  id: CFG.id,
  nome: CFG.progetto,
  territorio: CFG.territorio,
  bboxGeo: CFG.bbox,
  bboxArt: [META.artMinX, META.artMinY, META.artMaxX, META.artMaxY],
  centro: { lat: CFG.centro.lat, lon: CFG.centro.lon, artX: centroP.x, artY: centroP.y, quotaDemM: Math.round(centroP.q) },
  camera: CFG.camera,
  tile: {
    url: "tiles/{z}/{x}/{y}.webp",
    urlNeve: "tiles-neve/{z}/{x}/{y}.webp",
    formato: "webp",
    dimensione: CFG.camera.tileSize,
    zoomMin: CFG.camera.zoomMin,
    zoomMax: PIR.statsBase.zoomMax,
    nativo: CFG.camera.zoomMax,
    sfondo: "#d4dfe6",
    sfondoNeve: "#d8e4ef",
    conteggio: PIR.statsBase.totalTiles,
    conteggioNeve: PIR.statsNeve.totalTiles,
  },
  crediti: {
    osm: "© OpenStreetMap contributors (ODbL)",
    dem: CFG.dem.licenza,
    satellite: "Esri World Imagery",
    meteo: "Open-Meteo",
    neve: "NOAA IMS",
    stazione: "Centro Turistico Gran Sasso (ilgransasso.it)",
  },
};
writeFileSync(path.join(OUT, "area.json"), JSON.stringify(area, null, 2) + "\n");

writeFileSync(path.join(OUT, "agenti.json"), JSON.stringify({
  progetto: "Gran Sasso Isometrico",
  autore: "Nicola Verlini",
  licenza: "MIT",
  territorio: { localita: "Gran Sasso d'Italia", comune: "L'Aquila", provincia: "L'Aquila", regione: "Abruzzo", parco: "Parco Nazionale del Gran Sasso e Monti della Laga" },
  datiStatici: { area: "dati/area.json", luoghi: "dati/luoghi.json", webcam: "dati/webcam.json", sentieri: "dati/sentieri.json", piste: "dati/piste.json", impianti: "dati/impianti-linee.json" },
  conteggi: { luoghi: luoghi.length, webcam: webcam.length, sentieriCai: sentieri.length, piste: 9, impianti: impianti.length },
  mcp: { nome: "gran-sasso-isometrico-mcp", solaLettura: true, tools: ["cerca_luoghi", "dettaglio_luogo", "meteo_gran_sasso", "impianti_e_piste_live", "webcam_gran_sasso", "neve_satellitare_live", "clima_storico", "sentieri_cai", "parco_gran_sasso"] },
}, null, 2) + "\n");

console.log("luoghi", luoghi.map((l) => l.id + " " + l.artX + "," + l.artY + " q" + l.quotaM).join("\n"));
console.log("webcam", webcam.map((w) => w.id + " " + w.artX + "," + w.artY).join("\n"));
console.log("sentieri", sentieri.map((s) => s.ref + " " + s.lunghezzaKm + "km " + s.quotaMinM + "-" + s.quotaMaxM + " linee " + s.tracciati.length).join("\n"));
console.log("piste", piste.length, piste.map((p) => p.difficolta + " " + p.lunghezzaM).join(", "));
console.log("impianti", impianti.map((i) => i.sigla + " " + i.tipo + " pts " + i.punti.length + " piloni " + i.piloni.length + " " + i.quotaValleM + "-" + i.quotaMonteM).join("\n"));
