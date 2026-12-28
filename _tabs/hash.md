---
layout: tool
widget: hash-checker.html
scripts:
  - hash/lib/hash-wasm.min
  - hash/hash-checker
title: Pemeriksa Hash
description: "Hitung dan cocokkan hash MD5, SHA-1, SHA-256, SHA-512, SHA3, dan BLAKE3 untuk berkas atau teks. Gratis, diproses di browser tanpa unggah."
icon: fas fa-hashtag
order: 5
faq:
  - q: Apa gunanya memeriksa hash?
    a: Hash yang sama dengan nilai dari sumber resmi menunjukkan berkas tidak berubah saat diunduh atau disalin.
  - q: Algoritma mana yang sebaiknya dipakai?
    a: Gunakan SHA-256, SHA-512, SHA3-256, atau BLAKE3. MD5, SHA-1, dan CRC32 tidak aman terhadap manipulasi yang disengaja.
  - q: Apakah berkas saya diunggah?
    a: Tidak. Hash dihitung di dalam browser pada perangkat Anda.
---
## Cara memverifikasi unduhan

1. Salin hash atau isi berkas `SHA256SUMS` dari sumber resmi ke kolom pembanding.
2. Pilih berkas yang ingin diperiksa.
3. Baca hasilnya, **Cocok** atau **Tidak cocok**.
