---
title: Panduan Deployment Matrix Synapse Self-Hosted dengan Mautrix Bridge WhatsApp & Telegram
description: Panduan lengkap deploy Matrix Synapse self-hosted dengan Mautrix bridge WhatsApp & Telegram. Bangun komunikasi terdesentralisasi dengan PostgreSQL, Element Web & Podman.
categories: [Digital Independence, Communications]
tags: [self-hosted, matrix protocol, podman]
author: rical
last_modified_at: 2027-01-01
---

## Membangun Infrastruktur Komunikasi Terdesentralisasi dan Mengapa Ini Penting

Komunikasi seringkali bergantung pada platform terpusat yang mengontrol data, metadata, dan akses. WhatsApp, Telegram, dan platform pesan lainnya memiliki kebijakan privasi yang berubah-ubah dan akses terbatas terhadap data. Panduan ini membangun fondasi untuk kemandirian digital, yaitu kemampuan untuk memiliki dan mengontrol infrastruktur komunikasi sendiri.

### Apa yang Akan Dicapai?

Dengan menyelesaikan panduan ini, akan memiliki:

1. Matrix Synapse Homeserver untuk server komunikasi yang sepenuhnya di bawah kendali, dengan federasi ke jaringan Matrix global
2. Mautrix Bridges sebagai jembatan yang menghubungkan server ke WhatsApp dan Telegram, memungkinkan pengguna mengakses kedua platform dari satu antarmuka
3. Element Web untuk antarmuka pengguna yang elegan untuk mengakses semua komunikasi

### Arsitektur yang Dibangun

![alt text](../assets/img/posts/2025-09-14-cara-instal-matrix-synapse-dengan-docker-untuk-komunikasi-yang-aman-dan-privat/matrix.webp)

Bayangkan membangun rumah komunikasi digital:

- Synapse adalah "ruang keluarga" utama tempat semua percakapan terjadi dan data disimpan
- PostgreSQL adalah "lemari arsip" yang menyimpan semua riwayat percakapan dengan aman
- Mautrix Bridges adalah "pintu penghubung" ke lingkungan tetangga (WhatsApp dan Telegram)
- Element Web adalah "jendela" tempat melihat dan berinteraksi dengan semua yang terjadi

### Untuk Siapa Panduan Ini?

Panduan ini dirancang untuk dua kelompok audiens:

Untuk Newbie (Pemula):
- Akan memahami konsep dasar komunikasi terdesentralisasi
- Setiap perintah dijelaskan dengan analogi dan alasan di baliknya
- Akan belajar tidak hanya bagaimana tetapi mengapa setiap langkah dilakukan

Untuk Profesional (SysAdmin/DevOps):
- Akan diperoleh arsitektur production-grade dengan konfigurasi yang dapat disesuaikan
- Penjelasan teknis mendalam tentang parameter dan optimasi
- Struktur yang siap untuk ditingkatkan ke deployment produksi dengan domain dan TLS

### Prasyarat Sistem

Sebelum memulai, pastikan memiliki:

| Komponen | Minimum | Rekomendasi |
| -------- | ------- | ----------- |
| CPU | 2 core | 4+ core |
| RAM | 4 GB | 8+ GB |
| Storage | 20 GB | 50+ GB SSD |
| OS | Debian 11/12 | Debian 12 atau Ubuntu 22.04 LTS |
| Network | Koneksi internet stabil | Koneksi dengan bandwidth simetris |

### Konsep Kunci yang Perlu Dipahami

![alt text](../assets/img/posts/2025-09-14-cara-instal-matrix-synapse-dengan-docker-untuk-komunikasi-yang-aman-dan-privat/arsitektur-enkripsi.webp)

**Matrix Protocol** - Protokol komunikasi open-source yang menggunakan arsitektur federated (seperti email). Setiap server (homeserver) dapat berkomunikasi dengan server lain secara terdesentralisasi.

**Application Services (Bridges)** - Aplikasi yang bertindak sebagai "penerjemah" antara protocol Matrix dan platform lain (WhatsApp, Telegram). Mereka mengubah pesan dari satu format ke format lainnya secara real-time.

![alt text](../assets/img/posts/2025-09-14-cara-instal-matrix-synapse-dengan-docker-untuk-komunikasi-yang-aman-dan-privat/isolasi-jaringan.webp)

**Containerization (Podman/Docker)** - Teknologi yang membungkus setiap layanan dalam lingkungan yang terisolasi (container). Ini memastikan:
- Setiap layanan berjalan konsisten terlepas dari sistem host
- Konfigurasi dan data dapat dipindahkan dengan mudah
- Layanan tidak saling mengganggu

**Persistent Volumes** - Penyimpanan data yang tetap ada meskipun container di-restart. Inilah yang menyimpan:
- Pesan dan riwayat percakapan
- Konfigurasi layanan
- Media file yang diupload

### Struktur Direktori yang Akan Dibangun

```
~/digital-independence/synapse/
├── compose.yaml
├── mautrix/
│   ├── compose.yaml
│   ├── mautrix-telegram-data/                 # Konfigurasi Telegram bridge
│   └── mautrix-whatsapp-data/                 # Konfigurasi WhatsApp bridge
├── synapse-data/                              # Data persisten Synapse
│   ├── homeserver.yaml                        # Konfigurasi utama
│   ├── matrix.privoss.web.id.log.config
│   ├── matrix.privoss.web.id.signing.key
│   ├── mautrix-telegram-registration.yaml     # File registrasi bridge
│   ├── mautrix-whatsapp-registration.yaml     # File registrasi bridge
│   └── media_store/                           # File yang diupload
```

### Pertimbangan Keamanan Sebelum Memulai

> Peringatan Penting:
> 1. Semua password dalam panduan ini (`CHANGE_ME_POSTGRES_PASSWORD`, `changeme`, dll.) HARUS diganti dengan password yang kuat
> 2. Panduan ini menggunakan `127.0.0.1` untuk pengujian lokal. Untuk produksi, gunakan domain dan aktifkan TLS
> 3. Buat backup `synapse-data/` dan `postgres-data/` secara rutin
> 4. Pastikan hanya port yang diperlukan yang terbuka (9518 untuk Synapse, 9502 untuk Element Web)
{: .prompt-warning}

### Waktu yang Dibutuhkan

- Persiapan: 10-15 menit
- Deployment Synapse: 15-20 menit
- Konfigurasi Bridges: 20-30 menit
- Element Web: 5-10 menit
- Total: ~1-2 jam (tergantung kecepatan internet dan familiaritas dengan CLI)

### Yang Perlu Disiapkan

1. Akun WhatsApp untuk login melalui QR code
2. Akun Telegram untuk login melalui QR code atau nomor telepon
3. [Token API Telegram](https://my.telegram.org/apps)

### Setelah Panduan Selesai

Akan memiliki:
- [x] Homeserver Matrix yang berjalan dengan database PostgreSQL
- [x] Akses admin untuk mengelola pengguna dan ruang
- [x] WhatsApp terintegrasi - semua chat WhatsApp di satu tempat
- [x] Telegram terintegrasi - semua chat Telegram di satu tempat
- [x] Antarmuka web yang indah untuk mengakses semuanya

### Prinsip yang Dianut

Panduan ini dibangun di atas tiga pilar:

1. Kemandirian Digital - memiliki kendali penuh atas data dan komunikasi
2. Privasi by Design - Tidak ada pihak ketiga yang dapat mengakses percakapan
3. Interoperabilitas - Terhubung dengan platform lain tanpa kehilangan kendali

Setelah selesai, akan memiliki platform komunikasi yang dapat dikembangkan lebih lanjut dengan menambahkan bridge untuk Signal, IRC, Discord, atau mengintegrasikan dengan sistem otomatisasi dan bot. Yang terpenting, memulai perjalanan menuju kemandirian digital yang sesungguhnya.

Sekarang, mari mulai membangun! 🚀

## Mulai Deployment

## 1. Persiapan Awal dan Kloning Repository

Clone repository dari GitHub yang berisi konfigurasi lengkap untuk deployment.

```bash
git clone https://git.privoss.web.id/Privoss/digital-independence.git ~/digital-independence
cd ~/digital-independence
./install-podman.sh
```

Repository ini menyediakan struktur direktori yang telah diorganisir, termasuk `compose.yaml` untuk setiap layanan, file `.env.example`, dan konfigurasi default. Pendekatan ini memastikan konsistensi dan mengurangi kesalahan manual.

## 2. Deployment Matrix Synapse

### 2.1 Setup Jaringan dan Direktori

```bash
cd ~/digital-independence/synapse/
```

Bridge network diperlukan untuk komunikasi antar container dalam environment Podman.

```bash
podman network create matrix-network
```

Network `matrix-network` memungkinkan container-container berkomunikasi melalui hostname yang didefinisikan dalam compose file. Tanpa network custom, container hanya dapat berkomunikasi melalui IP dinamis yang tidak dapat diprediksi.

Setup Direktori Data:

```bash
mkdir -p synapse-data
```

Direktori `synapse-data` akan di-mount sebagai volume persisten untuk menyimpan:
- File konfigurasi `homeserver.yaml`
- Database SQLite (sebelum migrasi ke PostgreSQL)
- Media file yang diupload pengguna
- Kunci dan sertifikat

### 2.2 Generate Konfigurasi Awal

Generate konfigurasi awal Synapse dengan container sementara:

```bash
podman run -it --rm \
  -v "$(pwd)/synapse-data:/data" \
  -e SYNAPSE_SERVER_NAME=127.0.0.1 \
  -e SYNAPSE_REPORT_STATS=no \
  docker.io/matrixdotorg/synapse:latest generate
```

Penjelasan:
- `--rm`: Container dihapus setelah selesai, hanya menyisakan file di volume
- `-v "$(pwd)/synapse-data:/data"`: Mount direktori lokal ke `/data` dalam container
- `SYNAPSE_SERVER_NAME=127.0.0.1`: Server name untuk environment lokal (akan diubah nanti)

### 2.3 Startup Awal dan Konfigurasi Database

```bash
dipen up synapse
sleep 30
```

Mengapa sleep 30 detik? Memberikan waktu bagi container PostgreSQL untuk inisialisasi dan Synapse untuk melakukan koneksi pertama.

Konfigurasi Database PostgreSQL:

```bash
sudo nano synapse-data/homeserver.yaml
```

Tambahkan atau modifikasi bagian `database` menjadi:

```yaml
database:
  name: psycopg2
  args:
    user: synapse
    password: CHANGE_ME_POSTGRES_PASSWORD
    database: synapse
    host: postgres
    port: 5432
    cp_min: 5
    cp_max: 10
```

Penjelasan Parameter Database:

| Parameter | Fungsi |
| --------- | ------ |
| `name: psycopg2` | Driver PostgreSQL untuk Python, lebih performan dibanding SQLite untuk produksi |
| `host: postgres` | Hostname container PostgreSQL dalam network `matrix-network` |
| `cp_min: 5` | Minimum connection pool untuk menghindari overhead koneksi |
| `cp_max: 10` | Maximum connection pool untuk mencegah overload database |

### 2.4 Restart Synapse dengan PostgreSQL

```bash
dipen fresh synapse
sleep 10
dipen logs synapse
```

Setelah mengganti konfigurasi database dari SQLite ke PostgreSQL, Synapse akan secara otomatis membuat skema database yang diperlukan di PostgreSQL. Password `CHANGE_ME_POSTGRES_PASSWORD` harus sesuai dengan password yang terdefinisi di `.env` file.

Verifikasi file yang dihasilkan:

```bash
ls -la synapse-data/
```

### 2.5 Membuat Pengguna Admin

```bash
podman exec -it synapse register_new_matrix_user \
  -c /data/homeserver.yaml \
  http://localhost:9518 \
  -u admin -p changeme -a
```

Penjelasan:
- `register_new_matrix_user`: Script utilitas bawaan Synapse untuk registrasi
- `-c /data/homeserver.yaml`: Path ke file konfigurasi di dalam container
- `-a` flag: Memberikan privilege admin (hapus flag untuk user biasa)
- Kredensial: username `admin` dengan password `passwordadmin`

Buka `http://127.0.0.1:9518` untuk verifikasi homeserver berjalan.

![alt text](../assets/img/posts/2025-09-14-cara-instal-matrix-synapse-dengan-docker-untuk-komunikasi-yang-aman-dan-privat/synapse-running.webp)

## 3. Integrasi Matrix Authentication Service (MAS) dengan SSO Authentik

Matrix Authentication Service (MAS) mengambil alih seluruh urusan login dari Synapse. Ibaratnya, Synapse tetap menjadi "ruang keluarga", sedangkan MAS menjadi "penjaga pintu". MAS dibutuhkan oleh klien generasi baru seperti Element X. Pada konfigurasi ini registrasi mandiri dan login password dimatikan, sehingga pengguna hanya masuk lewat SSO Authentik.

### 3.1 Prasyarat

| Kebutuhan | Keterangan |
| --------- | ---------- |
| Synapse | Versi 1.136.0 atau lebih baru |
| Domain dan TLS | `matrix.yourdomain.com` dan `mas.yourdomain.com` |
| Authentik | Sudah berjalan, misalnya di `auth.yourdomain.com` |
| Reverse proxy | Contoh di bab ini memakai Caddy |

> Bab ini tidak bisa dijalankan dengan `server_name: 127.0.0.1`. `server_name` tidak dapat diganti setelah server berjalan, jadi untuk produksi ulangi langkah 2.2 dengan domain asli (contoh di sini: `matrix.yourdomain.com`) pada direktori data dan database yang masih kosong.
{: .prompt-danger}

> Dengan MAS, `register_new_matrix_user` (langkah 2.5) tidak dipakai lagi. Untuk instalasi baru, lewati langkah tersebut. Jika server sudah memiliki pengguna, backup lalu migrasikan dahulu dengan `mas-cli syn2mas` mengikuti [panduan migrasi resmi](https://element-hq.github.io/matrix-authentication-service/setup/migration.html).
{: .prompt-warning}

### 3.2 Siapkan Database MAS

Buat secret terlebih dahulu:

```bash
openssl rand -hex 32   # password database MAS
openssl rand -hex 32   # secret bersama Synapse <-> MAS
```

Buat user dan database. Sesuaikan nama container PostgreSQL milik Synapse dengan hasil `podman ps`.

```bash
podman exec -it synapse-postgres psql -U synapse -d synapse \
  -c "CREATE USER mas WITH PASSWORD 'CHANGE_ME_MAS_DB_PASSWORD';" \
  -c "CREATE DATABASE mas OWNER mas;"
```

### 3.3 Konfigurasi Authentik

1. Buka Applications → New Application.
2. Buat Application dengan slug `mas`.
3. Pilih provider OAuth2/OpenID.
4. Isi parameter berikut:
   - Authorization Flow: default-provider-authorization-implicit-consent (Authorize Application)
   - Client type: Confidential
   - Redirect URI (Strict): `https://mas.yourdomain.com/upstream/callback/01HFRQFT5QFMJFGF01P7JAV2ME`
   - Logout URI: `https://mas.yourdomain.com/upstream/backchannel-logout/01HFRQFT5QFMJFGF01P7JAV2ME` (metode Back-channel)
   - Signing Key: authentik Self-signed Certificate
   - Scopes: `openid`, `profile`, `email`
5. Catat Client ID dan Client Secret.

### 3.4 Konfigurasi MAS

Generate konfigurasi awal:

```bash
cd ~/digital-independence/synapse/
mkdir -p mas-data
podman run --rm ghcr.io/element-hq/matrix-authentication-service:latest \
  config generate > mas-data/config.yaml
nano mas-data/config.yaml
```

Pertahankan blok `secrets` dan `listeners` hasil generate, lalu sesuaikan blok berikut:

```yaml
http:
  public_base: https://mas.yourdomain.com/
  issuer: https://mas.yourdomain.com/

database:
  uri: postgresql://mas:CHANGE_ME_MAS_DB_PASSWORD@postgres:5432/mas

passwords:
  enabled: false
  schemes:
  - version: 1
    algorithm: argon2id
  minimum_complexity: 3

matrix:
  kind: synapse
  homeserver: "yourdomain.com"
  endpoint: "http://synapse:8008/"
  secret: "CHANGE_ME_SHARED_SECRET"

account:
  password_registration_enabled: false
  password_change_allowed: false
  password_recovery_enabled: false
  email_change_allowed: false

upstream_oauth2:
  providers:
    - id: 01HFRQFT5QFMJFGF01P7JAV2ME
      human_name: Authentik
      issuer: "https://auth.yourdomain.com/application/o/mas/"
      client_id: "CHANGE_ME_CLIENT_ID"
      client_secret: "CHANGE_ME_CLIENT_SECRET"
      token_endpoint_auth_method: client_secret_basic
      scope: "openid profile email"
      on_backchannel_logout: logout_browser_only
      additional_authorization_parameters:
        prompt: "{% if logged_out %}login{% endif %}"
      claims_imports:
        localpart:
          action: require
          template: "{{ user.preferred_username | lower }}"
        displayname:
          action: suggest
          template: "{{ user.name }}"
        email:
          action: suggest
          template: "{{ user.email }}"
```

> `endpoint` memakai port yang didengarkan Synapse di dalam container. Panduan ini memakai `9518`. Jika listener Anda di `8008`, gunakan `8008`.
{: .prompt-info}

### 3.5 Konfigurasi Synapse

```bash
sudo nano synapse-data/homeserver.yaml
```

```yaml
public_baseurl: "https://matrix.yourdomain.com/"

matrix_authentication_service:
  enabled: true
  endpoint: "http://mas:8080/"
  secret: "CHANGE_ME_SHARED_SECRET"

enable_registration: false
password_config:
  enabled: false
```

Pastikan listener memakai `x_forwarded: true`. Hapus `oidc_providers`, `session_lifetime`, `refresh_token_lifetime`, dan `nonrefreshable_access_token_lifetime` jika ada. Opsi tersebut bentrok dengan MAS.

### 3.6 Jalankan dan Verifikasi

```bash
dipen fresh synapse
dipen logs synapse

podman exec mas mas-cli doctor
curl https://mas.yourdomain.com/.well-known/openid-configuration
curl https://matrix.yourdomain.com/_matrix/client/v1/auth_metadata
curl https://matrix.yourdomain.com/_matrix/client/v3/login
```

Hasil yang diharapkan: issuer menunjuk ke `https://mas.yourdomain.com/`, `/login` hanya menawarkan `m.login.sso`, dan Element Web mengarahkan pengguna ke Authentik.

Setelah login pertama lewat SSO, jadikan akun Anda admin:

```bash
podman exec mas mas-cli manage promote-admin NAMA_PENGGUNA
```

### 3.7 Arsitektur Setelah Integrasi

```
Client (Element Web / Element X)
        │
        ├── login, logout, refresh ──▶ MAS (9525) ──▶ Authentik (SSO)
        │                               ▲   │
        │                   verifikasi  │   │ provisioning user
        │                   token       │   ▼
        └── API Matrix lainnya ──────▶ Synapse (9518) ◀──▶ Mautrix Bridges
```

## 4. Deployment Mautrix Bridges

### 4.1 Persiapan Environment

```bash
dipen env synapse-mautrix
```

`.env` file berisi variabel environment yang digunakan oleh semua service Mautrix. Pastikan `POSTGRES_PASSWORD` konsisten dengan yang digunakan di Synapse.

### 4.2 Initial Bridge Configuration

```bash
dipen up synapse-mautrix
sleep 10
dipen down synapse-mautrix
```

Mengapa up-down cycle? Proses ini membuat container generate konfigurasi default dan file `registration.yaml` yang diperlukan untuk registrasi bridge sebagai Application Service di Synapse.

### 4.3 Konfigurasi Bridge

WhatsApp Bridge Configuration:

```bash
nano mautrix-whatsapp-data/config.yaml
```

Parameter yang perlu disesuaikan tersedia di repositori GitHub Digital Independence: [config.mautrix-whatsapp.yaml](https://git.privoss.web.id/Privoss/digital-independence/src/branch/main/synapse/templates/config.mautrix-whatsapp.yaml)

Telegram Bridge Configuration:

```bash
nano mautrix-telegram-data/config.yaml
```

Parameter yang perlu disesuaikan tersedia di repositori GitHub Digital Independence: [config.mautrix-telegram.yaml](https://git.privoss.web.id/Privoss/digital-independence/src/branch/main/synapse/templates/config.mautrix-telegram.yaml)

### 4.4 Generate Registration Files

Generate file registrasi dengan menjalankan bridge:

```bash
dipen up synapse-mautrix
sleep 10
dipen down synapse-mautrix
```

Bridge akan mengenerate `registration.yaml` yang berisi informasi Application Service seperti:
- `id`: Identitas unik bridge
- `url`: Endpoint untuk callback
- `as_token`: Token untuk autentikasi dari bridge ke Synapse
- `hs_token`: Token untuk autentikasi dari Synapse ke bridge
- `namespaces`: Definisi room alias dan user ID yang dihandle bridge

### 4.5 Registrasi Bridge ke Synapse

```bash
sudo cp mautrix-whatsapp-data/registration.yaml ~/digital-independence/synapse/synapse-data/mautrix-whatsapp-registration.yaml

sudo cp mautrix-telegram-data/registration.yaml ~/digital-independence/synapse/synapse-data/mautrix-telegram-registration.yaml

sudo chown -R 100990:100990 ~/digital-independence/synapse/synapse-data/mautrix-whatsapp-registration.yaml

sudo chown -R 100990:100990 ~/digital-independence/synapse/synapse-data/mautrix-telegram-registration.yaml

ls -la ~/digital-independence/synapse/synapse-data/
```

UID 100990 adalah UID dari user `synapse` dalam container. Perubahan kepemilikan diperlukan agar Synapse dapat membaca file registration.

### 4.6 Integrasi ke Synapse

Tambahkan ke homeserver.yaml:

```bash
sudo nano ~/digital-independence/synapse/synapse-data/homeserver.yaml
```

Tambahkan di bagian `app_service_config_files`:

```yaml
app_service_config_files: 
  # Telegram bridge
  - /data/mautrix-telegram-registration.yaml
  # WhatsApp bridge
  - /data/mautrix-whatsapp-registration.yaml
```

Synapse akan membaca semua registration file di direktori yang ditentukan dan memuat bridge sebagai Application Service. Setiap bridge akan memiliki ruang nama sendiri untuk user dan room alias.

### 4.7 Restart Mautrix Services

```bash
dipen up synapse-mautrix
```

Verifikasi:
- Pastikan bridge terhubung ke Synapse
- Periksa apakah `registration.yaml` terbaca oleh Synapse

### 4.8 Pembuatan Database Terpisah

Buat database terpisah untuk setiap bridge:

```bash
podman exec -it mautrix-postgres psql -U mautrix -d mautrix
```

```sql
CREATE DATABASE mautrix_telegram;
CREATE DATABASE mautrix_whatsapp;
\q
```

Memisahkan database per bridge memberikan isolasi data yang lebih baik, memudahkan backup dan restore individual, serta mencegah tabel yang bertabrakan. Masing-masing bridge akan memiliki schema sendiri.

Restart Services:

```bash
dipen fresh synapse-mautrix
sleep 10
dipen fresh synapse
```

## 5. Deployment Element Web

Element Web adalah client Matrix yang paling umum digunakan, menyediakan antarmuka pengguna untuk mengakses homeserver.

```bash
cd ~/digital-independence/element-web/
cp config/element-web-config-example.json config/element-web-config.json
nano config/element-web-config.json
```

Konfigurasi yang perlu disesuaikan:
- `default_server_config`: URL homeserver (biasanya `http://localhost:9518`)
- `branding`: Nama dan logo custom
- `features`: Enable/disable fitur tertentu (contoh: `feature_pinning`)

```bash
dipen up element-web
sleep 10
dipen logs element-web
```

Buka `http://127.0.0.1:9502` di browser.

![Privoss Chat](../assets/img/posts/2025-09-14-cara-instal-matrix-synapse-dengan-docker-untuk-komunikasi-yang-aman-dan-privat/privoss-chat.webp)
_Privoss Chat_

## 6. Verifikasi dan Troubleshooting

### 6.1 Cek Status Container

```bash
dipen ps element-web synapse-mautrix synapse
```

### 6.2 Masalah Umum

| Masalah | Solusi |
| ------- | ------ |
| Bridge tidak terhubung ke Synapse | Periksa `homeserver.address` dan network connectivity |
| Registration file tidak terbaca | Periksa permission file (UID 100990) dan path di `homeserver.yaml` |
| Database connection error | Verifikasi password PostgreSQL di `.env` dan konfigurasi bridge |
| Enkripsi tidak berfungsi | Pastikan `encryption.require: true` di bridge config |

### 6.3 Test Bridge

1. Login ke Element Web dengan akun admin
2. Start chat `@telegrambot:matrix.yourdomain.com` dan `@whatsappbot:matrix.yourdomain.com`
3. Kirim `help` untuk melihat perintah bridge
4. Login ke WhatsApp dengan `login qr`

   ![alt text](../assets/img/posts/2025-09-14-cara-instal-matrix-synapse-dengan-docker-untuk-komunikasi-yang-aman-dan-privat/wa-login.webp)

5. Login ke Telegram dengan `login qr`

   ![alt text](../assets/img/posts/2025-09-14-cara-instal-matrix-synapse-dengan-docker-untuk-komunikasi-yang-aman-dan-privat/telegram-login.webp)

## Ringkasan Arsitektur

```
┌────────────────────────────────────────────────────────────┐
│                    Client (Element Web)                    │
│                    http://127.0.0.1:9502                   │
└─────────────────────────────┬──────────────────────────────┘
                              │
                              ▼
┌────────────────────────────────────────────────────────────┐
│                Matrix Synapse (Port 9518)                  │
│             http://synapse:9518 (internal)                 │
│          homeserver.yaml, PostgreSQL (synapse)             │
└─────────────┬──────────────────────┬───────────────────────┘
              │                      │
              ▼                      ▼
  ┌─────────────────────┐  ┌─────────────────────┐
  │ Mautrix-WhatsApp    │  │ Mautrix-Telegram    │
  │ (Port 29318)        │  │ (Port 29317)        │
  │ Database:           │  │ Database:           │
  │ mautrix_whatsapp    │  │ mautrix_telegram    │
  └─────────┬───────────┘  └──────────┬──────────┘
            │                         │
            ▼                         ▼
  ┌─────────────────────┐  ┌─────────────────────┐
  │   WhatsApp Network  │  │  Telegram Network   │
  │   (External API)    │  │  (MTProto API)      │
  └─────────────────────┘  └─────────────────────┘
```

Konfigurasi ini menggunakan `127.0.0.1` untuk jaringan lokal. Untuk deployment produksi, ganti dengan domain yang valid, aktifkan TLS/HTTPS (gunakan reverse proxy seperti Caddy atau Nginx), dan ubah password default dengan password yang kuat.