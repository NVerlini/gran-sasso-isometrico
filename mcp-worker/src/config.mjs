/**
 * Configurazione del Worker MCP e delle API live di Gran Sasso Isometrico.
 * Copyright (c) 2026 Nicola Verlini (MIT)
 */

export const SITO = "https://nverlini.github.io/gran-sasso-isometrico/";
export const SERVER_INFO = { name: "gran-sasso-isometrico-mcp", version: "1.0.0" };
export const PROTOCOLLI = ["2025-03-26", "2024-11-05"];
export const PROTOCOLLO_DEFAULT = "2025-03-26";
export const TIMEOUT_MS = 8000;
export const UA = "gran-sasso-isometrico-mcp/1.0 (+https://nverlini.github.io/gran-sasso-isometrico/)";

export const GRAN_SASSO = {
  id: "gran-sasso",
  nome: "Gran Sasso d'Italia",
  comune: "L'Aquila (AQ)",
  regione: "Abruzzo",
  parco: "Parco Nazionale del Gran Sasso e Monti della Laga",
  piana: { nome: "Fonte Cerreto", lat: 42.4264502, lon: 13.5284647, quotaM: 1120 },
  quotaAlta: { nome: "Campo Imperatore", lat: 42.4428307, lon: 13.5577089, quotaM: 2130 },
  vetta: { nome: "Corno Grande", lat: 42.4693738, lon: 13.5650596, quotaM: 2912 },
};
