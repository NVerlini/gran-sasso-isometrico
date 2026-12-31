import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  TIMBRI_GS,
  TIMBRO_PER_SENTIERO,
  gradoTimbri,
  trovaTimbroPerLuogo,
  trovaTimbroPerSentiero,
  esitoTimbro,
  formattaDistanza,
  testoCondivisioneTimbri,
  svgIconaTimbro,
} from "../../web/src/timbri.mjs";

const dir = path.dirname(fileURLToPath(import.meta.url));
const luoghiJson = JSON.parse(fs.readFileSync(path.join(dir, "../../web/public/dati/luoghi.json"), "utf8"));
const sentieriJson = JSON.parse(fs.readFileSync(path.join(dir, "../../web/public/dati/sentieri.json"), "utf8"));

test("tutti i 12 timbri CAI corrispondono a luoghi e sentieri reali OSM", () => {
  assert.equal(TIMBRI_GS.length, 12);
  const idLuoghi = new Set((luoghiJson.luoghi || luoghiJson).map((l) => l.id));
  const idSentieri = new Set((sentieriJson.sentieri || sentieriJson).map((s) => s.id));
  for (const tb of TIMBRI_GS) {
    assert.ok(idLuoghi.has(tb.luogoId), "luogoId mancante: " + tb.luogoId);
    assert.ok(idSentieri.has(tb.sentieroId), "sentieroId mancante: " + tb.sentieroId);
    assert.ok(Number.isFinite(tb.lat) && Number.isFinite(tb.lon));
    assert.match(svgIconaTimbro(tb.icona), /^<svg /);
  }
  for (const s of (sentieriJson.sentieri || sentieriJson)) {
    assert.ok(trovaTimbroPerSentiero(s.id), "sentiero senza timbro: " + s.id);
  }
});

test("gradoTimbri progredisce correttamente in IT e EN", () => {
  assert.equal(gradoTimbri(0, "it").nome, "Escursionista");
  assert.equal(gradoTimbri(0, "en").nome, "Hiker");
  assert.equal(gradoTimbri(2, "it").nome, "Camminatore");
  assert.equal(gradoTimbri(5, "it").nome, "Alpinista del Gran Sasso");
  assert.equal(gradoTimbri(8, "en").nome, "Corno Grande Keeper");
  const max = gradoTimbri(12, "it");
  assert.equal(max.nome, "Maestro del Gran Sasso");
  assert.equal(max.prossimo, null);
});

test("esitoTimbro valida vicinanza, precisione GPS e distanza", () => {
  const cg = trovaTimbroPerLuogo("corno-grande");
  assert.ok(cg);
  assert.equal(esitoTimbro(cg, { lat: cg.lat, lon: cg.lon, accuracy: 12 }).esito, "ok");
  assert.equal(esitoTimbro(cg, { lat: cg.lat + 0.01, lon: cg.lon, accuracy: 10 }).esito, "lontano");
  assert.equal(esitoTimbro(cg, { lat: cg.lat, lon: cg.lon, accuracy: 150 }).esito, "impreciso");
  assert.equal(formattaDistanza(420, "it"), "420 m");
  assert.equal(formattaDistanza(2350, "it"), "2,4 km");
  assert.equal(formattaDistanza(2350, "en"), "2.4 km");
});

test("testoCondivisioneTimbri genera riepilogo IT e EN", () => {
  const salvati = { "corno-grande": 1700000000000, "campo-imperatore": 1700000001000 };
  assert.match(testoCondivisioneTimbri(salvati, "it"), /2\/12 timbri CAI raccolti · Camminatore/);
  assert.match(testoCondivisioneTimbri(salvati, "en"), /2\/12 CAI trail stamps collected · Trail Walker/);
});
