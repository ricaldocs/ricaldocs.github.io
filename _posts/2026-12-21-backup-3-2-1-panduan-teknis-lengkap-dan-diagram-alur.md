---
title: "Backup 3-2-1-1-0: Panduan Teknis Lengkap dan Diagram Alur"
description: "Langkah teknis menerapkan backup 3-2-1-1-0: tiga salinan, dua media, satu offsite, satu terisolasi, nol kesalahan pemulihan, lengkap dengan diagram alur."
categories: [Cybersecurity, Disaster Recovery]
tags: [backup, chantik]
author: rical
mermaid: true
last_modified_at: 2026-12-30
---

3-2-1-1-0 adalah kerangka perencanaan backup yang memperluas aturan 3-2-1 klasik dengan menambahkan satu salinan terisolasi dan target nol kesalahan pemulihan. Kerangka ini tidak menjamin keamanan absolut, tetapi secara terstruktur mengurangi titik kegagalan tunggal yang disebabkan oleh kegagalan perangkat keras, bencana lokasi, dan ransomware yang menargetkan infrastruktur backup.

## 1. Definisi Angka

| Angka | Persyaratan | Tujuan |
|---|---|---|
| 3 | Total 3 salinan data: 1 salinan produksi + minimal 2 backup | Mencegah kehilangan data akibat kegagalan satu titik |
| 2 | Backup disimpan pada 2 jenis media atau konfigurasi perangkat keras yang berbeda | Mengurangi ketergantungan pada satu jenis penyimpanan atau satu jalur pemulihan |
| 1 | Minimal 1 salinan backup disimpan di lokasi berbeda (offsite) atau cloud | Mengisolasi risiko bencana lokal |
| 1 | Minimal 1 salinan backup dalam keadaan offline, air-gapped, atau immutable | Mencegah ransomware atau penyerang memodifikasi/menghapus salinan tersebut |
| 0 | Target nol kesalahan pemulihan, diverifikasi melalui pemantauan dan pengujian berkala | Memastikan backup benar-benar dapat dipulihkan, bukan hanya "selesai" |

```mermaid
flowchart TD
    subgraph P["Persyaratan 3-2-1-1-0"]
        direction LR
        A1["3<br/>Total 3 salinan<br/>1 produksi + 2<br/>backup"]
        A2["2<br/>2 jenis media<br/>atau konfigurasi<br/>berbeda"]
        A3["1<br/>1 salinan offsite<br/>lokasi berbeda<br/>/ cloud"]
        A4["1<br/>1 salinan<br/>terisolasi<br/>offline / air-<br/>gapped /<br/>immutable"]
        A5["0<br/>0 kesalahan<br/>pemulihan<br/>diverifikasi<br/>lewat pengujian"]
    end

    B1["Mengurangi titik<br/>kegagalan<br/>tunggal"]
    B2["Mengisolasi<br/>risiko<br/>bencana lokal"]
    B3["Mencegah ransomware<br/>memodifikasi/menghapus<br/>backup"]
    B4["Memastikan<br/>backup<br/>benar-benar<br/>dapat dipulihkan"]
    C["Ketahanan data<br/>yang terstruktur"]

    A1 --> B1
    A2 --> B1
    A3 --> B2
    A4 --> B3
    A5 --> B4

    B1 --> C
    B2 --> C
    B3 --> C
    B4 --> C

    style P fill:none,stroke:currentColor
```

## 2. Mengapa 3-2-1 Klasik Tidak Lagi Cukup

Aturan 3-2-1 dirancang untuk skenario kegagalan perangkat keras dan bencana lokal. Model ancamannya berbeda dengan ransomware modern.

Ransomware menargetkan backup terlebih dahulu. Penyerang memahami bahwa backup adalah hambatan untuk mendapatkan uang tebusan. Sebelum mengenkripsi data produksi, mereka mencari dan menghancurkan atau mengenkripsi backup yang terhubung ke jaringan. Jika semua salinan backup online dan dapat diakses melalui kredensial administrator, aturan 3-2-1 tidak memberikan perlindungan tambahan.

Kegagalan pemulihan sering baru terungkap saat dibutuhkan. Backup yang berhasil diselesaikan secara teknis tidak berarti dapat dipulihkan. Rantai backup yang rusak, snapshot aplikasi yang tidak konsisten, informasi boot yang hilang, atau dokumentasi pemulihan yang tidak lengkap sering kali baru terungkap saat pemulihan sebenarnya.

Backup yang tidak diuji bukanlah backup. Keberhasilan tugas backup hanya membuktikan bahwa data ditulis, bukan bahwa data dapat dipulihkan.

```mermaid
flowchart TD
    subgraph K["3-2-1 Klasik"]
        direction LR
        K1["3 salinan"] --> K2["2 media"] --> K3["1 offsite"]
    end

    subgraph A["Ancaman yang tidak tercakup"]
        direction LR
        A1["Ransomware<br/>menyerang<br/>backup yang<br/>online"]
        A2["Backup selesai<br/>tetapi<br/>tidak pernah<br/>diuji pulih"]
    end

    K --> A

    A1 --> B1["Semua backup<br/>terenknripsi<br/>atau terhapus"]
    A2 --> B2["Kegagalan<br/>pemulihan<br/>saat dibutuhkan"]

    B1 --> C["3-2-1-1-0<br/>menambahkan:<br/>1 terisolasi + 0<br/>kesalahan"]
    B2 --> C

    style K fill:none,stroke:currentColor
    style A fill:none,stroke:currentColor
```

## 3. Panduan Teknis Penerapan Setiap Persyaratan

### 3.1 Tiga Salinan

Susun tiga salinan: data produksi, salinan backup operasional (untuk pemulihan cepat), dan salinan backup vault (retensi dan perlindungan terpisah). Selaraskan kebijakan backup dan periode retensi untuk memastikan kedua salinan backup tersedia selama periode yang dibutuhkan rencana pemulihan.

Mengapa? Satu salinan produksi tidak memiliki redundansi; satu salinan backup menghadapi risiko titik kegagalan tunggal. Dua salinan backup dengan jalur pemulihan berbeda memberikan pilihan pemulihan yang independen.

Panduan:
- Tetapkan jadwal backup penuh dan inkremental untuk kedua salinan backup.
- Pastikan salinan backup operasional dan salinan vault tidak berbagi jalur penyimpanan, akun layanan, atau kredensial yang sama.
- Verifikasi bahwa masa retensi kedua salinan mencakup RPO/RTO dan periode pemulihan yang ditetapkan.

### 3.2 Dua Jenis Media

Pisahkan backup ke dalam dua jenis media atau konfigurasi perangkat keras yang berbeda, misalnya: disk lokal + cloud, atau disk + tape. Dalam lingkungan cloud, pertimbangkan untuk menggunakan lapisan penyimpanan yang berbeda (lapisan standar untuk pemulihan sering, lapisan arsip untuk retensi jangka panjang).

Mengapa? Ketergantungan pada satu jenis media berarti kerentanan bersama. Jika disk lokal terkena serangan atau kegagalan, salinan cloud atau tape masih dapat digunakan.

Panduan:
- Dokumentasikan jenis media, kapasitas, dan masa pakai setiap salinan backup.
- Untuk tape, tetapkan rotasi media dan verifikasi pembacaan berkala.
- Untuk cloud, pisahkan lapisan penyimpanan sesuai frekuensi pemulihan dan biaya retensi.

### 3.3 Satu Salinan Offsite

Simpan setidaknya satu salinan backup di lokasi fisik yang berbeda dari lokasi produksi, atau di cloud. Untuk lingkungan cloud, rencana pemulihan harus mencakup pemisahan regional; penyimpanan redundan geografis (GRS) mereplikasi data vault ke wilayah sekunder yang dipasangkan.

Mengapa? Bencana lokal (kebakaran, banjir, gempa bumi) dapat menghancurkan data produksi dan backup lokal secara bersamaan. Salinan offsite adalah jalur pemulihan untuk skenario ini.

Panduan:
- Tetapkan lokasi offsite yang tidak berbagi daya, jaringan, atau risiko fisik dengan lokasi produksi.
- Untuk cloud, aktifkan replikasi ke wilayah berpasangan dan dokumentasikan prosedur pemulihan lintas wilayah.
- Uji waktu pemulihan dari lokasi offsite, bukan hanya keberhasilan replikasi.

### 3.4 Satu Salinan Terisolasi/Immutable

Ini adalah persyaratan inti yang ditambahkan oleh 3-2-1-1-0. Salinan ini harus memenuhi setidaknya satu kondisi berikut:

- Offline/air-gapped: Media terputus secara fisik dari jaringan, seperti tape yang disimpan di lokasi terpisah.
- Immutable: Setelah data ditulis, tidak dapat dimodifikasi atau dihapus dalam periode yang ditentukan. Penyimpanan objek dengan Object Lock/WORM (Write Once Read Many) adalah implementasi umum.
- Isolasi logis: Menggunakan vault yang terisolasi secara logis dengan kontrol akses yang ketat, memisahkan otorisasi operasi kritis.

Mengapa? Ransomware dan penyerang dengan kredensial administrator dapat memodifikasi atau menghapus backup yang terhubung ke jaringan. Salinan yang tidak dapat ditulis atau dihapus oleh proses jaringan apa pun (termasuk perangkat lunak backup itu sendiri) adalah jalur pemulihan terakhir setelah serangan.

Panduan:
- Aktifkan Object Lock/WORM pada penyimpanan objek dan tetapkan periode retensi yang tidak dapat diperpendek.
- Pisahkan otorisasi penghapusan backup dari akun yang menjalankan perangkat lunak backup (misalnya kontrol akses multi-pengguna).
- Untuk media offline, tetapkan prosedur pengambilan dan penyimpanan fisik yang tercatat.
  > Penyimpanan arsip berada dalam keadaan offline, tetapi hanya offline tidak mencegah penghapusan, dan juga tidak menyediakan air-gap. Penyimpanan arsip harus dikombinasikan dengan kontrol perlindungan vault, dan waktu rehidrasi harus diperhitungkan dalam rencana pemulihan.
  {:.prompt-tip}

### 3.5 Nol Kesalahan Pemulihan

Ini adalah target yang perlu diverifikasi secara berkelanjutan, bukan konfigurasi sekali jadi.

Pemantauan: Pantau tugas backup dan pemulihan, konfigurasikan peringatan, dan selidiki kegagalan secara tepat waktu.

Pengujian: Lakukan latihan pemulihan jaringan secara berkala di lingkungan pengujian yang terisolasi, pulihkan data, dan verifikasi perilaku aplikasi, dependensi, serta waktu pemulihan. Catat hasil dan bandingkan dengan target pemulihan (RTO/RPO).

Mengapa? Tugas backup yang berhasil hanya membuktikan bahwa data ditulis, tidak membuktikan bahwa data dapat dipulihkan. Sinyal ancaman tidak dapat menggantikan pengujian pemulihan. Backup yang tidak diverifikasi tidak dapat dianggap sebagai backup.

Panduan:
- Tetapkan jadwal latihan pemulihan berkala dan catat hasilnya.
- Verifikasi integritas data, konsistensi aplikasi, dependensi layanan, dan waktu pemulihan aktual.
- Perbaiki prosedur atau konfigurasi ketika hasil pengujian tidak memenuhi target RTO/RPO.

## 4. Arsitektur dan Alur Pemulihan

### 4.1 Arsitektur Salinan 3-2-1-1-0

```mermaid
flowchart LR
    subgraph LP["Lokasi Produksi"]
        P1["Data produksi<br/>(salinan 1)"]
    end

    subgraph LO["Lokasi Offsite / Cloud"]
        O1["Backup vault<br/>(salinan 3)<br/>media:<br/>objek/cloud<br/>replikasi GRS ke<br/>wilayah<br/>berpasangan"]
    end

    subgraph LL["Lokasi Lokal"]
        L1["Backup<br/>operasional<br/>disk lokal<br/>(salinan 2)<br/>media: disk"]
    end

    subgraph ST["Salinan Terisolasi"]
        S1["Immutable / air-<br/>gapped<br/>(salinan 1<br/>terisolasi)<br/>Object Lock /<br/>WORM / tape<br/>offline"]
    end

    P1 -- "backup rutin" --> O1
    P1 -- "backup rutin" --> L1
    O1 -- "replikasi / penyalinan<br/>dengan retensi terkunci" --> S1

    style LP fill:none,stroke:currentColor
    style LO fill:none,stroke:currentColor
    style LL fill:none,stroke:currentColor
    style ST fill:none,stroke:currentColor
```

Keterangan pemetaan:

- 3 salinan: data produksi + backup operasional + backup vault.
- 2 media: disk lokal untuk backup operasional, penyimpanan objek/cloud untuk vault.
- 1 offsite: vault di cloud, dengan GRS ke wilayah berpasangan.
- 1 terisolasi: salinan immutable/air-gapped yang tidak dapat dimodifikasi atau dihapus oleh proses jaringan.
- 0 kesalahan: diverifikasi melalui pemantauan dan latihan pemulihan (lihat 4.3).

### 4.2 Alur Pemulihan Berdasarkan Skenario

```mermaid
flowchart TD
    A["Insiden terjadi"] --> B{"Jenis insiden?"}

    B -- "Kegagalan disk /<br/>kesalahan operasional" --> C1["Pulihkan dari<br/>backup<br/>operasional<br/>lokal"]
    B -- "Bencana lokasi" --> C2["Pulihkan dari<br/>backup vault<br/>offsite"]
    B -- "Ransomware /<br/>penyerang aktif" --> C3["Pulihkan dari<br/>salinan<br/>terisolasi /<br/>immutable"]

    C1 --> D["Verifikasi<br/>integritas data<br/>dan perilaku<br/>aplikasi"]
    C2 --> D
    C3 --> D

    D --> E{"Pemulihan<br/>berhasil?"}

    E -- "Ya" --> F["Layanan pulih<br/>catat hasil &<br/>waktu"]
    E -- "Tidak" --> G["Eskalasi:<br/>periksa rantai<br/>backup,<br/>dokumentasi,<br/>dependensi"]

    G --> D
```

Mengapa alur ini penting? Setiap skenario insiden memiliki jalur pemulihan yang berbeda. Tanpa pemetaan eksplisit, tim operasi cenderung menggunakan salinan yang paling mudah dijangkau, yang justru mungkin telah dikompromikan pada skenario ransomware. Salinan terisolasi harus menjadi jalur utama untuk skenario serangan, bukan jalur terakhir.

### 4.3 Siklus Verifikasi Nol Kesalahan Pemulihan

```mermaid
flowchart LR
    A["Backup<br/>dijalankan"] --> B["Pemantauan<br/>tugas<br/>dan peringatan"]
    B --> C{"Tugas<br/>berhasil?"}

    C -- "Tidak" --> D["Selidiki<br/>kegagalan<br/>dan perbaiki"]
    D --> A

    C -- "Ya" --> E["Latihan<br/>pemulihan<br/>berkala<br/>di lingkungan<br/>terisolasi"]
    E --> F["Verifikasi data,<br/>aplikasi,<br/>dependensi,<br/>waktu pemulihan"]
    F --> G{"Sesuai target<br/>RTO/RPO?"}

    G -- "Tidak" --> H["Catat temuan,<br/>perbaiki<br/>prosedur<br/>atau konfigurasi"]
    H --> A

    G -- "Ya" --> I["Catat hasil<br/>dan lanjutkan<br/>siklus"]
    I --> A
```

## 5. Ringkasan Panduan Teknis per Persyaratan

| Persyaratan | Tindakan Teknis Kunci | Verifikasi |
|---|---|---|
| 3 salinan | Pisahkan salinan operasional dan vault; jadwal backup penuh + inkremental | Kedua salinan tersedia selama periode retensi |
| 2 media | Gunakan disk + cloud/tape; pisahkan lapisan penyimpanan | Uji pembacaan dari masing-masing media |
| 1 offsite | Replikasi GRS ke wilayah berpasangan; lokasi fisik terpisah | Uji waktu pemulihan lintas wilayah |
| 1 terisolasi | Object Lock/WORM; MUA + pemisahan otorisasi; tape offline | Verifikasi salinan tidak dapat diubah/dihapus oleh akun backup |
| 0 kesalahan | Pemantauan + peringatan; latihan pemulihan berkala | Hasil pemulihan sesuai target RTO/RPO |

## 6. Kesimpulan

3-2-1-1-0 bukanlah standar resmi, melainkan kerangka praktik yang diadopsi oleh vendor dan lembaga keamanan. Kerangka ini tidak menjamin keamanan absolut. Nilainya terletak pada: secara eksplisit mengidentifikasi dua titik kegagalan yang tidak tercakup oleh 3-2-1 klasik, yaitu backup yang dapat dimodifikasi/dihapus oleh penyerang dan backup yang tidak pernah diverifikasi dapat dipulihkan, serta memberikan persyaratan yang dapat dioperasikan untuk keduanya.

Jika sumber daya terbatas, prioritaskan pemenuhan persyaratan "1 terisolasi" dan "0 kesalahan pemulihan": keduanya adalah pertahanan minimum untuk menghadapi ransomware dan memastikan pemulihan yang sebenarnya.