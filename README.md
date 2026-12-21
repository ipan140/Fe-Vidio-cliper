# Clipper Studio — Frontend

Frontend web app untuk **Clipper Studio**, platform AI Video Repurposing yang mengubah video panjang (YouTube / file lokal) menjadi klip pendek vertikal siap tayang (`9:16`, `4:5`, `1:1`, dll.) lengkap dengan subtitle otomatis dan watermark logo channel.

## Fitur Utama

- **Dashboard & Manajemen Video**: Tambah link YouTube atau file lokal, pantau progres (20% → 40% → 50% → 60% → 75% → 100%) secara real-time.
- **Deteksi Momen AI**: Mendukung **multi-provider AI** (`Gemini`, `OpenAI`, `DeepSeek`, `Ollama`, dan semua provider OpenAI-compatible) dengan enkripsi API key di backend dan tombol **Pakai / Aktif**.
- **Klip & Review**: Grid klip responsif dengan tombol **Putar**, **Unduh Video**, **Unduh SRT**, **Edit**, **Setujui**, dan **Tolak**.
- **Preset Render & Aturan Gaya**: Kelola banyak preset rasio aspek/durasi dengan status **Aktif** yang tersimpan di database, serta aturan gaya prompting AI.
- **Branding & Watermark**: Multi-branding logo + teks watermark di pojok kiri atas setiap klip hasil render dengan pratinjau langsung.
- **Dark / Light Mode**: Tema otomatis dan tombol toggle di header.

## Menjalankan Lokal

```bash
npm install
npm run dev
```

Secara default aplikasi berjalan di `http://localhost:4321`.

## Konfigurasi Environment (`.env`)

```env
PUBLIC_API_BASE_URL=http://127.0.0.1:8080
```

## Build Produksi

```bash
npm run build
npm run preview
```
