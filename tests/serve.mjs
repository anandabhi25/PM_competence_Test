import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const vercel = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
const headers = Object.fromEntries(vercel.headers[0].headers.map(({key, value}) => [key, value]));
const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/download.html', ['download.html', 'text/html; charset=utf-8']],
  ['/favicon.svg', ['favicon.svg', 'image/svg+xml']],
  ['/og.png', ['og.png', 'image/png']],
  ['/fonts/display-var.woff2', ['fonts/display-var.woff2', 'font/woff2']],
]);

createServer(async (request, response) => {
  const file = files.get(new URL(request.url, 'http://127.0.0.1:4178').pathname);
  if (!file) {
    response.writeHead(404).end();
    return;
  }

  const [path, type] = file;
  try {
    const body = await readFile(resolve(vercel.outputDirectory, path));
    response.writeHead(200, { ...headers, 'Content-Type': type }).end(body);
  } catch {
    response.writeHead(500).end();
  }
}).listen(4178, '127.0.0.1');
