import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Provider } from '@/components/provider';
import { asset } from '@/lib/site';
import './global.css';

export const metadata: Metadata = {
	title: { default: 'deckle', template: '%s | deckle' },
	description: 'W3C DTCG design tokens built into CSS and kept in step with Paper.',
	icons: { icon: asset('/logo.svg') },
};

export default function Layout({ children }: { children: ReactNode }) {
	return (
		<html lang="en-GB" suppressHydrationWarning>
			<body className="flex min-h-screen flex-col">
				<Provider>{children}</Provider>
			</body>
		</html>
	);
}
