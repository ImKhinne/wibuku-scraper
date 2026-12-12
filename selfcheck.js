// Offline contract check: exercises URL building, header wiring, error
// handling, and stream shaping with a stubbed transport — no network.
import assert from 'node:assert/strict';
import * as wibuku from './wibuku.js';

const calls = [];
let payload = {};
let status = 200;
let rawBody = null;

wibuku.configure({
    baseUrl: 'https://front.wibuku.app/',
    namespace: 'wibuku/v1',
    transport: async (opts) => {
        calls.push(opts);
        return { statusCode: status, body: rawBody ?? JSON.stringify(payload) };
    }
});

await wibuku.ongoing(2);
assert.match(calls.at(-1).url, /^https:\/\/front\.wibuku\.app\/wp-json\/wibuku\/v1\/anime\/home\?page=2$/);
assert.equal(calls.at(-1).headers.accept, 'application/json');
assert.match(calls.at(-1).headers['user-agent'], /Wibuku\//);
assert.equal(calls.at(-1).headerGeneratorOptions.operatingSystems[0], 'android');

await wibuku.search('solo leveling', 3);
assert.match(calls.at(-1).url, /\/anime\/browse\?search=solo%20leveling&page=3$/);

await wibuku.detail(42);
assert.match(calls.at(-1).url, /\/anime\/detail\/42$/);

await wibuku.episode(7);
assert.match(calls.at(-1).url, /\/anime\/episodemeta\/7$/);

payload = { data: { stream_sources: [{ file: 'https://cdn/x.m3u8', quality: '720p' }] } };
const s = await wibuku.stream(7);
assert.equal(s.episodeId, 7);
assert.equal(s.sources.length, 1);
assert.equal(s.sources[0].file, 'https://cdn/x.m3u8');
assert.equal(s.sources[0].quality, '720p');

status = 403;
rawBody = '<html><title>Just a moment...</title></html>';
await assert.rejects(() => wibuku.ongoing(), (e) => e.code === 'WIBUKU_CF_BLOCKED' && /Cloudflare blocked HTTP 403/.test(e.message));

status = 200;
rawBody = '<!DOCTYPE html><html>maintenance</html>';
await assert.rejects(() => wibuku.ongoing(), (e) => e.code === 'WIBUKU_BAD_JSON');

console.log('selfcheck: URL building, APK headers, stream shaping, CF + non-JSON errors — all pass');

// Manual bypass mode: clearance cookie lands in the jar and UA is pinned.
import { cookieHeaderFor } from './src/http.js';
status = 200;
rawBody = JSON.stringify({ ok: true });
wibuku.configure({
    cfClearance: 'tok123',
    userAgent: 'Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile',
    proxyUrl: 'http://127.0.0.1:9'
});
await wibuku.ongoing(1);
const jarCookie = cookieHeaderFor('https://front.wibuku.app/wp-json/wibuku/v1/anime/home?page=1');
assert.match(jarCookie, /cf_clearance=tok123/);
assert.equal(calls.at(-1).headers['user-agent'], 'Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile');
assert.equal(calls.at(-1).headerGeneratorOptions.userAgents[0], 'Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile');
assert.equal(calls.at(-1).proxyUrl, 'http://127.0.0.1:9');

console.log('selfcheck: bypass mode (jar + pinned UA + proxy) — pass');
