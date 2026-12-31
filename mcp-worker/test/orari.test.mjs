import test from "node:test";
import assert from "node:assert/strict";
import { parseImpiantiHtml } from "../src/impianti.mjs";

test("parseImpiantiHtml estrae orarioImpianti solo se esplicitamente presente, mai inventato", () => {
  const r1 = parseImpiantiHtml("<p>Orario impianti: 08:30 – 16:30</p>");
  assert.equal(r1.orarioImpianti, "08:30 – 16:30");

  const r2 = parseImpiantiHtml("<table class=\"gransassoimpianti\"></table>");
  assert.equal(r2.orarioImpianti, null);
});
