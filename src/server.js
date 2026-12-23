import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { normalize } from './domain/normalize.js';
import { getUsage } from './api/usage.js';

const dataset = normalize(JSON.parse(readFileSync(new URL('../data/service-usage.json', import.meta.url), 'utf8')));
const assets = new Map([
  ['/', ['../public/index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['../public/styles.css', 'text/css; charset=utf-8']],
  ['/app.js', ['../public/app.js', 'text/javascript; charset=utf-8']]
].map(([path, [file, type]]) => [path, { body: readFileSync(new URL(file, import.meta.url)), type }]));

const server = createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
  res.setHeader('Cache-Control', 'no-store');
  const json = (status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(body));
  };
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return json(405, { error: 'Method not allowed.' });
  }
  let url;
  try { url = new URL(req.url, 'http://localhost'); }
  catch { return json(400, { error: 'Invalid request.' }); }
  if (url.pathname === '/api/usage') {
    try { return json(200, getUsage(dataset, url.searchParams)); }
    catch (error) { return json(400, { error: error.message }); }
  }
  const asset = assets.get(url.pathname);
  if (!asset) return json(404, { error: 'Not found.' });
  res.writeHead(200, { 'Content-Type': asset.type });
  res.end(asset.body);
});

const port = Number(process.env.PORT || 3000);
server.listen(port, '127.0.0.1', () => console.log(`Dashboard listening at http://127.0.0.1:${server.address().port}`));
