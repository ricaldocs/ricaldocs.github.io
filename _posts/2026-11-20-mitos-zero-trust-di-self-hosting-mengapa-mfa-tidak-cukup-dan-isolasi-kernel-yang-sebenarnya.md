---
title: "Mitos Zero Trust di Self-Hosting: Mengapa MFA Tidak Cukup dan Isolasi Kernel yang Sebenarnya"
description: Mengapa MFA saja tidak cukup untuk Zero Trust? Pelajari isolasi kernel, rootless Podman, dan binding localhost untuk membatasi blast radius di infrastruktur self-hosted.
categories: [Cybersecurity, Threat Model]
tags: [privacy, globaleaks]
author: rical
last_modified_at: 2026-11-30
pin: true
mermaid: true
---

> Perlu dicatat bahwa Zero Trust adalah ekosistem keamanan yang jauh lebih luas daripada yang dibahas di sini. Artikel ini berfokus pada aspek isolasi teknis dalam konteks self-hosting, bukan merupakan panduan lengkap untuk mengimplementasikan Zero Trust secara menyeluruh di organisasi besar.
{: .prompt-info}

Dalam ekosistem self-hosting, ada kesalahpahaman yang persisten: menempatkan Reverse Proxy (seperti Caddy atau Nginx) yang dilindungi oleh Multi-Factor Authentication (MFA) di depan sebuah layanan dianggap sudah cukup untuk mengklaim arsitektur tersebut sebagai "Zero Trust".

Ini adalah sebuah mitos. MFA hanyalah pengamanan pintu depan (front door). Zero Trust yang sesungguhnya berlandaskan pada satu asumsi arsitektural: pintu depan pada akhirnya akan ditembus, dan sistem harus dirancang untuk membatasi radius kerusakan (blast radius) ketika hal itu terjadi.

Artikel ini menguraikan mengapa MFA saja gagal melindungi infrastruktur modern, dan bagaimana menerapkan isolasi nyata di level kernel Linux dan runtime kontainer, berdasarkan arsitektur yang dioperasikan sehari-hari di Privoss.

## 1. Mengapa MFA Tidak Cukup?

MFA memvalidasi siapa yang masuk, tetapi tidak memvalidasi apa yang dilakukan kode aplikasi di dalam sistem setelah otentikasi berhasil.

Pertimbangkan skenario berikut: sebuah aplikasi web di dalam kontainer memiliki kerentanan Remote Code Execution (RCE) atau Server-Side Request Forgery (SSRF). Penyerang tidak perlu melewati MFA sama sekali. Mereka memanfaatkan celah pada aplikasi untuk mengeksekusi perintah langsung di dalam lingkungan kontainer.

```mermaid
flowchart TD
    Attacker(("Penyerang"))

    subgraph FlatNet["Flat Network (0.0.0.0) - Lateral Movement"]
        direction TB
        WebApp["Web App<br/>Container<br/>(Vulnerable)"]
        DB[("DB Container<br/>(Port Terbuka)")]
        Admin["Admin Port<br/>(Tanpa Proteksi)"]
        Host["Host OS<br/>(Mesin Utama)"]
    end

    subgraph GreenSide[" "]
        direction TB
        RP["Reverse Proxy +<br/>MFA"]
        MFA["MFA Terlewati<br/>Sepenuhnya"]
    end

    Attacker -- "Eksploitasi RCE / SSRF" --> WebApp
    Attacker -. "Mencoba Jalur Normal" .-> RP
    Attacker -. "Diblokir" .-> RP

    WebApp -- "1. Scan & Akses" --> DB
    WebApp -- "2. Akses" --> Admin
    WebApp -- "3. Container Breakout" --> Host

    Admin -. "Kendali Diambil Alih" .-> Attacker
    DB -. "Data Dicuri" .-> Attacker
    Host -. "Akses Root Penuh" .-> Attacker

    WebApp -.-> MFA

    style FlatNet fill:none,stroke:currentColor
    style GreenSide fill:none,stroke:none
```

Pada arsitektur jaringan tradisional yang datar (flat network), begitu penyerang berhasil masuk ke satu kontainer, mereka bebas melakukan lateral movement (pergerakan lateral):
- Memindai jaringan internal untuk menemukan database kontainer lain.
- Mengakses port administrasi yang tidak diproteksi.
- Mencoba container breakout untuk mendapatkan akses ke mesin host utama.

Pada titik ini, MFA menjadi sepenuhnya tidak relevan. Autentikasi yang kuat di pintu depan tidak berguna jika penyerang masuk melalui jendela yang terbuka.

## 2. Tiga Pilar Isolasi Nyata

Untuk mencapai Zero Trust yang sebenarnya, hak istimewa (privilege) dan pergerakan (movement) harus dibatasi secara default. Berikut adalah tiga pilar implementasinya, beserta alasan teknis di balik masing-masing keputusan.

### A. Eksekusi Rootless (Tanpa Hak Root)

```mermaid
flowchart TD
    subgraph Trad["Tradisional (Berjalan sebagai Root)"]
        direction TB
        H1["Host OS<br/>UID 1000"]
        C1["Kontainer<br/>UID 0 (Root)"]

        H1 -- "Container Breakout" --> C1
        C1 -. "Akses Penuh" .-> H1
    end

    subgraph Rootless["Rootless (User Namespace)"]
        direction TB
        C2["Kontainer<br/>UID 0 (Root)"]
        H2["Host OS<br/>UID 1000"]
        Note["Jika breakout<br/>terjadi,<br/>penyerang<br/>hanya mendapat"]

        C2 -- "Dipetakan ke" --> H2
        C2 -.-> Note
    end

    style Trad fill:none,stroke:currentColor
    style Rootless fill:none,stroke:currentColor
```

- **Bagaimana:** Menjalankan kontainer menggunakan mesin tanpa daemon (seperti Podman) di bawah pengguna non-root (unprivileged user), bukan sebagai root atau dengan sudo.
- **Mengapa:** Dalam konfigurasi kontainer tradisional, proses di dalam sering berjalan sebagai root. Jika terjadi container breakout (misalnya melalui eksploitasi kernel), penyerang mendapatkan akses root penuh ke mesin host. Dengan rootless, user namespace di Linux memetakan UID 0 (root) di dalam kontainer menjadi UID pengguna biasa (misalnya 1000) di host. Kegagalan isolasi hanya akan memberikan hak akses yang sangat terbatas, bukan kendali penuh atas server.

### B. Binding Jaringan Ketat (127.0.0.1)

```mermaid
flowchart LR
    Internet(("Internet"))

    subgraph HostServer["Host Server"]
        direction LR
        RP["Reverse Proxy<br/>Caddy/Nginx"]
        AttackerBox["Penyerang /<br/>Kontainer Lain"]

        subgraph Bind["Binding: 127.0.0.1"]
            direction LR
            App["App Backend<br/>Port 9000"]
            DB[("Database<br/>Port 5432")]
        end
    end

    Internet -- "Trafik Masuk" --> RP
    RP -- "Proxy ke 127.0.0.1:9000" --> App
    App -- "Akses 127.0.0.1:5432" --> DB

    AttackerBox -. "Akses Langsung Ditolak" .-> App
    AttackerBox -. "Akses Langsung Ditolak" .-> DB

    style HostServer fill:none,stroke:currentColor
    style Bind fill:none,stroke:currentColor
```

- **Bagaimana:** Mengonfigurasi semua layanan internal (database, cache, aplikasi backend) untuk hanya mendengarkan (listen) pada antarmuka 127.0.0.1 (localhost), bukan 0.0.0.0 (semua antarmuka). Hanya Reverse Proxy yang diizinkan menangani trafik dari luar.
- **Mengapa:** Ini menghilangkan attack surface jaringan secara drastis. Meskipun penyerang berhasil mengeksploitasi satu kontainer, mereka tidak dapat secara langsung mengakses port database atau layanan administrasi dari jaringan eksternal, atau bahkan dari kontainer tetangga yang tidak berada dalam jaringan yang sama.

### C. Pembatasan Sumber Daya dan Capabilities

```mermaid
flowchart TD
    subgraph Kontainer["Kontainer (Isolasi Ketat)"]
        direction TB
        App["Aplikasi Berjalan"]

        subgraph Pilar["Pilar Pertahanan"]
            direction LR
            Cgroup["Cgroups<br/>(Batas RAM &<br/>CPU)"]
            DropCap["Drop Capabilities<br/>(CAP_NET_RAW,<br/>CAP_SYS_ADMIN)"]
            ROFS["Read-Only Root<br/>FS<br/>(Hanya tmpfs<br/>yang bisa write)"]
        end

        App --> Cgroup
        App --> DropCap
        App --> ROFS
    end

    subgraph Serangan["Skenario Serangan"]
        direction LR
        DoS["Serangan DoS /<br/>Kehabisan RAM"]
        Sniff["Packet Sniffing /<br/>tcpdump"]
        Mod["Modifikasi Biner<br/>Sistem"]
    end

    Safe["Host OS &<br/>Kontainer Tetap<br/>Aman"]

    Cgroup -. "Blokir" .-> DoS
    DropCap -. "Blokir" .-> Sniff
    ROFS -. "Blokir" .-> Mod

    Kontainer == "Dampak Dibatasi" ==> Safe

    style Kontainer fill:none,stroke:currentColor
    style Pilar fill:none,stroke:currentColor
    style Serangan fill:none,stroke:currentColor
```

- **Bagaimana:** 
  1. Menetapkan batas memori dan CPU via cgroups.
  2. Menjatuhkan (drop) Linux capabilities yang tidak diperlukan, seperti `CAP_NET_RAW` (mencegah packet sniffing) dan `CAP_SYS_ADMIN` (mencegah mounting filesystem).
  3. Mengaktifkan Read-Only Root Filesystem untuk kontainer yang tidak memerlukan penulisan data secara lokal, dengan pengecualian direktori spesifik via tmpfs.
- **Mengapa:** Ini membatasi dampak jika kode berbahaya berhasil dieksekusi. Penyerang tidak dapat melakukan serangan Denial of Service (DoS) dengan menghabiskan seluruh RAM host, tidak dapat memasang sniffer pada antarmuka jaringan, dan tidak dapat memodifikasi biner sistem di dalam kontainer.

## 3. Visualisasi Arsitektur

Diagram berikut membandingkan arsitektur "Zero Trust Palsu" (hanya mengandalkan MFA) dengan "Zero Trust Nyata" (berbasis isolasi kernel dan jaringan).

```mermaid
flowchart TD
    subgraph ZT["Realita: Zero Trust Architecture"]
        direction TB
        U1(("User"))
        RP1["Reverse Proxy +<br/>MFA"]
        Pod[("Isolated Podman<br/>Network")]
        App1["App Container<br/>(Rootless)"]
        DB1[("DB Container")]
        Host1["Host OS:<br/>Unprivileged"]

        U1 -- "1. Auth" --> RP1
        RP1 -- "2. Proxy ke Localhost" --> Pod
        Pod -- "Hanya 127.0.0.1" --> App1
        Pod -- "Hanya 127.0.0.1" --> DB1
        App1 -. "3. Ditolak: Drop Capabilities &<br/>groups" .-> Host1
    end

    subgraph PS["Mitos: Perimeter Security (Hanya MFA)"]
        direction TB
        U2(("User"))
        RP2["Reverse Proxy +<br/>MFA"]
        Flat[("Flat Network<br/>0.0.0.0")]
        App2["App Container<br/>(Root)"]
        DB2[("DB Container")]
        Host2["Host OS: Root<br/>Access"]

        U2 -- "1. Auth" --> RP2
        RP2 -- "2. Akses Diberikan" --> Flat
        Flat --> App2
        Flat --> DB2
        App2 -. "3. Lateral Movement &<br/>Breakout" .-> Host2
    end

    style ZT fill:none,stroke:currentColor
    style PS fill:none,stroke:currentColor
```

## 4. Implementasi Praktis: Konfigurasi Nyata

Teori tanpa implementasi hanyalah opini. Berikut adalah contoh konfigurasi nyata dari Privoss (Authentik dan Vaultwarden) yang menerapkan ketiga pilar di atas. Perhatikan bagaimana setiap layanan di-bind ke 127.0.0.1, menggunakan isolasi ketat, dan memiliki batasan sumber daya.

```yaml
# Contoh: Authentik Server (Identity Provider)
services:
  server:
    image: ghcr.io/goauthentik/server:latest
    container_name: authentik_server
    ports:
      # 1. BINDING JARINGAN KETAT: Hanya localhost yang bisa mengakses.
      # Reverse Proxy (Caddy) akan meneruskan trafik ke port ini.
      - "127.0.0.1:9500:9000"
      - "127.0.0.1:9443:9443"
    
    # 2. PEMBATASAN SUMBER DAYA: Mencegah DoS melalui resource exhaustion.
    mem_limit: 1g
    mem_reservation: 256m
    cpus: 1.0
    pids_limit: 500
    oom_score_adj: 0 # Prioritas OOM killer normal
    
    # 3. ISOLASI KERNEL & FILESYSTEM
    security_opt:
      - no-new-privileges=true # Mencegah eskalasi hak akses via setuid binaries
    cap_drop:
      - ALL # Jatuhkan SEMUA capabilities Linux secara default
    cap_add:
      - NET_BIND_SERVICE # Izinkan binding ke port < 1024 (jika diperlukan)
      - CHOWN
      - DAC_OVERRIDE
      - SETGID
      - SETUID
      - FOWNER
    read_only: true # Filesystem root tidak dapat ditulis
    tmpfs:
      # Direktori yang perlu ditulis di-mount sebagai tmpfs dengan flag keamanan ketat
      - /tmp:rw,noexec,nosuid,size=256M
      - /run:rw,noexec,nosuid,size=64M
      - /var/run:rw,noexec,nosuid,size=64M

networks:
  authentik:
    driver: bridge
    internal: true # 4. ISOLASI JARINGAN: Kontainer tidak bisa akses internet outbound
```

Poin Kunci dari Konfigurasi di Atas:
1. `127.0.0.1:PORT:PORT` memastikan layanan tidak terekspos ke jaringan publik, bahkan jika firewall host gagal.
2. `cap_drop: ALL` adalah garis pertahanan terakhir. Bahkan jika penyerang mendapatkan shell di dalam kontainer, mereka tidak dapat menjalankan alat seperti tcpdump (`CAP_NET_RAW`) atau memodifikasi kernel (`CAP_SYS_ADMIN`).
3. `read_only: true` dikombinasikan dengan `tmpfs` yang memiliki flag `noexec,nosuid` mencegah penyerang menulis dan mengeksekusi payload berbahaya di direktori sementara.
4. `internal: true` pada network memastikan kontainer tidak memiliki akses internet outbound, memutus rantai serangan command and control (C2).

## 5. Kesimpulan

Zero Trust bukan tentang membeli produk keamanan tertentu atau sekadar menambahkan lapisan autentikasi. Zero Trust adalah tentang desain arsitektur.

Ketika membangun infrastruktur self-hosted, pertanyaannya bukan "Bagaimana cara mencegah orang masuk?", melainkan "Jika seseorang atau sesuatu berhasil masuk, seberapa sedikit kerusakan yang bisa ditimbulkan?"

Dengan memaksakan batasan sumber daya, menjalankan layanan tanpa hak root, dan mengisolasi jaringan secara ketat ke localhost, sistem tidak lagi sekadar diharapkan aman. Sistem dibuktikan tangguh, bahkan saat berada di bawah tekanan.

> "Privacy and security are the architecture, not just a policy."