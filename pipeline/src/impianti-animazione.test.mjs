/**
 * Test: linee impianti del Gran Sasso e abbinamento con il bollettino ufficiale.
 * Copyright (c) 2026 Nicola Verlini (MIT)
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { statoApertura, preparaPercorso, puntoLungo } from "../../web/src/impianti-animazione.mjs";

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

test("stato apertura segue la sigla del bollettino", () => {
  const stato = statoApertura(linee, { impianti: [
    { sigla: "FU", aperto: true },
    { sigla: "FO", aperto: false },
    { sigla: "SC", aperto: false },
  ] });
  assert.equal(stato.get(linee.find((l) => l.sigla === "FU").id), true);
  assert.equal(stato.get(linee.find((l) => l.sigla === "FO").id), false);
  const chiusi = statoApertura(linee, null);
  for (const v of chiusi.values()) assert.equal(v, false);
});

test("percorso interpolato", () => {
  const p = preparaPercorso([[0, 0], [10, 0], [10, 10]]);
  assert.equal(p.lunghezza, 20);
  const q = puntoLungo(p, 15);
  assert.ok(Math.abs(q.x - 10) < 1e-6 && Math.abs(q.y - 5) < 1e-6);
});
