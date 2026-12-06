import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const output = resolve(root, process.argv[2] ?? 'index.html');
const [template, styles, bank, bundle] = await Promise.all([
  readFile(resolve(root, 'src/page.html'), 'utf8'),
  readFile(resolve(root, 'src/styles.css'), 'utf8'),
  readFile(resolve(root, 'src/questions.json'), 'utf8'),
  build({
    entryPoints: [resolve(root, 'src/app.js')],
    bundle: true,
    format: 'iife',
    target: 'es2020',
    write: false,
  }),
]);
const html = template
  .replace('/* STYLES */', () => styles.trimEnd())
  .replace('<!-- QUESTION_BANK -->', () => bank.trimEnd().replaceAll('<', '\\u003c'))
  .replace('/* APPLICATION */', () => bundle.outputFiles[0].text.trimEnd());

await mkdir(dirname(output), { recursive: true });
await writeFile(output, html);
