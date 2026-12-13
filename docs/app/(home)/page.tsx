import { Card, Cards } from 'fumadocs-ui/components/card';
import Link from 'next/link';
import { asset, repo } from '@/lib/site';

const features = [
	{
		title: 'The W3C format, as written',
		body: 'Token files follow the Design Tokens Format Module 2025.10 and its Resolver Module. Style Dictionary 5 parses them and checks every reference.',
		href: '/guide/tokens',
	},
	{
		title: 'CSS that follows themes',
		body: 'References stay as var(). Tokens that depend on a themeable one are declared again under your theme selector, so one change reaches everything built on it.',
		href: '/guide/themes-and-contexts',
	},
	{
		title: 'Contexts from resolver modifiers',
		body: 'A mode, brand or surface modifier becomes [data-mode="dark"] blocks, with the dependents re-declared so they resolve in the right place.',
		href: '/guide/themes-and-contexts#contexts-from-resolver-modifiers',
	},
	{
		title: 'Two-way sync with Paper',
		body: 'Paper has native tokens and an MCP server but no token plugin or REST API. deckle push and pull fill the gap, with a lock that knows who changed what.',
		href: '/guide/paper-sync',
	},
	{
		title: 'Checks that stop the build',
		body: 'Base, semantic and component tiers, required descriptions and WCAG contrast pairs in every context, all listed at once with a clear fix.',
		href: '/guide/contrast',
	},
	{
		title: 'Lint, PostCSS and tests',
		body: 'A stylelint config made from your tokens refuses raw values and private base tokens. A PostCSS preset adds custom media. A helper checks contrast in your own tests.',
		href: '/guide/lint-and-postcss',
	},
];

export default function HomePage() {
	return (
		<main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-16 px-6 py-16 md:py-24">
			<section className="grid items-center gap-10 md:grid-cols-[1fr_auto]">
				<div className="flex flex-col gap-6">
					<p className="text-sm font-medium text-fd-primary">deckle-tokens</p>
					<h1 className="text-4xl font-semibold tracking-tight md:text-5xl">
						Design tokens, built and kept in step with Paper
					</h1>
					<p className="max-w-2xl text-lg text-fd-muted-foreground">
						W3C DTCG 2025.10 tokens become CSS variables, typed JavaScript and a manifest. A three-way sync keeps them
						agreeing with your Paper file.
					</p>
					<div className="flex flex-wrap gap-3">
						<Link
							href="/guide/getting-started"
							className="rounded-full bg-fd-primary px-5 py-2.5 text-sm font-medium text-fd-primary-foreground"
						>
							Get started
						</Link>
						<Link href="/guide/why" className="rounded-full border px-5 py-2.5 text-sm font-medium">
							Why deckle
						</Link>
						<a href={repo} className="rounded-full border px-5 py-2.5 text-sm font-medium">
							View on GitHub
						</a>
					</div>
					<pre className="w-fit rounded-xl border bg-fd-card px-4 py-3 text-sm">
						<code>npm install --save-dev deckle-tokens</code>
					</pre>
				</div>
				<img src={asset('/logo.svg')} alt="" width={180} height={180} className="hidden md:block" />
			</section>
			<Cards>
				{features.map((f) => (
					<Card key={f.title} title={f.title} href={f.href}>
						{f.body}
					</Card>
				))}
			</Cards>
		</main>
	);
}
