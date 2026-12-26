import fs from "node:fs";
import path from "node:path";
import { createCipheriv, randomBytes, createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
process.chdir(path.dirname(fileURLToPath(import.meta.url)));
const read = (p) => fs.readFileSync(p, "utf8").trim();
const url = read("private/url.txt") + "/api/data";
const roots = JSON.parse(read("private/roots.json"));
const key = Buffer.from(read("private/key.txt"), "hex");
const headers = { Authorization: "Bearer " + read("private/write.txt") };
let last = "";
async function sync() {
  const notes = [];
  function walk(root, dir = "") {
    for (const f of fs.readdirSync(path.join(root, dir), {
      withFileTypes: true,
    })) {
      if (
        f.name.startsWith(".") ||
        f.isSymbolicLink() ||
        f.name === "node_modules"
      )
        continue;
      const p = dir + f.name;
      if (f.isDirectory()) walk(root, p + "/");
      else if (f.isFile() && /\.md$/i.test(p)) {
        const file = path.join(root, p);
        notes.push({
          v: path.basename(root),
          p,
          t: fs.statSync(file).mtimeMs,
          b: fs.readFileSync(file, "utf8"),
        });
      }
    }
  }
  for (const root of roots) walk(root);
  if (!notes.length) throw Error("Vault kosong");
  const data = JSON.stringify(notes);
  const id = createHash("sha256").update(data).digest("hex");
  if (id === last) return;
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([
    iv,
    cipher.update(gzipSync(JSON.stringify({ time: Date.now(), notes }))),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  if (body.length > 1900000)
    throw Error("Ukuran melebihi batas 1,9 MB terkompresi");
  const res = await fetch(url, {
    method: "PUT",
    headers,
    body,
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
  if (res.status !== 204) throw Error("HTTP " + res.status);
  last = id;
  log(notes.length + " catatan tersimpan");
}
function log(msg) {
  fs.writeFileSync(
    "private/status.txt",
    new Date().toLocaleString("id-ID") + " " + msg,
  );
}
do {
  try {
    await sync();
  } catch (e) {
    log(e.message);
    if (process.argv.includes("--once")) throw e;
  }
  if (process.argv.includes("--once")) break;
  await new Promise((resolve) => setTimeout(resolve, 4000));
} while (true);
