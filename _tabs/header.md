---
layout: tool
widget: header-analyzer.html
scripts:
  - header/header-analyzer
title: Analisis Header Email
description: "Telusuri jalur pengiriman email dan baca hasil SPF, DKIM, serta DMARC untuk memeriksa phishing. Gratis, diproses di browser tanpa unggah."
icon: fas fa-envelope-open-text
order: 8
faq:
  - q: Di mana menemukan header email?
    a: Di Gmail, buka email lalu pilih menu Tampilkan yang asli. Di Outlook web, buka detail pesan. Di Thunderbird, pilih Lihat sumber.
  - q: Apakah lulus SPF, DKIM, dan DMARC berarti email aman?
    a: Tidak. Penipu bisa mengirim dari domain miliknya sendiri yang lulus semua pemeriksaan. Periksa juga domain pengirim dan tautannya.
  - q: Apakah header saya diunggah?
    a: Tidak. Header diproses di dalam browser pada perangkat Anda.
---
## Cara memeriksa email mencurigakan

1. Salin header lengkap atau pilih berkas `.eml`.
2. Tekan **Analisis**, lalu baca peringatan dan hasil autentikasi.
3. Jangan klik tautan atau membuka lampiran sebelum yakin pengirimnya asli.
