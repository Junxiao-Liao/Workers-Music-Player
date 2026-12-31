import type { UserConfig } from 'vite';

export const workerAssets = 'assets/workers';

export const workerOptions = {
	format: 'es',
	rolldownOptions: {
		output: {
			entryFileNames: `${workerAssets}/[name]-[hash].js`,
			chunkFileNames: `${workerAssets}/[name]-[hash].js`
		}
	}
} satisfies UserConfig['worker'];
