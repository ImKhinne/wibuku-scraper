// wibuku-scraper — clean client for the Wibuku app backend.
//
// Recon notes (see ~/wibuku-recon), verified from base.apk:
//   - App is native Kotlin (Retrofit + Gson + jsoup), not Flutter/RN/WebView.
//   - Routes below are the real Retrofit interface paths lifted from classes2.dex.
//   - Backend is WordPress-style REST under /wp-json/ (Cloudflare-gated: every
//     /wp-json/* path answers 403 to automated clients), and the base URL is
//     injected at runtime via the app/public-config preference
//     (override_base_url, validated against /^https:\/\/\w+\./).
//   - No hard-coded public API host exists in the APK. The REST namespace
//     (wibuku/v1 below) is inferred from the route shape; confirm it against a
//     build whose base URL you control, or override it.
//
// Base URL and namespace are configurable via env vars or configure().
//
// ponytail: one fetch helper, no retry/backoff. Add retries only if upstream
// stops being a CF-gated toy.

const DEFAULT_BASE = process.env.WIBUKU_BASE_URL || 'https://wibuku.app';
const DEFAULT_NS = process.env.WIBUKU_NAMESPACE || 'wibuku/v1';

let BASE = DEFAULT_BASE.replace(/\/+$/, '');
let NS = DEFAULT_NS.replace(/^\/+|\/+$/g, '');
let UA = 'Wibuku/1.4.9 (Android; OkHttp)';

export function configure({ baseUrl, namespace, userAgent } = {}) {
    if (baseUrl) BASE = baseUrl.replace(/\/+$/, '');
    if (namespace) NS = namespace.replace(/^\/+|\/+$/g, '');
    if (userAgent) UA = userAgent;
}

async function req(path) {
    const url = `${BASE}/wp-json/${NS}${path}`;
    const res = await fetch(url, {
        headers: {
            'User-Agent': UA,
            Accept: 'application/json',
            Referer: `${BASE}/`
        }
    });
    const text = await res.text();
    let body;
    try { body = JSON.parse(text); } catch { body = text; }
    if (!res.ok) {
        const snippet = typeof body === 'string' ? body : JSON.stringify(body);
        throw new Error(`HTTP ${res.status} ${res.statusText} - ${url} - ${String(snippet).slice(0, 120)}`);
    }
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
