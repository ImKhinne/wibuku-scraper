import * as wibuku from './wibuku.js';
import fs from 'fs';

async function capture() {
  try {
    const data = {
      ongoing: await wibuku.ongoing(1),
      search: await wibuku.search('naruto', 1),
      detail: await wibuku.detail('naruto'),
      episode: await wibuku.episode('1')
    };
    fs.writeFileSync('samples.json', JSON.stringify(data, null, 2));
  } catch (err) {
    console.error(err);
  }
}
capture();
