import test from "node:test";
import assert from "node:assert/strict";
import {
  generateDocx,
  generatePdf,
  renderDocumentHtml,
  substitute,
} from "../dist/index.js";
import { template, values, title } from "../examples/letter.mjs";

test("French calendar dates stay on the supplied day", () => {
  assert.equal(
    substitute("{{a}} / {{b}}", { a: "2028-02-29", b: "2027-03-01" }),
    "29 février 2028 / 1er mars 2027",
  );
  assert.equal(substitute("{{a}}", { a: "2027-02-29" }), "2027-02-29");
});
test("optional paragraphs preserve zero and omit absent fields", () => {
  const block = "{{#amount}}€{{amount}}{{/amount}}";
  assert.equal(substitute(block, { amount: 0 }), "€0");
  for (const amount of [false, null, "", undefined])
    assert.equal(substitute(block, { amount }), "");
});
test("user values are text and cannot reference other fields", () => {
  assert.equal(
    substitute("{{name}} {{constructor}}", {
      name: "<b>{{other}}</b>",
      other: "private",
    }),
    "&lt;b&gt;{{other}}&lt;/b&gt; ",
  );
  assert.equal(
    substitute("{{{body}}}", { body: "**{{other}}**", other: "private" }),
    "<p><strong>{{other}}</strong></p>",
  );
});
test("formatting and escaped markup coexist", () => {
  const html = substitute("{{{body}}}", {
    body: "**Bonjour** <b>\n\n- un\n- deux",
  });
  assert.match(html, /<strong>Bonjour<\/strong> &lt;b&gt;/);
  assert.match(html, /<ul><li>un<\/li><li>deux<\/li><\/ul>/);
});
test("print HTML drops active elements and escapes the title", () => {
  const html = renderDocumentHtml(
    "<script>bad()</script><p>{{a}}</p>",
    { a: "&" },
    { title: "A < B" },
  );
  assert.doesNotMatch(html, /<script|bad\(\)/);
  assert.match(html, /<title>A &lt; B<\/title>/);
  assert.match(html, /<p>&amp;<\/p>/);
});
test("example produces an editable Office archive", async () => {
  const bytes = await generateDocx(template, values, title);
  assert.equal(bytes.subarray(0, 2).toString(), "PK");
  assert.ok(bytes.includes(Buffer.from("word/document.xml")));
});
test("empty Word documents are rejected", async () => {
  await assert.rejects(generateDocx("", {}, title), /WORD_EMPTY/);
});
test("PDF rendering closes the page even when printing fails", async () => {
  const calls = [];
  const page = {
    setJavaScriptEnabled: async (v) => calls.push(["js", v]),
    setOfflineMode: async (v) => calls.push(["offline", v]),
    setContent: async () => calls.push("content"),
    pdf: async () => {
      throw Error("print failed");
    },
    close: async () => calls.push("close"),
  };
  await assert.rejects(
    generatePdf({ newPage: async () => page }, template, values, title),
    /print failed/,
  );
  assert.deepEqual(calls, [
    ["js", false],
    ["offline", true],
    "content",
    "close",
  ]);
});
