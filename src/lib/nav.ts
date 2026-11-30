// Main navigation: the four sections, paths without language prefix (Paraglide adds it).
export const NAV = [
	{ id: 'standard', path: '/standard/' },
	{ id: 'implementations', path: '/implementations/' },
	{ id: 'playground', path: '/playground/' },
	{ id: 'status', path: '/status/' }
] as const;

export type NavId = (typeof NAV)[number]['id'];

// Pages outside the four paths that belong to a section. The first matching prefix
// wins, so /relay/errors/ (technical) comes before /relay/ (the specification).
const SECTION_OF: [prefix: string, id: NavId][] = [
	['/relay/errors/', 'status'],
	['/implement/', 'status'],
	['/changelog/', 'status'],
	['/why/', 'standard'],
	['/everyday/', 'standard'],
	['/how-it-works/', 'standard'],
	['/spec/', 'standard'],
	['/relay/', 'standard'],
	['/glossary/', 'standard']
];

/** The section a page belongs to; undefined for the home page and pages of the footer. */
export function activeNav(basePath: string): NavId | undefined {
	const own = NAV.find((item) => basePath.startsWith(item.path));
	if (own) return own.id;
	return SECTION_OF.find(([prefix]) => basePath.startsWith(prefix))?.[1];
}
