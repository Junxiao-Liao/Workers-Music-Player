import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';

export type RangeServer = {
	origin: string;
	partialResponses: () => string[];
	close: () => Promise<void>;
};

const contentTypes: Record<string, string> = {
	'.html': 'text/html',
	'.js': 'text/javascript',
	'.m4a': 'audio/mp4',
	'.mp3': 'audio/mpeg'
};

const parseRange = (header: string | undefined, size: number): { start: number; end: number } | null => {
	const [, start, end] = /^bytes=(\d+)-(\d*)$/.exec(header ?? '') ?? [];
	return start ? { start: Number(start), end: end ? Math.min(Number(end), size - 1) : size - 1 } : null;
};

export const startRangeServer = async (root: string): Promise<RangeServer> => {
	const partial: string[] = [];
	const server = createServer((request, response) => {
		const { pathname } = new URL(request.url ?? '/', 'http://localhost');
		const file = path.join(root, path.normalize(decodeURIComponent(pathname)));
		const info = statSync(file, { throwIfNoEntry: false });
		if (!info?.isFile()) {
			response.writeHead(404).end();
			return;
		}
		const range = parseRange(request.headers.range, info.size);
		const { start, end } = range ?? { start: 0, end: info.size - 1 };
		if (range) partial.push(`${pathname} ${start}-${end}`);
		response.writeHead(range ? 206 : 200, {
			'content-type': contentTypes[path.extname(file)] ?? 'application/octet-stream',
			'content-length': end - start + 1,
			'accept-ranges': 'bytes',
			...(range ? { 'content-range': `bytes ${start}-${end}/${info.size}` } : {})
		});
		createReadStream(file, { start, end }).pipe(response);
	});
	await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
	return {
		origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
		partialResponses: () => [...partial],
		close: () =>
			new Promise((resolve) => {
				server.closeAllConnections();
				server.close(() => resolve());
			})
	};
};
