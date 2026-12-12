import * as wibuku from './wibuku.js';

async function testAll() {
    console.log("Memulai pengujian live endpoint...");
    const endpoints = [
        { name: 'ongoing', fn: () => wibuku.ongoing(1) },
        { name: 'search', fn: () => wibuku.search('naruto', 1) }
    ];

    for (const ep of endpoints) {
        try {
            console.log(`\nTesting ${ep.name}...`);
            const data = await ep.fn();
            console.log(JSON.stringify(data, null, 2).slice(0, 300) + '...');
        } catch (e) {
            console.error(`Gagal ${ep.name}: ${e.message}`);
        }
    }
}

testAll();
