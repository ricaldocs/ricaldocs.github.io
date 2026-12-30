---
title: HTTP di Clearnet vs Onion Service, Perbedaan Jaminan Keamanan Secara Teknis
description: Ulasan teknis perbedaan keamanan HTTP di Clearnet dan Onion Service, mulai dari enkripsi Tor, autentikasi alamat .onion, hingga alasan HTTPS tidak wajib di jaringan Tor.
categories: [The Onion Router, Dark Web]
tags: [onion, tor, privacy]
author: rical
mermaid: true
last_modified_at: 2026-10-24
---

```mermaid
flowchart LR
    subgraph OS["Onion Service"]
        direction LR
        CT["Client Tor"]
        TC["Tor Circuit<br/>(enkripsi berlapis)"]
        OSvc["Onion Service"]

        CT -- "HTTP (payload)" --> TC
        TC -- "HTTP (payload)" --> OSvc
        TC -. "Enkripsi + auth<br/>disediakan Tor" .-> OSvc
    end

    subgraph CN["Clearnet"]
        direction LR
        C["Client"]
        R["Router/ISP"]
        S["Server"]

        C -- "HTTP (plaintext)" --> R
        R -- "HTTP (plaintext)" --> S
        C -. "HTTPS = enkripsi + auth" .-> S
    end

    style OS fill:none,stroke:currentColor
    style CN fill:none,stroke:currentColor
```

Dalam arsitektur jaringan modern, "HTTP" hanyalah protokol lapisan aplikasi, tingkat keamanannya sepenuhnya bergantung pada protokol transportasi di bawahnya. Di Clearnet, HTTP telanjang berarti teks polos, tanpa enkripsi dan tanpa autentikasi, namun di Onion Service, meskipun skema yang sama digunakan, lapisan bawahnya telah disediakan oleh jaringan Tor dengan enkripsi end-to-end dan autentikasi mandiri berbasis kriptografi kunci publik. Perbedaan ini berasal dari fakta bahwa Onion Service memigrasikan jaminan keamanan dari lapisan aplikasi (HTTPS/TLS) ke lapisan jaringan (Tor), sehingga HTTP "tidak perlu" dan "tidak seharusnya" untuk menambahkan HTTPS secara paksa dalam sebagian besar skenario.

### 1. Keamanan HTTP di Clearnet

Di Clearnet (jaringan internet publik biasa), ketika mengakses `http://example.com`, lalu lintas data ditransmisikan dalam teks polos melalui rantai routing yang tidak terpercaya. Ini berarti:

- Setiap node di jalur (router Wi-Fi, ISP, node transit) dapat menyadap dan membaca konten sepenuhnya.
- Pihak tengah dapat menyisipkan atau memodifikasi konten halaman tanpa sepengetahuan pengguna.
- Pengguna tidak dapat memverifikasi apakah server yang terhubung adalah tujuan yang sebenarnya, rentan terhadap spoofing DNS atau serangan pembajakan.

Dalam skenario ini, HTTPS adalah satu-satunya sarana untuk menambal celah-celah ini. HTTPS menambahkan lapisan TLS antara HTTP dan TCP, menyediakan enkripsi, verifikasi integritas, dan (melalui rantai sertifikat CA) autentikasi server. Oleh karena itu, "HTTP di Clearnet tidak aman" adalah proposisi yang benar, karena lapisan bawahnya (TCP/IP) tidak memiliki kemampuan keamanan apa pun.

### 2. Titik Fondasi Onion Service

Keamanan Onion Service tidak berasal dari protokol lapisan aplikasi, melainkan dibangun ke dalam mekanisme pengalamatan dan routing.

```mermaid
flowchart LR
    subgraph Addr["Alamat .onion = Kunci Publik Ed25519"]
        direction TB
        A1["Alamat .onion<br/>(56 karakter)"]
        A2["Kunci Publik<br/>Ed25519"]
        A1 -- "encoding" --> A2
    end

    subgraph Rendezvous["Verifikasi Kriptografis (Rendezvous)"]
        direction TB
        CT["Client Tor"]
        RP["Rendezvous Point"]
        OSvc["Onion Service"]

        CT -- "1. Inisiasi koneksi" --> RP
        RP -- "2. Verifikasi:<br/>Apakah server memegang<br/>private key yang cocok?" --> OSvc
        OSvc -- "3. Bukti kepemilikan<br/>private key" --> RP
        RP -- "4. Koneksi terbentuk" --> CT
    end

    subgraph E2E["Enkripsi End-to-End"]
        direction TB
        Cl["Client"]
        R1["Relay 1"]
        R2["Relay 2"]
        OS2["Onion Service"]

        Cl <-- "Enkripsi berlapis<br/>(relay hanya forwarding)" --> R1
        R1 <-- "Tidak bisa dekripsi" --> R2
        R2 <-- "Tidak bisa dekripsi" --> OS2
    end

    Addr --> Rendezvous
    Rendezvous --> E2E

    style Addr fill:none,stroke:currentColor
    style Rendezvous fill:none,stroke:currentColor
    style E2E fill:none,stroke:currentColor
```

Alamat.onion adalah kunci publik. Alamat Onion versi 3 (56 karakter) bukanlah nama domain yang diberikan oleh otoritas pusat mana pun, melainkan representasi encoding dari kunci publik Ed25519. Ketika klien Tor menginisiasi koneksi, protokol Rendezvous memverifikasi secara kriptografis apakah pihak server memegang kunci privat yang sesuai dengan alamat tersebut. Ini berarti alamat itu sendiri adalah bukti identitas. Jika memasukkan alamat yang benar, koneksi yang dibangun secara matematis terjamin hanya dapat mencapai pemegang kunci privat tersebut, tidak ada "pihak tengah" yang dapat menyamar.

Tor circuit menyediakan enkripsi end-to-end. Lalu lintas dari klien ke Onion Service sepenuhnya ditransmisikan di dalam jaringan Tor, tidak keluar melalui exit node. Data dienkripsi berlapis-lapis antara klien dan layanan, dan node relay perantara hanya bertanggung jawab untuk forwarding, tidak dapat mendekripsi konten. Tor Project secara eksplisit menyatakan bahwa Onion Service sudah menyediakan enkripsi dan autentikasi end-to-end, bahkan jika lapisan aplikasi menggunakan HTTP biasa, tidak rentan terhadap man-in-the-middle atau penyadapan.

Dalam koneksi Onion, "HTTP" hanyalah payload yang dibawa di dalam saluran terenkripsi. Sama seperti menjalankan HTTP melalui SSH tunnel atau VPN, keamanan disediakan oleh protokol transportasi (Tor), bukan oleh HTTP itu sendiri.

### 3. Mengapa Onion Service "Tidak Perlu" HTTPS

Jika Tor sudah menyediakan enkripsi dan autentikasi, menambahkan TLS/HTTPS di atasnya secara teori adalah redundansi fungsi. Namun alasan untuk tidak melakukannya lebih dari sekadar "mubazir":

Pertama, memperoleh sertifikat HTTPS yang dipercaya publik untuk alamat .onion memiliki hambatan struktural. Sertifikat CA tradisional bergantung pada sistem DNS dan validasi HTTP/DNS, sedangkan ruang alamat .onion tidak berada dalam sistem DNS. Meskipun ada proposal seperti SOOC (Same Origin Onion Certificates) atau Onion-only CA yang mencoba menyelesaikan masalah ini, hingga saat ini adopsi yang meluas masih menghadapi kesulitan. Jika operator memaksa menggunakan sertifikat yang ditandatangani sendiri, browser akan memunculkan peringatan, merusak pengalaman.

Kedua, penandatanganan sertifikat dapat membocorkan privasi. Jika alamat .onion dimasukkan ke dalam Certificate Transparency Log (CT Log), maka alamat tersembunyi yang seharusnya hanya diketahui oleh pihak-pihak yang berkepentingan akan menjadi publik. Bertentangan dengan tujuan privasi Onion Service.

Ketiga, browser telah menyesuaikan perilakunya. Tor Browser memperlakukan koneksi HTTP ke alamat .onion sebagai "aman secara default", tidak menampilkan peringatan "tidak aman", dan ikon onion di bilah alamat juga akan menunjukkan status aman untuk HTTP. Ini bukan kelalaian, melainkan pengakuan atas fakta bahwa keamanan disediakan oleh Tor.

```mermaid
flowchart TD
    subgraph S1["① REDUNDANSI FUNGSI"]
        direction TB
        A1["Tor: enkripsi +<br/>auth + integritas"]
        A2["HTTPS: enkripsi +<br/>auth + integritas"]
        A3["→ Sama persis =<br/>MUBAZIR"]
        A1 --> A3
        A2 --> A3
    end

    subgraph S2["② HAMBATAN STRUKTURAL"]
        direction TB
        B1["CA tradisional<br/>bergantung DNS"]
        B2[".onion TIDAK<br/>di sistem DNS"]
        B3["SOOC / Onion-<br/>only CA<br/>belum adopsi luas"]
        B4["Self-signed →<br/>PERINGATAN<br/>browser"]
        B1 --> B4
        B2 --> B4
        B3 --> B4
    end

    subgraph S3["③ KEBOCORAN PRIVASI"]
        direction TB
        C1[".onion di CT Log"]
        C2["Alamat<br/>tersembunyi<br/>jadi PUBLIK"]
        C3["Bertentangan<br/>dengan<br/>tujuan privasi"]
        C1 --> C2 --> C3
    end

    subgraph S4["④ BROWSER MENYESUAIKAN"]
        direction TB
        D1["Tor Browser:<br/>HTTP .onion =<br/>AMAN default"]
        D2["Tidak ada<br/>peringatan 'tidak<br/>aman'"]
        D3["Ikon onion =<br/>status aman"]
        D4["Pengakuan:<br/>keamanan<br/>disediakan Tor"]
        D1 --> D4
        D2 --> D4
        D3 --> D4
    end

    Target["HTTPS di Onion<br/>Service<br/>TIDAK PERLU<br/>(bahkan<br/>kontraproduktif)"]

    S1 --> Target
    S2 --> Target
    S3 --> Target
    S4 --> Target

    style S1 fill:none,stroke:currentColor
    style S2 fill:none,stroke:currentColor
    style S3 fill:none,stroke:currentColor
    style S4 fill:none,stroke:currentColor
```

### 4. Pengecualian dan Skenario Khusus

Perlu ditekankan bahwa keamanan Onion Service memiliki batas cakupan, dari Tor Browser hingga proses Tor di sisi server. Jika arsitektur deployment Onion Service adalah "onion tunnel" (yaitu proses Tor berada di host A, sementara server web sebenarnya berada di host B, dan koneksi antara A dan B tidak terenkripsi), maka keamanan dari titik B ke server web akan rusak. Tor Project pernah mengirim email peringatan yang secara eksplisit menyebutkan masalah ini, Tor Browser membuat asumsi keamanan berdasarkan premis bahwa koneksi internal Onion Service aman jika proses Tor dan server web tidak berada di mesin yang sama atau koneksinya tidak terenkripsi, maka asumsi tersebut tidak berlaku.

```mermaid
flowchart LR
    subgraph CDN["CDN/Reverse Proxy (Rentan!)"]
        direction LR
        C1["Client"]
        P1["CDN/Proxy<br/>(third-party)"]
        O1["Origin Server"]

        C1 -- "Tor (aman)" --> P1
        P1 -- "Koneksi TIDAK aman<br/>(proxy ke origin)" --> O1
        P1 -. "RISIKO: Jalur proxy ke origin<br/>tidak terenkripsi" .-> O1
    end

    subgraph Tunnel["Onion Tunnel (Rentan!)"]
        direction LR
        HA["Host A<br/>(Tor Process)"]
        HB["Host B<br/>(Web Server)"]

        HA -- "Koneksi TIDAK terenkripsi<br/>(jaringan internal)" --> HB
        HA -. "RISIKO: Titik B ke server<br/>tidak terenkripsi" .-> HB
    end

    subgraph Safe["Deployment Aman (Normal)"]
        direction LR
        HA2["Host A<br/>(Tor Process +<br/>Web Server)"]
        WS["Web Server"]

        HA2 -- "Koneksi internal<br/>(loopback/terenkripsi)" --> WS
        HA2 -. "Aman: Tor + Web Server<br/>di mesin yang sama" .-> WS
    end

    Warn["Peringatan:<br/>Asumsi keamanan<br/>Tor Browser<br/>TIDAK berlaku"]
    SafeOut["Kesimpulan:<br/>Keamanan end-to-<br/>end terjaga"]

    CDN -- "✗ Rentan" --> Warn
    Tunnel -- "✗ Rentan" --> Warn
    Safe -- "✓ Aman" --> SafeOut

    style CDN fill:none,stroke:currentColor
    style Tunnel fill:none,stroke:currentColor
    style Safe fill:none,stroke:currentColor
```

Selain itu, jika Onion Service menggunakan CDN atau reverse proxy pihak ketiga sebagai frontend, dan jalur dari proxy ke server asal tidak aman, maka keamanan end-to-end juga akan terputus. Ini adalah jebakan implementasi, bukan cacat desain protokol.

### 5. Perbandingan Ringkas

| Dimensi | HTTP di Clearnet | HTTP di Onion Service |
|---------|------------------|----------------------|
| Kerahasiaan transmisi | Tidak ada (teks polos) | Ada (enkripsi Tor end-to-end) |
| Integritas | Tidak ada | Ada (jaminan Tor) |
| Autentikasi server | Tidak ada | Ada (verifikasi kriptografis alamat .onion) |
| Apakah HTTPS diperlukan | Harus | Tidak perlu (kecuali ada kebutuhan kompatibilitas khusus) |
| Vektor serangan utama | Penyadapan MITM, spoofing DNS | Keamanan internal deployment (onion tunnel), keamanan endpoint |

### Kesimpulan

Perbedaan keamanan antara HTTP di Clearnet dan HTTP di Onion Service, pada intinya adalah perbedaan arsitektur tentang siapa yang menyediakan jaminan keamanan. Clearnet menyerahkan keamanan ke lapisan aplikasi (HTTPS), sehingga HTTP telanjang berarti tanpa pertahanan. Onion Service memigrasikan keamanan ke lapisan jaringan (Tor), sehingga lapisan aplikasi dapat beroperasi dengan ringan. Memahami hal ini, ketika menghadapi alamat `.onion` yang diawali dengan `http://`, tidak akan salah menganggapnya sebagai "tidak aman", juga tidak akan secara membabi buta percaya bahwa "Onion pasti aman" tanpa memeriksa keamanan koneksi internal deployment.