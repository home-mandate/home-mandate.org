import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// Section 2: /implementations/ and the guardian for Home Assistant.
const REPOSITORY = 'https://github.com/home-mandate/ha-home-mandate';
const GUIDES = [
	`${REPOSITORY}/blob/main/docs/install-ha-os.md#install`,
	`${REPOSITORY}/blob/main/docs/install-ha-os.md#options`,
	`${REPOSITORY}/blob/main/docs/usage.md#first-steps`,
	`${REPOSITORY}/blob/main/docs/agents.md`
];
const LANGUAGES = [
	{ tag: 'en', prefix: '', impls: 'Home-Mandate in your home', ha: 'The guardian for Home Assistant', faq: 'Is this part of Home Assistant?' },
	{ tag: 'de', prefix: '/de', impls: 'Home-Mandate in deinem Zuhause', ha: 'Die Schutzinstanz für Home Assistant', faq: 'Gehört das zu Home Assistant?' }
];

for (const lang of LANGUAGES) {
	test.describe(`${lang.tag} section 2`, () => {
		test('/implementations/ leads to Home Assistant, to adding one and to /status/', async ({ page }) => {
			await page.goto(`${lang.prefix}/implementations/`);
			await expect(page.getByRole('heading', { level: 1 })).toHaveText(lang.impls);
			await expect(page.locator(`main a[href="${lang.prefix}/implementations/home-assistant/"]`)).toHaveCount(1);
			await expect(page.locator(`main a[href="${lang.prefix}/status/"]`)).toHaveCount(1);
			await expect(page.locator('main a[href$="CONTRIBUTING.md#add-an-implementation"]')).toHaveCount(1);
			await expect(page.locator('main table')).toHaveCount(0);
		});

		test('the Home Assistant page has #install with four steps and their guides', async ({ page }) => {
			await page.goto(`${lang.prefix}/implementations/home-assistant/`);
			await expect(page.getByRole('heading', { level: 1 })).toHaveText(lang.ha);
			await expect(page.locator('main a[href="#install"]')).toHaveCount(1);
			const install = page.locator('section#install');
			await expect(install).toHaveCount(1);
			await expect(install.locator('ol > li')).toHaveCount(4);
			for (const [i, guide] of GUIDES.entries()) {
				await expect(install.locator('ol > li').nth(i).locator(`a[href="${guide}"]`)).toHaveCount(1);
			}
			await expect(install.locator('code#ha-repository')).toHaveText(REPOSITORY);
		});

		test('the questions open without JavaScript, the first one is open', async ({ page }) => {
			await page.goto(`${lang.prefix}/implementations/home-assistant/`);
			const details = page.locator('section[aria-labelledby="ha-faq"] details');
			await expect(details).toHaveCount(4);
			await expect(details.first()).toHaveAttribute('open', '');
			await expect(details.first().locator('summary')).toContainText(lang.faq);
			await details.nth(1).locator('summary').click();
			await expect(details.nth(1)).toHaveAttribute('open', '');
		});

		for (const path of ['/implementations/', '/implementations/home-assistant/']) {
			test(`${path} has no accessibility violations`, async ({ page }, info) => {
				test.skip(info.project.name === 'no-js', 'axe needs JavaScript');
				await page.goto(`${lang.prefix}${path}`);
				const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
				expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
			});
			test(`${path} does not scroll sideways on a phone`, async ({ page }, info) => {
				test.skip(info.project.name !== 'mobile', 'narrow screens only');
				await page.setViewportSize({ width: 375, height: 800 });
				await page.goto(`${lang.prefix}${path}`);
				expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
			});
		}
	});
}

test('without JavaScript the address shows, the copy button does not', async ({ page }, info) => {
	test.skip(info.project.name !== 'no-js', 'only without JavaScript');
	await page.goto('/implementations/home-assistant/');
	await expect(page.locator('code#ha-repository')).toBeVisible();
	await expect(page.locator('#install .copy')).toBeHidden();
});

test('the copy button copies the address', async ({ page, context }, info) => {
	test.skip(info.project.name !== 'chromium', 'clipboard permissions in desktop Chromium');
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await page.goto('/implementations/home-assistant/');
	await page.locator('#install .copy').click();
	await expect(page.locator('#install .copy')).toHaveAttribute('data-copied', 'true');
	expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(REPOSITORY);
});
