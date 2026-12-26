import MarkdownIt from "markdown-it";
const $ = (s) => document.querySelector(s),
  md = new MarkdownIt({ html: false });
const enc = new TextEncoder(),
  hex = (b) =>
    Array.from(new Uint8Array(b), (v) => v.toString(16).padStart(2, "0")).join(
      "",
    );
const hash = (s) => crypto.subtle.digest("SHA-256", enc.encode(s)).then(hex);
let notes = [],
  vault = "",
  active,
  scale = 1,
  key,
  token,
  last = "",
  timer,
  mode = "Baca";
function button(parent, text, fn, on = false) {
  const b = document.createElement("button");
  b.textContent = text;
  b.onclick = fn;
  b.classList.toggle("on", on);
  parent.append(b);
  return b;
}
const title = (p) => p.split("/").pop().replace(/\.md$/i, "");
function resolve(n, s) {
  try {
    s = decodeURIComponent(s.split(/[|#]/)[0])
      .replace(/\.md$/i, "")
      .toLowerCase();
  } catch {
    return;
  }
  if (!s || s.includes(":")) return;
  const parts = n.p.split("/").slice(0, -1);
  for (const x of s.split("/"))
    if (x === "..") parts.pop();
    else if (x !== ".") parts.push(x);
  const local = notes.filter((x) => x.v === n.v);
  return (
    local.find((x) => x.path === parts.join("/").toLowerCase()) ||
    local.find((x) => x.path === s) ||
    local.find((x) => x.title.toLowerCase() === s)
  );
}
function prepare(data) {
  const prev = active;
  notes = data.notes.sort((a, b) => b.t - a.t);
  for (const n of notes) {
    n.title = title(n.p);
    n.path = n.p.slice(0, -3).toLowerCase();
    n.code =
      n.v
        .split(" ")
        .map((w) => w[0])
        .join("")
        .toUpperCase() +
      "-" +
      String(
        notes
          .filter((x) => x.v === n.v)
          .sort((a, b) => a.p.localeCompare(b.p))
          .indexOf(n) + 1,
      ).padStart(2, "0");
    n.links = new Set();
  }
  for (const n of notes)
    for (const m of n.b.matchAll(/\[\[([^\]]+)\]\]|\]\(([^)]+)\)/g)) {
      const other = resolve(n, m[1] || m[2]);
      if (other && other !== n) {
        n.links.add(other);
        other.links.add(n);
      }
    }
  active = notes.find((x) => x.v === prev?.v && x.p === prev?.p);
  $("#status").textContent = new Date(data.time).toLocaleString("id-ID");
  draw();
}
const main = $("main"),
  map = $("#map"),
  board = $("#board");
const icon = (name) => "<i>" + ICONS[name] + "</i>";
document
  .querySelectorAll("[data-i]")
  .forEach((i) => (i.innerHTML = ICONS[i.dataset.i]));
main.classList.toggle("collapsed", innerWidth <= 1050);
main.classList.add("closed");
let collection = true,
  tx = 0,
  ty = 0,
  width = 0,
  height = 0,
  drag,
  visible = [];
function row(el, n, dir = "file-text") {
  const b = button(el, "", () => select(n), n === active);
  b.innerHTML = icon(dir) + "<span></span>";
  b.lastChild.textContent = n.title;
  b.title = n.p;
}
function select(n) {
  active = n;
  mode = "Baca";
  main.classList.remove("closed");
  if (innerWidth <= 1050) main.classList.add("collapsed");
  draw();
}
function detail() {
  const a = $("article"),
    n = active;
  a.replaceChildren();
  a.scrollTop = 0;
  a.innerHTML =
    '<div class="meta"><em></em><time></time></div><h1></h1><nav></nav><div id="related"></div><div id="reader"></div>';
  const close = button(a.firstChild, "", () => {
    main.classList.add("closed");
    focusNode();
  });
  close.innerHTML = icon("x");
  close.title = "Tutup detail";
  if (!n) {
    a.querySelector("h1").textContent = "Tidak ada catatan yang cocok";
    return;
  }
  a.querySelector("em").textContent = n.code;
  a.querySelector("time").textContent = new Date(n.t).toLocaleDateString(
    "id-ID",
    { day: "numeric", month: "short", year: "numeric" },
  );
  a.querySelector("h1").textContent = n.title;
  const nav = a.querySelector("nav");
  for (const name of ["Baca", "Sumber", "Uji diri"])
    button(
      nav,
      name,
      () => {
        mode = name;
        detail();
      },
      mode === name,
    );
  const edit = document.createElement("a");
  edit.className = "action";
  edit.href =
    "obsidian://open?vault=" +
    encodeURIComponent(n.v) +
    "&file=" +
    encodeURIComponent(n.p);
  edit.innerHTML = "Edit di Obsidian" + icon("arrow-up-right");
  nav.after(edit);
  const r = $("#reader");
  if (mode === "Sumber") {
    r.style.whiteSpace = "pre-wrap";
    r.textContent = n.v + " / " + n.p + "\n\n" + n.b;
    return;
  }
  if (mode === "Uji diri") {
    r.innerHTML =
      "<p>Apa inti catatan ini? Coba jelaskan dengan kata-katamu sendiri, lalu bandingkan.</p>";
    button(r, "Lihat isi", () => {
      mode = "Baca";
      detail();
    });
    return;
  }
  const rel = $("#related");
  rel.innerHTML = "<label>Terhubung · " + n.links.size + "</label>";
  for (const x of n.links) row(rel, x, "arrow-right");
  if (!n.links.size)
    rel.append("Tulis [[judul catatan]] di Obsidian untuk membuat hubungan.");
  r.insertAdjacentHTML("beforebegin", "<label>Isi catatan</label>");

  r.innerHTML = md.render(
    clean(n).replace(
      /\[\[([^\]\n]+)\]\]/g,
      (_, s) =>
        "[" +
        (s.split("|")[1] || s.split("|")[0]) +
        "](" +
        encodeURIComponent(s.split("|")[0]).replaceAll(")", "%29") +
        ")",
    ),
  );
  for (const img of r.querySelectorAll("img"))
    img.replaceWith(img.alt || "Lampiran lokal");
  for (const link of r.querySelectorAll("a")) {
    const href = link.getAttribute("href"),
      x = resolve(n, href);
    if (x)
      link.onclick = (e) => {
        e.preventDefault();
        $("#search").value = "";
        select(x);
      };
    else if (/^https?:/i.test(href)) {
      link.target = "_blank";
      link.rel = "noreferrer";
    } else link.removeAttribute("href");
  }
}
function filter(v) {
  vault = v;
  $("#search").value = "";
  active = null;
  mode = "Baca";
  if (innerWidth <= 1050) main.classList.add("collapsed");
  if (collection) main.classList.add("closed");
  draw();
}
function clean(n) {
  return n.b.replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, "");
}
function summary(n) {
  return clean(n)
    .replace(/^# .+$/gm, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#*>\[\]|~\x60]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 250);
}
function draw() {
  const q = $("#search").value.toLowerCase(),
    f = $("#filters"),
    l = $("#list");
  f.replaceChildren();
  l.replaceChildren();
  board.replaceChildren();
  visible = notes.filter(
    (n) =>
      (!vault || n.v === vault) && (n.p + " " + n.b).toLowerCase().includes(q),
  );
  $("#heading").textContent = vault || "Semua catatan";
  const scoped = notes.filter((n) => !vault || n.v === vault);
  const linked = scoped.filter((n) => n.links.size).length;
  $("#stats").innerHTML = [
    ["books", "Catatan", scoped.length],
    ["tree-structure", "Terhubung", linked],
    ["file-text", "Tanpa tautan", scoped.length - linked],
  ]
    .map(
      ([name, label, count]) =>
        "<div>" +
        icon(name) +
        "<div>" +
        label +
        "<strong>" +
        count +
        "</strong></div></div>",
    )
    .join("");
  if (!visible.includes(active))
    active = [...visible].sort((a, b) => b.links.size - a.links.size)[0];
  $("#all").classList.toggle("on", !vault);
  for (const v of new Set(notes.map((n) => n.v))) {
    const b = button(f, "", () => filter(v), v === vault);
    b.innerHTML = icon("folder") + "<span></span><small></small>";
    b.querySelector("span").textContent = v;
    b.lastChild.textContent = notes.filter((n) => n.v === v).length;
    b.title = v;
  }
  visible.slice(0, 16).forEach((n) => row(l, n));
  if (collection) {
    const order = $("#order").value;
    if (order === "abc")
      visible.sort((a, b) => a.title.localeCompare(b.title, "id"));
    if (order === "links") visible.sort((a, b) => b.links.size - a.links.size);
  }
  $("#count").textContent = visible.length + " catatan";
  detail();
  const order = [],
    seen = new Set();
  function visit(n) {
    if (!n || seen.has(n) || !visible.includes(n)) return;
    seen.add(n);
    order.push(n);
    n.links.forEach(visit);
  }
  if (collection) order.push(...visible);
  else {
    visit(active);
    visible.forEach(visit);
  }
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  if (!collection) board.append(svg);
  width = 960;
  height = Math.ceil(order.length / 3) * 200;
  let mini = "",
    lines = "";
  for (const [i, n] of order.entries()) {
    n.x = [343, 15, 671][i % 3];
    n.y = 26 + Math.floor(i / 3) * 200;
    const c = button(board, "", () => select(n), n === active);
    c.classList.add("card");
    if (collection) {
      c.innerHTML =
        '<div class="meta">' +
        icon("file-text") +
        '<span></span><time></time></div><b></b><div class="excerpt"></div><div class="source">' +
        icon("tree-structure") +
        "<span></span></div>";
      c.querySelector(".meta span").textContent = n.v;
      c.querySelector("time").textContent = new Date(n.t).toLocaleDateString(
        "id-ID",
        { day: "numeric", month: "short" },
      );
      c.querySelector("b").textContent = n.title.replaceAll("_", " ");
      c.title = n.p;
      c.querySelector(".excerpt").textContent = summary(n) || "Belum ada isi";
      c.querySelector(".source span").textContent = n.links.size + " tautan";
      continue;
    }
    if (!collection) {
      c.style.left = n.x + "px";
      c.style.top = n.y + "px";
    }
    if (active.links.size && n !== active && !active.links.has(n))
      c.classList.add("dim");
    c.innerHTML =
      '<div class="meta"><em></em><span></span><u></u></div><b></b><div class="excerpt"></div><div class="source">' +
      icon("file-text") +
      "<span></span></div>";
    c.querySelector("em").textContent = n.code;
    c.querySelector(".meta span").textContent = n.links.size + " tautan";
    c.querySelector("b").textContent = n.title;
    c.title = n.title;
    c.querySelector(".excerpt").textContent = n.b
      .replace(/^---\r?\n[\s\S]*?\n---\r?\n/, "")
      .replace(/^# .+$/gm, "")
      .replace(/[#*_>\[\]|~-]/g, " ")
      .trim()
      .slice(0, 250);
    c.querySelector(".source span").textContent = n.p;
    mini +=
      '<rect x="' +
      n.x +
      '" y="' +
      n.y +
      '" width="264" height="143" rx="15" fill="var(--green)" opacity="' +
      (n === active ? 1 : 0.24) +
      '"/>';
  }
  if (!collection)
    for (const [i, n] of order.entries())
      for (const x of n.links)
        if (order.indexOf(x) > i) {
          const dx = x.x - n.x,
            dy = x.y - n.y,
            h = !!dx,
            sign = Math.sign(dx);
          const a = n.x + 132 + sign * 132,
            b = n.y + (h ? 71 : 143),
            c = x.x + 132 - sign * 132,
            d = x.y + (h ? 71 : 0);
          const bend = Math.abs(dx) > 400 ? 110 : 0;
          const path = h
            ? "M" +
              a +
              " " +
              b +
              " C" +
              (a + sign * 80) +
              " " +
              (b + bend) +
              " " +
              (c - sign * 80) +
              " " +
              (d + bend) +
              " " +
              c +
              " " +
              d
            : "M" + a + " " + b + " V" + d;
          lines +=
            '<path d="' +
            path +
            '" stroke="var(--green)" stroke-width="2" fill="none" opacity="' +
            (n === active ? 1 : 0.28) +
            '"/>';
        }
  svg.innerHTML = lines;
  $("#mini").innerHTML =
    '<svg viewBox="0 0 960 ' +
    Math.max(height, 200) +
    '">' +
    mini +
    '<rect id="view" fill="none" stroke="var(--green)" stroke-width="8"/></svg>';
  if (!visible.length) board.textContent = "Tidak ada hasil";
  focusNode();
}
function paint() {
  board.style.transform = collection
    ? "none"
    : "translate(" + tx + "px," + ty + "px) scale(" + scale + ")";
  $("#percent").textContent = Math.round(scale * 100) + "%";
  const v = $("#view");
  if (v)
    for (const [k, t] of Object.entries({
      x: -tx / scale,
      y: -ty / scale,
      width: map.clientWidth / scale,
      height: map.clientHeight / scale,
    }))
      v.setAttribute(k, t);
}
function focusNode() {
  if (!active) {
    tx = 24;
    ty = 110;
  } else {
    tx = map.clientWidth / 2 - 475 * scale;
    ty = Math.max(100, map.clientHeight * 0.38 - 97 * scale);
  }
  paint();
}
function zoom(v, x = map.clientWidth / 2, y = map.clientHeight / 2) {
  v = Math.min(2, Math.max(0.08, v));
  tx = x - ((x - tx) * v) / scale;
  ty = y - ((y - ty) * v) / scale;
  scale = v;
  paint();
}
map.onwheel = (e) => {
  if (collection) return;
  e.preventDefault();
  const r = map.getBoundingClientRect();
  zoom(
    scale * Math.exp(-e.deltaY * 0.001),
    e.clientX - r.left,
    e.clientY - r.top,
  );
};
map.onpointerdown = (e) => {
  if (collection || e.button) return;
  drag = [e.clientX, e.clientY, tx, ty];
};
map.onpointermove = (e) => {
  if (!drag) return;
  const dx = e.clientX - drag[0],
    dy = e.clientY - drag[1];
  if (Math.abs(dx) + Math.abs(dy) > 4) {
    map.setPointerCapture(e.pointerId);
    tx = drag[2] + dx;
    ty = drag[3] + dy;
    paint();
  }
};
window.onpointerup = window.onpointercancel = () => (drag = null);
$("#mini").onclick = (e) => {
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    $("#mini svg").getScreenCTM().inverse(),
  );
  tx = map.clientWidth / 2 - p.x * scale;
  ty = map.clientHeight / 2 - p.y * scale;
  paint();
};
main.addEventListener("click", (e) => {
  if (
    innerWidth <= 1050 &&
    !e.target.closest("aside,#collapse") &&
    main.contains(e.target)
  )
    main.classList.add("collapsed");
});
$("#all").onclick = () => filter("");
$("#collapse").onclick = () => {
  main.classList.toggle("collapsed");
  focusNode();
};
$("#inspect").onclick = () => {
  main.classList.toggle("closed");
  focusNode();
};
$("#theme").onclick = () => {
  $("#theme").innerHTML = document.body.classList.toggle("dark")
    ? icon("moon") + "Gelap"
    : icon("sun") + "Terang";
};
for (const id of ["library", "graph"])
  $("#" + id).onclick = () => {
    collection = id === "library";
    main.classList.toggle("closed", collection || innerWidth <= 760);
    main.classList.toggle("collection", collection);
    $("#library").classList.toggle("on", collection);
    $("#graph").classList.toggle("on", !collection);
    $("#crumb").textContent = collection ? "Koleksi" : "Peta pengetahuan";
    map.scrollTop = 0;
    draw();
  };
$("#order").onchange = draw;
for (const id of ["rows", "grid"])
  $("#" + id).onclick = () => {
    main.classList.toggle("rows", id === "rows");
    for (const x of ["rows", "grid"])
      $("#" + x).classList.toggle("on", id === x);
  };
$("#search").oninput = () => {
  map.scrollTop = 0;
  draw();
};
$("#plus").onclick = () => zoom(scale * 1.2);
$("#minus").onclick = () => zoom(scale / 1.2);
$("#percent").onclick = () => zoom(1);
$("#fit").onclick = () => {
  scale = Math.min(
    (map.clientWidth - 16) / width,
    (map.clientHeight - 120) / Math.max(200, height),
    1,
  );
  tx = (map.clientWidth - width * scale) / 2;
  ty = 80;
  paint();
};
$("#sort").onclick = () => {
  scale = 1;
  focusNode();
};
window.onresize = focusNode;

$("#lock").onclick = () => location.reload();
async function refresh() {
  const res = await fetch("/api/data", {
    headers: { Authorization: "Bearer " + token },
    cache: "no-store",
  });
  if (!res.ok)
    throw Error(
      res.status === 401 ? "Kunci tidak cocok." : "Data belum tersedia.",
    );
  const bytes = new Uint8Array(await res.arrayBuffer()),
    id = hex(bytes.slice(0, 12));
  if (id === last) return;
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytes.slice(0, 12) },
    key,
    bytes.slice(12),
  );
  const data = await new Response(
    new Blob([plain]).stream().pipeThrough(new DecompressionStream("gzip")),
  ).json();
  $("main").hidden = false;
  $("main").style.display = "";
  prepare(data);
  last = id;
}
$("#gate").showModal();
$("#gate").oncancel = (e) => e.preventDefault();
$("form").onsubmit = async (e) => {
  e.preventDefault();
  try {
    const k = $("#key").value.trim();
    if (!/^[a-f0-9]{64}$/.test(k)) throw Error("Kunci tidak cocok.");
    token = await hash(k);
    key = await crypto.subtle.importKey(
      "raw",
      Uint8Array.from(k.match(/../g), (x) => parseInt(x, 16)),
      "AES-GCM",
      false,
      ["decrypt"],
    );
    await refresh();
    $("#gate").close();
    $("#key").value = "";
    clearInterval(timer);
    timer = setInterval(() => {
      if (!document.hidden)
        refresh().catch(() => {
          $("#status").textContent = "Koneksi terputus";
          last = "";
        });
    }, 8000);
  } catch (e) {
    $("#error").textContent = e.message;
  }
};
