// Offline contract check: exercises URL building, error handling, and stream
// shaping with a stubbed fetch — no network, no live-API dependency.
import assert from 'node:assert/strict';
import * as wibuku from './wibuku.js';

const calls = [];
let payload = {};

globalThis.fetch = async (url, opts) => {
    calls.push({ url, headers: opts && opts.headers });
    return {
        ok: true,
        status: 200,
        statusText: 'OK',
        text: async () => JSON.stringify(payload)
    };
};

wibuku.configure({ baseUrl: 'https://front.wibuku.app/', namespace: 'wibuku/v1' });

await wibuku.ongoing(2);
assert.match(calls.at(-1).url, /^https:\/\/front\.wibuku\.app\/wp-json\/wibuku\/v1\/anime\/home\?page=2$/);
assert.equal(calls.at(-1).headers.Accept, 'application/json');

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

// error path
globalThis.fetch = async () => ({ ok: false, status: 403, statusText: 'Forbidden', text: async () => 'blocked' });
await assert.rejects(() => wibuku.ongoing(), /HTTP 403/);

console.log('selfcheck: 5 functions, URL building, stream shaping, error path — all pass');
