# Material You layer

Tema ini memakai Chirpy sebagai kerangka, dengan lapisan Material 3 (flat, 2D, tonal).

- Token warna: `_sass/themes/_light.scss` dan `_dark.scss` (variabel `--md-*`).
- Komponen dan bentuk: `_sass/material/_index.scss` (dimuat paling akhir lewat `_sass/main.scss`).
- Font Roboto self-hosted: `assets/fonts/` + `_sass/material/_fonts.scss` (tanpa permintaan ke pihak ketiga).
- Skala bentuk: 4 / 8 / 12 / 16 / 28 / full. Tidak ada bayangan; kedalaman dari permukaan tonal dan outline.
- Ganti warna utama: ubah `--md-*` di kedua file tema (hasilkan palet baru di https://material-foundation.github.io/material-theme-builder/).
- SEO/aksesibilitas: `_includes/head.html`, `_includes/breadcrumb-ld.html`, `_layouts/default.html`, `_layouts/home.html`.
- Sidebar bisa diminimize (desktop, ≥850px): tombol menu di topbar mengubah drawer menjadi rail ikon. Status disimpan di `localStorage` (`sidebar-collapsed`) dan dipulihkan sebelum render pertama lewat skrip di `_includes/head.html`. Di layar kecil sidebar tetap drawer modal.
