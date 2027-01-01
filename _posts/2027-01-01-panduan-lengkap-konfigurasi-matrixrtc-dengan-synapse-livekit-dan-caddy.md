---
title: Panduan Lengkap Konfigurasi MatrixRTC dengan Synapse, LiveKit, dan Caddy
description: Tutorial langkah demi langkah menyiapkan MatrixRTC menggunakan Synapse, LiveKit, lk-jwt-service, dan Caddy. Mencakup konfigurasi DNS Cloudflare, firewall, application service, compose stack Podman, serta verifikasi endpoint untuk panggilan video Matrix yang aman dan mandiri.
categories: [Digital Independence, Communications]
tags: [self-hosted, matrix protocol, podman]
author: rical
last_modified_at: 2027-01-01
---

> Panduan ini bekerja setelah mengikuti [Panduan Deployment Matrix Synapse Self-Hosted dengan Mautrix Bridge WhatsApp & Telegram](https://docs.ricalnet.my.id/posts/panduan-deployment-matrix-synapse-self-hosted-dengan-mautrix-bridge-whatsapp-dan-telegram/). Synapse harus sudah terpasang, berjalan, dan dapat diakses melalui `matrix.your-domain.com` sebelum memulai langkah-langkah di dokumen ini.
{: .prompt-info}

## Ringkasan

MatrixRTC adalah ekosistem panggilan video dan audio terdesentralisasi di atas protokol Matrix. Berbeda dengan solusi konferensi terpusat, MatrixRTC memungkinkan panggilan berjalan di infrastruktur yang Anda kendalikan sendiri, dengan identitas pengguna tetap terikat pada akun Matrix. Implementasinya memadukan Synapse sebagai homeserver, LiveKit sebagai media server (SFU), lk-jwt-service sebagai jembatan autentikasi, dan Caddy sebagai reverse proxy.

Dokumen ini menjelaskan langkah konfigurasi MatrixRTC menggunakan Synapse, LiveKit, lk-jwt-service, dan Caddy. Arsitektur ini memisahkan Synapse (di balik Cloudflare Tunnel, federation dimatikan) dari komponen RTC (di luar server Matrix, menggunakan IP publik tanpa proxy Cloudflare).

**Asumsi:** `server_name` Synapse adalah `your-domain.com` (Matrix ID `@user:your-domain.com`). Jika `server_name` adalah `matrix.your-domain.com`, semua referensi `server_name` disesuaikan.

**Alasan pemisahan:** LiveKit membutuhkan port UDP range (50100-50200) dan TCP 7881 untuk media, yang tidak dapat diteruskan melalui Cloudflare Tunnel. Komponen RTC harus berada di IP publik dengan record DNS `A` berstatus DNS only (awan abu-abu).

## 1. Prasyarat DNS

Di Cloudflare, record `A` untuk `matrix-rtc` dibuat mengarah ke IP publik dengan status DNS only (awan abu-abu). Status ini diperlukan agar Cloudflare tidak mem-proxy trafik WebSocket dan UDP yang dibutuhkan LiveKit.

## 2. Instalasi Dasar

```bash
git clone https://git.privoss.web.id/Privoss/digital-independence.git ~/digital-independence
cd ~/digital-independence
./install-podman.sh

dipen cd synapse
cd matrix-rtc
```

`install-podman.sh` menyiapkan Podman sebagai runtime container. `dipen cd synapse` berpindah ke direktori kerja Synapse, lalu `cd matrix-rtc` masuk ke direktori komponen RTC.

## 3. Firewall

```bash
sudo ufw allow 80,443/tcp
sudo ufw allow 7881/tcp
sudo ufw allow 50100:50200/udp
```

Fungsi port:
- `80,443/tcp` : Caddy menerima trafik HTTPS dan challenge ACME.
- `7881/tcp` : fallback TCP LiveKit jika UDP diblokir.
- `50100:50200/udp` : range port media LiveKit.

Port 7880 (signaling LiveKit) dan 8080 (lk-jwt-service) tetap tertutup karena hanya diakses secara lokal oleh Caddy melalui `127.0.0.1`.

## 4. Generate Secret

```bash
openssl rand -hex 16   # LIVEKIT_KEY
openssl rand -hex 32   # LIVEKIT_SECRET
openssl rand -hex 32   # AS_TOKEN
openssl rand -hex 32   # HS_TOKEN
```

Keempat nilai disimpan. `LIVEKIT_KEY`/`LIVEKIT_SECRET` digunakan antara LiveKit dan lk-jwt-service; `AS_TOKEN`/`HS_TOKEN` digunakan antara Synapse dan lk-jwt-service sebagai application service.

## 5. Registration File Application Service

```bash
nano registration.yaml
chmod 644 registration.yaml
```

```yaml
id: matrix-rtc
as_token: "CHANGE_ME_AS_TOKEN"
hs_token: "CHANGE_ME_HS_TOKEN"
sender_localpart: _lk_jwt_service
namespaces:
  users:
    - exclusive: false
      regex: ".*"
url: null
io.element.msc4502.scopes:
  - "urn:matrix:client:io.element.msc4502:rooms:is_joined"
io.element.msc4512.proxy_prefix: "rtc/livekit"
io.element.msc4512.proxy_url: "https://matrix-rtc.your-domain.com"
```

`url: null` berarti lk-jwt-service tidak menerima push dari Synapse; komunikasi berjalan sebaliknya (lk-jwt-service memanggil Synapse). Namespace `users` dengan `exclusive: false` dan regex `.*` diperlukan agar service dapat memetakan user Matrix ke identitas LiveKit. Field `io.element.msc4512.*` mendefinisikan prefix proxy dan URL yang diekspos ke klien melalui MSC4512.

Salin ke direktori data Synapse:

```bash
sudo cp registration.yaml ~/digital-independence/synapse/synapse-data/matrix-rtc.yaml
sudo chown -R 100990:100990 ~/digital-independence/synapse/synapse-data/matrix-rtc.yaml
ls -la
```

Output yang diharapkan:

```
-rw-r--r-- 1   100990   100990   13532 Jan  1 02:40 homeserver.yaml
-rw-r--r-- 1   100990   100990     375 Jan  1 03:18 matrix-rtc.yaml
```

UID/GID `100990` adalah user container Synapse (rootless Podman). Kepemilikan file harus sesuai agar Synapse dapat membacanya.

## 6. Konfigurasi Synapse

```bash
sudo nano ~/digital-independence/synapse/synapse-data/homeserver.yaml
```

Konfigurasi berikut ditambahkan. Jika sebuah kunci sudah ada (misalnya `experimental_features` atau `app_service_config_files`), isinya digabungkan, jangan menduplikasi kunci YAML, karena duplikasi membuat Synapse gagal memuat konfigurasi.

```yaml
app_service_config_files:
  - /data/matrix-rtc.yaml

experimental_features:
  msc3266_enabled: true
  msc4143_enabled: true
  msc4222_enabled: true
  msc4502_enabled: true
  msc4512_enabled: true

matrix_rtc:
  advertise_msc4195_stable: true
  transports:
    - type: m.livekit
      url: wss://matrix-rtc.your-domain.com/livekit/sfu
    - type: livekit
      url: wss://matrix-rtc.your-domain.com/livekit/sfu
      livekit_service_url: https://matrix-rtc.your-domain.com/livekit/jwt
```

Fungsi setiap bagian:
- `app_service_config_files` : mendaftarkan lk-jwt-service sebagai application service. Path `/data/matrix-rtc.yaml` adalah path di dalam container Synapse, bukan path host.
- `experimental_features` : MSC yang dibutuhkan MatrixRTC: MSC3266 (room summary), MSC4143 (delayed events), MSC4222 (state after), MSC4502 (RTC scopes), MSC4512 (RTC transport proxy).
- `matrix_rtc.transports` : mendeklarasikan transport LiveKit ke klien. Dua entri (`m.livekit` dan `livekit`) disediakan untuk kompatibilitas klien lama dan baru. `advertise_msc4195_stable: true` menstabilkan format transport.

## 7. Compose Stack

```bash
nano compose.yaml
```

```yaml
services:
  livekit:
    image: docker.io/livekit/livekit-server:latest
    command: --config /etc/livekit.yaml
    network_mode: host
    restart: always
    volumes:
      - ./livekit.yaml:/etc/livekit.yaml:ro,Z

  lk-jwt:
    image: ghcr.io/element-hq/lk-jwt-service:0.11.0
    network_mode: host
    restart: always
    environment:
      LIVEKIT_URL: wss://matrix-rtc.your-domain.com/livekit/sfu
      LIVEKIT_KEY: ${LIVEKIT_KEY}
      LIVEKIT_SECRET: ${LIVEKIT_SECRET}
      LIVEKIT_JWT_BIND: 127.0.0.1:8080
      LIVEKIT_HS_SERVER_NAME: your-domain.com
      LIVEKIT_AS_REGISTRATION_FILE: /etc/registration.yaml
      LIVEKIT_CS_API_URL_OVERRIDES: your-domain.com=https://matrix.your-domain.com
    volumes:
      - ./registration.yaml:/etc/registration.yaml:ro,Z

  caddy:
    image: docker.io/library/caddy:2
    network_mode: host
    restart: always
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro,Z
      - caddy_data:/data
      - caddy_config:/config

volumes:
  caddy_data:
  caddy_config:
```

`network_mode: host`: Ketiga service berkomunikasi melalui `127.0.0.1` (LiveKit bind ke loopback, lk-jwt bind ke `127.0.0.1:8080`, Caddy reverse-proxy ke loopback). Mode host menghindari overhead NAT container dan menyederhanakan binding loopback. Opsi `:ro,Z` pada volume memberi label SELinux yang benar untuk Podman rootless.

`LIVEKIT_CS_API_URL_OVERRIDES`: lk-jwt-service memanggil Client-Server API Synapse. Karena Synapse berada di `matrix.your-domain.com` sementara `server_name` adalah `your-domain.com`, override ini memetakan keduanya.

## 8. Environment dan Konfigurasi LiveKit

```bash
nano .env
```

```
LIVEKIT_KEY=CHANGE_ME_LIVEKIT_KEY
LIVEKIT_SECRET=CHANGE_ME_LIVEKIT_SECRET
```

```bash
chmod 600 .env
```

`chmod 600` membatasi file hanya dapat dibaca pemilik, karena berisi secret.

```bash
nano livekit.yaml
```

```yaml
port: 7880
bind_addresses:
  - 127.0.0.1
rtc:
  tcp_port: 7881
  port_range_start: 50100
  port_range_end: 50200
  use_external_ip: true
room:
  auto_create: false
keys:
  "CHANGE_ME_LIVEKIT_KEY": "CHANGE_ME_LIVEKIT_SECRET"
webhook:
  api_key: "CHANGE_ME_LIVEKIT_KEY"
  urls:
    - http://127.0.0.1:8080/sfu_webhook
```

Fungsi setiap bagian:
- `bind_addresses: 127.0.0.1` : signaling hanya diakses Caddy lokal, tidak terekspos langsung.
- `rtc.tcp_port: 7881` dan `port_range_start/end` : port media yang dibuka di firewall.
- `use_external_ip: true` : LiveKit melaporkan IP publik ke klien, bukan IP loopback.
- `room.auto_create: false` : room hanya dibuat melalui otorisasi lk-jwt-service, mencegah pembuatan room tanpa autentikasi.
- `webhook.urls` : LiveKit mengirim event ke lk-jwt-service di loopback untuk sinkronisasi status.

## 9. Izin Port Privileged untuk Rootless Podman

```bash
echo 'net.ipv4.ip_unprivileged_port_start=80' | sudo tee /etc/sysctl.d/99-rootless-ports.conf
sudo sysctl --system
```

Caddy berjalan sebagai rootless Podman dan perlu bind ke port 80/443. Parameter ini mengizinkan proses non-root bind ke port di bawah 1024, dimulai dari 80.

## 10. Caddyfile

```bash
nano Caddyfile
```

```
{
    email username@your-domain.com
}

matrix-rtc.your-domain.com {
    handle /_matrix/* {
        reverse_proxy 127.0.0.1:8080
    }

    handle_path /livekit/jwt/* {
        reverse_proxy 127.0.0.1:8080
    }

    handle_path /livekit/sfu/* {
        reverse_proxy 127.0.0.1:7880
    }

    handle {
        respond 404
    }
}
```

Fungsi setiap blok:
- `handle /_matrix/*` : Synapse mengirim request ke application service melalui URL publik ini; path dipertahankan.
- `handle_path /livekit/jwt/*` : `handle_path` membuang prefix `/livekit/jwt/` sebelum meneruskan ke lk-jwt-service, sehingga service menerima path yang diharapkan.
- `handle_path /livekit/sfu/*` : prefix dibuang agar LiveKit menerima path signaling yang benar. Caddy menangani upgrade WebSocket secara otomatis.
- `handle { respond 404 }` : menolak path lain secara eksplisit, mengurangi permukaan serangan.

## 11. Menjalankan dan Verifikasi

```bash
podman-compose up -d
podman-compose logs -f

dipen fresh synapse
dipen logs synapse
```

Verifikasi berurutan:

```bash
# lk-jwt-service: harus HTTP 200
curl -i https://matrix-rtc.your-domain.com/livekit/jwt/healthz

# LiveKit: harus menjawab OK
curl -i https://matrix-rtc.your-domain.com/livekit/sfu/

# Well-known
curl https://your-domain.com/.well-known/matrix/server
curl https://your-domain.com/.well-known/matrix/client

# OpenID: harus error token tidak dikenal (JSON), bukan 404 atau halaman challenge
curl "https://matrix.your-domain.com/_matrix/federation/v1/openid/userinfo?access_token=tes"

# Transport: pakai access token user
curl -H "Authorization: Bearer TOKEN_USER" \
  https://matrix.your-domain.com/_matrix/client/v1/rtc/transports
```

Cara membaca hasil:
- `healthz` HTTP 200 memastikan lk-jwt-service hidup dan Caddy meneruskan path dengan benar.
- Endpoint LiveKit menjawab `OK` memastikan signaling dapat dijangkau melalui Caddy.
- Well-known harus mengembalikan JSON yang menunjuk ke `matrix.your-domain.com`; jika kosong atau 404, klien tidak akan menemukan server.
- OpenID harus mengembalikan JSON error (token tidak dikenal), bukan 404 atau halaman challenge Cloudflare. Ini membuktikan request mencapai Synapse, bukan terhenti di proxy.
- Endpoint `rtc/transports` harus mengembalikan daftar transport LiveKit. Jika kosong, periksa `matrix_rtc.transports` di `homeserver.yaml` dan pastikan Synapse sudah di-restart setelah perubahan.

## Catatan Penutup

Urutan verifikasi di atas sengaja dimulai dari komponen paling lokal (lk-jwt-service) menuju integrasi penuh (endpoint transport Synapse). Jika satu langkah gagal, langkah sebelumnya menjadi acuan. Perubahan pada `homeserver.yaml` memerlukan restart Synapse; perubahan pada `compose.yaml`, `.env`, `livekit.yaml`, atau `Caddyfile` memerlukan recreate service terkait melalui `podman-compose up -d`.