---
title: "Nextcloud Talk HPB: Podman, Nginx, Cloudflare, TURN"
description: "Panduan teknis deploy Nextcloud Talk High-Performance Backend dengan Podman, Nginx reverse proxy, Cloudflare Origin CA, dan TURN eturnal."
categories: [Digital Independence, Cloud]
tags: [nextcloud, nextcloud talk, self-hosted]
author: rical
last_modified_at: 2026-12-24
---

## Ringkasan Arsitektur

| Komponen            | Alamat/Port                                        | Akses                  |
| ------------------- | -------------------------------------------------- | ---------------------- |
| Nextcloud           | `https://cloud.your-domain.com`                     | Publik                 |
| Signaling (Nginx)   | `https://signal.your-domain.com` → `127.0.0.1:8081` | Via Cloudflare Proxy   |
| TURN/STUN (eturnal) | `123.12.34.56:3478` (TCP+UDP)                      | Langsung ke publik |
| HPB Container       | Podman `talk_hpb`                                  | Lokal                  |

> TURN tidak dapat melewati Cloudflare Proxy karena proxy tersebut tidak meneruskan trafik UDP/3478. Oleh karena itu, TURN dikonfigurasi dengan IP publik langsung. Signaling tetap melalui Cloudflare dengan Origin CA, dan post-quantum compliance dimatikan agar kompatibel dengan OpenSSL 3.0.13.
{: .prompt-info}

## Bagian 1: Persiapan Awal

### 1.1 Verifikasi Prasyarat

> Jika Podman & podman-compose belum terpasang, instal dari repositori Privoss:
>
> ```bash
> git clone https://git.privoss.web.id/Privoss/digital-independence.git ~/
> cd ~/digital-independence
> chmod +x install-podman.sh
> ./install-podman.sh
> ```
{: .prompt-tip}

```bash
podman --version
podman-compose --version

nginx -V 2>&1 | grep -i openssl
```

Verifikasi ini penting untuk memastikan toolchain yang tersedia mendukung konfigurasi yang akan digunakan. OpenSSL 3.0.13 tidak mendukung X25519MLKEM768, sehingga konfigurasi ECDH harus dibiarkan default.

### 1.2 Buat Direktori Kerja

```bash
mkdir -p ~/nextcloud-talk-hpb
cd ~/nextcloud-talk-hpb
```

Direktori ini menjadi working directory untuk `compose.yaml` dan operasi container.

### 1.3 Generate Tiga Secret

```bash
echo "TURN_SECRET=$(openssl rand -hex 32)"
echo "SIGNALING_SECRET=$(openssl rand -hex 32)"
echo "INTERNAL_SECRET=$(openssl rand -hex 32)"
```

Catat ketiga nilai ini. Masing-masing digunakan untuk autentikasi antara container HPB dan layanan terkait: `TURN_SECRET` untuk eturnal, `SIGNALING_SECRET` untuk signaling, dan `INTERNAL_SECRET` untuk komunikasi internal container.

## Bagian 2: Sertifikat Origin Cloudflare

### 2.1 Buat Sertifikat Origin (jika belum)

Di dasbor Cloudflare → SSL/TLS → Origin Server → Create Certificate:

- Pilih Generate private key and CSR with Cloudflare
- Format kunci: PEM
- Hostname: pastikan mencakup `*.your-domain.com` dan `your-domain.com`
- Salin Certificate dan Private Key

Sertifikat Origin CA digunakan karena Cloudflare bertindak sebagai klien TLS ke origin. Sertifikat ini hanya dipercaya oleh Cloudflare, bukan oleh klien publik.

### 2.2 Simpan ke Server

```bash
sudo mkdir -p /etc/ssl/cloudflare
sudo nano /etc/ssl/cloudflare/origin-cert.pem   # paste Certificate
sudo nano /etc/ssl/cloudflare/origin-key.pem    # paste Private Key
sudo chmod 600 /etc/ssl/cloudflare/origin-key.pem
```

Verifikasi sertifikat cocok dengan kunci:

```bash
sudo openssl x509 -noout -modulus -in /etc/ssl/cloudflare/origin-cert.pem | openssl md5
sudo openssl rsa  -noout -modulus -in /etc/ssl/cloudflare/origin-key.pem  | openssl md5
# Kedua output harus sama
```

Pemeriksaan modulus memastikan sertifikat dan kunci privat berasal dari pasangan yang sama, sehingga Nginx dapat memuat keduanya tanpa error.

## Bagian 3: Konfigurasi Nginx (Signaling HTTPS)

### 3.1 Tulis Konfigurasi Final

Edit `/etc/nginx/sites-available/default`:

```nginx
server {
    listen 0.0.0.0:80;
    server_name signal.your-domain.com;
    return 301 https://$host$request_uri;
}

server {
    listen 0.0.0.0:443 ssl http2;
    server_name signal.your-domain.com;

    ssl_certificate     /etc/ssl/cloudflare/origin-cert.pem;
    ssl_certificate_key /etc/ssl/cloudflare/origin-key.pem;

    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers off;

    proxy_read_timeout 3600s;
    proxy_send_timeout 3600s;

    location / {
        proxy_pass http://127.0.0.1:8081;
        proxy_http_version 1.1;

        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        proxy_buffering off;
    }
}
```

Beberapa keputusan konfigurasi yang perlu dijelaskan:

- `proxy_read_timeout` dan `proxy_send_timeout` diset 3600 detik karena koneksi WebSocket signaling bersifat long-lived; timeout default 60 detik akan memutus sesi.
- `ssl_ecdh_curve` sengaja tidak dibatasi karena OpenSSL 3.0.13 tidak mendukung X25519MLKEM768; membatasi kurva dapat mencegah Cloudflare bernegosiasi dengan X25519.
- `proxy_buffering off` diperlukan agar upgrade WebSocket tidak tertahan buffer.
- Header `Upgrade` dan `Connection` diteruskan dari klien karena Cloudflare sudah mengirimkannya.

### 3.2 Aktifkan dan Uji

```bash
sudo ln -sf /etc/nginx/sites-available/default /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx

# Output yang diharapkan:
# nginx: the configuration file /etc/nginx/nginx.conf syntax is ok
# nginx: configuration file /etc/nginx/nginx.conf test is successful
```

## Bagian 4: Deploy Container HPB dengan Podman Compose

### 4.1 Tulis `compose.yaml` dan `.env`.

```bash
cd ~/nextcloud-talk-hpb
nano compose.yaml
nano .env
```

Isi:

```yaml
services:
  talk-hpb:
    image: ghcr.io/nextcloud-releases/aio-talk:latest
    container_name: talk_hpb
    init: true
    restart: unless-stopped
    read_only: true
    cap_drop:
      - ALL
    security_opt:
      - no-new-privileges:true
    tmpfs:
      - /run
      - /tmp
      - /opt/eturnal/run
      - /conf
    ports:
      - "127.0.0.1:8081:8081/tcp"
      - "3478:3478/tcp"
      - "3478:3478/udp"
    env_file:
      - .env
```

```
# .env, Nextcloud Talk HPB
# Tiga secret, hasil dari:
#   echo "TURN_SECRET=$(openssl rand -hex 32)"
#   echo "SIGNALING_SECRET=$(openssl rand -hex 32)"
#   echo "INTERNAL_SECRET=$(openssl rand -hex 32)"
TURN_SECRET=<CHANGE_ME_TURN_SECRET>
SIGNALING_SECRET=<CHANGE_ME_SIGNALING_SECRET>
INTERNAL_SECRET=<CHANGE_ME_INTERNAL_SECRET>

# Domain & port
NC_DOMAIN=cloud.your-domain.com
TALK_HOST=signal.your-domain.com
TALK_PORT=3478
TZ=Asia/Jakarta
```

Dua hal penting pada pemetaan port:

- Port 8081 dipetakan ke `127.0.0.1` agar hanya dapat diakses oleh Nginx lokal, bukan publik. Ini mengurangi permukaan serangan karena signaling hanya boleh diakses melalui reverse proxy.
- Port 3478 dipetakan ke semua interface (`0.0.0.0`) karena TURN harus dapat dijangkau langsung oleh klien publik, termasuk melalui UDP.

### 4.2 Jalankan Container

```bash
podman-compose up -d
podman-compose ps
podman-compose logs -f
```

Yang harus terlihat di log:

- `[ OK ] eturnal`, `[ OK ] nats-server`, `[ OK ] janus`, `[ OK ] signaling`
- `Connected to Janus WebRTC Server 1.4.7`
- `Backend backend-1 added for https://cloud.your-domain.com/`
- `Listening on 0.0.0.0:8081`
- `Connected to nats://127.0.0.1:4222`

Peringatan yang wajar: `Janus is deployed on a private address (10.89.x.x) but you didn't specify any STUN server` (ini normal karena Janus berjalan di dalam container; TURN yang menangani relay).

## Bagian 5: Konfigurasi Cloudflare (DNS & SSL)

### 5.1 DNS Record

| Type | Name                                 | Content        | Proxy status              |
| ---- | ------------------------------------ | -------------- | ------------------------- |
| A    | `signal`                             | `123.12.34.56` | Proxied (awan oranye) |
| A    | `cloud` (atau domain Nextcloud) | IP server      | Proxied atau DNS only     |

`signal` harus Proxied agar Cloudflare menangani TLS publik dan meneruskan ke origin via Origin CA. `cloud` dapat Proxied atau DNS only tergantung kebutuhan.

### 5.2 SSL/TLS

- Overview → Encryption mode: `Full (strict)`
- Overview → Configure → Origin connection & post-quantum encryption:

  | Opsi | Status | Keterangan |
  | ---- | ------ | ---------- |
  | Automatic key exchange | ✓ | Diaktifkan |
  | Post-quantum hybrid compliance requirement | ✗ | Dimatikan |
  | FIPS | ✗ | Dimatikan |

Post-quantum compliance dimatikan karena OpenSSL 3.0.13 di origin tidak mendukung X25519MLKEM768; jika diaktifkan, Cloudflare akan menolak negosiasi dan mengembalikan error 525.

### 5.3 Verifikasi Signaling dari Luar

```bash
curl -v https://signal.your-domain.com/api/v1/welcome
```

Harus mengembalikan HTTP 200 dengan JSON:

```json
{ "nextcloud-spreed-signaling": "Welcome", "version": "2.2.1~docker" }
```

## Bagian 6: Firewall

Pastikan `ufw` mengizinkan:

```bash
sudo ufw allow 443/tcp
sudo ufw allow 3478/tcp
sudo ufw allow 3478/udp
sudo ufw status
```

Port 3478 harus dapat dijangkau publik (bukan hanya dari Cloudflare). Jika server berada di belakang router, lakukan port forwarding untuk 3478 TCP+UDP ke IP server. Tanpa ini, TURN tidak akan berfungsi untuk klien di balik NAT ketat.

## Bagian 7: Konfigurasi HPB di Admin Nextcloud Talk

Login sebagai admin Nextcloud → Administration settings → Talk.

### 7.1 High-performance backend

| Field                        | Nilai                         |
| ---------------------------- | ----------------------------- |
| High-performance backend URL | `wss://signal.your-domain.com` |
| Shared secret                | `<CHANGE_ME_SIGNALING_SECRET>`     |

Simpan. Harus muncul centang hijau dengan versi `2.2.1~docker`.

### 7.2 TURN server

| Field              | Nilai                       |
| ------------------ | --------------------------- |
| TURN server        | `turn: only`                |
| TURN server URL    | `123.12.34.56:3478`         |
| TURN server secret | `<CHANGE_ME_>`        |
| Protokol           | Centang UDP dan TCP |

> TURN URL diisi IP publik langsung, bukan `signal.your-domain.com`, karena `signal` melalui proxy Cloudflare dan proxy tersebut tidak meneruskan UDP/3478.
{: .prompt-info}

### 7.3 STUN servers (opsional)

Kosongkan atau isi:

```
123.12.34.56:3478
```

## Bagian 8: Verifikasi Akhir

### 8.1 Checklist

- [ ] `nginx -t` sukses, `systemctl reload nginx` sukses
- [ ] `curl -v https://signal.your-domain.com/api/v1/welcome` → HTTP 200 + JSON
- [ ] `podman-compose ps` container `talk_hpb` status `Up`
- [ ] Log container: `Listening on 0.0.0.0:8081` dan `Connected to Janus`
- [ ] Admin Talk HPB: centang hijau
- [ ] Admin Talk TURN: centang hijau
- [ ] Firewall: 443/tcp, 3478/tcp, 3478/udp terbuka
- [ ] Uji panggilan 6+ peserta dari jaringan berbeda (WiFi + seluler)
- [ ] Audio & video dua arah normal
- [ ] Tidak ada error `No candidates` atau `TURN` di log

### 8.2 Uji Panggilan

1. Buka Nextcloud Talk di browser, mulai panggilan dengan 6 orang
2. Pastikan semua peserta melihat video/audio satu sama lain
3. Cek log container saat panggilan berlangsung:

```bash
podman-compose logs -f
```

4. Jika ada peserta yang tidak terhubung, periksa apakah klien tersebut berada di balik NAT simetris/firewall ketat (TURN akan menangani; pastikan TURN test di admin Talk hijau).

## Bagian 9: Pemeliharaan & Troubleshooting Cepat

| Gejala                               | Penyebab                                   | Solusi                                                                                                         |
| ------------------------------------ | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| curl 525                             | Post-quantum compliance aktif              | Matikan di Cloudflare                                                                                          |
| curl SSL error                       | Sertifikat Origin CA tidak dipercaya klien | Normal untuk Origin CA; verifikasi via Cloudflare proxy, atau ganti ke Let's Encrypt jika perlu akses langsung |
| HPB merah di admin                   | Signaling tidak reachable                  | `curl` dari server, cek Nginx dan firewall                                                                     |
| TURN merah di admin                  | Port 3478 tidak reachable                  | Cek `ufw`, port forwarding, dan isi URL TURN dengan IP publik                                                  |
| Panggilan tidak ada audio/video      | TURN gagal relay                           | Pastikan TURN URL `123.12.34.56:3478`, secret cocok, UDP+TCP terbuka                                           |
| Janus warning `private address`      | Normal di container                        | Tidak perlu diubah                                                                                             |
| Nginx gagal start `socket() [::]:80` | IPv6 tidak didukung                        | Ganti `listen 80;` → `listen 0.0.0.0:80;`                                                                      |

### Update Container

```bash
cd ~/nextcloud-talk-hpb
podman-compose pull
podman-compose up -d
podman-compose logs --tail=50
```

### Backup Secret

Simpan tiga secret di password manager. Jika container di-recreate, secret yang sama harus dipakai agar admin Talk tetap tersambung.

## Ringkasan Alur

1. Generate 3 secret → simpan
2. Sertifikat Origin Cloudflare → simpan di `/etc/ssl/cloudflare/`
3. Nginx → reverse proxy 443 ke `127.0.0.1:8081`, tanpa batasi `ssl_ecdh_curve`
4. Podman Compose → jalankan `aio-talk`, port 8081 lokal + 3478 publik
5. Cloudflare → `signal` Proxied, Full (strict), post-quantum compliance off
6. Firewall → 443/tcp, 3478/tcp+udp
7. Admin Talk → HPB `wss://signal.your-domain.com` + secret; TURN `123.12.34.56:3478` + secret
8. Uji 6+ peserta → verifikasi audio/video

Dengan konfigurasi ini, Nextcloud Talk beralih dari mode P2P Mesh ke SFU melalui HPB. Kapasitas peserta meningkat dari batas P2P menjadi puluhan peserta aktif, dan TURN memastikan koneksi tetap berjalan meski peserta berada di balik firewall ketat.