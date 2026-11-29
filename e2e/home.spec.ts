import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const LANGUAGES = [
	{
		tag: 'en',
		prefix: '',
		title: 'AI is coming home. Decide what it may do.',
		install: 'Get started with Home Assistant',
		tryIt: 'Try it first',
		words: ['yes', 'yes', 'yes', 'ask first', 'no', 'no'],
		footerSource: 'Source code of this website'
	},
	{
		tag: 'de',
		prefix: '/de',
		title: 'KI kommt nach Hause. Bestimme, was sie darf.',
		install: 'Mit Home Assistant loslegen',
		tryIt: 'Erst ausprobieren',
		words: ['ja', 'ja', 'ja', 'erst fragen', 'nein', 'nein'],
		footerSource: 'Quellcode dieser Website'
	}
];

function watch(page: Page): string[] {
	const problems: string[] = [];
	page.on('console', (msg) => {
		if (msg.type() === 'error') problems.push(msg.text());
	});
	page.on('pageerror', (err) => problems.push(err.message));
	return problems;
}

for (const lang of LANGUAGES) {
	test.describe(`home ${lang.tag}`, () => {
		test('hero leads to the install guide and to the playground', async ({ page }) => {
			const problems = watch(page);
			await page.goto(`${lang.prefix}/`);
			await expect(page.getByRole('heading', { level: 1 })).toHaveText(lang.title);
			await expect(page.getByRole('link', { name: lang.install })).toHaveAttribute('href', `${lang.prefix}/implementations/home-assistant/#install`);
			await expect(page.getByRole('link', { name: lang.tryIt })).toHaveAttribute('href', `${lang.prefix}/playground/`);
			await expect(page.locator('section[aria-labelledby="home-title"] ul.facts > li')).toHaveCount(3);
			expect(problems).toEqual([]);
		});

		test('mandate card shows six rules in everyday words with the colours of the decisions', async ({ page }) => {
			await page.goto(`${lang.prefix}/`);
			const rows = page.locator('figure li');
			await expect(rows).toHaveCount(6);
			await expect(rows.locator('.chip')).toHaveText(lang.words);
			await expect(page.locator('figure li[data-rule="r-door"] .chip')).toHaveClass(/ask/);
			await expect(page.locator('figure li[data-rule="default"] .chip')).toHaveClass(/deny/);
		});

		test('three decisions, three scenes, four sections', async ({ page }) => {
			await page.goto(`${lang.prefix}/`);
			await expect(page.locator('[data-decision]')).toHaveCount(3);
			const steps = page.locator('section[aria-labelledby="scenario-title"] ol > li');
			await expect(steps).toHaveCount(3);
			await expect(page.locator('section[aria-labelledby="scenario-title"] [role="img"]')).toHaveCount(3);
			const areas = page.locator('section[aria-labelledby="home-areas"] a[data-area]');
			await expect(areas).toHaveCount(4);
			const hrefs = await areas.evaluateAll((links) => links.map((a) => a.getAttribute('href')));
			expect(hrefs).toEqual([`${lang.prefix}/standard/`, `${lang.prefix}/implementations/home-assistant/`, `${lang.prefix}/playground/`, `${lang.prefix}/status/`]);
		});

		test('every page uses the same footer', async ({ page }) => {
			for (const path of ['/', '/implementations/home-assistant/', '/imprint/']) {
				await page.goto(`${lang.prefix}${path}`);
				const footer = page.getByRole('contentinfo');
				await expect(footer.getByRole('link', { name: lang.footerSource })).toBeVisible();
				for (const target of ['/about/', '/glossary/', '/security/', '/privacy/', '/imprint/']) {
					// The imprint is also linked by the language menu while it is the current page.
					await expect(footer.locator(`a[href="${lang.prefix}${target}"]`).first()).toBeVisible();
				}
			}
		});

		test('has no accessibility violations', async ({ page }, info) => {
			test.skip(info.project.name === 'no-js', 'axe needs JavaScript');
			await page.goto(`${lang.prefix}/`);
			const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
			expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
		});

		test('has no accessibility violations in dark mode', async ({ page }, info) => {
			test.skip(info.project.name === 'no-js', 'axe needs JavaScript');
			await page.emulateMedia({ colorScheme: 'dark' });
			await page.goto(`${lang.prefix}/`);
			const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
			expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
		});
	});
}

test('the lead of the scenes uses the width of the page and wraps only where it must', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	for (const prefix of ['', '/de']) {
		await page.goto(`${prefix}/`);
		const lead = page.locator('section[aria-labelledby="scenario-title"] .lead');
		const lines = await lead.evaluate((el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight));
		expect(lines, prefix || '/').toBeLessThan(1.5);
	}
});

test('home page has no horizontal scroll', async ({ page }) => {
	for (const width of [375, 768, 1024, 1280, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		await page.goto('/de/');
		const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
		expect(overflow, `width ${width}`).toBeLessThanOrEqual(0);
	}
});

test('phone layout: buttons full width, card below the buttons', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 812 });
	await page.goto('/');
	const primary = await page.locator('.hero .btn-primary').boundingBox();
	const secondary = await page.locator('.hero .btn-secondary').boundingBox();
	const card = await page.locator('.hero figure').boundingBox();
	const intro = await page.locator('.hero h1').boundingBox();
	expect(primary!.width).toBeCloseTo(intro!.width, 0);
	expect(secondary!.y).toBeGreaterThan(primary!.y);
	expect(card!.y).toBeGreaterThan(secondary!.y + secondary!.height);
	expect(primary!.height).toBeGreaterThanOrEqual(44);
});
