<div align="center">

<img src="./assets/logo.svg" alt="Wibuku" width="140" height="140" />

<h1>Wibuku Scraper</h1>

**Node.js client for the Wibuku anime backend — five functions, anti-Cloudflare, pure ESM.**

<img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=600&size=20&duration=3000&pause=900&color=D97706&center=true&vCenter=true&width=640&lines=ongoing()+%C2%B7+search()+%C2%B7+detail();episode()+%C2%B7+stream();Anti-Cloudflare+implemented" alt="typing" />

![Node](https://img.shields.io/badge/Node.js-%E2%89%A518-0f0d05?style=for-the-badge&logo=node.js&logoColor=f59e0b)
![ESM](https://img.shields.io/badge/ESM-pure-0f0d05?style=for-the-badge&logo=javascript&logoColor=fbbf24)
![License](https://img.shields.io/badge/License-MIT-0f0d05?style=for-the-badge&logo=opensourceinitiative&logoColor=d97706)

</div>

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:0f0d05,60:d97706,100:f59e0b&height=110&section=header&text=wibuku-scraper&fontColor=f3f0e8&fontSize=34&fontAlign=50&fontAlignY=40&desc=Retrofit%20route%20map%20recovered%20from%20the%20APK&descAlign=50&descAlignY=62&descSize=14" alt="header" />

## What this is

The Wibuku Android app is native Kotlin: Retrofit for transport, Gson for
parsing, jsoup for HTML scraping. Every path in `wibuku.js` was read out of
`classes2.dex` in `Wibuku 1.4.9`.

The module exposes five async functions that return parsed JSON, now using
`got-scraping` to bypass Cloudflare.

## Configuration

To bypass Cloudflare protection, the client supports the following environment variables:

| Variable | Description |
| :--- | :--- |
| `WIBUKU_BASE_URL` | Base API URL (e.g., `https://wibuku.app`) |
| `WIBUKU_CF_CLEARANCE` | Cloudflare `cf_clearance` cookie value |
| `WIBUKU_PROXY_URL` | Proxy URL for bypassing restricted IPs (e.g., `http://user:pass@host:port`) |
| `WIBUKU_USER_AGENT` | Custom User-Agent if needed |

## Install

```bash
git clone https://github.com/ImKhinne/wibuku-scraper.git
cd wibuku-scraper
npm install
```

## Usage

```js
import { ongoing, search, detail, episode, stream, configure } from './wibuku.js';

// Configure via env or code
const latest = await ongoing(1);        // paginated releases
const hits   = await search('naruto');  // title search
const info   = await detail(42);        // synopsis, score, genres, episodes
const meta   = await episode(7);        // episode metadata
const src    = await stream(7);         // { episodeId, sources, raw }
```

## API

| Function | Signature | Returns |
| --- | --- | --- |
| `ongoing` | `(page = 1)` | Paginated latest/ongoing releases |
| `search` | `(query, page = 1)` | Anime matching the title query |
| `detail` | `(id)` | Synopsis, score, status, genres, poster, episodes |
| `episode` | `(episodeId)` | Episode metadata payload |
| `stream` | `(episodeId)` | `{ episodeId, sources, raw }` |
| `configure` | `({ baseUrl, namespace, userAgent })` | Mutates module state |

## Real output

If blocked by Cloudflare (403/503), the client will throw a clear error advising you to provide `WIBUKU_CF_CLEARANCE` or `WIBUKU_PROXY_URL`.

<div align="center">

Built by **ImKhinne** · MIT © 2026

</div>
