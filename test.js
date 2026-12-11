import * as wibuku from './wibuku.js';

const samples = {};

async function step(name, fn) {
    process.stdout.write(`\n# ${name}\n`);
    try {
        const out = await fn();
        samples[name] = out;
        const preview = JSON.stringify(out, null, 2);
        console.log(preview.slice(0, 600) + (preview.length > 600 ? '\n... (truncated)' : ''));
        return true;
    } catch (e) {
        console.log(`FAIL: ${e.message}`);
        return false;
    }
}

const results = [];
results.push(await step('ongoing', () => wibuku.ongoing()));
results.push(await step('search', () => wibuku.search('naruto')));
results.push(await step('detail', () => wibuku.detail(1)));
results.push(await step('episode', () => wibuku.episode(1)));
results.push(await step('stream', () => wibuku.stream(1)));

const pass = results.filter(Boolean).length;
console.log(`\n=== ${pass}/${results.length} functions returned a response ===`);
if (pass === 0) {
    console.log('\nUpstream blocked. The Wibuku REST API sits behind Cloudflare');
    console.log('(403 for every /wp-json/* path) and its base URL is injected at');
    console.log('runtime. Point the client at a reachable base first:');
    console.log('  WIBUKU_BASE_URL=https://your-base WIBUKU_NAMESPACE=wibuku/v1 node test.js');
    process.exit(1);
}
