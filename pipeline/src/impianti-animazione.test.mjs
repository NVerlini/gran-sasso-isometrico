/**
 * Test: linee impianti del Gran Sasso e abbinamento con il bollettino ufficiale.
 * Copyright (c) 2026 Nicola Verlini (MIT)
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { statoApertura, parseOrarioImpianti, inOrarioApertura, impiantoInMovimento, statoImpiantiOra, preparaPercorso, puntoLungo } from "../../web/src/impianti-animazione.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const leggi = (p) => JSON.parse(readFileSync(path.join(ROOT, p), "utf8"));
const linee = leggi("web/public/dati/impianti-linee.json").impianti;

test("tre impianti in esercizio: funivia e due seggiovie", () => {
  assert.equal(linee.length, 3);
  assert.deepEqual(linee.map((l) => l.sigla).sort(), ["FO", "FU", "SC"]);
  const fu = linee.find((l) => l.sigla === "FU");
  assert.equal(fu.tipo, "funivia");
  assert.equal(fu.lunghezzaUfficialeM, 3173);
  assert.equal(linee.find((l) => l.sigla === "FO").tipo, "seggiovia");
  assert.equal(linee.find((l) => l.sigla === "SC").tipo, "seggiovia");
});

test("linee dentro la mappa e orientate dalla valle alla montagna", () => {
  const area = leggi("web/public/dati/area.json");
  const [ax0, ay0, ax1, ay1] = area.bboxArt;
  for (const l of linee) {
    assert.ok(l.punti.length >= 2);
    for (const [x, y] of l.punti) {
      assert.ok(x >= ax0 && x <= ax1 && y >= ay0 && y <= ay1, "fuori mappa " + l.id);
    }
    assert.ok(l.quotaMonteM >= l.quotaValleM, "orientamento " + l.id);
    assert.ok(Array.isArray(l.piloni) && l.piloni.length >= 1);
  }
});

test("stato apertura segue la sigla del bollettino e l'orario di apertura", () => {
  const ore10Roma = Date.parse("2027-01-01T09:00:00Z");
  const live = {
    orarioImpianti: "08:30 – 16:00",
    impianti: [
      { sigla: "FU", aperto: true },
      { sigla: "FO", aperto: false },
      { sigla: "SC", aperto: false },
    ],
  };
  const stato = statoApertura(linee, live, ore10Roma);
  assert.equal(stato.get(linee.find((l) => l.sigla === "FU").id), true);
  assert.equal(stato.get(linee.find((l) => l.sigla === "FO").id), false);
  const fuori = statoApertura(linee, live, Date.parse("2027-01-01T16:48:00Z"));
  for (const v of fuori.values()) assert.equal(v, false);
  const chiusi = statoApertura(linee, null, ore10Roma);
  for (const v of chiusi.values()) assert.equal(v, false);
});

test("percorso interpolato", () => {
  const p = preparaPercorso([[0, 0], [10, 0], [10, 10]]);
  assert.equal(p.lunghezza, 20);
  const q = puntoLungo(p, 15);
  assert.ok(Math.abs(q.x - 10) < 1e-6 && Math.abs(q.y - 5) < 1e-6);
});

test("parseOrarioImpianti: formati validi e non validi", () => {
  assert.deepEqual(parseOrarioImpianti("08:30 – 16:00"), { aperturaMin: 510, chiusuraMin: 960, aperturaStr: "08:30", chiusuraStr: "16:00" });
  assert.deepEqual(parseOrarioImpianti("8.30 - 16.30"), { aperturaMin: 510, chiusuraMin: 990, aperturaStr: "08:30", chiusuraStr: "16:30" });
  assert.deepEqual(parseOrarioImpianti("08:00 alle 17:00"), { aperturaMin: 480, chiusuraMin: 1020, aperturaStr: "08:00", chiusuraStr: "17:00" });
  assert.equal(parseOrarioImpianti(null), null);
  assert.equal(parseOrarioImpianti(""), null);
  assert.equal(parseOrarioImpianti("16:00 – 08:30"), null);
  assert.equal(parseOrarioImpianti("25:00 – 26:00"), null);
});

test("impiantoInMovimento: aperto dentro/fuori orario, chiuso, dati mancanti, cavallo orario, CET e CEST", () => {
  const orario = "08:30 – 16:00";
  const aperto = { sigla: "A", aperto: true };
  const chiuso = { sigla: "B", aperto: false };

  // Inverno CET (UTC+1): 1 gennaio 2027
  const cet0829 = Date.parse("2027-01-01T07:29:00Z"); // 08:29 Roma
  const cet0830 = Date.parse("2027-01-01T07:30:00Z"); // 08:30 Roma
  const cet1000 = Date.parse("2027-01-01T09:00:00Z"); // 10:00 Roma
  const cet1559 = Date.parse("2027-01-01T14:59:00Z"); // 15:59 Roma
  const cet1600 = Date.parse("2027-01-01T15:00:00Z"); // 16:00 Roma
  const cet1748 = Date.parse("2027-01-01T16:48:00Z"); // 17:48 Roma
  const cet2200 = Date.parse("2027-01-01T21:00:00Z"); // 22:00 Roma

  assert.equal(impiantoInMovimento(aperto, orario, cet0829), false, "08:29 prima dell'apertura");
  assert.equal(impiantoInMovimento(aperto, orario, cet0830), true, "08:30 apertura esatta");
  assert.equal(impiantoInMovimento(aperto, orario, cet1000), true, "10:00 dentro orario");
  assert.equal(impiantoInMovimento(aperto, orario, cet1559), true, "15:59 ultimo minuto aperto");
  assert.equal(impiantoInMovimento(aperto, orario, cet1600), false, "16:00 chiusura esatta");
  assert.equal(impiantoInMovimento(aperto, orario, cet1748), false, "17:48 sera");
  assert.equal(impiantoInMovimento(aperto, orario, cet2200), false, "22:00 notte");

  // Chiuso anche dentro l'orario
  assert.equal(impiantoInMovimento(chiuso, orario, cet1000), false);
  // Dati mancanti (opzione prudente: fermo)
  assert.equal(impiantoInMovimento(aperto, null, cet1000), false);
  assert.equal(impiantoInMovimento(aperto, "", cet1000), false);
  assert.equal(impiantoInMovimento(null, orario, cet1000), false);

  // Orario del singolo impianto prevale su quello generale
  assert.equal(impiantoInMovimento({ sigla: "FU", aperto: true, orario: "08:00 – 17:00" }, orario, cet1600), true);
  assert.equal(impiantoInMovimento({ sigla: "FU", aperto: true, orario: "08:00 – 17:00" }, orario, cet1748), false);

  // Estate CEST (UTC+2, ora legale): 1 luglio 2027
  const cest0829 = Date.parse("2027-07-01T06:29:00Z"); // 08:29 Roma
  const cest0830 = Date.parse("2027-07-01T06:30:00Z"); // 08:30 Roma
  const cest1559 = Date.parse("2027-07-01T13:59:00Z"); // 15:59 Roma
  const cest1600 = Date.parse("2027-07-01T14:00:00Z"); // 16:00 Roma
  assert.equal(inOrarioApertura(orario, cest0829), false, "CEST 08:29");
  assert.equal(inOrarioApertura(orario, cest0830), true, "CEST 08:30");
  assert.equal(inOrarioApertura(orario, cest1559), true, "CEST 15:59");
  assert.equal(inOrarioApertura(orario, cest1600), false, "CEST 16:00");
});

test("statoImpiantiOra: etichette IT/EN coerenti dentro e fuori orario", () => {
  const live = { stazioneAperta: true, orarioImpianti: "08:30 – 16:00" };
  const cet1000 = Date.parse("2027-01-01T09:00:00Z");
  const cet1748 = Date.parse("2027-01-01T16:48:00Z");

  const okIt = statoImpiantiOra(live, cet1000, "it");
  assert.equal(okIt.attiviOra, true);
  assert.equal(okIt.fuoriOrario, false);
  assert.equal(okIt.etichettaStato, "Stazione aperta");

  const fuoriIt = statoImpiantiOra(live, cet1748, "it");
  assert.equal(fuoriIt.attiviOra, false);
  assert.equal(fuoriIt.fuoriOrario, true);
  assert.equal(fuoriIt.etichettaStato, "Chiuso ora · apre alle 08:30");
  assert.equal(fuoriIt.pillTesto, "Chiuso ora");

  const fuoriEn = statoImpiantiOra(live, cet1748, "en");
  assert.equal(fuoriEn.attiviOra, false);
  assert.equal(fuoriEn.fuoriOrario, true);
  assert.equal(fuoriEn.etichettaStato, "Closed now · opens 08:30");
  assert.equal(fuoriEn.pillTesto, "Closed now");

  const senzaOrario = statoImpiantiOra({ stazioneAperta: true, orarioImpianti: null }, cet1000, "it");
  assert.equal(senzaOrario.attiviOra, false);

  const chiusa = statoImpiantiOra({ stazioneAperta: false, orarioImpianti: "08:30 – 16:00" }, cet1000, "it");
  assert.equal(chiusa.attiviOra, false);
  assert.equal(chiusa.etichettaStato, "Stazione chiusa");
});
