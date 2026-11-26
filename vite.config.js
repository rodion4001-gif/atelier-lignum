import { defineConfig } from 'vite';
import { appendFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const file = resolve(process.env.LIGNUM_BOOKINGS_FILE || '.local/bookings.ndjson');
const fields = { name: 100, contact: 100, instrument: 160 };

async function bookings(req, res, next) {
  if (req.url !== '/api/bookings') return next();
  const reply = (status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  };
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return reply(405, { error: 'method' });
  }
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') return reply(415, { error: 'content_type' });
  let raw = '';
  try {
    for await (const chunk of req.setEncoding('utf8').iterator({ destroyOnReturn: false })) {
      raw += chunk;
      if (Buffer.byteLength(raw) > 8192) {
        req.resume();
        return reply(413, { error: 'size' });
      }
    }
  } catch {
    return reply(400, { error: 'body' });
  }
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return reply(400, { error: 'json' });
  }
  const record = { createdAt: new Date().toISOString() };
  for (const [field, max] of Object.entries(fields)) {
    const value = typeof payload?.[field] === 'string' ? payload[field].trim() : '';
    if (!value || value.length > max) return reply(422, { error: field });
    record[field] = value;
  }
  try {
    await mkdir(dirname(file), { recursive: true });
    await appendFile(file, JSON.stringify(record) + '\n', { mode: 0o600 });
    return reply(201, { saved: true });
  } catch {
    return reply(500, { error: 'storage' });
  }
}

export default defineConfig({
  build: { rolldownOptions: { input: { acoustic: resolve('index.html'), electric: resolve('electric.html') } } },
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.local/**', '**/*.ndjson'] } },
  plugins: [{
    name: 'lignum-booking',
    configureServer(server) { server.middlewares.use(bookings); },
    configurePreviewServer(server) { server.middlewares.use(bookings); },
  }],
});
