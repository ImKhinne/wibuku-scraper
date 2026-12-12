<<<<<<< HEAD
import { gotScraping } from 'got-scraping';

// wibuku-scraper — clean client for the Wibuku app backend.
//
// Recon notes (see ~/wibuku-recon), verified from base.apk:
//   - App is native Kotlin (Retrofit + Gson + jsoup), not Flutter/RN/WebView.
//   - Routes below are the real Retrofit interface paths lifted from classes2.dex.
//   - Backend is WordPress-style REST under /wp-json/ (Cloudflare-gated).
//
// ponytail: one fetch helper, no retry/backoff. Add retries only if upstream
// stops being a CF-gated toy.
// Use GOT_SCRAPING_CONFIG or environment variables: WIBUKU_CF_CLEARANCE, WIBUKU_PROXY_URL
//
=======


>>>>>>> 099e58c128672f3613d71353ac5152dc7521e260
const DEFAULT_BASE = process.env.WIBUKU_BASE_URL || 'https://wibuku.app';
const DEFAULT_NS = process.env.WIBUKU_NAMESPACE || 'wibuku/v1';

let BASE = DEFAULT_BASE.replace(/\/+$/, '');
let NS = DEFAULT_NS.replace(/^\/+|\/+$/g, '');
let UA = process.env.WIBUKU_USER_AGENT || 'Wibuku/1.4.9 (Android; OkHttp)';

export function configure({ baseUrl, namespace, userAgent } = {}) {
    if (baseUrl) BASE = baseUrl.replace(/\/+$/, '');
    if (namespace) NS = namespace.replace(/^\/+|\/+$/g, '');
    if (userAgent) UA = userAgent;
}

async function req(path) {
    const url = `${BASE}/wp-json/${NS}${path}`;
    const cookie = process.env.WIBUKU_CF_CLEARANCE ? `cf_clearance=${process.env.WIBUKU_CF_CLEARANCE}` : '';
    
    const options = {
        url,
        method: 'GET',
        headerGeneratorOptions: {
            devices: ['mobile'],
            operatingSystems: ['android'],
            locales: ['en-US'],
        },
        headers: {
            'User-Agent': UA,
            'Accept': 'application/json',
            'Referer': `${BASE}/`,
            'Cookie': cookie
        },
        proxyUrl: process.env.WIBUKU_PROXY_URL || undefined,
        throwHttpErrors: false,
        responseType: 'text'
    };

    const response = await gotScraping(options);

    if (response.statusCode === 403 || response.statusCode === 503 || response.body.includes('cf-mitigated') || response.body.includes('Just a moment...')) {
        throw new Error(`Cloudflare blocked request: ${response.statusCode}. Please provide valid WIBUKU_CF_CLEARANCE cookie or use WIBUKU_PROXY_URL.`);
    }

    if (!response.ok) {
        throw new Error(`HTTP ${response.statusCode} - ${url} - ${response.body.slice(0, 120)}`);
    }

    let body;
    try { body = JSON.parse(response.body); } catch { body = response.body; }
    return body;
}

// Latest / ongoing releases, paginated.
export function ongoing(page = 1) {
    return req(`/anime/home?page=${page}`);
}

// Search anime by title.
export function search(query, page = 1) {
    return req(`/anime/browse?search=${encodeURIComponent(query)}&page=${page}`);
}

// Anime detail by id (synopsis, score, status, genres, poster, episodes).
export function detail(id) {
    return req(`/anime/detail/${encodeURIComponent(id)}`);
}

// Episode metadata + comment/meta for an episode id.
export function episode(episodeId) {
    return req(`/anime/episodemeta/${encodeURIComponent(episodeId)}`);
}

// Server / resolution list + direct MP4 / M3U8 / embed URLs for an episode.
// Wibuku returns stream sources inside the episode metadata payload
// (stream_sources field), so this resolves the same resource and surfaces them.
export async function stream(episodeId) {
    const meta = await req(`/anime/episodemeta/${encodeURIComponent(episodeId)}`);
    const data = meta && typeof meta === 'object' && 'data' in meta ? meta.data : meta;
    const sources = (data && (data.stream_sources || data.sources || data.streamSources)) || [];
    return { episodeId, sources, raw: meta };
}
