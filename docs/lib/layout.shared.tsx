import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { asset, repo } from './site';

export function baseOptions(): BaseLayoutProps {
	return {
		nav: {
			title: (
				<>
					<img src={asset('/logo.svg')} alt="" width={24} height={24} />
					<span className="font-semibold">deckle</span>
				</>
			),
		},
		githubUrl: repo,
		links: [
			{ text: 'Guide', url: '/guide/getting-started', active: 'nested-url', on: 'nav' },
			{ text: 'Reference', url: '/reference/config', active: 'nested-url', on: 'nav' },
			{ text: 'npm', url: 'https://www.npmjs.com/package/deckle-tokens', external: true },
		],
	};
}
