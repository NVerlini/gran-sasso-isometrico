/**
 * Ridisegno di bollettino valanghe e zero termico quando arrivano i dati live.
 * Copyright (c) 2026 Nicola Verlini (MIT)
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const client = readFileSync(path.join(ROOT, "web/src/client.mjs"), "utf8");

function corpoFunzione(nome) {
  const inizio = client.indexOf(nome);
  assert.ok(inizio >= 0, "Funzione non trovata: " + nome);
  const apre = client.indexOf("{", inizio);
  let livello = 0;
  for (let i = apre; i < client.length; i++) {
    if (client[i] === "{") livello++;
    else if (client[i] === "}") {
      livello--;
      if (livello === 0) return client.slice(apre, i + 1);
    }
  }
  throw new Error("Corpo non chiuso: " + nome);
}

test("Dati live: valanghe e zero termico vengono ridisegnati appena arrivano i dati", () => {
  const corpo = corpoFunzione("async function caricaDatiLive()");
  assert.match(corpo, /valangheLive = valanghe/);
  assert.match(corpo, /quotaLive = riepilogoQuota/);
  const dopoDati = corpo.slice(corpo.indexOf("await Promise.all"));
  assert.match(dopoDati, /disegnaValanghe\(\)/, "caricaDatiLive deve ridisegnare il bollettino valanghe");
  assert.match(dopoDati, /disegnaQuota\(\)/, "caricaDatiLive deve ridisegnare zero termico e vento in quota");
});
