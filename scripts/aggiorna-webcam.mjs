#!/usr/bin/env node
/**
 * Scarica le 5 webcam ufficiali del Gran Sasso (CTGS / ilgransasso.it)
 * e salva i fotogrammi JPEG validi in web/public/webcam-cache/ per GitHub Pages.
 * Supporta --dry-run per verificare senza scrivere file.
 * Copyright (c) 2026 Nicola Verlini (MIT)
 */

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WEBCAM_UFFICIALI } from "../mcp-worker/src/webcam.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, "web", "public", "webcam-cache");
const DRY_RUN = process.argv.includes("--dry-run");
const TIMEOUT_MS = 12_000;

function isJpegValido(buf) {
  return buf.length > 5000 && buf[0] === 0xff && buf[1] === 0xd8;
}

async function scaricaUna(wc) {
  try {
    const r = await fetch(wc.urlImmagine, {
      headers: { "user-agent": "gran-sasso-isometrico/1.0" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!r.ok) return { id: wc.id, ok: false, motivo: "HTTP " + r.status };
    const buf = Buffer.from(await r.arrayBuffer());
    if (!isJpegValido(buf)) return { id: wc.id, ok: false, motivo: "JPEG non valido (" + buf.length + " byte)" };
    if (!DRY_RUN) {
      mkdirSync(OUT_DIR, { recursive: true });
      writeFileSync(path.join(OUT_DIR, wc.id + ".jpg"), buf);
    }
    return { id: wc.id, ok: true, bytes: buf.length };
  } catch (e) {
    return { id: wc.id, ok: false, motivo: e?.name === "TimeoutError" ? "timeout" : String(e?.message || e) };
  }
}

const risultati = await Promise.all(WEBCAM_UFFICIALI.map(scaricaUna));
const aggiornate = risultati.filter((r) => r.ok);
const adesso = new Date().toISOString();

if (!DRY_RUN && aggiornate.length > 0) {
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(
    path.join(OUT_DIR, "meta.json"),
    JSON.stringify({ aggiornato: adesso, camere: aggiornate.map((r) => r.id) }, null, 2) + "\n"
  );
}

console.log(JSON.stringify({ dryRun: DRY_RUN, aggiornato: adesso, riuscite: aggiornate.length, totale: risultati.length, dettagli: risultati }, null, 2));
