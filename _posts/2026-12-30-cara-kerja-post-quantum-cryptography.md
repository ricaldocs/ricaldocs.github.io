---
title: Cara Kerja Post-Quantum Cryptography
description: "Pelajari cara kerja Post-Quantum Cryptography (PQC): KEM, lattice, ukuran kunci, adopsi industri, dan mengapa migrasi mendesak."
categories: [Cybersecurity, Cryptography]
tags: [pqc, cryptography]
author: rical
math: true
mermaid: true
last_modified_at: 2026-12-30
image:
  path: /assets/img/posts/2026-12-30-cara-kerja-post-quantum-cryptography/thumbnail.webp
  lqip: data:image/webp;base64,UklGRpoAAABXRUJQVlA4WAoAAAAQAAAADwAABwAAQUxQSDIAAAARL0AmbZurmr57yyIiqE8oiG0bejIYEQTgqiDA9vqnsUSI6H+oAERp2HZ65qP/VIAWAFZQOCBCAAAA8AEAnQEqEAAIAAVAfCWkAALp8sF8rgRgAP7o9FDvMCkMde9PK7euH5M1m6VWoDXf2FkP3BqV0ZYbO6NA/VFIAAAA
---

Post-Quantum Cryptography (PQC) bukanlah enkripsi yang lebih sulit, melainkan penggantian masalah matematika yang menjadi dasar keamanan. RSA dan ECC bergantung pada faktorisasi bilangan besar dan logaritma diskret. Algoritma Shor dapat menyelesaikan keduanya dalam waktu polinomial pada komputer kuantum yang cukup besar. PQC beralih ke masalah lattice, fungsi hash, dan pengkodean, yang varian intinya saat ini tidak memiliki algoritma kuantum efisien.

Namun hambatan nyata migrasi bukan pada algoritma, melainkan pada pembengkakan ukuran kunci dan ciphertext, modifikasi tumpukan protokol, serta konsentrasi deployment industri yang tinggi.

## 1. Mengapa Harus Mengganti Matematika

### 1.1 Keruntuhan Kriptografi Kunci Publik

Keamanan RSA bergantung pada: diberikan \(N=pq\), menemukan \(p\) dan \(q\) membutuhkan waktu eksponensial pada komputer klasik. ECC bergantung pada logaritma diskret kurva elips.

Algoritma Shor (1994) membuktikan bahwa komputer kuantum dapat menyelesaikan faktorisasi dan logaritma diskret dalam waktu polinomial. Begitu CRQC (Cryptographically Relevant Quantum Computer) muncul, enkripsi kunci publik dan tanda tangan digital RSA/ECC gagal bersamaan.

### 1.2 Kriptografi Simetris: Degradasi, Bukan Keruntuhan

Algoritma Grover (1996) menurunkan kompleksitas pencarian dari \(2^n\) menjadi \(2^{n/2}\). AES-128 turun ke sekitar 64 bit; SHA-256 kehilangan setengah resistensi tabrakan.

Solusinya: gandakan panjang kunci dan output hash. AES-256 dan SHA-384/512 memulihkan margin keamanan. Tekanan migrasi PQC terkonsentrasi pada kunci publik, bukan simetris.

```mermaid
flowchart LR
    subgraph Classical["Model Ancaman Klasik"]
        RSA["RSA / ECC<br/>Faktorisasi / logaritma diskret"]
        AES["AES-128 / SHA-256<br/>Kompleksitas brute-force"]
    end

    subgraph Quantum["Algoritma Kuantum"]
        Shor["Shor<br/>Solusi waktu polinomial"]
        Grover["Grover<br/>Akselerasi akar kuadrat"]
    end

    subgraph Outcome["Hasil"]
        Break["Kunci publik: gagal total<br/>Ganti basis matematika"]
        Degrade["Simetris: kekuatan setengah<br/>Gandakan panjang kunci"]
    end

    RSA --> Shor --> Break
    AES --> Grover --> Degrade
```

## 2. Mekanisme Inti: KEM Menggantikan Pertukaran Kunci

### 2.1 Dari Diffie-Hellman ke KEM

TLS tradisional memakai DH/ECDH. PQC memakai Key Encapsulation Mechanism (KEM):

| Langkah | Operasi | Output |
| --- | --- | --- |
| KeyGen | Hasilkan \((pk, sk)\) | Kunci publik, kunci privat |
| Encaps | Enkapsulasi dengan \(pk\) | Ciphertext \(c\) + kunci simetris \(K\) |
| Decaps | Dekapsulasi \(c\) dengan \(sk\) | Pulihkan \(K\) |

Pengirim mentransmisikan ciphertext enkapsulasi, bukan kunci sesi. Hanya pemegang kunci privat yang dapat mengekstrak \(K\). Enkripsi data aktual tetap oleh AES-256-GCM.

```mermaid
sequenceDiagram
    participant A as Pengirim
    participant B as Penerima

    Note over B: KeyGen() → (pk, sk)
    B->>A: Kirim pk
    Note over A: Encaps(pk) → (c, K)
    A->>B: Kirim c
    Note over A: Enkripsi data dengan K
    A->>B: Ciphertext AES-GCM
    Note over B: Decaps(sk, c) → K
    Note over B: Dekripsi data
```

### 2.2 Mengapa KEM, Bukan Enkripsi Langsung

Kunci publik dan ciphertext PQC jauh lebih besar dari RSA/ECC. Mengenkripsi data besar langsung dengan kunci publik PQC tidak efisien. KEM hanya membangun kunci simetris; AES menangani data. PQC menyelesaikan kerentanan kuantum distribusi kunci; simetris menyelesaikan efisiensi kerahasiaan data.

## 3. Keluarga Algoritma Utama

NIST menfinalisasi gelombang pertama pada 2024: ML-KEM (FIPS 203), ML-DSA (FIPS 204), SLH-DSA (FIPS 205). Kandidat tanda tangan lanjutan masih dievaluasi (9 kandidat putaran ketiga per Mei 2026).

### 3.1 Kriptografi Lattice: Standar Utama

| Aspek | Keterangan |
| --- | --- |
| Basis | Menemukan titik terdekat atau vektor terpendek dalam lattice berdimensi tinggi. Algoritma terbaik yang diketahui masih eksponensial. |
| Perwakilan | ML-KEM, ML-DSA |
| Keunggulan | Struktur kaya, mendukung enkapsulasi dan tanda tangan, serta memiliki kinerja seimbang. |
| Biaya | Kunci publik ML-KEM sekitar 800-1600 byte dan ciphertext sekitar 768-1568 byte; X25519 hanya 32 byte. |

### 3.2 Tanda Tangan Hash: Paling Konservatif

| Aspek | Keterangan |
| --- | --- |
| Basis | Sifat satu arah fungsi hash. |
| Perwakilan | LMS dan XMSS (stateful); SLH-DSA (stateless). |
| Keunggulan | Asumsi keamanan paling konservatif. |
| Biaya | Tanda tangan SLH-DSA mencapai 7856-29792 byte. Skema stateful menuntut manajemen status yang ketat; kunci sekali pakai tidak boleh digunakan ulang. |

### 3.3 Kriptografi Kode: Alternatif Lama

| Aspek | Keterangan |
| --- | --- |
| Basis | Kesulitan mendekode kode linear acak. Classic McEliece sejak 1978 belum ditembus secara substansial. |
| Perwakilan | HQC, Classic McEliece |
| Biaya | Kunci publik berukuran ratusan KB hingga MB. |

```mermaid
flowchart TD
    subgraph Families["Keluarga Algoritma PQC"]
        L["Lattice<br/>ML-KEM / ML-DSA<br/>LWE / SIS"]
        H["Tanda Tangan Hash<br/>SLH-DSA / LMS / XMSS<br/>Satu arah hash"]
        C["Kriptografi Kode<br/>HQC / Classic McEliece<br/>Kesulitan dekode"]
    end

    subgraph Tradeoff["Trade-off"]
        L --> L1["Ukuran sedang<br/>Kinerja seimbang<br/>Standar utama"]
        H --> H1["Asumsi konservatif<br/>Tanda tangan besar<br/>Manajemen status ketat"]
        C --> C1["Sejarah panjang<br/>Kunci publik besar<br/>Jalur alternatif"]
    end
```

## 4. Realitas Rekayasa: Pembengkakan Ukuran

### 4.1 Angka Tidak Berbohong

Perbandingan handshake TLS:

| Komponen | X25519 | ML-KEM-768 |
| --- | --- | --- |
| Kunci publik / key share | 32 byte | 1184 byte |
| Ciphertext | 32 byte | 1088 byte |
| Tanda tangan (ML-DSA-65) | ~64 byte | ~3309 byte |

Peningkatan per handshake berada pada level kilobyte. Dapat diabaikan untuk desktop, tetapi batasan substansial untuk IoT, tautan bandwidth rendah, dan protokol tunnel dengan MTU terbatas.

### 4.2 Mode Hibrida

NIST IR 8547 mengizinkan mode hibrida: kombinasi algoritma tradisional (X25519) dengan PQC (ML-KEM). Selama salah satunya belum ditembus, kunci sesi aman.

Logika:

- Ancaman kuantum belum terwujud, algoritma tradisional masih melindungi dari serangan klasik.
- PQC relatif muda, mode hibrida memberikan asuransi ganda.
- Biaya: ukuran handshake meningkat, overhead komputasi sedikit naik.

## 5. Tren Industri: Konsentrasi Deployment Tinggi

### 5.1 Setengah Internet Sudah Tahan Kuantum

Penelitian di ACM Internet Measurement Conference 2026 memindai 1 juta domain dalam tiga putaran (Juli 2025 sampai Maret 2026). Dari 684.494 domain yang merespons ketiga putaran, proporsi pertukaran kunci PQC default meningkat dari 31,26% menjadi 49,22%.

Sekitar setengah situs tersibuk dunia sudah memakai PQC hibrida, dan mayoritas pengguna tidak menyadarinya. Penalti latensi tidak muncul.

### 5.2 Konsentrasi: 93,92% di Infrastruktur Hosting

Penelitian yang sama mengungkap: Cloudflare dan Fastly menyumbang sekitar 70% deployment TLS PQC, 93,92% berada di belakang infrastruktur hosting, dan hanya 4,58% dikelola sendiri.

```mermaid
pie title Penanggung Deployment TLS PQC (2026)
    "Infrastruktur hosting" : 93.92
    "Dikelola sendiri" : 4.58
    "Lainnya" : 0.5
```

Mengapa penting? Adopsi awal PQC bukan migrasi perusahaan bottom-up, melainkan peningkatan infrastruktur sekali jalan oleh segelintir penyedia edge/CDN besar. Cloudflare memajukan target migrasi penuh dari 2029 ke 2027; 73% koneksi pengguna manusia di jaringannya sudah pasca-kuantum.

### 5.3 Nol Adopsi Tanda Tangan Digital

Penelitian yang sama: tidak diamati negosiasi sukses algoritma tanda tangan pasca-kuantum apa pun. Evaluasi independen terhadap 32.011 domain: 0% adopsi sertifikat PQC hibrida.

Alasan:

- Pertukaran kunci: negosiasi dua pihak, cukup klien dan server mendukung.
- Tanda tangan: bergantung pada rantai sertifikat. CA, browser, OS, sertifikat perantara, OCSP/CRL semua harus ditingkatkan.

Setengah internet adalah setengah sisi pertukaran kunci; sisi tanda tangan hampir belum dimulai.

## 6. Mengapa HNDL Membuat Jadwal Lebih Mendesak

### 6.1 Logika HNDL

Bahkan jika CRQC muncul 2035, data terenkripsi yang disadap hari ini dapat didekripsi 2035. Semakin panjang masa kerahasiaan data, semakin tinggi urgensi migrasi.

Teorema Mosca: \(X\) = tahun kerahasiaan data, \(Y\) = waktu migrasi, \(Z\) = titik ancaman kuantum. Jika \(X + Y > Z\), migrasi harus dimulai sekarang.

### 6.2 Jadwal Kebijakan

- NIST IR 8547 (Oktober 2026): tenggat pembentukan kunci aset bernilai tinggi federal 2030, tanda tangan 2031.
- Perintah Eksekutif 14412 mempercepat target 2035.
- NIS Uni Eropa: strategi migrasi nasional sebelum akhir 2026; kasus berisiko tinggi selesai sebelum akhir 2030.
- Laporan Huatai Securities: jendela migrasi global RSA ke PQC mungkin dimajukan dari 2030-2035 ke 2027.

### 6.3 Peran Katalis AI

Juli 2026: tim HAWK menarik kandidat putaran ketiga NIST setelah model AI Anthropic menemukan kerentanan matematika. Pasar menafsirkan AI mempercepat kriptanalisis.

Namun perlu presisi: HAWK adalah kandidat tanda tangan PQC, bukan RSA/ECC. NCSC Inggris menyatakan temuan ini tidak merupakan ancaman aktual terhadap ML-KEM dan ML-DSA yang sudah dideploy. RSA-2048 tidak ditembus.

Sinyal sebenarnya: AI meningkatkan laju penemuan kerentanan dalam riset kriptografi, mendorong evaluasi ulang jadwal migrasi, bukan kriptografi klasik sudah ditembus.

## 7. Hambatan Nyata: Rantai Pasok

### 7.1 Crypto-agility

Sebagian besar sistem tidak dirancang untuk mengganti algoritma kriptografi. Identitas algoritma di-hardcode, asumsi panjang kunci tertanam dalam struktur data, format sertifikat terikat algoritma tertentu.

Crypto-agility menuntut: algoritma dapat diganti, format dapat diperluas, negosiasi dapat downgrade/upgrade. Perubahan ukuran dan keragaman PQC menjadikannya batasan keras rekayasa.

### 7.2 Ketergantungan Rekursif

Kesiapan PQC bergantung pada:

- Dukungan TLS PQC di OS/browser;
- Firmware HSM mendukung ML-KEM/ML-DSA;
- CA menerbitkan sertifikat PQC;
- Layanan cloud, API gateway, load balancer sudah ditingkatkan;
- Firmware IoT yang tidak dapat diperbarui.

NIST IR 8547: perencanaan migrasi harus mencakup seluruh rantai pasok kriptografi.

### 7.3 Jebakan Operasional Tanda Tangan Hash Stateful

Keamanan LMS/XMSS bergantung pada kunci sekali pakai yang tidak pernah digunakan ulang. Penanda tangan harus memelihara penghitung status monoton dan memperbaruinya secara persisten setelah setiap tanda tangan. Rollback status setelah crash dapat menyebabkan kunci yang sama dipakai dua kali, sehingga kunci privat mungkin dapat dipulihkan.

Dalam sistem terdistribusi, container, dan auto-scaling, menjamin konsistensi global penghitung status membutuhkan desain arsitektur khusus. NIST SP 800-208 memiliki batasan ketat.

## 8. Penilaian

Masalah algoritma PQC pada dasarnya sudah terpecahkan; masalah rekayasa baru saja dimulai.

Migrasi pertukaran kunci lebih cepat dari perkiraan karena peningkatan sekali jalan segelintir penyedia. Migrasi tanda tangan hampir nol karena inersia ekosistem PKI. Pembengkakan ukuran dapat dikelola untuk infrastruktur terpusat, tetapi hambatan substansial untuk perangkat edge dan sistem self-managed long-tail. Ancaman HNDL menjadikan menunggu komputer kuantum sebagai strategi yang salah, tetapi berita AI ditafsirkan berlebihan sebagai kriptografi klasik ditembus, kesalahpahaman yang mungkin memicu pengadaan panik.

Indikator yang layak diperhatikan bukan berapa banyak situs mendukung PQC, melainkan: berapa banyak CA menerbitkan sertifikat PQC, berapa banyak HSM lulus FIPS 203/204, dan berapa banyak produsen IoT merilis dukungan PQC yang dapat diperbarui lewat firmware. Sebelum ketiga angka ini berubah signifikan, narasi setengah internet hanya mencakup setengah cerita.

## Referensi

- [NIST FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard](https://doi.org/10.6028/NIST.FIPS.203)
- [NIST FIPS 204: Module-Lattice-Based Digital Signature Standard](https://doi.org/10.6028/NIST.FIPS.204)
- [NIST FIPS 205: Stateless Hash-Based Digital Signature Standard](https://doi.org/10.6028/NIST.FIPS.205)
- [NIST IR 8547: Transition to Post-Quantum Cryptography Standards](https://csrc.nist.gov/pubs/ir/8547/final)
- [NIST SP 800-208: Recommendation for Stateful Hash-Based Signature Schemes](https://csrc.nist.gov/pubs/sp/800/208/final)
- [Wickramasinghe et al. (2026). Mind the Gap: Policy vs Reality in Post-Quantum TLS Deployment. ACM IMC 2026](https://doi.org/10.1145/3777912.3839797)
- [Shor, P. W. (1994). Algorithms for quantum computation: discrete logarithms and factoring. Proceedings of the 35th Annual Symposium on Foundations of Computer Science](https://doi.org/10.1109/SFCS.1994.365700)
- [Grover, L. K. (1996). A fast quantum mechanical algorithm for database search. Proceedings of the 28th Annual ACM Symposium on Theory of Computing](https://doi.org/10.1145/237814.237866)
- [Mosca, M. (2018). Cybersecurity in an era with quantum computers: will we be ready? Cryptology ePrint Archive](https://eprint.iacr.org/2018/1073)
