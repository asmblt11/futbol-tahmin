// veri\*.json lig dosyalarını tek bir veri\veri.js dosyasında toplar (site bunu yükler).
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), 'veri');
const ligler = [];
for (const f of (await readdir(dir)).filter((x) => x.endsWith('.json')).sort()) {
  const d = JSON.parse(await readFile(join(dir, f), 'utf8'));
  if (!Array.isArray(d.matches)) continue; // lig dosyası değil (ör. istatistik.json)
  ligler.push({ id: f.replace('.json', ''), lig: d.lig, cekildi: d.cekildi, matches: d.matches });
}
await writeFile(join(dir, 'veri.js'), 'window.LIG_VERISI = ' + JSON.stringify(ligler) + ';\n');
console.log(`veri\\veri.js yazıldı: ${ligler.length} lig, ${ligler.reduce((a, l) => a + l.matches.length, 0)} maç`);
