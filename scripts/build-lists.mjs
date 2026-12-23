// Writes LIST.md and lists/*.md from public/places.json, so that the lists and the map never disagree.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const vite = await createServer({ root, configFile: false, logLevel: 'error', appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, hmr: false, ws: false, watch: null } });
try {
  const { buildCountryList, buildIndexList, LIST_FILES } = await vite.ssrLoadModule('/src/utils/lists.ts');
  const places = JSON.parse(readFileSync(`${root}public/places.json`, 'utf8'));
  writeFileSync(`${root}LIST.md`, buildIndexList(places));
  for (const [country, file] of Object.entries(LIST_FILES)) writeFileSync(root + file, buildCountryList(places, country));
  console.log(`${places.length} places written to LIST.md and ${Object.keys(LIST_FILES).length} country lists`);
} finally {
  await vite.close();
}
