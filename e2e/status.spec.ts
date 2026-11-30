import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// Section 4 (/status/): only values from status.lock.json and the checked reports.
const LOCK = JSON.parse(readFileSync(new URL('../status.lock.json', import.meta.url), 'utf8')) as {
	repositories: { id: string; role: string; releases: { tag: string; reports: { url: string }[] }[] }[];
};
const GENERATED = readFileSync(new URL('../.generated/status.json', import.meta.url), 'utf8');
// Expectations come from the data, so a pull request that pins new releases stays green.
const DATA = JSON.parse(GENERATED) as {
	specLatest: string;
	implementations: { id: string; kind: string; behindLatest: boolean; classes: Record<string, { state: string }> }[];
};
const REPORT_URLS = LOCK.repositories.flatMap((r) => r.releases.flatMap((rel) => rel.reports.map((rep) => rep.url)));
const IMPLEMENTATIONS = LOCK.repositories.filter((r) => r.role === 'implementation');

const LANGUAGES = [
	{ tag: 'en', prefix: '', title: 'Technical status', latest: `latest is ${DATA.specLatest}`, notClaimed: 'not claimed', caption: 'Passed test cases per implementation and conformance class' },
	{ tag: 'de', prefix: '/de', title: 'Technischer Stand', latest: `aktuell ist ${DATA.specLatest}`, notClaimed: 'nicht beansprucht', caption: 'Bestandene Testfälle je Umsetzung und Konformitätsklasse' }
];

for (const lang of LANGUAGES) {
	test.describe(`${lang.tag} /status/`, () => {
		test('shows the specifications, the implementations and the table', async ({ page }) => {
			await page.goto(`${lang.prefix}/status/`);
			await expect(page.getByRole('heading', { level: 1 })).toHaveText(lang.title);
			await expect(page.locator('article[aria-labelledby^="spec-"]')).toHaveCount(2);
			// The full texts of the specifications are reached from here (the technical section).
			for (const path of ['/spec/v0/', '/relay/v0/']) await expect(page.locator(`main a[href="${lang.prefix}${path}"]`)).toHaveCount(1);
			await expect(page.locator('article[aria-labelledby^="impl-"]')).toHaveCount(IMPLEMENTATIONS.length);
			const table = page.locator('table');
			await expect(table.locator('caption')).toHaveText(lang.caption);
			await expect(table.locator('thead th[scope=col]')).toHaveCount(8);
			await expect(table.locator('tbody th[scope=row]')).toHaveCount(IMPLEMENTATIONS.length + 1);
		});

		test('says when an implementation was tested against an older version', async ({ page }) => {
			await page.goto(`${lang.prefix}/status/`);
			for (const impl of DATA.implementations) {
				const card = page.locator(`article[aria-labelledby="impl-${impl.id}"]`);
				if (impl.behindLatest) await expect(card).toContainText(lang.latest);
				else await expect(card).not.toContainText(lang.latest);
				const notClaimed = Object.entries(impl.classes).some(([id, c]) => c.state === 'not-claimed' && (id !== 'pdp' || impl.kind === 'guardian'));
				if (notClaimed) await expect(card).toContainText(lang.notClaimed);
				else await expect(card).not.toContainText(lang.notClaimed);
			}
		});

		test('links every report of the lock file and nothing else as a report', async ({ page }) => {
			await page.goto(`${lang.prefix}/status/`);
			for (const url of REPORT_URLS) await expect(page.locator(`a[href="${url}"]`).first()).toBeVisible();
			const downloads = await page.locator('a[href*="/releases/download/"]').evaluateAll((links) => links.map((a) => a.getAttribute('href')));
			for (const href of downloads) expect(REPORT_URLS).toContain(href);
		});

		test('has no accessibility violations', async ({ page }, info) => {
			test.skip(info.project.name === 'no-js', 'axe needs JavaScript');
			await page.goto(`${lang.prefix}/status/`);
			const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
			expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
		});

		test('on a phone only the table scrolls sideways', async ({ page }, info) => {
			test.skip(info.project.name !== 'mobile', 'narrow screens only');
			await page.setViewportSize({ width: 375, height: 800 });
			await page.goto(`${lang.prefix}/status/`);
			const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
			expect(pageWidth).toBeLessThanOrEqual(0);
			const region = page.getByRole('region', { name: lang.caption });
			expect(await region.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
		});
	});
}

test('the description of /status/ names the current versions from the data', async ({ page, request }) => {
	const data = (await (await request.get('/status.json')).json()) as { specifications: { id: string; version: string }[]; implementations: { id: string; version: string }[] };
	const versions = [...data.specifications, ...data.implementations].filter((e) => ['spec', 'relay-spec', 'ha-home-mandate'].includes(e.id)).map((e) => e.version);
	expect(versions).toHaveLength(3);
	for (const prefix of ['', '/de']) {
		await page.goto(`${prefix}/status/`);
		const description = await page.locator('meta[name="description"]').getAttribute('content');
		for (const version of versions) expect(description, prefix || '/').toContain(version);
	}
});

test('/status.json is the generated data', async ({ request }) => {
	const response = await request.get('/status.json');
	expect(response.status()).toBe(200);
	expect(await response.text()).toBe(GENERATED);
});

test('the footer links /status/ on every page', async ({ page }) => {
	await page.goto('/');
	await expect(page.locator('footer a[href="/status/"]')).toHaveCount(1);
	await page.goto('/de/');
	await expect(page.locator('footer a[href="/de/status/"]')).toHaveCount(1);
});
