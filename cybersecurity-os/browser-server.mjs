import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { createWorker } from './runtime.mjs';
const worker = createWorker(readFileSync(new URL('./hub.html', import.meta.url), 'utf8'));
for (const [port, host] of [[8787, 'cybersecurity.jussco.company'], [8788, 'proofprint.jussco.company']]) {
  createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'https://' + host);
      if (url.hostname !== host) { res.writeHead(400); res.end(); return; }
      const response = await worker.fetch(new Request(url, { method: req.method }));
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch { res.writeHead(500); res.end('Local test adapter error'); }
  }).listen(port, '127.0.0.1');
}
