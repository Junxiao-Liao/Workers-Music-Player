import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { workerAssets, workerOptions } from './vite.worker.ts';
import { sharedChunks } from './vite.chunks.ts';
import { preloadedWith } from './vite.preload.ts';

export default defineConfig({
	worker: workerOptions,
	build: {
		modulePreload: { polyfill: false, resolveDependencies: preloadedWith },
		rolldownOptions: { output: { codeSplitting: { groups: sharedChunks } } }
	},
	plugins: [
		react(),
		VitePWA({
			registerType: 'autoUpdate',
			includeAssets: ['brand.svg', 'icons/*.png'],
			manifest: {
				name: 'Workers Music Player',
				short_name: 'Music',
				description: 'Private music player',
				start_url: '/',
				scope: '/',
				display: 'standalone',
				background_color: '#0e0f10',
				theme_color: '#0e0f10',
				icons: [
					{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
					{ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
					{ src: '/icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
					{ src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
				]
			},
			workbox: {
				navigateFallback: '/index.html',
				globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
				globIgnores: [`${workerAssets}/**`]
			}
		})
	],
	server: {
		port: 5173,
		proxy: {
			'/api': 'http://localhost:8787'
		}
	}
});
