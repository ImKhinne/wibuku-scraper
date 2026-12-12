<div align="center">
  <img src="./assets/logo.svg" alt="Wibuku" width="140" height="140" />
  <h1>Wibuku Scraper</h1>
</div>

Client Node.js (ESM) untuk mengambil data anime langsung dari API internal aplikasi Android Wibuku tanpa scraping HTML. Seluruh endpoint dan header di dalamnya direkonstruksi dari `classes2.dex` (`Retrofit` + `OkHttp`) dan dibungkus `got-scraping` agar TLS fingerprint menyerupai perangkat mobile Android.

## Arsitektur API APK vs HTML Scraping

Scraping HTML dengan `cheerio` atau `puppeteer` memaksa bot mengunduh seluruh dokumen HTML, CSS, dan JavaScript, lalu mem-parsing DOM yang mudah rusak setiap kali pengembang web mengubah nama class. Pendekatan di repo ini menembak langsung endpoint WordPress REST API (`/wp-json/wibuku/v1/...`) yang dipakai aplikasi resminya, sehingga respons langsung berupa JSON bersih dengan penggunaan RAM minimal di Termux maupun VPS kecil.

```text
Bot / Script
   │
   ▼  (ongoing / search / detail / episode / stream)
wibuku.js + got-scraping
   ├─ TLS & HTTP/2 Fingerprint (mobile Android)
   ├─ Header APK: User-Agent, Accept: application/json, Referer
   └─ Opsional: Cookie cf_clearance & PROXY_URL
   │
   ▼
Cloudflare Edge ──► Internal API (/wp-json/wibuku/v1/*) ──► JSON
```

## Instalasi & Konfigurasi

Pastikan Node.js versi 18 atau lebih baru sudah terpasang.

### Termux (Android) & Linux VPS
```bash
git clone https://github.com/ImKhinne/wibuku-scraper.git
cd wibuku-scraper
npm install
```

### Windows / macOS
```bash
git clone https://github.com/ImKhinne/wibuku-scraper.git
cd wibuku-scraper
npm install
```

### Variabel Lingkungan (`.env`)

| Variabel | Wajib | Default | Keterangan |
| :--- | :--- | :--- | :--- |
| `WIBUKU_BASE_URL` | Tidak | `https://wibuku.app` | Base URL backend API |
| `WIBUKU_NAMESPACE` | Tidak | `wibuku/v1` | Namespace REST API di bawah `/wp-json/` |
| `CF_CLEARANCE` | Opsional | - | Nilai cookie `cf_clearance` jika terkena tantangan Cloudflare |
| `PROXY_URL` | Opsional | - | URL proxy HTTP/HTTPS/SOCKS5 (contoh: `http://user:pass@host:port`) |
| `USER_AGENT` | Opsional | `Wibuku/1.4.9 (Android; OkHttp)` | Override header `User-Agent` |
| `TIMEOUT` | Tidak | `15000` | Batas waktu request dalam milidetik |

## Referensi Method & Contoh Kode ESM

Seluruh fungsi diekspor dari `wibuku.js` dan mengembalikan Promise berisi objek JSON hasil parsing.

### 1. `configure({ baseUrl, namespace, userAgent })`
Mengubah konfigurasi base URL, namespace, atau User-Agent secara dinamis di runtime.

```javascript
import { configure } from './wibuku.js';

configure({
  baseUrl: 'https://wibuku.app',
  namespace: 'wibuku/v1',
  userAgent: 'Wibuku/1.4.9 (Android; OkHttp)'
});
```

### 2. `ongoing(page = 1)`
Mengambil daftar anime terbaru/ongoing per halaman (`/anime/home?page=<page>`).

| Parameter | Tipe | Wajib | Default | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| `page` | Number | Tidak | `1` | Nomor halaman |

```javascript
import { ongoing } from './wibuku.js';

const res = await ongoing(1);
console.log(res);
```

### 3. `search(query, page = 1)`
Mencari anime berdasarkan judul (`/anime/browse?search=<query>&page=<page>`).

| Parameter | Tipe | Wajib | Default | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| `query` | String | Ya | - | Kata kunci judul anime |
| `page` | Number | Tidak | `1` | Nomor halaman hasil pencarian |

```javascript
import { search } from './wibuku.js';

const hits = await search('naruto', 1);
console.log(hits);
```

### 4. `detail(id)`
Mengambil detail anime beserta sinopsis, skor, genre, poster, dan daftar episode (`/anime/detail/<id>`).

| Parameter | Tipe | Wajib | Default | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| `id` | String/Number | Ya | - | ID anime dari hasil `ongoing()` atau `search()` |

```javascript
import { detail } from './wibuku.js';

const info = await detail(1);
console.log(info);
```

### 5. `episode(episodeId)`
Mengambil metadata mentah sebuah episode (`/anime/episodemeta/<episodeId>`).

| Parameter | Tipe | Wajib | Default | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| `episodeId` | String/Number | Ya | - | ID episode dari properti episode pada `detail()` |

```javascript
import { episode } from './wibuku.js';

const meta = await episode(1);
console.log(meta);
```

### 6. `stream(episodeId)`
Membungkus `episode(episodeId)` dan langsung mengekstrak array `stream_sources` / `sources` / `streamSources`.

| Parameter | Tipe | Wajib | Default | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| `episodeId` | String/Number | Ya | - | ID episode |

```javascript
import { stream } from './wibuku.js';

const { episodeId, sources, raw } = await stream(1);
console.log(episodeId, sources);
```

Struktur return `stream()`:
```json
{
  "episodeId": 1,
  "sources": [
    {
      "file": "https://cdn.example.com/video-720p.mp4",
      "quality": "720p"
    }
  ],
  "raw": {}
}
```

## Contoh Integrasi Bot WhatsApp (Baileys ESM)

Contoh handler command `.wibuku <judul>` lengkap dengan cache sederhana di memori dan penanganan error:

```javascript
import { search, detail, stream } from './wibuku.js';

const searchCache = new Map();

export async function handleWibukuCommand(sock, msg, text) {
  const from = msg.key.remoteJid;
  const query = text.replace(/^\.wibuku\s*/i, '').trim();

  if (!query) {
    return sock.sendMessage(from, { text: 'Format salah. Contoh: .wibuku naruto' }, { quoted: msg });
  }

  try {
    let list = searchCache.get(query);
    if (!list) {
      const res = await search(query, 1);
      list = res?.data || res || [];
      searchCache.set(query, list);
      setTimeout(() => searchCache.delete(query), 5 * 60 * 1000);
    }

    if (!Array.isArray(list) || list.length === 0) {
      return sock.sendMessage(from, { text: `Anime "${query}" tidak ditemukan.` }, { quoted: msg });
    }

    const first = list[0];
    const info = await detail(first.id);
    const episodes = info?.data?.episodes || info?.episodes || [];

    if (!episodes.length) {
      return sock.sendMessage(from, { text: `Judul: ${first.title}\nBelum ada episode tersedia.` }, { quoted: msg });
    }

    const latestEp = episodes[0];
    const { sources } = await stream(latestEp.id);
    const links = sources.map((s, i) => `${i + 1}. [${s.quality || 'HD'}] ${s.file || s.url}`).join('\n');

    await sock.sendMessage(from, {
      text: `*${first.title}*\nEpisode: ${latestEp.title || latestEp.id}\n\n${links || 'Link stream kosong.'}`
    }, { quoted: msg });
  } catch (err) {
    await sock.sendMessage(from, { text: `Gagal mengambil data: ${err.message}` }, { quoted: msg });
  }
}
```

## Klinik Troubleshooting

### 1. Error `403 Forbidden` / Halaman *"Just a moment..."* Cloudflare
Cloudflare memblokir request karena tiga faktor utama:
1. **TLS/JA3 & HTTP/2 Fingerprint**: `fetch` atau `axios` bawaan Node.js memiliki sidik jari TLS yang langsung dikenali sebagai skrip otomatis. Library ini memakai `got-scraping` dengan profil `devices: ['mobile']` dan `operatingSystems: ['android']`.
2. **Reputasi IP Datacenter (ASN)**: IP VPS (DigitalOcean, AWS, Alibaba), Vercel, dan panel hosting sering ditandai oleh WAF Cloudflare. Jaringan seluler HP di Termux jauh lebih sering lolos tanpa tantangan.
3. **Header Identitas APK**: Jangan menghapus header `User-Agent` dan `Referer` bawaan jika tidak diperlukan.

Solusi jika terkena `403`: jalankan bot dari jaringan lokal/Termux, gunakan proxy residential/mobile melalui `PROXY_URL`, atau suntikkan cookie `CF_CLEARANCE` yang valid.

### 2. Cara Mengambil Cookie `cf_clearance` & `User-Agent`
1. Buka host target di browser (Chrome Desktop atau Kiwi Browser di Android).
2. Selesaikan tantangan Cloudflare jika muncul.
3. Buka DevTools (`Application` -> `Cookies`) atau ekstensi Cookie-Editor, lalu salin nilai `cf_clearance`.
4. Salin juga nilai `User-Agent` persis dari tab `Network` pada request yang sama.

**Catatan penting**: Cookie `cf_clearance` terikat pada pasangan **IP + User-Agent + TLS Fingerprint**. Jika cookie diambil lewat WiFi HP lalu ditempel ke server VPS luar negeri, Cloudflare akan tetap menolaknya dengan status `403`.

### 3. Link Video / Stream Error `403` Saat Di-download
Banyak CDN video menerapkan *Hotlink Protection* yang memeriksa header `Referer` dan `User-Agent` sebelum mengizinkan unduhan `.mp4` atau `.m3u8`. Teruskan kedua header tersebut saat mengunduh video di Node.js:

```javascript
import fs from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { gotScraping } from 'got-scraping';

async function downloadVideo(videoUrl, outputPath) {
  const stream = gotScraping.stream(videoUrl, {
    headers: {
      'User-Agent': process.env.USER_AGENT || 'Wibuku/1.4.9 (Android; OkHttp)',
      'Referer': `${process.env.WIBUKU_BASE_URL || 'https://wibuku.app'}/`
    }
  });
  await pipeline(stream, fs.createWriteStream(outputPath));
}
```

## Lisensi

MIT © 2026 ImKhinne
