import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// Section 1 (/standard/): the standard in everyday words.
const LANGUAGES = [
	{ tag: 'en', prefix: '', title: 'An open standard for what AI may do in your home.' },
	{ tag: 'de', prefix: '/de', title: 'Ein offener Standard dafür, was KI in deinem Zuhause darf.' }
];

for (const lang of LANGUAGES) {
	test.describe(`${lang.tag} /standard/`, () => {
		test('has one h1, the sections and the links to the details', async ({ page }) => {
			await page.goto(`${lang.prefix}/standard/`);
			await expect(page.getByRole('heading', { level: 1 })).toHaveText(lang.title);
			for (const id of ['standard-problem', 'standard-what', 'standard-gain', 'standard-flow', 'standard-parts', 'standard-open', 'standard-everyday']) {
				await expect(page.locator(`section[aria-labelledby="${id}"] h2#${id}`)).toHaveCount(1);
			}
			for (const path of ['/how-it-works/', '/status/', '/everyday/', '/implementations/', '/why/', '/security/', '/faq/']) {
				await expect(page.locator(`main a[href="${lang.prefix}${path}"]`).first()).toBeVisible();
			}
			// The full texts of the specifications are technical: linked from /status/, not from here.
			await expect(page.locator(`main a[href="${lang.prefix}/spec/v0/"], main a[href="${lang.prefix}/relay/v0/"]`)).toHaveCount(0);
			// For engineers: the text of each specification on GitHub, not the front page of its repository.
			await expect(page.locator('main a[href^="https://github.com/home-mandate/spec/blob/v"][href$="/SPEC-v0.md"]')).toHaveCount(1);
			await expect(page.locator('main a[href^="https://github.com/home-mandate/relay-spec/blob/v"][href$="/RELAY-v0.md"]')).toHaveCount(1);
		});

		test('the diagram is a list that reads without the drawing', async ({ page }) => {
			await page.goto(`${lang.prefix}/standard/`);
			const figure = page.locator('section[aria-labelledby="standard-flow"] figure');
			await expect(figure.locator('figcaption')).toHaveCount(1);
			await expect(figure.locator(':scope > ol > li')).toHaveCount(3);
			await expect(figure.locator(':scope > ol > li > ol > li')).toHaveCount(3);
		});

		test('names the implementations from the data of /status/', async ({ page }) => {
			await page.goto(`${lang.prefix}/standard/`);
			await expect(page.locator('section[aria-labelledby="standard-open"] dd').filter({ hasText: 'Home Assistant, TypeScript' })).toHaveCount(1);
		});

		test('has no accessibility violations', async ({ page }, info) => {
			test.skip(info.project.name === 'no-js', 'axe needs JavaScript');
			await page.goto(`${lang.prefix}/standard/`);
			const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
			expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
		});

		test('on a phone the chain runs top to bottom and nothing scrolls sideways', async ({ page }, info) => {
			test.skip(info.project.name !== 'mobile', 'narrow screens only');
			await page.setViewportSize({ width: 375, height: 800 });
			await page.goto(`${lang.prefix}/standard/`);
			expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
			const boxes = await page.locator('section[aria-labelledby="standard-flow"] figure > ol > li').evaluateAll((items) => items.map((li) => li.getBoundingClientRect().top));
			expect(boxes).toEqual([...boxes].sort((a, b) => a - b));
			expect(new Set(boxes).size).toBe(boxes.length);
		});
	});
}
