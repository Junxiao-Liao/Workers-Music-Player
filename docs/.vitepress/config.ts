import { defineConfig } from 'vitepress';

const base = '/workers-music-player/';
const repository = 'https://github.com/Junxiao-Liao/workers-music-player';

export default defineConfig({
	base,
	title: 'Workers Music Player',
	description: 'A private, shared music library that runs on your own Cloudflare account.',
	lang: 'en',
	cleanUrls: true,
	ignoreDeadLinks: 'localhostLinks',
	cacheDir: './node_modules/.cache/vitepress',
	head: [['link', { rel: 'icon', type: 'image/svg+xml', href: `${base}favicon.svg` }]],
	markdown: { theme: { light: 'github-light-high-contrast', dark: 'github-dark' } },
	themeConfig: {
		nav: [],
		sidebar: [
			{
				text: 'Using it',
				items: [
					{ text: 'Getting started', link: '/getting-started' },
					{ text: 'Sharing a library', link: '/sharing' },
					{ text: 'Adding music', link: '/adding-music' },
					{ text: 'Storage', link: '/storage' }
				]
			},
			{
				text: 'Running it',
				items: [
					{ text: 'Self-hosting', link: '/self-hosting' },
					{ text: 'Architecture', link: '/architecture' }
				]
			}
		],
		socialLinks: [{ icon: 'github', link: repository }],
		outline: { level: 2 }
	}
});
