import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const output = resolve(root, process.argv[2] ?? 'index.html');
const directory = dirname(output);
const standalone = directory === resolve(root);
const vercelPath = resolve(root, 'vercel.json');
const [template, css, icon, font, fontLicense, vercelText, bundle] = await Promise.all([
  readFile(resolve(root, 'src/page.html'), 'utf8'),
  readFile(resolve(root, 'src/styles.css'), 'utf8'),
  readFile(resolve(root, 'public/favicon.svg')),
  readFile(resolve(root, 'public/fonts/display-var.woff2')),
  readFile(resolve(root, 'public/fonts/OFL.txt'), 'utf8'),
  readFile(vercelPath, 'utf8'),
  build({
    absWorkingDir: root,
    entryPoints: ['src/app.js'],
    bundle: true,
    format: 'iife',
    target: 'es2020',
    write: false,
  }),
]);

function render(offline) {
  const fontUrl = offline ? 'data:font/woff2;base64,' + font.toString('base64') : '/fonts/display-var.woff2';
  const iconUrl = offline ? 'data:image/svg+xml;base64,' + icon.toString('base64') : '/favicon.svg';
  const preload = offline ? '' : '<link rel="preload" href="/fonts/display-var.woff2" as="font" type="font/woff2" crossorigin>';
  const styles = css.trimEnd().replace('__DISPLAY_FONT_URL__', () => fontUrl);
  return template
    .replace('__FAVICON_URL__', () => iconUrl)
    .replace('__DOWNLOAD_URL__', () => offline ? '' : './download.html')
    .replace('<!-- DISPLAY_PRELOAD -->', () => preload)
    .replace('/* STYLES */', () => styles)
    .replace('/* APPLICATION */', () => bundle.outputFiles[0].text.trimEnd())
    .replace('<!-- DISPLAY_LICENSE -->', () => offline ? '<!--\n' + fontLicense.trimEnd() + '\n-->' : '');
}

const html = render(standalone);

const vercel = JSON.parse(vercelText);
const header = vercel.headers[0].headers.find(item => item.key === 'Content-Security-Policy');
const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map(([, script]) => "'sha256-" + createHash('sha256').update(script).digest('base64') + "'");
const scriptPolicy = "script-src 'self' " + hashes.join(' ');
const updatedPolicy = header.value.replace(/script-src[^;]*/, scriptPolicy);

if (process.argv.includes('--update-csp')) {
  header.value = updatedPolicy;
  await writeFile(vercelPath, JSON.stringify(vercel, null, 2) + '\n');
} else if (updatedPolicy !== header.value) {
  throw new Error('The inline script hashes changed. Run npm run csp and commit vercel.json.');
}

await mkdir(directory, { recursive: true });
if (!standalone) {
  await cp(resolve(root, 'public'), directory, { recursive: true });
  await writeFile(resolve(directory, 'download.html'), render(true));
}
await writeFile(output, html);
