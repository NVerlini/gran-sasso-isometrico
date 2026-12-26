/**
 * Tool MCP in sola lettura per Gran Sasso Isometrico.
 * Copyright (c) 2026 Nicola Verlini (MIT)
 */

import { GRAN_SASSO, SITO } from "./config.mjs";
import { fetchJson } from "./upstream.mjs";
import { ottieniImpianti } from "./impianti.mjs";
import { ottieniWebcam } from "./webcam.mjs";
import { azzeraUltimoNeve } from "./neve.mjs";
import { ottieniClima } from "./clima.mjs";

export class ErroreParametri extends Error {}

export const TOOLS = [
  {
    name: "cerca_luoghi",
    description: "Cerca luoghi di interesse verificati nella mappa isometrica del Gran Sasso (cime, rifugi, stazioni della funivia, natura, cultura).",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Parola chiave opzionale per nome o descrizione." },
        gruppo: { type: "string", enum: ["stazione", "cime", "natura", "cultura"], description: "Filtro categoria opzionale." },
      },
      additionalProperties: false,
    },
  },
  {
    name: "dettaglio_luogo",
    description: "Restituisce scheda, quota DEM/OSM, coordinate e link OpenStreetMap di un luogo per id.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "Identificativo del luogo (es. corno-grande, campo-imperatore)." } },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "meteo_gran_sasso",
    description: "Meteo in tempo reale sul Gran Sasso a Fonte Cerreto (1.120 m), Campo Imperatore (2.130 m) e Corno Grande (2.912 m), con vento, neve, alba/tramonto e qualità dell'aria (Open-Meteo).",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "impianti_e_piste_live",
    description: "Bollettino ufficiale in tempo reale della funivia, delle seggiovie e delle piste di Campo Imperatore (da ilgransasso.it).",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "webcam_gran_sasso",
    description: "Elenco verificato delle 5 webcam ufficiali del Gran Sasso con quote, posizioni e link alle immagini in diretta.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "neve_satellitare_live",
    description: "Copertura nevosa da satellite NOAA IMS 1 km sul Gran Sasso, campionata a Fonte Cerreto, Campo Imperatore e Corno Grande.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "clima_storico",
    description: "Clima storico ERA5 degli ultimi 12 mesi completi a Campo Imperatore (temperature medie, minime, massime, pioggia e nevicate).",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "sentieri_cai",
    description: "Elenco dei sentieri CAI e delle vie ferrate del Gran Sasso con lunghezza reale OSM e quote/dislivello dal Copernicus DEM GLO-30.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "parco_gran_sasso",
    description: "Scheda informativa sul Parco Nazionale del Gran Sasso e Monti della Laga, Campo Imperatore, la funivia da Fonte Cerreto e i numeri di sicurezza in montagna.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
];

export function creaTools({ fetchFn, cache, base = SITO }) {
  const caricaDati = (file) =>
    cache.ottieni("dati:" + file, 10 * 60_000, () => fetchJson(fetchFn, new URL("dati/" + file, base).toString(), { fonte: file }));

  async function meteo() {
    return cache.ottieni("meteo:gs", 5 * 60_000, async () => {
      const uPiana = `https://api.open-meteo.com/v1/forecast?latitude=${GRAN_SASSO.piana.lat}&longitude=${GRAN_SASSO.piana.lon}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_gusts_10m,snow_depth,visibility&daily=sunrise,sunset,temperature_2m_min,temperature_2m_max&timezone=Europe%2FRome&forecast_days=1`;
      const uQuota = `https://api.open-meteo.com/v1/forecast?latitude=${GRAN_SASSO.quotaAlta.lat}&longitude=${GRAN_SASSO.quotaAlta.lon}&elevation=${GRAN_SASSO.quotaAlta.quotaM}&current=temperature_2m,wind_speed_10m,wind_gusts_10m,snow_depth,weather_code&timezone=Europe%2FRome&forecast_days=1`;
      const uVetta = `https://api.open-meteo.com/v1/forecast?latitude=${GRAN_SASSO.vetta.lat}&longitude=${GRAN_SASSO.vetta.lon}&elevation=${GRAN_SASSO.vetta.quotaM}&current=temperature_2m,wind_speed_10m,wind_gusts_10m,snow_depth,weather_code&timezone=Europe%2FRome&forecast_days=1`;
      const uAria = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${GRAN_SASSO.piana.lat}&longitude=${GRAN_SASSO.piana.lon}&current=european_aqi,pm10,pm2_5&timezone=Europe%2FRome`;
      const [piana, quota, vetta, aria] = await Promise.all([
        fetchJson(fetchFn, uPiana, { fonte: "Open-Meteo Fonte Cerreto" }),
        fetchJson(fetchFn, uQuota, { fonte: "Open-Meteo Campo Imperatore" }),
        fetchJson(fetchFn, uVetta, { fonte: "Open-Meteo Corno Grande" }),
        fetchJson(fetchFn, uAria, { fonte: "Open-Meteo aria" }).catch(() => null),
      ]);
      return {
        fonte: "Open-Meteo",
        aggiornatoIl: new Date().toISOString(),
        fonteCerreto: { nome: "Fonte Cerreto", quotaM: GRAN_SASSO.piana.quotaM, ...piana.current, alba: piana.daily?.sunrise?.[0] ?? null, tramonto: piana.daily?.sunset?.[0] ?? null },
        campoImperatore: { nome: GRAN_SASSO.quotaAlta.nome, quotaM: GRAN_SASSO.quotaAlta.quotaM, ...quota.current },
        cornoGrande: { nome: GRAN_SASSO.vetta.nome, quotaM: GRAN_SASSO.vetta.quotaM, ...vetta.current },
        aria: aria?.current ?? null,
      };
    });
  }

  return {
    async chiama(nome, args = {}) {
      if (args !== undefined && (typeof args !== "object" || args === null || Array.isArray(args))) {
        throw new ErroreParametri("Gli argomenti devono essere un oggetto JSON");
      }
      switch (nome) {
        case "cerca_luoghi": {
          const { luoghi } = await caricaDati("luoghi.json");
          const q = String(args.query || "").trim().toLowerCase();
          const g = args.gruppo ? String(args.gruppo).trim().toLowerCase() : null;
          const ris = luoghi.filter((l) => {
            if (g && l.gruppo !== g) return false;
            if (!q) return true;
            return [l.nome, l.nomeEn, l.categoria, l.descrizione].some((s) => String(s || "").toLowerCase().includes(q));
          });
          return { totale: ris.length, luoghi: ris.map((l) => ({ ...l, link: base + "?luogo=" + encodeURIComponent(l.id) })) };
        }
        case "dettaglio_luogo": {
          const id = String(args.id || "").trim();
          if (!id) throw new ErroreParametri("Campo id obbligatorio");
          const { luoghi } = await caricaDati("luoghi.json");
          const found = luoghi.find((l) => l.id === id);
          if (!found) throw new ErroreParametri(`Luogo non trovato: ${id}`);
          return { ...found, link: base + "?luogo=" + encodeURIComponent(found.id) };
        }
        case "meteo_gran_sasso":
          return await meteo();
        case "impianti_e_piste_live":
          return await ottieniImpianti({ fetchFn });
        case "webcam_gran_sasso":
          return ottieniWebcam();
        case "neve_satellitare_live":
          return await azzeraUltimoNeve({ fetchFn, cache });
        case "clima_storico":
          return await ottieniClima({ fetchFn });
        case "sentieri_cai":
          return await caricaDati("sentieri.json");
        case "parco_gran_sasso":
          return {
            parco: "Parco Nazionale del Gran Sasso e Monti della Laga",
            territorio: "Gran Sasso d'Italia, Comune dell'Aquila (AQ), Abruzzo: Fonte Cerreto (1.125 m), Campo Imperatore (2.130 m), Corno Grande (2.912 m) e Corno Piccolo (2.655 m).",
            ambiente: "Massiccio più alto dell'Appennino, con praterie d'alta quota di Campo Imperatore, pareti rocciose del Corno Grande e del Corno Piccolo, rifugi e il ghiacciaio del Calderone.",
            comeArrivare: {
              daRoma: "Autostrada A24 direzione L'Aquila-Teramo, uscita Assergi, poi la strada per Fonte Cerreto, stazione a valle della funivia.",
              funivia: "La Funivia del Gran Sasso d'Italia collega Fonte Cerreto a Campo Imperatore (2.130 m) lungo un tracciato di 3.173 m.",
            },
            sicurezzaMontagna: {
              emergenzaUnica: "112 (NUE)",
              soccorsoAlpino: "CNSAS Abruzzo (attivabile tramite 112)",
              bollettinoValanghe: "Meteomont Carabinieri (meteomont.gov.it)",
            },
          };
        default:
          throw new ErroreParametri(`Tool sconosciuto: ${nome}`);
      }
    },
  };
}
