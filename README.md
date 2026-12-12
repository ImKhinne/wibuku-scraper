# Wibuku Scraper

<div align="center">
  <img src="./assets/logo.svg" alt="Wibuku" width="140" height="140" />
</div>

Client Node.js untuk backend aplikasi anime Wibuku. Mengambil data langsung dari API internal tanpa scraping HTML yang berat.

## Arsitektur: API APK vs Scraping
Scraping HTML (jsoup) lambat, boros memori, dan gampang rontok tiap layout berubah. Wibuku Scraper membedah struktur `classes2.dex` dari `base.apk` untuk meniru cara kerja *Retrofit* (transport) dan *Gson* (parser) aplikasi aslinya.

**Alur Request:**
`Bot/Script` -> `Layer TLS & Header Spoofing` -> `Internal API Backend` -> `JSON Bersih`

## Instalasi
```bash
git clone https://github.com/ImKhinne/wibuku-scraper.git
cd wibuku-scraper
npm install
```

## Konfigurasi
Gunakan variabel lingkungan berikut:

| Variabel | Keterangan |
| :--- | :--- |
| `WIBUKU_BASE_URL` | Base API (default: https://wibuku.app) |
| `CF_CLEARANCE` | Cookie cf_clearance (bypass tantangan) |
| `PROXY_URL` | Proxy HTTP/SOCKS5 (misal: http://user:pass@host:port) |
| `USER_AGENT` | Custom User-Agent |

## Troubleshooting
API aplikasi Wibuku berada di balik Cloudflare. Jika kena `403` atau tantangan *"Just a moment..."*:
1. **IP Datacenter**: Cloudflare sering memblokir IP VPS/Panel. Gunakan jaringan lokal HP (Termux) atau proxy residential.
2. **Cookie cf_clearance**: Cookie ini terikat dengan IP + User-Agent. Ambil dari browser HP yang sama dengan yang dipakai bot.
3. **TLS Fingerprint**: Client ini sudah memakai `got-scraping` (mobile profile). Jangan gunakan `axios`/`fetch` polos.

## Lisensi
MIT
