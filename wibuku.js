// wibuku-scraper — clean client for the Wibuku app backend.
//
// Recon notes (see ~/wibuku-recon), verified from base.apk:
//   - App is native Kotlin (Retrofit + Gson + jsoup), not Flutter/RN/WebView.
//   - Routes below are the real Retrofit interface paths lifted from classes2.dex.
//   - Backend is WordPress-style REST under /wp-json/ (Cloudflare-gated).
//
// Transport lives in src/http.js (got-scraping + tough-cookie).
// Config: WIBUKU_BASE_URL, WIBUKU_NAMESPACE, WIBUKU_CF_CLEARANCE,
//         WIBUKU_USER_AGENT, WIBUKU_PROXY_URL, WIBUKU_TIMEOUT
// or configure({ baseUrl, namespace, cfClearance, userAgent, proxyUrl, timeout }).

import { configure as configureHttp, request } from './src/http.js';

export { APK_UA, getConfig } from './src/http.js';

export function configure(opts = {}) {
    return configureHttp(opts);
}

// Latest / ongoing releases, paginated.
export function ongoing(page = 1) {
    return request(`/anime/home?page=${page}`);
}

// Search anime by title.
export function search(query, page = 1) {
    return request(`/anime/browse?search=${encodeURIComponent(query)}&page=${page}`);
}

// Anime detail by id (synopsis, score, status, genres, poster, episodes).
export function detail(id) {
    return request(`/anime/detail/${encodeURIComponent(id)}`);
}

// Episode metadata + comment/meta for an episode id.
export function episode(episodeId) {
    return request(`/anime/episodemeta/${encodeURIComponent(episodeId)}`);
}

// Server / resolution list + direct MP4 / M3U8 / embed URLs for an episode.
// Wibuku returns stream sources inside the episode metadata payload
// (stream_sources field), so this resolves the same resource and surfaces them.
export async function stream(episodeId) {
    const meta = await request(`/anime/episodemeta/${encodeURIComponent(episodeId)}`);
    const data = meta && typeof meta === 'object' && 'data' in meta ? meta.data : meta;
    const sources = (data && (data.stream_sources || data.sources || data.streamSources)) || [];
    return { episodeId, sources, raw: meta };
}
