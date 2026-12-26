import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
const read = (p) => readFileSync(p, "utf8");
const dom = new JSDOM(read("public/index.html"), {
  url: "https://example.test",
  runScripts: "outside-only",
});
const w = dom.window;
const notes = ["Zeta", "Alpha", "Beta"].map((s, i) => ({
  p: s + ".md",
  v: i === 2 ? "B" : "A",
  b: i ? "Isi" : "---\ntags: meta\n---\n[[Alpha]]",
  t: 3 - i,
}));
const iv = crypto.getRandomValues(new Uint8Array(12)),
  raw = crypto.getRandomValues(new Uint8Array(32));
const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, [
  "encrypt",
]);
const ciphertext = await crypto.subtle.encrypt(
  { name: "AES-GCM", iv },
  key,
  gzipSync(JSON.stringify({ notes, time: 1 })),
);
Object.assign(w, {
  TextEncoder,
  TextDecoder,
  Response,
  Blob,
  DecompressionStream,
  Uint8Array,
  fetch: async () => new Response(new Blob([iv, ciphertext])),
  setInterval: () => 0,
});
Object.defineProperty(w, "crypto", { value: crypto });
w.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
w.HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
w.eval(read("public/app.js"));
const $ = (s) => w.document.querySelector(s);
$("#key").value = Buffer.from(raw).toString("hex");
await $("form").onsubmit({ preventDefault() {} });
assert.equal($("#gate").open, false, $("#error").textContent);
assert.equal($(".card b").textContent, "Zeta");
$(".card").click();
assert.ok(!$("#reader").textContent.includes("tags:"));
$("#rows").click();
assert.ok($("main").classList.contains("rows"));
$("#order").value = "abc";
$("#order").onchange();
assert.equal($(".card b").textContent, "Alpha");
$("#filters button").click();
assert.equal(w.document.querySelectorAll(".card").length, 2);
$("#graph").click();
assert.equal(w.document.querySelectorAll("#board > svg > path").length, 1);
$("#search").value = "nothing here";
$("#search").oninput();
assert.equal($(".card"), null);
console.log("Encrypted fixture, reader, sorting, vaults, search and graph OK");
