<div align="center">

<img src="./assets/logo.svg" alt="Wibuku Scraper" width="160" height="160" />

# Wibuku Scraper

**Clean Node.js client for the Wibuku anime backend.**

Route map recovered from `Wibuku 1.4.9` (`base.apk`).

<img src="https://readme-typing-svg.demolab.com?font=Montserrat&weight=700&size=22&duration=3500&pause=900&color=F59E0B&center=true&vCenter=true&width=620&lines=ongoing()+search()+detail();episode()+stream();Zero+dependencies.+Pure+ESM." alt="typing" />

![Node](https://img.shields.io/badge/Node.js-%E2%89%A518-0a0800?style=for-the-badge&logo=node.js&logoColor=f59e0b)
![Pure ESM](https://img.shields.io/badge/ESM-pure-1c1400?style=for-the-badge&logo=javascript&logoColor=fbbf24)
![License](https://img.shields.io/badge/License-MIT-b45309?style=for-the-badge&logo=opensourceinitiative&logoColor=fef3c7)
![Deps](https://img.shields.io/badge/dependencies-0-f59e0b?style=for-the-badge&logo=npm&logoColor=0a0800)
![Status](https://img.shields.io/badge/recon-verified-fbbf24?style=for-the-badge&logo=checkmarx&logoColor=0a0800)

<img src="https://skillicons.dev/icons?i=nodejs,javascript,git,github,vscode&theme=dark" alt="stack" />

</div>

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:b45309,50:f59e0b,100:fbbf24&height=90&section=header&text=wibuku and scraper&fontColor=0a0800&fontSize=30&fontAlign=50&fontAlignY=42" alt="header" />

## Overview

`wibuku-scraper` talks to the backend the Wibuku Android app uses. The app is
native Kotlin (Retrofit + Gson + jsoup), and every request path in this module
was lifted straight from `classes2.dex` — not guessed from a blog post.

Five clean async functions. No API key. No artificial delays. No debug
`console.log` noise. Returns plain JSON so it drops into a REST server, a bot,
or a CLI without adapters.

> **Read before you run.** The Wibuku REST API answers under
> `/wp-json/<namespace>/` **behind Cloudflare**, which returns `403` to
> automated clients on every path. The base URL is *not* hard-coded in the
> APK — it is injected at runtime through the `app/public-config` preference
> (`override_base_url`, validated against `/^https:\/\/\w+\./`). So you point
> the client at a base you can reach:

```bash
export WIBUKU_BASE_URL=https://your-reachable-base
export WIBUKU_NAMESPACE=wibuku/v1   # optional; confirm against your build
npm run live
```

## Project Structure

```
wibuku-scraper/
├── wibuku.js        # the client — 5 exported functions
├── selfcheck.js     # offline contract test (stubbed fetch)
├── test.js          # live smoke test against the real base
├── assets/
│   └── logo.svg     # faceted golden W · hex shield
├── package.json
├── LICENSE          # MIT
└── README.md
```

## Quick Start

```bash
git clone https://github.com/ImKhinne/wibuku-scraper.git
cd wibuku-scraper

# offline contract check — no network needed
npm run selfcheck

# live probe against the configured base
WIBUKU_BASE_URL=https://your-base npm run live
```

Drop-in use:

```js
import { ongoing, search, detail, episode, stream, configure } from './wibuku.js';

configure({ baseUrl: 'https://your-base' });

const latest = await ongoing(1);        // paginated releases
const hits   = await search('naruto');  // title search
const info   = await detail(42);        // synopsis, score, genres, episodes
const meta   = await episode(7);        // episode metadata
const src    = await stream(7);         // { episodeId, sources: [...] }
```

## Exported Functions

| Function | Signature | Returns |
| --- | --- | --- |
| `ongoing` | `(page = 1)` | Latest/ongoing releases (paginated) |
| `search` | `(query, page = 1)` | Anime matching the title query |
| `detail` | `(id)` | Synopsis, score, status, genres, poster, episodes |
| `episode` | `(episodeId)` | Episode metadata payload |
| `stream` | `(episodeId)` | `{ episodeId, sources, raw }` — server list + direct MP4/M3U8/embed |

All five return parsed JSON (or the raw string if the body is not JSON) and
throw a descriptive `Error` carrying the HTTP status, the final URL, and a
body snippet when the request fails.

## Sample Response

Real `selfcheck` run (stubbed `fetch`, proving the contract):

```text
$ npm run selfcheck
selfcheck: 5 functions, URL building, stream shaping, error path — all pass
```

URL + payload shape for `stream(7)` given
`{ data: { stream_sources: [{ file, quality }] } }`:

```json
{
  "episodeId": 7,
  "sources": [
    { "file": "https://cdn/x.m3u8", "quality": "720p" }
  ],
  "raw": { "data": { "stream_sources": ["..."] } }
}
```

A live `npm run live` against a CF-gated base reports the block honestly
instead of faking success:

```text
FAIL: HTTP 403 Forbidden - https://wibuku.app/wp-json/wibuku/v1/anime/home?page=1 - <!DOCTYPE html>

=== 0/5 functions returned a response ===
Upstream blocked. The Wibuku REST API sits behind Cloudflare ...
```

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:fbbf24,50:f59e0b,100:b45309&height=110&section=footer&text=wibuku and scraper&fontColor=0a0800&fontSize=26&fontAlign=50&fontAlignY=70" alt="footer" />

<div align="center">

Built by **ImKhinne** · MIT © 2026

</div>
