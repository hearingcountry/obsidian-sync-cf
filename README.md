# Obsidian Sync CF

Baca catatan dari beberapa vault Obsidian lewat web pribadi, termasuk saat PC mati. Aplikasi Windows mengirim salinan Markdown terenkripsi ke Cloudflare Workers dan Durable Objects. Browser membuka salinan itu dengan kunci pribadi. Penyuntingan tetap dilakukan di Obsidian.

[Progres](PROGRESS.md) · [Roadmap](ROADMAP.md) · [Riset antarmuka](docs/DESIGN.md) · [Paket kerja](docs/roadmap/README.md)

## Pengalaman membaca

- **Koleksi** membuka catatan terbaru dalam grid atau daftar. Cari judul, lokasi, atau isi dan urutkan berdasarkan waktu, abjad, atau jumlah hubungan.
- **Vault** membatasi koleksi dan menampilkan jumlah catatan yang sudah dan belum terhubung.
- **Peta pengetahuan** menampilkan tautan Markdown dan wikilink dalam vault yang sama. Geser kanvas, gunakan roda mouse untuk memperbesar, atau klik minimap.
- **Panel baca** memisahkan isi dari sumber Markdown. Gunakan Uji diri untuk mengingat materi sebelum membuka jawaban. Edit di Obsidian memerlukan vault dengan nama yang sama di perangkat lokal.

## Cara kerja

```mermaid
flowchart LR
  A[Vault Windows] --> B[Pengirim lokal]
  B -->|gzip + AES-256-GCM| C[Worker]
  C --> D[(Durable Object)]
  D --> C
  C -->|Salinan terenkripsi| E[Browser]
  E -->|Buka untuk edit| A
```

Setiap empat detik pengirim membaca ulang berkas dan membandingkan sidik data dengan pengiriman terakhir dalam proses tersebut. Ketika ada perubahan, seluruh salinan dikirim sekaligus. Tab yang terlihat memeriksa pembaruan setiap delapan detik. Koneksi, ukuran vault dan waktu baca disk memengaruhi jeda aktual.

## Memasang salinan sendiri

Siapkan Windows, PowerShell 7, Git, Node.js 24 dengan npm, vault lokal dan akun Cloudflare yang dapat membuat Workers dan Durable Objects. Periksa [tarif Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/) untuk akunmu. Mulai dengan folder latihan berisi setidaknya satu berkas Markdown.

```powershell
git clone https://github.com/hearingcountry/obsidian-sync-cf.git
Set-Location obsidian-sync-cf
npm ci
npm test
npm run setup
Copy-Item wrangler.example.jsonc wrangler.jsonc
npx wrangler login
npx wrangler whoami
```

Ubah nama Worker di `wrangler.jsonc` agar unik. Jika beberapa akun terdaftar, masukkan properti `account_id` untuk akun tujuan. Pertahankan binding LIB dan migrasi Library. Jalankan langkah ini di direktori proyek.

```powershell
npm run deploy
```

Gunakan URL HTTPS hasil deploy tanpa garis miring terakhir. Ganti kedua contoh di bawah dengan lokasi dan URL milikmu. Gunakan nama folder vault yang berbeda agar tautan tidak ambigu.

```powershell
ConvertTo-Json -InputObject @('D:\Vault\Belajar','D:\Vault\Proyek') | Set-Content -Encoding utf8NoBOM private/roots.json
Set-Content -Encoding utf8NoBOM private/url.txt 'https://nama-worker.subdomain.workers.dev'
node sync.mjs --once
Get-Content private/status.txt
```

Buka URL Worker. Untuk menyalin kunci ke clipboard Windows jalankan `Set-Clipboard -Value (Get-Content -Raw private/key.txt).Trim()`. Tempelkan ke kolom kunci. Uji satu perubahan dengan menjalankan `node sync.mjs` di terminal, lalu hentikan dengan Ctrl+C sebelum memasang startup.

### Startup Windows opsional

Jalankan `./install.ps1` sekali untuk instalasi pertama pada profil Windows yang belum memiliki RuangCatatan. Skrip menempatkan pengirim dan folder privat di `%LOCALAPPDATA%\RuangCatatan`, membuat junction dari direktori proyek, lalu memasang pintasan Startup dan Desktop. Pintasan Desktop menyalin kunci ke clipboard dan membuka browser. Perhatikan riwayat clipboard dan sinkronisasi antarperangkat.

Untuk berhenti, keluarkan pintasan Ruang Catatan Sync dari `shell:startup` dan keluar dari sesi Windows. Data terakhir tetap ada di Cloudflare. Untuk memperbarui pengirim yang terpasang, salin versi baru sync.mjs ke direktori lokal tersebut sebelum login berikutnya.

## Privasi dan batasan

- Halaman masuk tersedia secara publik. GET dan PUT pada `/api/data` memakai token berbeda. Browser mengirim turunan kunci baca dan mendekripsi data secara lokal. Pengirim memakai kunci tulis tersendiri. HTTPS dan integritas kode web tetap penting karena JavaScript yang disajikan Worker menerima kunci.
- Lindungi `private/`, `auth.js`, konfigurasi produksi, dan clipboard. Simpan kunci baca di pengelola kata sandi. Jika hilang, buat instalasi baru dari vault asli. Jangan unggah data pribadi ke issue, log CI, atau tangkapan layar publik.
- Hanya Markdown. Folder bertitik, node_modules dan symlink dilewati. PDF, gambar dan Canvas belum disalin. Semua Markdown lain dalam folder terpilih ikut terkirim, termasuk catatan yang dibuat plugin.
- Batas aplikasi 1.900.000 byte setelah kompresi dan enkripsi. Hanya versi terbaru tersedia. Penghapusan lokal dapat ikut tersalin. Tetap buat cadangan vault terpisah. Aplikasi ini tidak menyinkronkan perubahan dari web ke disk.
- Jika halaman tidak berubah, cek private/status.txt, ketersediaan folder OneDrive, URL, lalu proses pengirim. HTTP 401 menandakan token ditolak. Jika tampilan tanpa gaya, pastikan public/_headers mengizinkan stylesheet dari origin sendiri.

## Pengembangan

`npm test` membangun aset, membuka data fiktif terenkripsi di jsdom dan memvalidasi roadmap tanpa akun Cloudflare. CI memakai jalur yang sama. `npm run build` mengemas Geist dan Phosphor secara lokal. `npm run setup` membuat kunci instalasi dan verifier lokal. Jangan menjalankan setup baru untuk memperbarui instalasi lama tanpa memulihkan kuncinya.

| Perintah | Hasil |
|---|---|
| npm run roadmap | Ringkasan paket |
| npm run roadmap:show -- P02 | Detail paket |
| npm run roadmap:sync | Perbarui ringkasan dan tabel aktif |
| npm run roadmap:check | Tolak ringkasan yang tertinggal |

Inspirasi antarmuka berasal dari [Square UI Bookmarks](https://github.com/zerostaticthemes/square-ui) dan pola panel VeloStat. Implementasi menggunakan JavaScript dan CSS. Lisensi font Geist dan ikon Phosphor ikut disalin saat build.
