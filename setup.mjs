import fs from "node:fs";
import { randomBytes, createHash } from "node:crypto";
fs.mkdirSync("private", { recursive: true });
if (!fs.existsSync("private/key.txt"))
  for (const name of ["write", "key"])
    fs.writeFileSync(
      "private/" + name + ".txt",
      randomBytes(32).toString("hex"),
      { flag: "wx" },
    );
const hash = (s) => createHash("sha256").update(s).digest("hex");
const read = (n) => fs.readFileSync("private/" + n + ".txt", "utf8");
fs.writeFileSync(
  "auth.js",
  "export const hashes=" +
    JSON.stringify({ GET: hash(hash(read("key"))), PUT: hash(read("write")) }),
);
