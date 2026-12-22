---
title: Cara Melindungi Endpoint Login dengan Cloudflare WAF per Hostname
description: Cara membatasi WAF Cloudflare pada hostname autentikasi tertentu, dari DNS proxied hingga custom rule, rate limiting, dan Skip rule untuk Uptime Kuma.
categories: [Cybersecurity]
tags: [cloudflare]
author: rical
last_modified_at: 2026-12-09
---

## Prasyarat dan batasan

WAF Cloudflare hanya memfilter trafik HTTP/HTTPS yang melewati proxy Cloudflare. Jika origin masih dapat diakses langsung dari internet, permintaan ke origin tersebut tidak melewati WAF dan seluruh konfigurasi di bawah ini tidak berlaku untuk jalur akses itu. Karena itu, pastikan origin tidak terekspos langsung, atau sadari bahwa perlindungan ini hanya berlaku pada jalur yang melalui proxy.

Ketersediaan ruleset dan tindakan tertentu bergantung pada paket Cloudflare. Custom rules tersedia pada semua paket, tetapi jumlah rule dan beberapa tindakan berbeda menurut paket.

## 1. Pastikan hostname melewati Cloudflare

Langkah:
1. Buka dashboard Cloudflare dan pilih zona `your-domain.com`.
2. Masuk ke DNS → Records.
3. Cari record `your-domain.com` dan pastikan status proxy-nya Proxied (awan oranye).
4. Jangan mengubah target record jika belum yakin ke mana hostname harus diarahkan.
   ![alt text](<../assets/img/posts/2026-12-09-cara-melindungi-endpoint-login-dengan-cloudflare-waf/Screenshot From 2026-12-09 20-17-42.webp>)

Mengapa? Status DNS-only berarti request tidak melewati WAF sama sekali. Tanpa proxy aktif, tidak ada lapisan yang dapat mengevaluasi aturan keamanan. Mengubah target record tanpa pemahaman arah origin berisiko memutus layanan.

## 2. Aktifkan Managed Rules

Langkah:
1. Buka Security → Security rules. Nama menu dapat sedikit berbeda antarversi dashboard.
2. Cari tab Managed rules.
3. Deploy ruleset yang tersedia pada paket Anda. Paket Free menyediakan Free Managed Ruleset; paket berbayar memiliki opsi tambahan.
4. Mulai dengan konfigurasi bawaan, lalu pantau event sebelum membuat pengecualian.

Mengapa? Managed rules memberi perlindungan umum terhadap pola serangan yang dikenal tanpa perlu menulis aturan sendiri. Memulai dengan bawaan dan memantau event mengurangi risiko pengecualian yang terlalu luas. Perlu dicatat: managed rules tidak menggantikan perlindungan di sisi aplikasi. Alur login tetap memerlukan kontrol aplikasi sendiri.

## 3. Buat custom rule khusus hostname login

Langkah:
1. Buka Security rules → Create rule → Custom rules.
   ![alt text](<../assets/img/posts/2026-12-09-cara-melindungi-endpoint-login-dengan-cloudflare-waf/Screenshot From 2026-12-09 20-19-55.webp>)

2. Beri nama, misalnya `Login hostname - baseline`.
3. Pada filter, pilih `Hostname` → `equals` → masukkan `your-domain.com`.
   ![alt text](<../assets/img/posts/2026-12-09-cara-melindungi-endpoint-login-dengan-cloudflare-waf/Screenshot From 2026-12-09 20-23-49.webp>)

4. Jika editor memungkinkan ekspresi, gunakan kondisi:
   ```text
   http.host eq "your-domain.com"
   ```

5. Pilih tindakan. Untuk aturan yang baru diuji, Managed Challenge umumnya lebih aman daripada langsung Block.
   ![alt text](<../assets/img/posts/2026-12-09-cara-melindungi-endpoint-login-dengan-cloudflare-waf/Screenshot From 2026-12-09 20-25-35.webp>)

6. Deploy aturan melalui tombol Deploy di dashboard.
   ![alt text](<../assets/img/posts/2026-12-09-cara-melindungi-endpoint-login-dengan-cloudflare-waf/Screenshot From 2026-12-09 20-25-48.webp>)

Mengapa? Kondisi `http.host eq` membatasi cakupan aturan secara tepat pada satu hostname, sehingga subdomain lain tidak terpengaruh. Managed Challenge memberi kesempatan verifikasi bagi klien sah sekaligus menyaring trafik otomatis, sehingga false positive tidak langsung memblokir akses. Tindakan Block sebaiknya diterapkan setelah pola trafik valid dipahami.

## 4. Periksa hasil

Langkah:
1. Akses alur login normal dari browser dan dari aplikasi/API yang sah.
2. Buka Security → Analytics → Events dan periksa apakah request login yang valid terkena challenge atau diblokir.
   ![alt text](<../assets/img/posts/2026-12-09-cara-melindungi-endpoint-login-dengan-cloudflare-waf/Screenshot From 2026-12-09 20-28-23.webp>)

3. Jika terjadi false positive, sesuaikan kondisi secara sempit.
4. Setelah yakin, ubah tindakan ke Block hanya untuk pola yang memang ingin ditolak.

Mengapa? Verifikasi pasca-deploy memastikan aturan tidak mengganggu klien sah. Pengecualian yang luas untuk seluruh hostname tanpa memahami dampaknya dapat membuka celah yang justru melemahkan perlindungan. Perubahan tindakan dilakukan bertahap agar dampaknya terukur.

## 5. Pertimbangkan rate limiting untuk endpoint autentikasi

Langkah:
1. Buat Rate limiting rule untuk hostname dan jalur login yang benar-benar digunakan aplikasi.
2. Tentukan ambang berdasarkan pola trafik normal dan kebutuhan pengguna.

Mengapa? Endpoint autentikasi menjadi target umum percobaan berulang. Rate limiting membatasi laju request per sumber, sehingga mengurangi efektivitas brute force. Namun, jangan menebak path login atau ambangnya: salah konfigurasi dapat mengunci pengguna sah atau tidak efektif sama sekali. Tetapkan ambang dari data trafik nyata.

## 6. Pengecualian terarah untuk Uptime Kuma (Skip rule)

Jika pemantauan uptime (misalnya Uptime Kuma) ikut terkena challenge atau blokir, jangan membuat allowlist global. Buat Skip rule yang hanya cocok dengan IP sumber dan hostname yang ditentukan. Pendekatan ini menjaga cakupan pengecualian tetap sempit.

Pastikan IP sumber yang dipakai Kuma lebih dulu. Jika Kuma berjalan di container, cek dari dalam container agar hasilnya mencerminkan jalur keluar container:

```bash
podman exec -it NAMA_CONTAINER_KUMA sh -c 'curl -4 https://ipv4.icanhazip.com'
```
{: .prompt-tip}

Langkah:

1. Pastikan IP sumbernya. Di zone `your-domain.com`, buka Security → Analytics → Events. Cari request Kuma yang diblokir dan pastikan IP sumbernya memang `ip-public-kuma`. Gunakan IP yang terlihat di event jika berbeda.
2. Siapkan nama subdomain dan path. Catat hostname yang benar-benar dipantau Kuma, misalnya `your-domain.com`, `subdomain1.your-domain.com`, `subdomain2.your-domain.com`, dan `subdomain3.your-domain.com`. Jika memungkinkan, catat juga path health-check khusus pada tiap hostname.
3. Buat custom rule. Pilih zone `your-domain.com` → Security rules → Create rule → Custom rules. Beri nama, misalnya `Uptime Kuma - monitored hosts`. Cloudflare menyediakan tindakan Skip pada Custom Rules untuk request tepercaya yang keliru terkena fitur keamanan.
4. Masukkan ekspresi. Pilih Edit expression, lalu gunakan ini dengan hostname Anda:

   ```text
   (ip.src eq ip-public-kuma and
    (http.host eq "your-domain.com" or
     http.host eq "subdomain1.your-domain.com" or
     http.host eq "subdomain2.your-domain.com" or
     http.host eq "subdomain3.your-domain.com"))
   ```

   Bila tiap monitor hanya perlu mengakses health-check tertentu, batasi ekspresi dengan path juga. Contoh (ganti path sesuai konfigurasi Kuma):

   ```text
   (ip.src eq ip-public-kuma and
    ((http.host eq "your-domain.com" and http.request.uri.path eq "/health")
     or
     (http.host eq "subdomain1.your-domain.com" and http.request.uri.path eq "/health")
     or
     (http.host eq "subdomain2.your-domain.com" and http.request.uri.path eq "/health")
     or
     (http.host eq "subdomain3.your-domain.com" and http.request.uri.path eq "/health")))
   ```
   {: .prompt-tip}

5. Pilih Skip secara terbatas. Pada Choose action, pilih Skip. Centang hanya fitur yang terbukti memblokir Kuma, misalnya All rate limiting rules atau All managed rules.
   ![alt text](<../assets/img/posts/2026-12-09-cara-melindungi-endpoint-login-dengan-cloudflare-waf/Screenshot From 2026-12-09 21-11-35.webp>)

   > Jangan memilih All remaining custom rules kecuali memang diperlukan, karena itu melewati aturan custom lain yang tersisa. Beberapa fitur, termasuk Bot Fight Mode pada paket Free, tidak bisa dilewati dengan Skip rule.
   {: .prompt-warning}

   Pada bagian Execution order, atur urutannya ke First.
   ![alt text](<../assets/img/posts/2026-12-09-cara-melindungi-endpoint-login-dengan-cloudflare-waf/Screenshot From 2026-12-09 21-12-32.webp>)

6. Deploy dan uji. Pilih Deploy, jalankan ulang monitor Kuma, lalu cek Security → Analytics → Events dan log Kuma. Pastikan request cocok dengan IP, hostname, dan path yang dimaksud. Jika request Kuma masih diblokir, periksa apakah ada fitur yang tidak dapat dilewati Skip (misalnya Bot Fight Mode pada paket Free) atau apakah kondisi IP, hostname, dan path benar-benar cocok dengan request yang tercatat di event.

Mengapa konfigurasi ini disusun demikian? Skip rule yang dikunci pada IP dan hostname mencegah pengecualian melebar ke trafik lain. Pembatasan dengan path mempersempit cakupan lebih jauh sehingga hanya health-check yang dikecualikan. Memilih fitur Skip secara selektif mempertahankan perlindungan lain yang tidak mengganggu Kuma.

Custom rules dievaluasi berurutan, dan aturan yang lebih awal dapat menghentikan evaluasi aturan berikutnya. Dengan menempatkan Skip rule ini di urutan pertama, request dari IP Kuma yang cocok akan langsung melewati fitur yang dikecualikan sebelum aturan lain sempat mengevaluasinya. Skip rule yang dieksekusi belakangan bisa tidak berpengaruh jika aturan lain yang lebih awal sudah memblokir request tersebut.

> Jika IP Kuma berubah, rule tidak lagi cocok. Periksa IP sumber terbaru di Security → Analytics → Events sebelum memperbarui ekspresi.
{: .prompt-tip}

## Ringkasan

Perlindungan ini bertumpu pada tiga hal: hostname harus melewati proxy, aturan harus dibatasi pada `your-domain.com`, dan tindakan harus diuji sebelum diperketat. Jika pemantauan uptime perlu dikecualikan, gunakan Skip rule yang dikunci pada IP sumber dan hostname (serta path bila memungkinkan), bukan allowlist global. WAF memfilter trafik HTTP/HTTPS yang melewati proxy Cloudflare; akses langsung ke origin berada di luar cakupan perlindungan ini.