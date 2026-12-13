import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const base = '/deckle-tokens';
const root = new URL('./out', import.meta.url).pathname;
const port = Number(process.env.PORT ?? 3001);
const types = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript',
	'.css': 'text/css',
	'.svg': 'image/svg+xml',
	'.json': 'application/json',
	'.txt': 'text/plain; charset=utf-8',
	'.woff2': 'font/woff2',
};

const find = (path) =>
	[path, `${path}.html`, join(path, 'index.html')].find((p) => existsSync(p) && statSync(p).isFile());

createServer((req, res) => {
	const url = decodeURIComponent((req.url ?? '/').split('?')[0]);
	if (url === '/' || url === '') {
		res.writeHead(302, { location: `${base}/` }).end();
		return;
	}
	if (!url.startsWith(base)) {
		res.writeHead(404).end('Not found: the site lives under /deckle-tokens/');
		return;
	}
	const file = find(join(root, normalize(url.slice(base.length) || '/')));
	const served = file ?? join(root, '404.html');
	res.writeHead(file ? 200 : 404, { 'content-type': types[extname(served)] ?? 'application/octet-stream' });
	createReadStream(served).pipe(res);
}).listen(port, () => process.stdout.write(`http://localhost:${port}${base}/\n`));
