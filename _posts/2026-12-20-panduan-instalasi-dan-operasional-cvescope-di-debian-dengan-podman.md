---
title: Panduan Instalasi dan Operasional cvescope di Debian dengan Podman
description: "Dokumentasi teknis lengkap pemasangan dan operasional cvescope di Debian 13: inventaris dpkg, container Podman, notifikasi ntfy, dan otomatisasi systemd."
categories: [Cybersecurity]
tags: [cvescope, podman, ntfy]
author: rical
last_modified_at: 2026-12-20
---

`cvescope` adalah utilitas berbasis Python untuk mencocokkan inventaris perangkat lunak dengan data CVE, lalu memprioritaskan temuan berdasarkan bukti eksploitasi aktif (CISA KEV, Metasploit, Nuclei, Exploit-DB, PoC publik, dan persentil EPSS). Dokumen ini mencatat cara memasang, mengonfigurasi, dan mengoperasikannya di lingkungan Debian dengan container Podman.

## 1. Prasyarat

- Python 3.11 atau lebih baru.
- Podman (rootless) berjalan atas nama pengguna yang sama dengan proses `cvescope`.
- Perintah `docker` tersedia di `PATH`, karena collector `docker` memanggil `docker ps`. Pada sistem yang hanya memakai Podman, hal ini dicapai dengan membuat soft link ke `podman`.
- Layanan `ntfy` (self-hosted atau publik) beserta token jika topik dilindungi autentikasi.
- Ruang disk sekitar 800 MB untuk penyimpanan data (`~/.local/share/cvescope`).

### 1.1 Menyediakan Perintah `docker` untuk Podman

Jalankan:

```bash
sudo ln -s /usr/bin/podman /usr/bin/docker
```

Mengapa? Collector `docker` di `cvescope` memanggil `docker ps` melalui subprocess. Subprocess tidak memuat alias shell, sehingga alias `alias docker=podman` tidak cukup. Soft link di `/usr/bin/docker` membuat perintah `docker` dapat ditemukan secara global, sementara eksekusinya tetap mengarah ke Podman. Alternatifnya adalah menginstal paket `podman-docker`, yang menyediakan mekanisme serupa.

## 2. Instalasi

```bash
python3 -m venv venv
source venv/bin/activate
pip install cvescope
cvescope init
```

`cvescope init` membuat file konfigurasi awal di `~/.config/cvescope/config.toml`.

## 3. Konfigurasi

Edit `~/.config/cvescope/config.toml`:

```toml
# ~/.config/cvescope/config.toml

# ============================ notifikasi ============================
[notify]
min_tier = "act"
fixes_min_tier = "info"   # beri tahu setiap kali ada perbaikan yang dapat dipasang

[[notify.ntfy]]
url = "https://ntfy.sh/your-topic"
token_file = "~/.secrets/ntfy-token"

# ============================ halaman web ============================
[serve]
host = "127.0.0.1"
port = 8096
stale_after_hours = 12

# ============================ sumber data ============================
[sources]
cvelist = true
kev = true
epss = true
metasploit = true
nuclei = true
exploitdb = true
github_poc = true
distro = true          # Debian security tracker, ~15 MB
freebsd = false
osv = false
proxmox = false
endoflife = true

# ============================ inventory ============================

# Paket Debian 13 lokal
[[inventory]]
type = "dpkg"
name = "debian13-local"
command = ["sh", "-c", "cat /etc/os-release; echo ---; dpkg-query -W -f='${db:Status-Abbrev} ${Package} ${Version} ${source:Package}\\n'"]
packages = "all"

# Container Podman
[[inventory]]
type = "docker"
name = "podman-host"
```

### 3.1 Alasan Pilihan Konfigurasi

- `token_file` alih-alih `token_env`: Menghindari kesalahan umum ketika nilai token ditulis langsung pada `token_env`, padahal field tersebut mengharapkan nama variabel lingkungan. File terpisah juga membatasi paparan token di berkas konfigurasi.
- `host = "127.0.0.1"`: Halaman `cvescope` memetakan kerentanan seluruh inventaris. Mengikat ke loopback mencegah eksposur langsung ke jaringan. Akses eksternal dilakukan melalui SSH tunnel.
- `freebsd`, `osv`, `proxmox` dimatikan: Tidak ada komponen terkait di lingkungan ini, sehingga menonaktifkannya mengurangi unduhan dan waktu sinkronisasi.
- `distro = true`: Mengaktifkan Debian security tracker agar status `fixed`/`affected` paket Debian ditentukan oleh pelacak resmi, termasuk backport, bukan hanya perbandingan rentang versi CVE.
- Collector `dpkg` dengan `sh -c`: Memastikan `cat /etc/os-release` dan `dpkg-query` dieksekusi dalam satu shell. Bagian `/etc/os-release` diperlukan agar tracker distro tahu rilis mana yang dipakai.
- `packages = "all"`: Memeriksa seluruh paket terpasang, bukan hanya daftar paket yang dikenali bawaan.
- Collector `docker` tanpa `command_prefix`: `cvescope` memanggil `docker ps` secara langsung. Dengan soft link di bagian 1.1, perintah tersebut mengarah ke Podman. Penulisan `command_prefix` seperti `["su", "-", "alan", "-c", "podman"]` salah bentuk karena `cvescope` menambahkan argumen `ps ...` di belakangnya, sehingga `podman` menerima argumen yang tidak valid dan memicu timeout.

## 4. Sinkronisasi Awal, Laporan, dan Halaman Web

```bash
cvescope sync
cvescope report
cvescope serve
```

- `sync` pertama mengunduh snapshot CVE List (~660 MB) dan sumber lain; total sekitar 750–800 MB. Sinkronisasi awal diperlakukan sebagai data historis dan tidak memicu notifikasi.
- `report` menampilkan temuan `act now` dan `watch` di terminal.
- `serve` menjalankan halaman web di `http://127.0.0.1:8096`.

Akses dari komputer lain melalui SSH tunnel:

```bash
ssh -L 8096:127.0.0.1:8096 user@hostname
```

## 5. Otomatisasi dengan systemd

Dua unit diperlukan: service sinkronisasi berkala (`oneshot`) dan service halaman web (`simple`).

### 5.1 `cvescope-sync.service`

Buat `/etc/systemd/system/cvescope-sync.service`:

```ini
[Unit]
Description=cvescope CVE sync
Wants=network-online.target
After=network-online.target

[Service]
Type=oneshot
User=alan
Group=alan
WorkingDirectory=/home/alan
Environment="PATH=/home/alan/venv/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
ExecStart=/home/alan/venv/bin/cvescope --log /home/alan/.local/share/cvescope/sync.log sync
NoNewPrivileges=true
PrivateTmp=true
```

Mengapa:
- `User=alan` wajib sama dengan pemilik container Podman rootless. Pengguna lain tidak dapat melihat container tersebut melalui `podman ps`.
- `Environment="PATH=..."` memastikan binary `venv` ditemukan dan `/usr/bin` tetap tersedia untuk `podman`/`dpkg`. Ini menggantikan `source venv/bin/activate` yang tidak praktis di systemd.
- `--log` menulis riwayat sinkronisasi ke berkas dengan rotasi otomatis.

### 5.2 `cvescope-sync.timer`

Buat `/etc/systemd/system/cvescope-sync.timer`:

```ini
[Unit]
Description=Run cvescope sync every 3 hours

[Timer]
OnBootSec=3min
OnUnitActiveSec=3h
Persistent=true
Unit=cvescope-sync.service

[Install]
WantedBy=timers.target
```

`OnBootSec=3min` memberi waktu jaringan dan Podman siap. `Persistent=true` menjalankan sinkronisasi tertunda jika perangkat mati saat jadwal tiba.

### 5.3 `cvescope-serve.service`

Buat `/etc/systemd/system/cvescope-serve.service`:

```ini
[Unit]
Description=cvescope Web UI
After=network.target

[Service]
Type=simple
User=alan
Group=alan
WorkingDirectory=/home/alan
Environment="PATH=/home/alan/venv/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
ExecStart=/home/alan/venv/bin/cvescope serve
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
```

### 5.4 Aktivasi dan Verifikasi

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now cvescope-sync.timer
sudo systemctl start cvescope-sync.service
sudo systemctl status cvescope-sync.service
sudo systemctl list-timers cvescope-sync.timer
sudo systemctl enable --now cvescope-serve.service
systemctl status cvescope-serve.service cvescope-sync.timer cvescope-sync.service --no-pager
```

Verifikasi fungsional:

```bash
curl -sI http://127.0.0.1:8096 | head -n 1
tail -n 20 ~/.local/share/cvescope/sync.log
journalctl -u cvescope-sync.service -n 50 --no-pager
```

## 6. Catatan Operasional

- Kegagalan collector `osqueryi`: Jika masih ada blok `[[inventory]] type = "osquery"` di konfigurasi, collector akan gagal dan halaman menampilkan peringatan. Hapus blok tersebut jika `osqueryi` tidak terpasang.
- Versi container `?`: Tag bergerak seperti `stable`, `alpine`, atau `latest` tanpa label `org.opencontainers.image.version` tidak dapat dipetakan ke versi spesifik, sehingga container terdaftar tetapi tidak dicocokkan. Untuk layanan yang dipantau ketat (misalnya Nextcloud), gunakan tag versi eksplisit atau tambahkan blok `static` sebagai pelengkap.
- False positive versi paket Debian: Paket seperti `samba 2.6.0+samba4.22.11` dapat diparsing sebagai versi 2.6.0 dan memicu CVE lama. Gunakan `cvescope ack <CVE> -m "<alasan>"` untuk menandai temuan yang sudah diverifikasi.
- Kepatuhan terhadap batas laju dan privasi: `nvd.enabled` dan `ubuntu_lookup` dibiarkan nonaktif secara default karena keduanya mengirim ID CVE yang diminati ke pihak eksternal (NIST dan ubuntu.com).