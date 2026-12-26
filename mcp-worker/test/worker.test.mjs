import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseImpiantiHtml, parsePisteHtml } from "../src/impianti.mjs";
import { creaServer, MAX_CORPO_BYTE } from "../src/index.mjs";

const html = readFileSync(new URL("../../data/raw/fonti/ilgransasso-piste-e-impianti.html", import.meta.url), "utf8");

test("parseImpiantiHtml legge funivia e seggiovie ufficiali", () => {
  const res = parseImpiantiHtml(html);
  assert.equal(res.impianti.length, 3);
  assert.deepEqual(res.impianti.map((i) => i.sigla), ["FU", "FO", "SC"]);
  assert.equal(res.impianti[0].tipo, "funivia");
  assert.equal(res.impianti[0].lunghezzaM, 3173);
  assert.equal(res.impianti.every((i) => typeof i.aperto === "boolean"), true);
});

test("parsePisteHtml restituisce le 9 piste ufficiali", () => {
  const piste = parsePisteHtml(html);
  assert.equal(piste.length, 9);
  assert.ok(piste.some((p) => p.nome === "Genziana"));
  assert.ok(piste.some((p) => p.nome === "Del Parco" && p.difficolta === "facile"));
  assert.ok(piste.some((p) => p.nome === "Variante Aquila Bianca" && p.difficolta === "difficile"));
  assert.ok(!piste.some((p) => /snow park|campo scuola/i.test(p.nome)));
});

test("Worker /health, /api/webcam, sicurezza, 404 e 413", async () => {
  const handler = creaServer();
  const health = await handler(new Request("https://example.test/health"));
  assert.equal(health.status, 200);
  assert.equal(health.headers.get("x-content-type-options"), "nosniff");
  const hBody = await health.json();
  assert.equal(hBody.stato, "ok");
  assert.equal(hBody.nome, "gran-sasso-isometrico-mcp");
  assert.ok(hBody.tools.includes("webcam_gran_sasso"));
  assert.ok(hBody.tools.includes("meteo_gran_sasso"));
  assert.equal(hBody.tools.length, 9);

  const wcRes = await handler(new Request("https://example.test/api/webcam"));
  assert.equal(wcRes.status, 200);
  const wcJson = await wcRes.json();
  assert.equal(wcJson.totale, 5);

  const wc404 = await handler(new Request("https://example.test/api/webcam/img/inesistente"));
  assert.equal(wc404.status, 404);

  const bigBody = "x".repeat(MAX_CORPO_BYTE + 10);
  const r413 = await handler(new Request("https://example.test/mcp", { method: "POST", body: bigBody }));
  assert.equal(r413.status, 413);
});

test("Worker /mcp: initialize, tools/list e tools/call", async () => {
  const handler = creaServer();
  const init = await handler(new Request("https://example.test/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } }),
  }));
  const initJ = await init.json();
  assert.equal(initJ.result.serverInfo.name, "gran-sasso-isometrico-mcp");

  const list = await handler(new Request("https://example.test/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
  }));
  const listJ = await list.json();
  assert.equal(listJ.result.tools.length, 9);
  assert.ok(listJ.result.tools.some((t) => t.name === "parco_gran_sasso"));

  const callWc = await handler(new Request("https://example.test/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "webcam_gran_sasso", arguments: {} } }),
  }));
  const callWcJ = await callWc.json();
  assert.equal(callWcJ.result.isError, false);
  assert.equal(callWcJ.result.structuredContent.totale, 5);

  const callParco = await handler(new Request("https://example.test/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "parco_gran_sasso", arguments: {} } }),
  }));
  const callParcoJ = await callParco.json();
  assert.equal(callParcoJ.result.isError, false);
  assert.match(callParcoJ.result.structuredContent.parco, /Gran Sasso/);
});
