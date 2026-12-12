// src/http.js — single HTTP transport for the Wibuku backend.
//
// Two modes, chosen automatically:
//   1. Default: got-scraping with a mobile-Android TLS/HTTP2 profile and the
//      headers the real APK sends (Wibuku/1.4.9 + OkHttp UA).
//   2. Manual bypass: when a cf_clearance cookie and/or a proxy URL is
//      supplied, the cookie is planted in a shared tough-cookie jar and the
//      User-Agent is pinned to the exact value that cookie was minted with.
//      Cloudflare binds cf_clearance to (IP + UA + TLS fingerprint), so a
//      cookie lifted from another host will still be rejected upstream.
//
// ponytail: one request helper, no retry/backoff. Add retries only if the
// upstream stops being a CF-gated toy.

import { gotScraping } from 'got-scraping';
import { CookieJar } from 'tough-cookie';

export const APK_UA = 'Wibuku/1.4.9 (Android; OkHttp)';

const DEFAULTS = {
    baseUrl: process.env.WIBUKU_BASE_URL || 'https://wibuku.app',
    namespace: process.env.WIBUKU_NAMESPACE || 'wibuku/v1',
    cfClearance: process.env.WIBUKU_CF_CLEARANCE || process.env.CF_CLEARANCE || '',
    userAgent: process.env.WIBUKU_USER_AGENT || process.env.USER_AGENT || '',
    proxyUrl: process.env.WIBUKU_PROXY_URL || process.env.PROXY_URL || '',
    timeout: Number(process.env.WIBUKU_TIMEOUT || process.env.TIMEOUT || 15000),
    transport: null,
    jar: new CookieJar()
};

let cfg = { ...DEFAULTS };

function stripSlashes(v) {
    return String(v || '').replace(/^\/+|\/+$/g, '');
}

export function configure(opts = {}) {
    const next = { ...cfg };
    if (opts.baseUrl) next.baseUrl = String(opts.baseUrl).replace(/\/+$/, '');
    if (opts.namespace) next.namespace = stripSlashes(opts.namespace);
    if (opts.cfClearance !== undefined) next.cfClearance = String(opts.cfClearance || '');
    if (opts.userAgent) next.userAgent = String(opts.userAgent);
    if (opts.proxyUrl !== undefined) next.proxyUrl = String(opts.proxyUrl || '');
    if (opts.timeout) next.timeout = Number(opts.timeout);
    if (opts.transport) next.transport = opts.transport;
    if (opts.jar) next.jar = opts.jar;
    if (opts.cfClearance) {
        next.userAgent = opts.userAgent || next.userAgent || APK_UA;
    }
    cfg = next;
    return { ...cfg, jar: undefined };
}

export function getConfig() {
    const { jar, transport, ...visible } = cfg;
    return { ...visible, hasClearance: !!cfg.cfClearance, hasProxy: !!cfg.proxyUrl };
}

export function buildUrl(path) {
    return `${cfg.baseUrl.replace(/\/+$/, '')}/wp-json/${stripSlashes(cfg.namespace)}${path}`;
}

function plantClearance(url) {
    const host = new URL(url).hostname;
    const cookie = `cf_clearance=${cfg.cfClearance}; Domain=${host}; Path=/; Secure; HttpOnly`;
    try {
        cfg.jar.setCookieSync(cookie, `${new URL(url).origin}/`);
    } catch {
        // ponytail: a malformed cookie string is not worth crashing over; the
        // upstream 403 path will surface a precise error anyway.
    }
}

function looksLikeWaf(body, status) {
    if (status === 403 || status === 503) return true;
    const probe = String(body || '').slice(0, 4000).toLowerCase();
    return (
        probe.includes('cf-mitigated') ||
        probe.includes('just a moment') ||
        probe.includes('attention required') ||
        probe.includes('cf-chl') ||
        probe.includes('enable javascript and cookies to continue')
    );
}

function wafError(url, status, body) {
    const hasClearance = !!cfg.cfClearance;
    const hasProxy = !!cfg.proxyUrl;
    let cause;
    let hint;

    if (!hasClearance && !hasProxy) {
        cause = 'Mode default (mobile APK fingerprint) ditolak. Kemungkinan besar ASN IP datacenter (VPS/Panel/Vercel) sudah ditandai WAF Cloudflare, atau endpoint/header berubah.';
        hint = 'Isi WIBUKU_PROXY_URL (proxy residential/mobile) atau WIBUKU_CF_CLEARANCE + WIBUKU_USER_AGENT dari browser HP yang IP-nya sama.';
    } else if (hasClearance && !hasProxy) {
        cause = 'cf_clearance ditolak. Cookie ini terikat mati pada IP + User-Agent + TLS fingerprint, jadi cookie dari jaringan lain (misal WiFi HP) tidak akan diterima di server ini, atau sudah kedaluwarsa.';
        hint = 'Ambil ulang cf_clearance dari IP yang sama dengan server bot, atau tambahkan WIBUKU_PROXY_URL yang IP-nya cocok dengan asal cookie.';
    } else if (hasProxy && !hasClearance) {
        cause = 'Proxy dipakai tetapi IP proxy juga diblokir, atau kredensial/URL proxy salah sehingga request keluar dari IP asli.';
        hint = 'Ganti ke proxy residential/mobile lain, atau lengkapi dengan WIBUKU_CF_CLEARANCE.';
    } else {
        cause = 'Pasangan cf_clearance + proxy ditolak. Kemungkinan User-Agent tidak identik dengan saat cookie diambil, atau IP keluar proxy berbeda dari IP asal cookie.';
        hint = 'Samakan WIBUKU_USER_AGENT persis dengan browser pengambil cookie dan pastikan IP keluar proxy sama.';
    }

    const snippet = String(body || '').replace(/\s+/g, ' ').slice(0, 160);
    const err = new Error(
        `Cloudflare blocked HTTP ${status} for ${url}. ${cause} ${hint} Body: ${snippet || '(empty)'}`
    );
    err.name = 'CloudflareBlockedError';
    err.code = 'WIBUKU_CF_BLOCKED';
    err.status = status;
    err.url = url;
    err.hint = hint;
    return err;
}

function badJsonError(url, status, body) {
    const snippet = String(body || '').replace(/\s+/g, ' ').slice(0, 160);
    const err = new Error(
        `Upstream returned non-JSON (HTTP ${status}) for ${url}. Kemungkinan HTML error WAF, base URL/namespace salah, atau struktur endpoint berubah. Body: ${snippet}`
    );
    err.name = 'UpstreamFormatError';
    err.code = 'WIBUKU_BAD_JSON';
    err.status = status;
    err.url = url;
    return err;
}

export async function request(path) {
    const url = buildUrl(path);
    const ua = cfg.userAgent || APK_UA;

    if (cfg.cfClearance) plantClearance(url);

    const headers = {
        'user-agent': ua,
        accept: 'application/json',
        referer: `${cfg.baseUrl.replace(/\/+$/, '')}/`
    };

    const options = {
        url,
        method: 'GET',
        headers,
        headerGeneratorOptions: {
            devices: ['mobile'],
            operatingSystems: ['android'],
            locales: ['en-US'],
            browsers: ['chrome'],
            userAgents: [ua]
        },
        cookieJar: cfg.jar,
        proxyUrl: cfg.proxyUrl || undefined,
        throwHttpErrors: false,
        responseType: 'text',
        timeout: { request: cfg.timeout }
    };

    const transport = cfg.transport || ((o) => gotScraping(o));
    const res = await transport(options);
    const status = res.statusCode ?? res.status;
    const body = typeof res.body === 'string' ? res.body : String(res.body ?? '');

    if (looksLikeWaf(body, status) && !(status >= 200 && status < 300 && !body.trim().startsWith('<'))) {
        throw wafError(url, status, body);
    }

    if (status < 200 || status >= 300) {
        throw new Error(`HTTP ${status} - ${url} - ${body.replace(/\s+/g, ' ').slice(0, 160)}`);
    }

    if (body.trim().startsWith('<')) throw badJsonError(url, status, body);

    try {
        return JSON.parse(body);
    } catch {
        throw badJsonError(url, status, body);
    }
}

// Test seam: lets the offline check confirm cf_clearance actually landed in
// the shared jar (got-scraping attaches the jar internally).
export function cookieHeaderFor(url) {
    try {
        return cfg.jar.getCookieStringSync(url);
    } catch {
        return '';
    }
}
