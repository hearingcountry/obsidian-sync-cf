import fs from "node:fs";
import { build } from "esbuild";
const base = "node_modules/@phosphor-icons/core/";
const icons = {};
for (const name of "list graph stack cloud-check lock-simple sidebar folder sun books tree-structure sidebar-simple magnifying-glass squares-four arrows-out file-text arrow-right x arrow-up-right moon".split(
  " ",
)) {
  icons[name] = fs.readFileSync(
    base + "assets/regular/" + name + ".svg",
    "utf8",
  );
}
fs.copyFileSync(
  "node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2",
  "public/geist.woff2",
);
fs.copyFileSync("node_modules/geist/LICENSE.txt", "public/geist-license.txt");
fs.copyFileSync(base + "LICENSE", "public/phosphor-license.txt");
await build({
  entryPoints: ["client.js"],
  bundle: true,
  outfile: "public/app.js",
  define: { ICONS: JSON.stringify(icons) },
});
