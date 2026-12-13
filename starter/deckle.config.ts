import { defineConfig } from 'deckle-tokens';

export default defineConfig({
	resolver: 'tokens/tokens.resolver.json',
	outDir: 'dist',
	extension: 'com.example.tokens',
	themeable: { selector: '[data-theme]' },
	typeRoles: { group: 'type' },
	media: {
		sm: '(max-width: {breakpoint.sm})',
		md: '(max-width: {breakpoint.md})',
		lg: '(max-width: {breakpoint.lg})',
		'above-md': (t) => `(min-width: ${t.number('breakpoint.md') + 1}px)`,
		'can-hover': '(hover: hover) and (pointer: fine)',
		'reduced-motion': '(prefers-reduced-motion: reduce)',
	},
	contrast: [
		{ fg: 'color.text.default', bg: ['color.surface.default', 'color.surface.raised'], min: 7 },
		{ fg: 'color.text.muted', bg: ['color.surface.default', 'color.surface.raised'], min: 4.5 },
		{ fg: 'color.text.danger', bg: 'color.surface.default', min: 4.5 },
		{ fg: 'color.text.on-accent', bg: 'color.action.primary', min: 4.5 },
		{ fg: 'color.text.inverse', bg: 'color.surface.inverse', min: 4.5 },
		{ fg: 'color.accent', bg: 'color.surface.default', min: 4.5 },
		{ fg: 'color.border.field', bg: 'color.surface.default', min: 3 },
		{ fg: 'color.focus', bg: 'color.surface.default', min: 3 },
	],
	paper: {
		file: '',
		lock: 'paper.lock.json',
		inbox: 'semantic/from-paper.tokens.json',
	},
});
