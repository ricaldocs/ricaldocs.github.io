---
title: Panduan Membuat Dashboard IoT Statis & Hosting di GitHub Pages untuk Pemula
description: Pelajari cara membuat prototype dashboard monitoring IoT menggunakan HTML, CSS, dan JavaScript, lalu hosting gratis selamanya di GitHub Pages. Panduan langkah demi langkah untuk pemula dengan penjelasan konsep.
categories: [Internet of Things]
tags: [internet of things]
author: rical
last_modified_at: 2026-08-08
---

## Pendahuluan

Dalam pengembangan proyek Internet of Things (IoT), visualisasi data merupakan komponen krusial untuk memantau dan menganalisis informasi dari perangkat sensor. Namun, membangun infrastruktur backend yang kompleks seringkali menjadi penghalang bagi pemula. Solusi paling sederhana dan efektif adalah dengan membangun prototype dashboard berbasis web statis yang dihosting secara gratis menggunakan GitHub Pages.

Dashboard statis berarti antarmuka web yang hanya terdiri dari file HTML, CSS, dan JavaScript. Meskipun tidak memiliki backend sendiri, dashboard ini dapat menampilkan data secara real-time dengan terhubung ke berbagai sumber data seperti Firebase, Google Sheets, atau API pihak ketiga.

Mengapa memilih pendekatan ini?

1. GitHub Pages menyediakan hosting gratis selamanya untuk situs statis.
2. Setiap kali melakukan `git push`, situs akan otomatis diperbarui.
3. Dashboard dapat diakses langsung melalui URL `username.github.io`, sangat ideal untuk portofolio atau berbagi proyek.
4. Memungkinkan pengguna untuk fokus pada pengembangan antarmuka pengguna dan logika visualisasi data tanpa terbebani oleh administrasi server.

Di sini akan belajar tidak hanya bagaimana melakukan setiap langkah, tetapi juga mengapa langkah tersebut penting. Akan membangun fondasi yang kuat untuk proyek IoT.

## Persiapan

Sebelum memulai, pastikan telah menyiapkan beberapa alat penting. Persiapan yang matang akan memperlancar proses pengembangan.

### Prasyarat

| Prasyarat                       | Fungsi                                 | Mengapa Diperlukan                                                      |
| ------------------------------- | -------------------------------------- | ----------------------------------------------------------------------- |
| Akun GitHub                     | Platform hosting dan version control   | GitHub Pages adalah layanan dari GitHub; tanpa akun, tidak bisa hosting |
| Repository `username.github.io` | Wadah penyimpanan kode                 | Format khusus untuk user site di GitHub Pages                           |
| Git Bash                        | Antarmuka baris perintah untuk Git     | Untuk menjalankan perintah Git; wajib untuk upload kode                 |
| Editor Kode                     | Menulis dan mengedit file              | Untuk membuat file HTML, CSS, dan JavaScript                            |
| Tiga file inti                  | `index.html`, `style.css`, `script.js` | Struktur dasar setiap situs web statis                                  |

Detail Prasyarat:

1. Pastikan sudah memiliki akun di [github.com](https://github.com). Ini adalah syarat mutlak karena akan menggunakan layanan hosting mereka.
2. Buat repository (repo) dengan format `username.github.io`. Ganti `username` dengan nama akun GitHub. Ini adalah aturan baku untuk membuat situs pengguna (user site) di GitHub Pages.
3. Git Bash. Ini adalah antarmuka baris perintah (CLI) untuk berinteraksi dengan Git. Jika menggunakan Windows, unduh dan instal dari [git-scm.com](https://git-scm.com/downloads). Pengguna Mac/Linux biasanya sudah memiliki terminal yang kompatibel.
4. Memerlukan editor kode untuk menulis file HTML, CSS, dan JS. Pilihan populer antara lain Visual Studio Code (VSCode), Sublime Text, atau Notepad++.
5. Akan membutuhkan tiga file utama: `index.html` (kerangka), `style.css` (tampilan), dan `script.js` (interaktivitas).

### Struktur Folder Proyek

Buat sebuah folder di komputer, misalnya `dashboard-iot`. Di dalam folder ini, buat tiga file dengan struktur berikut:

```
dashboard-iot/
├── index.html  # Kerangka dan konten utama dashboard
├── script.js   # Logika interaktif, mengambil dan menampilkan data
└── style.css   # Aturan gaya untuk membuat tampilan menarik
```

Struktur ini adalah fondasi dari setiap situs web statis. `index.html` adalah pintu masuk utama, sementara `style.css` dan `script.js` bertugas mempercantik dan menghidupkan halaman.

### Membuat File Web Dasar

Dapat membuat dashboard sederhana dengan meminta bantuan AI: "Buatkan saya dashboard IoT dengan file HTML, CSS, dan JS untuk kebutuhan monitoring". Sesuaikan prompt dengan data yang ingin ditampilkan (misalnya: suhu, kelembaban, status perangkat).

Atau untuk referensi, bisa melihat contoh file yang sudah tersedia di [sini](https://github.com/sok-anak/sok-anak.github.io/tree/main/dashboard-iot).

> File-file ini adalah satu-satunya yang diperlukan. Tidak ada bahasa pemrograman server-side (seperti PHP atau Python) yang terlibat. Semua logika berjalan di sisi klien (browser pengguna). Ini yang membuatnya "statis" dan sempurna untuk GitHub Pages.
{: .prompt-info}

---

## Panduan Deployment ke GitHub

Setelah file dashboard siap, langkah selanjutnya adalah menghostingnya. Bagian ini akan menjelaskan proses yang benar dan efisien.

### 1. Login dan Buat Repository di GitHub

1. Buka browser dan login ke akun GitHub.
2. Klik tombol "New" atau ikon "+" di pojok kanan atas, lalu pilih "New repository".
3. Di kolom "Repository name", masukkan `username.github.io` (ganti `username` dengan nama pengguna GitHub).
4. Pastikan repository diatur ke Public. Ini penting agar situs dapat diakses publik.
5. Jangan centang opsi "Add a README file" atau lainnya. Akan menginisialisasi repository dari lokal.
6. Klik "Create repository".

![alt text](../assets/img/posts/2026-08-08-panduan-membuat-dashboard-iot-statis-dan-hosting-di-github-pages-untuk-pemula/image.webp)

> GitHub memiliki dua jenis situs Pages: **User Site** dan **Project Site**. Dengan menamai repositori `username.github.io`, membuat User Site yang akan menjadi halaman utama di `https://username.github.io`. Dapat memiliki banyak Project Site (dengan nama repo lain), tetapi hanya satu User Site per akun.
{: .prompt-info}

### 2. Hubungkan Repositori Lokal dengan GitHub

Setelah repository dibuat, GitHub akan menampilkan serangkaian perintah. Akan menggunakan Git Bash untuk menjalankannya.

![alt text](../assets/img/posts/2026-08-08-panduan-membuat-dashboard-iot-statis-dan-hosting-di-github-pages-untuk-pemula/image-1.webp)

Buka terminal di VSCode (Terminal > New Terminal) atau buka Git Bash di folder proyek.

![alt text](../assets/img/posts/2026-08-08-panduan-membuat-dashboard-iot-statis-dan-hosting-di-github-pages-untuk-pemula/image-2.webp)

Pastikan terminal sudah diatur untuk menggunakan Git Bash (pilih dari dropdown di sebelah kanan jika menggunakan VSCode).

![alt text](../assets/img/posts/2026-08-08-panduan-membuat-dashboard-iot-statis-dan-hosting-di-github-pages-untuk-pemula/image-3.webp)

> Pastikan di bagian kanan sudah set git bash. Pada contoh ini menggunakan zsh karena terminal Linux.
{: .prompt-info}

Salin dan jalankan perintah yang diberikan oleh GitHub satu per satu. Berikut penjelasan setiap perintah:

| Perintah                       | Fungsi                                    | Mengapa                                                                                       |
| ------------------------------ | ----------------------------------------- | --------------------------------------------------------------------------------------------- |
| `git init`                     | Menginisialisasi repositori Git lokal     | Membuat folder `.git` tersembunyi yang menyimpan seluruh riwayat versi proyek                 |
| `git add .`                    | Menambahkan semua file ke area "staging"  | Menandai file yang siap di-commit; tanda titik (.) berarti "semua file di folder ini"         |
| `git commit -m "first commit"` | Membuat snapshot permanen                 | Setiap commit adalah "checkpoint" untuk kembali ke versi sebelumnya                           |
| `git branch -M main`           | Mengganti nama cabang ke `main`           | Standar GitHub saat ini (sebelumnya `master`)                                                 |
| `git remote add origin [URL]`  | Menambahkan URL repository sebagai remote | `origin` adalah alamat tujuan untuk mengirimkan kode                                          |
| `git push -u origin main`      | Mengirimkan kode ke GitHub                | `-u` menyetel cabang lokal untuk melacak remote, sehingga `git push` saja cukup di masa depan |

```bash
git init
git add .
git commit -m "first commit"
git branch -M main
git remote add origin https://github.com/username/username.github.io.git
git push -u origin main
```

Ganti `username` dengan nama akun GitHub.

![alt text](../assets/img/posts/2026-08-08-panduan-membuat-dashboard-iot-statis-dan-hosting-di-github-pages-untuk-pemula/image-4.webp)

### 3. Verifikasi Web

Setelah proses push selesai, tunggu sekitar 1-2 menit hingga GitHub Pages memproses dan mendeploy situs. Buka browser dan kunjungi URL: `https://username.github.io`.

![alt text](../assets/img/posts/2026-08-08-panduan-membuat-dashboard-iot-statis-dan-hosting-di-github-pages-untuk-pemula/image-5.webp)

GitHub Pages memiliki proses build dan deployment otomatis di balik layar:

1. GitHub membaca file-file di repository 
2. Membangun situs statis (khusus untuk situs dengan generator seperti Jekyll)
3. Mendeploy hasil build ke server publik mereka
4. Proses ini biasanya memakan waktu 1-2 menit, tergantung ukuran repository

> Secara default, GitHub Pages akan otomatis aktif untuk repository bernama `username.github.io`. Untuk repository lain, perlu mengaktifkan GitHub Pages secara manual melalui Settings > Pages, pilih "Deploy from a branch", dan atur branch ke `main` dengan folder `/ (root)`.
{: .prompt-info}

## Kesimpulan

Selamat! Telah berhasil membuat prototype dashboard IoT dan menghostingnya secara gratis di GitHub Pages.

Apa yang telah pelajari:

- Dashboard statis dengan HTML, CSS, dan JS adalah cara yang efektif dan sederhana untuk memvisualisasikan data IoT
- GitHub Pages menyediakan hosting gratis, otomatis, dan mudah digunakan untuk situs statis
- Proses deployment melibatkan inisialisasi Git, commit, dan push ke repository `username.github.io`

Langkah selanjutnya yang bisa dieksplorasi:

| Fitur Lanjutan       | Fungsi                                         |
| -------------------- | ---------------------------------------------- |
| Firebase / Supabase  | Database real-time untuk menyimpan data sensor |
| WebSocket            | Data streaming langsung dari perangkat IoT     |
| GitHub Actions       | Mengotomatiskan build dan deployment           |
| Autentikasi Pengguna | Membatasi akses dashboard                      |
| Responsive Design    | Dashboard yang nyaman di mobile                |

Ini adalah langkah pertama yang kuat dalam perjalanan di dunia IoT dan pengembangan web. Selamat mencoba dan teruslah belajar!