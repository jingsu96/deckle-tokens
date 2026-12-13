import { defineConfig } from 'vitepress';

export default defineConfig({
	title: 'deckle',
	description: 'W3C DTCG design tokens built into CSS and kept in step with Paper.',
	base: '/deckle-tokens/',
	lang: 'en-GB',
	cleanUrls: true,
	lastUpdated: true,
	head: [
		['link', { rel: 'icon', type: 'image/svg+xml', href: '/deckle-tokens/logo.svg' }],
		['meta', { name: 'theme-color', content: '#4f46e5' }],
	],
	themeConfig: {
		logo: '/logo.svg',
		nav: [
			{ text: 'Guide', link: '/guide/getting-started', activeMatch: '/guide/' },
			{ text: 'Reference', link: '/reference/config', activeMatch: '/reference/' },
			{ text: 'Changelog', link: 'https://github.com/jingsu96/deckle-tokens/blob/main/CHANGELOG.md' },
		],
		sidebar: {
			'/guide/': [
				{
					text: 'Introduction',
					items: [
						{ text: 'Why deckle', link: '/guide/why' },
						{ text: 'Getting started', link: '/guide/getting-started' },
					],
				},
				{
					text: 'Guides',
					items: [
						{ text: 'Writing tokens', link: '/guide/tokens' },
						{ text: 'Themes and contexts', link: '/guide/themes-and-contexts' },
						{ text: 'Syncing with Paper', link: '/guide/paper-sync' },
						{ text: 'Lint and PostCSS', link: '/guide/lint-and-postcss' },
						{ text: 'Contrast checks', link: '/guide/contrast' },
						{ text: 'Adopting deckle', link: '/guide/adopting' },
						{ text: 'Limits', link: '/guide/limits' },
					],
				},
			],
			'/reference/': [
				{
					text: 'Reference',
					items: [
						{ text: 'Config', link: '/reference/config' },
						{ text: 'CLI', link: '/reference/cli' },
						{ text: 'API', link: '/reference/api' },
						{ text: 'Output files', link: '/reference/output' },
					],
				},
			],
		},
		socialLinks: [
			{ icon: 'github', link: 'https://github.com/jingsu96/deckle-tokens' },
			{ icon: 'npm', link: 'https://www.npmjs.com/package/deckle-tokens' },
		],
		editLink: {
			pattern: 'https://github.com/jingsu96/deckle-tokens/edit/main/docs/:path',
			text: 'Suggest a change to this page',
		},
		search: { provider: 'local' },
		footer: {
			message: 'MIT licence. Not affiliated with Paper.',
			copyright: '© 2026 Jing Su',
		},
	},
});
