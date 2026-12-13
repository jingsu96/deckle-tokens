import { createMDX } from 'fumadocs-mdx/next';

const basePath = '/deckle-tokens';

const withMDX = createMDX();

export default withMDX({
	output: 'export',
	trailingSlash: true,
	basePath,
	assetPrefix: basePath,
	reactStrictMode: true,
	images: { unoptimized: true },
	env: { NEXT_PUBLIC_BASE_PATH: basePath },
});
