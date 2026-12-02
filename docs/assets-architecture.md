# Arsitektur & Konsep Aset LABI

Dokumen ini menjelaskan tata kelola, struktur direktori, panduan kompresi, dan optimasi performa aset pada aplikasi mobile LABI.

---

## 1. Konsep & Struktur Direktori Aset

Semua aset produksi dan sumber diatur dalam struktur direktori yang bersih dan tanpa duplikasi:

```
assets/
├── icons/             # Aset ikon sistem & store (icon, adaptive, splash, favicon)
│                      # Format: PNG lossless terkompresi kuantisasi palet 8-bit / Level 9.
├── icons3d/           # Ikon ilustrasi 3D Fluent (14 glyphs)
│                      # Format: WebP (effort 6, quality 90, max 208px, rata-rata 3-4 KB per file).
├── mascot/            # Karakter Maskot LABI (9 ekspresi emosi)
│                      # Format: WebP (transparan, 500x500 px, rata-rata 20 KB per file).
├── photos/            # Foto editorial terkurasi yang aktif dipakai di UI aplikasi
│                      # Format: WebP responsif (hero 1080px q=72, kartu 640px q=74).
└── photos-src/        # Berkas master arsip foto (maksimal 2048px, q=90)
                       # Hanya sebagai sumber saat skrip optimasi dijalankan ulang.
```

### Folder yang Dieliminasi:
- **`assets/image/` (8,0 MB):** Dihapus karena 100% merupakan salinan duplikat dari `photos-src/` dan `mascot/`.
- **`assets/fonts/` (624 KB):** Dihapus karena tipografi `Plus Jakarta Sans` dimuat dan di-bundle secara efisien langsung melalui paket resmi `@expo-google-fonts/plus-jakarta-sans`, sedangkan font eksperimental `AtkinsonHyperlegible` sudah tidak digunakan.

---

## 2. Ringkasan Perbandingan Ukuran (Sebelum vs Sesudah)

| Direktori | Ukuran Awal | Ukuran Baru | Pengurangan | Keterangan |
|---|---|---|---|---|
| `assets/icons/` | 736 KB | **222 KB** | **-70%** | Dioptimasi dengan kuantisasi palet 8-bit & kompresi level 9 tanpa degradasi visual 1024x1024. |
| `assets/icons3d/` | 408 KB | **51 KB** | **-87.5%** | Dikonversi dari PNG ke WebP (effort 6, alpha 100). |
| `assets/mascot/` | 220 KB | **220 KB** | — | WebP 500px transparan, ukuran optimal untuk maskot responsif. |
| `assets/photos/` | 136 KB | **119 KB** | **-12.5%** | Sinkronisasi ulang via `scripts/optimize-photos.mjs`. |
| `assets/photos-src/` | 7.800 KB | **2.200 KB** | **-72%** | Kamera RAW 6K (6000x4000) ditata ulang ke master arsip 2048px q=90. |
| `assets/image/` | 8.024 KB | **0 KB** | **-100%** | Berkas duplikat dihapus total. |
| `assets/fonts/` | 624 KB | **0 KB** | **-100%** | Font duplikat/tak terpakai dibersihkan. |
| **Total Seluruh Aset** | **~18,2 MB** | **~2,8 MB** | **-84,6%** | **Penghematan ruang disk > 15,3 MB** |
| **Aset Bundled Produksi** | **~2,1 MB** | **~612 KB** | **-71%** | **Hanya 612 KB yang di-load di memori runtime!** |

---

## 3. Strategi Performa Platform (*Lightweight & Responsive*)

1. **Rendering Hardware-Accelerated via `expo-image`:**
   - Komponen `Icon3D` dimigrasikan dari React Native standard `Image` ke `expo-image`.
   - Menggunakan backend native (Glide di Android, SDWebImage di iOS).
   - *Decode* gambar dilakukan di thread latar belakang (background thread), mencegah *frame drop* / *jank* saat scrolling cepat.
   - Mengaktifkan LRU cache otomatis di memori dan disk.

2. **Preloading Aset Kritis (`Asset.loadAsync`):**
   - Saat aplikasi pertama kali dibuka (selama durasi `AnimatedSplash`), aset-aset penting untuk layar awal (maskot `"menyambut"`, ubin 3D `"studio-microphone"`, `"spiral-calendar"`, `"bar-chart"`, `"open-book"`) langsung di-*preload* ke memori.
   - Hasilnya: Layar Beranda dan Layar Sesi langsung tampil instan tanpa *flicker* atau *blank placeholder*.

3. **Skrip Otomatisasi Terintegrasi:**
   - `node scripts/make-app-icons.mjs .` : Menghasilkan ikon aplikasi berukuran kecil (91 KB untuk 1024x1024).
   - `node scripts/optimize-photos.mjs assets/photos-src assets/photos` : Mengoptimasi foto editorial secara berkala.
   - `bash scripts/fetch-icons3d.sh` : Mengunduh dan mengonversi ikon 3D Fluent secara otomatis ke format WebP.
