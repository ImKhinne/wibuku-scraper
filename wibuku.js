import { gotScraping } from 'got-scraping';

// wibuku-scraper — clean client for the Wibuku app backend.
//
// Recon notes:
//   - App is native Kotlin (Retrofit + Gson + jsoup).
//   - Backend is WordPress-style REST under /wp-json/.
//   - Every path in wibuku.js lifted from classes2.dex in Wibuku 1.4.9.
//
// Cloudflare bypass enabled via got-scraping (mobile Android profile).
// Config: process.env.CF_CLEARANCE, process.env.PROXY_URL, process.env.USER_AGENT

const DEFAULT_BASE = process.env.WIBUKU_BASE_URL || 'https://wibuku.app';
const DEFAULT_NS = process.env.WIBUKU_NAMESPACE || 'wibuku/v1';

let BASE = DEFAULT_BASE.replace(/\/+$/, '');
let NS = DEFAULT_NS.replace(/^\/+|\/+$/g, '');
let UA = process.env.USER_AGENT || 'Wibuku/1.4.9 (Android; OkHttp)';

export function configure({ baseUrl, namespace, userAgent } = {}) {
    if (baseUrl) BASE = baseUrl.replace(/\/+$/, '');
    if (namespace) NS = namespace.replace(/^\/+|\/+$/g, '');
    if (userAgent) UA = userAgent;
}

async function req(path) {
    const url = `${BASE}/wp-json/${NS}${path}`;
    const headers = {
        'User-Agent': UA,
        'Accept': 'application/json',
        'Referer': `${BASE}/`
    };

    if (process.env.CF_CLEARANCE) {
        headers['Cookie'] = `cf_clearance=${process.env.CF_CLEARANCE}`;
    }

    const options = {
        url,
        method: 'GET',
        headerGeneratorOptions: {
            devices: ['mobile'],
            operatingSystems: ['android'],
            locales: ['en-US'],
        },
        headers,
        proxyUrl: process.env.PROXY_URL || undefined,
        throwHttpErrors: false,
        responseType: 'text',
        timeout: { request: parseInt(process.env.TIMEOUT || '15000') }
    };

    const response = await gotScraping(options);

    // Deteksi error WAF/Cloudflare
    if (response.statusCode === 403 || response.statusCode === 503 || response.body.includes('cf-mitigated') || response.body.includes('Just a moment...')) {
        throw new Error(
            `Cloudflare blocked request (HTTP ${response.statusCode}). ` +
            `Penyebab: TLS Fingerprint bot terdeteksi, blokir IP datacenter, atau header identitas APK hilang. ` +
            `Solusi: Gunakan jaringan lokal (Termux), pasang proxy residential/mobile via PROXY_URL, atau suntikkan cf_clearance yang valid.`
        );
    }

    if (!response.ok) {
        throw new Error(`HTTP ${response.statusCode} - ${url} - ${response.body.slice(0, 120)}`);
    }

    try {
        return JSON.parse(response.body);
    } catch {
        return response.body;
    }
}

export const ongoing = (page = 1) => req(`/anime/home?page=${page}`);
export const search = (query, page = 1) => req(`/anime/browse?search=${encodeURIComponent(query)}&page=${page}`);
export const detail = (id) => req(`/anime/detail/${encodeURIComponent(id)}`);
export const episode = (episodeId) => req(`/anime/episodemeta/${encodeURIComponent(episodeId)}`);

export async function stream(episodeId) {
    const meta = await req(`/anime/episodemeta/${encodeURIComponent(episodeId)}`);
    const data = meta?.data || meta;
    const sources = data?.stream_sources || data?.sources || data?.streamSources || [];
    return { episodeId, sources, raw: meta };
}
