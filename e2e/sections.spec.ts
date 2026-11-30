import { expect, test } from '@playwright/test';

// The frame of the four sections: navigation, developer band, old addresses and
// everyday words on the pages for everyone.
const LANGUAGES = [
	{ tag: 'en', prefix: '', nav: ['The standard', 'Implementations', 'Playground', 'Technical'], menu: 'Menu', section: 'Section', footer: 'An independent open-source project.' },
	{ tag: 'de', prefix: '/de', nav: ['Der Standard', 'Umsetzungen', 'Spielwiese', 'Technik'], menu: 'Menü', section: 'Bereich', footer: 'Ein unabhängiges Open-Source-Projekt.' }
];
const ACTIVE: [path: string, entry: number | undefined][] = [
	['/', undefined],
	['/standard/', 0],
	['/spec/v0/', 0],
	['/relay/v0/', 0],
	['/why/', 0],
	['/implementations/', 1],
	['/implementations/home-assistant/', 1],
	['/playground/', 2],
	['/status/', 3],
	['/implement/', 3],
	['/implement/relay/', 3],
	['/how-it-works/', 0],
	['/faq/', undefined]
];
// Pages for everyone: no technical words there (links may still point to technical pages).
const PLAIN_PAGES = ['/', '/standard/', '/implementations/', '/implementations/home-assistant/'];
const TECHNICAL = /\b(OAuth|MCP|TLS|Tokens?|JSON|Hash(es)?|PEP|PDP)\b/;
const OLD_URLS = [
	'/why/',
	'/everyday/',
	'/how-it-works/',
	'/implement/',
	'/implement/relay/',
	'/faq/',
	'/glossary/',
	'/about/',
	'/security/',
	'/contact/',
	'/imprint/',
	'/privacy/',
	'/changelog/',
	'/spec/v0/',
	'/relay/v0/',
	'/relay/errors/',
	'/mandate/v0/',
	'/audit/v0/',
	'/audit/v1/',
	'/audit-checkpoint/v0/',
	'/relay-metadata/v0/',
	'/relay-enrollment/v0/',
	'/implementations/',
	'/implementations/home-assistant/',
	'/playground/'
];

for (const lang of LANGUAGES) {
	test.describe(`${lang.tag} frame`, () => {
		test('the menu has the four sections and marks the current one', async ({ page }, info) => {
			test.skip(info.project.name === 'mobile', 'the desktop menu');
			for (const [path, entry] of ACTIVE) {
				await page.goto(`${lang.prefix}${path}`);
				const links = page.locator('header nav.desktop a');
				await expect(links).toHaveText(lang.nav);
				const current = await links.evaluateAll((all) => all.findIndex((a) => a.getAttribute('aria-current') === 'page'));
				expect(current, path).toBe(entry ?? -1);
			}
		});

		test('the mobile menu opens without JavaScript and lists the four sections', async ({ page }, info) => {
			test.skip(info.project.name !== 'mobile', 'the mobile menu');
			await page.goto(`${lang.prefix}/status/`);
			await page.locator('header details[data-popover="menu"] > summary').click();
			const links = page.locator('.menu-panel nav a.entry:not(.github-row)');
			await expect(links).toHaveText(lang.nav.map((label) => new RegExp(label)));
			await expect(links.nth(3)).toHaveAttribute('aria-current', 'page');
		});

		test('every page shows the developer band with the repositories', async ({ page }) => {
			for (const path of ['/', '/status/', '/spec/v0/']) {
				await page.goto(`${lang.prefix}${path}`);
				const band = page.locator('section[aria-labelledby="dev-band-title"]');
				await expect(band.locator('a')).toHaveCount(4);
				for (const repo of ['spec', 'relay-spec', 'ha-home-mandate']) {
					await expect(band.locator(`a[href="https://github.com/home-mandate/${repo}"]`)).toHaveCount(1);
				}
				await expect(band.locator('a[href="https://github.com/home-mandate"]')).toHaveCount(1);
			}
		});

		test('sections carry no numbers, on the home page and on their own pages', async ({ page }) => {
			await page.goto(`${lang.prefix}/`);
			const labels = page.locator('section[aria-labelledby="home-areas"] .who');
			await expect(labels).toHaveCount(4);
			for (const label of await labels.allInnerTexts()) expect(label).toMatch(new RegExp(`^${lang.section} · \\D+$`));
			for (const path of ['/standard/', '/implementations/', '/implementations/home-assistant/', '/playground/', '/status/']) {
				await page.goto(`${lang.prefix}${path}`);
				await expect(page.locator('main .kicker').first(), path).toHaveText(new RegExp(`^${lang.section} · \\D+$`));
			}
		});

		test('the label of each section card is the label of the page it leads to', async ({ page }) => {
			await page.goto(`${lang.prefix}/`);
			const cards = page.locator('section[aria-labelledby="home-areas"] a[data-area]');
			const labels = await cards.locator('.who').allInnerTexts();
			const hrefs = await cards.evaluateAll((all) => all.map((a) => a.getAttribute('href') ?? ''));
			for (const [i, href] of hrefs.entries()) {
				await page.goto(href);
				await expect(page.locator('main .kicker').first(), href).toHaveText(labels[i] ?? '');
			}
		});

		test('the labels of the section cards stay on one line', async ({ page }) => {
			await page.goto(`${lang.prefix}/`);
			const heights = await page.locator('section[aria-labelledby="home-areas"] .who').evaluateAll((all) =>
				all.map((el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight || '16'))
			);
			for (const lines of heights) expect(lines).toBeLessThan(1.5);
		});

		test('the titles of the section cards stay inside their cards', async ({ page }) => {
			for (const width of [1440, 1280, 1100]) {
				await page.setViewportSize({ width, height: 900 });
				await page.goto(`${lang.prefix}/`);
				const overflow = await page.locator('section[aria-labelledby="home-areas"] a[data-area]').evaluateAll((cards) =>
					cards.map((card) => (card.querySelector('.title') as HTMLElement).getBoundingClientRect().right - card.getBoundingClientRect().right)
				);
				for (const px of overflow) expect(px, `${width}px`).toBeLessThanOrEqual(0);
			}
		});

		test('the footer says what the project is, without naming other projects', async ({ page }) => {
			await page.goto(`${lang.prefix}/`);
			await expect(page.locator('footer')).toContainText(lang.footer);
			await expect(page.locator('footer')).not.toContainText('Home Assistant.');
		});

		test('the pages for everyone use everyday words', async ({ page }) => {
			for (const path of PLAIN_PAGES) {
				await page.goto(`${lang.prefix}${path}`);
				const text = await page.locator('main').innerText();
				expect(text.match(TECHNICAL)?.[0], `${lang.prefix}${path}`).toBeUndefined();
			}
		});
	});
}

test('every section page names its place for search engines (JSON-LD)', async ({ page, request }) => {
	const status = (await (await request.get('/status.json')).json()) as { implementations: { id: string; version: string }[] };
	const ha = status.implementations.find((i) => i.id === 'ha-home-mandate');
	const types: [path: string, type: string | undefined][] = [
		['/standard/', undefined],
		['/implementations/', undefined],
		['/implementations/home-assistant/', 'SoftwareApplication'],
		['/playground/', undefined],
		['/status/', 'Dataset']
	];
	for (const prefix of ['', '/de']) {
		for (const [path, type] of types) {
			await page.goto(`${prefix}${path}`);
			const blocks = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t) as Record<string, unknown>);
			const crumbs = blocks.find((b) => b['@type'] === 'BreadcrumbList') as { itemListElement: { item: string }[] } | undefined;
			expect(crumbs?.itemListElement.at(-1)?.item, `${prefix}${path}`).toBe(`https://home-mandate.org${prefix}${path}`);
			if (type !== undefined) expect(blocks.map((b) => b['@type']), `${prefix}${path}`).toContain(type);
			if (type === 'SoftwareApplication') expect(blocks.find((b) => b['@type'] === type)?.softwareVersion).toBe(ha?.version.slice(1));
		}
	}
});

test('no address is gone', async ({ request }) => {
	for (const path of OLD_URLS) {
		for (const prefix of ['', '/de']) {
			const response = await request.get(`${prefix}${path}`);
			expect(response.status(), `${prefix}${path}`).toBe(200);
		}
	}
});

test('the status band speaks of the standard, not of versions', async ({ page }) => {
	await page.goto('/');
	await expect(page.locator('p.band')).toHaveText('Open standard · First implementation for Home Assistant · Decided in your home');
});
