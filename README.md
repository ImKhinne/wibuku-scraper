<div align="center">

<img src="./assets/logo.svg" alt="Wibuku" width="140" height="140" />

<h1>Wibuku Scraper</h1>

**Node.js client for the Wibuku anime backend — five functions, zero dependencies, pure ESM.**

<img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=600&size=20&duration=3000&pause=900&color=D97706&center=true&vCenter=true&width=640&lines=ongoing()+%C2%B7+search()+%C2%B7+detail();episode()+%C2%B7+stream();Route+map+lifted+from+classes2.dex" alt="typing" />

![Node](https://img.shields.io/badge/Node.js-%E2%89%A518-0f0d05?style=for-the-badge&logo=node.js&logoColor=f59e0b)
![ESM](https://img.shields.io/badge/ESM-pure-0f0d05?style=for-the-badge&logo=javascript&logoColor=fbbf24)
![Deps](https://img.shields.io/badge/dependencies-0-0f0d05?style=for-the-badge&logo=npm&logoColor=fbbf24)
![License](https://img.shields.io/badge/License-MIT-0f0d05?style=for-the-badge&logo=opensourceinitiative&logoColor=d97706)
![Recon](https://img.shields.io/badge/recon-verified-0f0d05?style=for-the-badge&logo=android&logoColor=f59e0b)

</div>

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:0f0d05,60:d97706,100:f59e0b&height=110&section=header&text=wibuku-scraper&fontColor=f3f0e8&fontSize=34&fontAlign=50&fontAlignY=40&desc=Retrofit%20route%20map%20recovered%20from%20the%20APK&descAlign=50&descAlignY=62&descSize=14" alt="header" />

## What this is

The Wibuku Android app is native Kotlin: Retrofit for transport, Gson for
parsing, jsoup for HTML scraping. Every path in `wibuku.js` was read out of
`classes2.dex` in `Wibuku 1.4.9`, not reverse-engineered from a changelog or a
blog post.

The module exposes five async functions that return parsed JSON and nothing
else — no adapters, no fake pagination, no retry loops. Drop it behind a REST
server, a Discord bot, or a CLI.

## Route map

The Retrofit interface strings sit in the `classes2.dex` string pool. Grep the
DEX and you get the exact paths the app calls:

```text
┌──────────────────────────┬───────────────────────────────────────────────┐
│ Function                 │ Upstream path (wp-json/<ns> prefix)            │
├──────────────────────────┼───────────────────────────────────────────────┤
│ ongoing(page)            │ /anime/home?page=<n>                          │
│ search(query, page)      │ /anime/browse?search=<q>&page=<n>             │
│ detail(id)               │ /anime/detail/<id>                            │
│ episode(episodeId)       │ /anime/episodemeta/<episodeId>                │
│ stream(episodeId)        │ /anime/episodemeta/<episodeId> → stream_sources│
└──────────────────────────┴───────────────────────────────────────────────┘
```

`classes2.dex` also carries `anime/popular` and
`anime/comment/{episodeId}/{page}` — not wrapped yet, the paths are there if you
need them.

## Read this before running

Two facts about the upstream, both checked against the APK:

1. **The REST namespace is not hard-coded.** Every route lives under
   `/wp-json/<namespace>/`, and the base URL comes from the
   `app/public-config` remote preference (`override_base_url`, validated against
   `/^https:\/\/\w+\./`).
2. **Cloudflare answers `403` on `/wp-json/*` for automated clients.** A bare
   `node test.js` fails on every call. That is not a bug in this client.

Point the client at a base you control:

```bash
export WIBUKU_BASE_URL=https://your-reachable-base
export WIBUKU_NAMESPACE=wibuku/v1   # confirm the namespace against your build
npm run live
```

## Install

```bash
git clone https://github.com/ImKhinne/wibuku-scraper.git
cd wibuku-scraper

npm run selfcheck                          # offline contract test, no network
WIBUKU_BASE_URL=https://your-base npm run live
```

No `npm install` step — the package has no dependencies.

## Usage

```js
import { ongoing, search, detail, episode, stream, configure } from './wibuku.js';

configure({ baseUrl: 'https://your-base' });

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
| `stream` | `(episodeId)` | `{ episodeId, sources, raw }` — server list with MP4/M3U8/embed URLs |
| `configure` | `({ baseUrl, namespace, userAgent })` | Mutates module state |

All functions return parsed JSON (or the raw string if the body isn't JSON).
On failure they throw an `Error` carrying the HTTP status, the final URL, and a
120-character body snippet.

## Data flow

```text
  caller
    │
    ├─ ongoing() ──► /anime/home?page=n ─────────┐
    ├─ search()  ──► /anime/browse?search=q ─────┤
    ├─ detail()  ──► /anime/detail/:id ──────────┤   req()
    ├─ episode() ──► /anime/episodemeta/:id ─────┤   ├─ GET wp-json/<ns>/...
    │                                            │   ├─ UA  Wibuku/1.4.9 (Android; OkHttp)
    └─ stream()  ──► /anime/episodemeta/:id ─────┘   └─ parse JSON | raw text
                         │
                         └─ extract stream_sources / sources / streamSources
```

## Real output

`npm run selfcheck` — offline, stubbed `fetch`, proves URL building, stream
shaping, and the error path:

```text
$ npm run selfcheck
selfcheck: 5 functions, URL building, stream shaping, error path — all pass
```

`npm run live` against the default base — actual upstream block, not a mock:

```text
$ npm run live

# ongoing
FAIL: HTTP 403  - https://wibuku.app/wp-json/wibuku/v1/anime/home?page=1 - <!DOCTYPE html>

# search
FAIL: HTTP 403  - https://wibuku.app/wp-json/wibuku/v1/anime/browse?search=naruto&page=1 - <!DOCTYPE html>

# detail
FAIL: HTTP 403  - https://wibuku.app/wp-json/wibuku/v1/anime/detail/1 - <!DOCTYPE html>

# episode
FAIL: HTTP 403  - https://wibuku.app/wp-json/wibuku/v1/anime/episodemeta/1 - <!DOCTYPE html>

# stream
FAIL: HTTP 403  - https://wibuku.app/wp-json/wibuku/v1/anime/episodemeta/1 - <!DOCTYPE html>

=== 0/5 functions returned a response ===
Upstream blocked. The Wibuku REST API sits behind Cloudflare
(403 for every /wp-json/* path) and its base URL is injected at
runtime. Point the client at a reachable base first.
```

`stream()` shape, asserted by `selfcheck.js` with a stubbed payload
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

## Project layout

```text
wibuku-scraper/
├── wibuku.js              # client — 5 exported functions + configure()
├── selfcheck.js           # offline contract test (stubbed fetch)
├── test.js                # live smoke test
├── assets/
│   ├── logo.svg           # authentic launcher mark, vectorised from the APK
│   └── wibuku-original.png# launcher icon extracted from base.apk
├── package.json
├── LICENSE                # MIT
└── README.md
```

The logo is the real Wibuku launcher icon: two cream swooshes forming a `W`
around a red play mark on an obsidian plate. `assets/wibuku-original.png` is the
`mipmap-xxxhdpi` asset pulled straight from `base.apk`; `assets/logo.svg` is the
traced vector.

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:f59e0b,60:d97706,100:0f0d05&height=100&section=footer&text=wibuku%20scraper&fontColor=f3f0e8&fontSize=24&fontAlign=50&fontAlignY=65" alt="footer" />

<div align="center">

Built by **ImKhinne** · MIT © 2026

</div>
