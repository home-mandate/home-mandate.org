import { describe, expect, it } from 'vitest';
import { checkIndexNowKey, checkRobots, llmsFullTxt, llmsTxt, pageInfo, pageText, sitemapXml, type PageInfo } from '../scripts/lib/sitemap.ts';

const head = (inner: string) => `<!doctype html><html lang="en"><head>${inner}</head><body></body></html>`;
const imprint = head(
	'<title>Imprint – Home-Mandate</title>' +
		'<meta name="description" content="Who runs the site &amp; how to reach us."/>' +
		'<link rel="canonical" href="https://home-mandate.org/imprint/"/>' +
		'<link rel="alternate" hreflang="en" href="https://home-mandate.org/imprint/"/>' +
		'<link rel="alternate" hreflang="de" href="https://home-mandate.org/de/imprint/"/>' +
		'<link rel="alternate" hreflang="x-default" href="https://home-mandate.org/imprint/"/>'
);

const page = (canonical: string | undefined, extra: Partial<PageInfo> = {}): PageInfo => ({
	canonical,
	alternates: [],
	title: 'T',
	description: 'D',
	noindex: false,
	...extra
});

describe('pageInfo', () => {
	it('reads canonical, alternates, title and description of a built page', () => {
		expect(pageInfo(imprint)).toEqual({
			canonical: 'https://home-mandate.org/imprint/',
			alternates: [
				{ hreflang: 'en', href: 'https://home-mandate.org/imprint/' },
				{ hreflang: 'de', href: 'https://home-mandate.org/de/imprint/' },
				{ hreflang: 'x-default', href: 'https://home-mandate.org/imprint/' }
			],
			title: 'Imprint – Home-Mandate',
			description: 'Who runs the site & how to reach us.',
			noindex: false
		});
	});

	it('reads the date of the last change when the page names one', () => {
		expect(pageInfo(head('<meta property="article:modified_time" content="2026-10-21"/>')).modified).toBe('2026-10-21');
		expect(pageInfo(imprint)).not.toHaveProperty('modified');
	});

	it('notices pages that ask not to be indexed', () => {
		expect(pageInfo(head('<meta name="robots" content="noindex" />')).noindex).toBe(true);
	});

	it('returns no canonical and empty texts when the page has none', () => {
		expect(pageInfo(head(''))).toEqual({ canonical: undefined, alternates: [], title: '', description: '', noindex: false });
	});
});

describe('sitemapXml', () => {
	it('lists every indexable page once with its language versions', () => {
		const xml = sitemapXml([pageInfo(imprint)]);
		expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
		expect(xml).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
		expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
		expect(xml).toContain('<loc>https://home-mandate.org/imprint/</loc>');
		expect(xml).toContain('<xhtml:link rel="alternate" hreflang="de" href="https://home-mandate.org/de/imprint/"/>');
		expect(xml).toContain('<xhtml:link rel="alternate" hreflang="x-default" href="https://home-mandate.org/imprint/"/>');
	});

	it('leaves out noindex pages and pages without canonical, and lists duplicates once', () => {
		const xml = sitemapXml([
			page('https://home-mandate.org/b/'),
			page('https://home-mandate.org/a/'),
			page('https://home-mandate.org/a/'),
			page('https://home-mandate.org/hidden/', { noindex: true }),
			page(undefined)
		]);
		expect(xml.match(/<url>/g)).toHaveLength(2);
		expect(xml).not.toContain('hidden');
		expect(xml.indexOf('/a/')).toBeLessThan(xml.indexOf('/b/'));
	});

	it('names the last change only where the page has a date', () => {
		const xml = sitemapXml([page('https://home-mandate.org/spec/v0/', { modified: '2026-10-21' }), page('https://home-mandate.org/faq/')]);
		expect(xml).toContain('<loc>https://home-mandate.org/spec/v0/</loc>\n\t\t<lastmod>2026-10-21</lastmod>');
		expect(xml.match(/<lastmod>/g)).toHaveLength(1);
	});

	it('escapes XML special characters', () => {
		expect(sitemapXml([page('https://home-mandate.org/?a=1&b=2')])).toContain('<loc>https://home-mandate.org/?a=1&amp;b=2</loc>');
	});

	it('refuses addresses outside the site', () => {
		expect(() => sitemapXml([page('https://evil.example/')])).toThrow(/outside/);
	});
});

describe('llmsTxt', () => {
	const pages = [
		page('https://home-mandate.org/', { title: 'Home-Mandate – AI is coming home.', description: 'Open standard.' }),
		page('https://home-mandate.org/faq/', { title: 'Frequently asked questions – Home-Mandate', description: 'Short answers.' }),
		page('https://home-mandate.org/de/faq/', { title: 'Häufige Fragen – Home-Mandate', description: 'Kurze Antworten.' }),
		page('https://home-mandate.org/contact/sent/', { noindex: true })
	];
	const site = { name: 'Home-Mandate', summary: 'Open standard for AI agents at home.', languages: ['en', 'de'] };

	it('starts with the site name and its summary', () => {
		expect(llmsTxt(pages, site).startsWith('# Home-Mandate\n\n> Open standard for AI agents at home.\n')).toBe(true);
	});

	it('lists the English indexable pages with title and description', () => {
		const text = llmsTxt(pages, site);
		expect(text).toContain('- [Frequently asked questions](https://home-mandate.org/faq/): Short answers.');
		expect(text).not.toContain('/de/faq/');
		expect(text).not.toContain('contact/sent');
	});

	it('puts the sections first, then the explaining pages; the rest under Optional', () => {
		const text = llmsTxt([...pages, page('https://home-mandate.org/imprint/', { title: 'Imprint' }), page('https://home-mandate.org/status/', { title: 'Status' })], site);
		const order = ['## Start here', 'https://home-mandate.org/)', 'https://home-mandate.org/status/)', '## Explained', 'https://home-mandate.org/faq/)', '## Optional', 'https://home-mandate.org/imprint/)'];
		const at = order.map((part) => text.indexOf(part));
		expect(at.every((i) => i >= 0)).toBe(true);
		expect([...at].sort((a, b) => a - b)).toEqual(at);
		expect(text).not.toContain('## For implementers');
	});

	it('names the full text, the data as JSON and the other languages', () => {
		const text = llmsTxt(pages, site);
		expect(text).toContain('The full text of these pages: https://home-mandate.org/llms-full.txt');
		expect(text).toContain('Versions and conformance results as JSON: https://home-mandate.org/status.json');
		expect(text).toContain('The same pages in other languages, under the same paths: https://home-mandate.org/de/');
	});
});

describe('pageText', () => {
	it('keeps the main content as plain text with headings and list items', () => {
		const html =
			'<header><a href="/">Home</a></header><main id="main"><nav><a href="#a">Contents</a></nav>' +
			'<h1 class="x">Why &amp; how</h1><p>One <a href="/b/">link<span class="visually-hidden"> (opens another website)</span></a>.</p>' +
			'<svg aria-hidden="true"><text>icon</text></svg><ul><li>first</li><li>second</li></ul>' +
			'<h2 id="a"><span class="num">1</span> <span class="title">Goal</span></h2><button>Copy</button><script>x()</script></main><footer>Imprint</footer>';
		expect(pageText(html)).toBe('# Why & how\n\nOne link.\n\n- first\n- second\n\n## 1 Goal');
	});

	it('keeps table cells and inline elements next to each other apart', () => {
		const html = '<main><table><tr><th>Name</th><!--[--><th>Version</th></tr><!--]--><tr><td>spec</td><td>v0.2.0</td></tr></table><p>Signatures<span>not claimed</span></p><p><a href="/a">Report (process)</a><a href="/b">Report (HTTP)</a></p></main>';
		expect(pageText(html)).toBe('Name | Version\nspec | v0.2.0\n\nSignatures not claimed\n\nReport (process) Report (HTTP)');
	});

	it('is empty for a page without main content', () => {
		expect(pageText('<html><body><p>x</p></body></html>')).toBe('');
	});
});

describe('llmsFullTxt', () => {
	const site = { name: 'Home-Mandate', summary: 'Open standard.', languages: ['en', 'de'] };
	it('puts the text of every English indexable page under its title and address', () => {
		const text = llmsFullTxt(
			[
				{ info: page('https://home-mandate.org/faq/', { title: 'FAQ – Home-Mandate' }), text: '# FAQ\n\nAnswers.' },
				{ info: page('https://home-mandate.org/de/faq/', { title: 'Fragen – Home-Mandate' }), text: 'Antworten.' },
				{ info: page('https://home-mandate.org/old/', { noindex: true }), text: 'Old.' }
			],
			site
		);
		expect(text.startsWith('# Home-Mandate\n\n> Open standard.\n')).toBe(true);
		expect(text).toContain('---\n\nSource: https://home-mandate.org/faq/\n\n# FAQ\n\nAnswers.\n');
		expect(text).not.toContain('Antworten');
		expect(text).not.toContain('Old.');
	});

	it('follows the order of llms.txt: the sections before the rest', () => {
		const text = llmsFullTxt(
			[
				{ info: page('https://home-mandate.org/changelog/', { title: 'Changelog' }), text: 'Changes.' },
				{ info: page('https://home-mandate.org/standard/', { title: 'Standard' }), text: 'The standard.' }
			],
			site
		);
		expect(text.indexOf('The standard.')).toBeLessThan(text.indexOf('Changes.'));
	});
});

describe('checkRobots', () => {
	it('requires the sitemap address', () => {
		expect(checkRobots('User-agent: *\nAllow: /\nSitemap: https://home-mandate.org/sitemap.xml\n')).toEqual([]);
		expect(checkRobots('User-agent: *\nAllow: /\n').join()).toMatch(/Sitemap/);
	});

	it('must not shut out any crawler from the whole site', () => {
		expect(checkRobots('User-agent: *\nDisallow: /\nSitemap: https://home-mandate.org/sitemap.xml\n').join()).toMatch(/Disallow: \//);
	});
});

describe('checkIndexNowKey', () => {
	it('accepts a key of 8 to 128 letters, digits and dashes', () => {
		expect(checkIndexNowKey('0123456789abcdef0123456789abcdef\n')).toEqual([]);
	});
	it.each(['', 'short', 'with space inside', 'ü'.repeat(10), 'a'.repeat(129)])('rejects %j', (key) => {
		expect(checkIndexNowKey(key).join()).toMatch(/indexnow\.txt/);
	});
});
