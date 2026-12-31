import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { workerOptions } from '../../vite.worker.ts';

export default defineConfig({
	root: fileURLToPath(new URL('.', import.meta.url)),
	base: './',
	worker: workerOptions
});
