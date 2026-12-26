import fs from "node:fs";
import assert from "node:assert/strict";
const dir = "docs/roadmap/";
const packages = fs
  .readdirSync(dir)
  .filter((x) => /^P\d+\.md$/.test(x))
  .sort()
  .map((file) => {
    const body = fs.readFileSync(dir + file, "utf8");
    const title = body.split("\n")[0].slice(2).trim();
    const state = body.match(/^Status: (.+)$/m)?.[1];
    const checks = [...body.matchAll(/^- \[([ x])\]/gm)];
    const done = checks.filter((x) => x[1] === "x").length;
    assert(
      title.startsWith(file.slice(0, -3) + " ") &&
        checks.length &&
        ["Done", "Review", "Backlog", "In Progress", "Blocked"].includes(state),
      file,
    );
    assert(state !== "Done" || done === checks.length, file);
    return {
      file,
      body,
      state,
      row:
        "| [" +
        title +
        "](" +
        dir +
        file +
        ") | " +
        state +
        " | " +
        done +
        "/" +
        checks.length +
        " |",
    };
  });
const [cmd, id] = process.argv.slice(2);
const table = (items) =>
  [
    "| Paket | Status | Kriteria |",
    "|---|---|---|",
    ...items.map((x) => x.row),
  ].join("\n");
const roadmap =
  "# Roadmap\n\nDihasilkan dari [paket kerja](docs/roadmap/README.md) dengan npm run roadmap:sync.\n\n" +
  table(packages) +
  "\n";
const path = "PROGRESS.md";
const read = (p) =>
  fs.existsSync(p) ? fs.readFileSync(p, "utf8").replaceAll("\r\n", "\n") : "";
const progress =
  read(path).split("<!-- auto -->")[0].trimEnd() +
  "\n\n<!-- auto -->\n" +
  table(packages.filter((x) => !["Done", "Backlog"].includes(x.state))) +
  "\n";
if (cmd === "sync" || cmd === "check") {
  for (const [p, v] of Object.entries({
    "ROADMAP.md": roadmap,
    [path]: progress,
  }))
    if (cmd === "sync") fs.writeFileSync(p, v);
    else assert.equal(read(p), v, "Jalankan npm run roadmap:sync");
} else if (cmd === "show")
  console.log(packages.find((x) => x.file === id + ".md").body);
else console.log(roadmap);
