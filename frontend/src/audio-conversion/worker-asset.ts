import workerUrl from './worker?worker&url';

export { workerUrl };

export const isConverterMissing = (): Promise<boolean> =>
	fetch(workerUrl, { method: 'HEAD' }).then(
		({ status, headers }) => status === 404 || (headers.get('Content-Type')?.startsWith('text/html') ?? false),
		() => false
	);
