# Panduan Penggunaan Wed-Inv — Video Guide Package

Paket ini berisi aset untuk membuat video panduan penggunaan aplikasi **Wed-Inv** (undangan pernikahan digital).

## Isi
- `scenes/` — 7 file HTML scene (1920×1080), 1 fokus per scene.
- `narration/` — naskah narasi Bahasa Indonesia per scene (`.txt`, siap untuk TTS).
- `frames/` — tangkapan layar aplikasi nyata yang digunakan di dalam scene (`shot-home.png`, `shot-preview-cover.png`, `shot-preview-couple.png`, `shot-login.png`).
- `scenes.json` — manifest urutan scene, durasi, dan teks narasi.
- `build.sh` / `build.ps1` — skrip komposisi video (render scene → audio → segmen → `output.mp4`).

## Alur yang dijelaskan
1. **Hook** — pengenalan Wed-Inv.
2. **Pilih desain** — 45 tema desain.
3. **Isi detail acara** — masuk, nama mempelai, tanggal/waktu, tempat & jadwal.
4. **Personalisasi** — edit teks langsung di pratinjau live, unggah foto/musik/video, bagian mempelai pria & wanita.
5. **Pratinjau & simpan** — pratinjau langsung dan simpan draf.
6. **Terbitkan & bagikan** — bayar Rp 100.000 atau kode promo, tautan publik, kirim WhatsApp, kelola tamu/RSVP/ucapan. Catatan: setelah terbit, undangan tidak dapat diubah.
7. **Selesai** — ajakan memulai.

## Cara build video (`output.mp4`)
Butuh: **ffmpeg**, **edge-tts** (`pip install edge-tts`), **Node.js** + **Playwright** (Chromium).

```bash
# Linux/macOS/Git Bash
cd demo-output/panduan-penggunaan
bash build.sh

# Windows PowerShell
cd demo-output\panduan-penggunaan
powershell -ExecutionPolicy Bypass -File .\build.ps1
```

- Voice default: `id-ID-ArdiNeural` (bisa ganti via env `VOICE`, mis. `id-ID-GadisNeural`; `RATE` untuk kecepatan).
- Output: `output.mp4` (1920×1080, H.264/AAC).

## Tanpa ffmpeg/edge-tts
Anda tetap bisa:
- Membuka `scenes/*.html` di browser lebar 1920×1080 untuk pratinjau/rekam manual.
- Menggunakan `narration/*.txt` dengan tool TTS lain, lalu menggabungkan di editor video (CapCut, Premiere, DaVinci, dll.) sesuai urutan & durasi di `scenes.json`.

## Catatan
- Tangkapan layar diambil dari dev server lokal (`localhost:3001`) dengan data contoh (Siti & Rizky). Ganti gambar di `frames/` jika ingin menampilkan data/lingkungan lain.
- Scene HTML memuat font Inter dari Google Fonts; pastikan koneksi internet saat render, atau ubah ke font lokal.