/**
 * Paso posterior a `expo export -p web`:
 * recorre dist/, arma la lista del App Shell y genera dist/sw.js a partir de
 * pwa/sw.js. La versión de caché es un hash del contenido, así que cada build
 * con cambios crea una caché nueva y el evento `activate` borra la anterior.
 *
 * Uso: node scripts/build-pwa.mjs   (lo ejecuta `npm run build`)
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const TEMPLATE = join(ROOT, 'pwa', 'sw.js');

if (!existsSync(DIST)) {
  console.error('No existe dist/. Ejecuta primero: npx expo export -p web');
  process.exit(1);
}

// index.html se precachea como "./" (ver la estrategia de navegación en pwa/sw.js).
// metadata.json es interno de Expo y la app no lo usa.
const EXCLUDE = [/^sw\.js$/, /^index\.html$/, /^metadata\.json$/, /\.map$/, /(^|\/)\.DS_Store$/, /^404\.html$/, /^\.nojekyll$/];

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const files = walk(DIST)
  .map((full) => relative(DIST, full).split(sep).join('/'))
  .filter((rel) => !EXCLUDE.some((re) => re.test(rel)))
  .sort();

const hash = createHash('sha256');
for (const rel of files) hash.update(rel).update(readFileSync(join(DIST, rel)));

// "./" representa la raíz de la app (start_url del manifest).
const shell = ['./', ...files.map((f) => `./${f}`)];

// index.html no entra en `files`, pero su contenido sí debe cambiar la versión.
hash.update(readFileSync(join(DIST, 'index.html')));
const version = hash.digest('hex').slice(0, 10);

const sw = readFileSync(TEMPLATE, 'utf8')
  .replaceAll('__CACHE_VERSION__', version)
  .replaceAll('__PRECACHE_MANIFEST__', JSON.stringify(shell, null, 2));
if (sw.includes('__CACHE_VERSION__') || sw.includes('__PRECACHE_MANIFEST__')) {
  console.error('sw.js quedó con marcadores sin reemplazar');
  process.exit(1);
}

writeFileSync(join(DIST, 'sw.js'), sw);
// GitHub Pages: evita que Jekyll ignore la carpeta _expo/ (empieza con "_").
writeFileSync(join(DIST, '.nojekyll'), '');

const kb = files.reduce((sum, f) => sum + statSync(join(DIST, f)).size, 0) / 1024;
console.log(`✓ dist/sw.js generado · caché "tarjeta-qr-${version}" · ${shell.length} entradas (${kb.toFixed(0)} KB)`);
for (const f of shell) console.log('   ', f);
