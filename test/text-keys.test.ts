// Every text key is used, and the pages of the four sections are complete in German.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = new URL('..', import.meta.url).pathname;

function sourceFiles(dir: string): string[] {
	return readdirSync(join(ROOT, dir), { recursive: true, withFileTypes: true })
		.filter((e) => e.isFile() && /\.(ts|svelte)$/.test(e.name))
		.map((e) => join(e.parentPath, e.name))
		.filter((file) => !/[/\\](paraglide|generated)[/\\]/.test(file));
}

function keysOf(tag: string): Record<string, string> {
	const dir = join(ROOT, 'languages', tag);
	const pages = readdirSync(join(dir, 'pages')).map((f) => JSON.parse(readFileSync(join(dir, 'pages', f), 'utf8')) as Record<string, string>);
	return Object.assign({}, JSON.parse(readFileSync(join(dir, 'messages.json'), 'utf8')) as Record<string, string>, ...pages);
}

const CODE = [...sourceFiles('src'), ...sourceFiles('scripts')].map((file) => readFileSync(file, 'utf8')).join('\n');
// Keys put together at run time, e.g. `cat_${category}`: their prefix counts as a use.
const DYNAMIC = [...new Set([...CODE.matchAll(/`([a-z][a-z0-9]*(?:_[a-z0-9]+)*_)\$\{/g)].map((match) => match[1] as string))];
const PLAYGROUND = 'playground_';

/** A word in the code: not part of a longer key (m.status_report is not m.status_report_http). */
const inCode = (pattern: string): boolean => new RegExp(pattern).test(CODE);

/** Used in code as m.key, as a string, or (playground texts reach the browser without their prefix) by name. */
function isUsed(key: string): boolean {
	if (DYNAMIC.some((prefix) => key.startsWith(prefix))) return true;
	if (inCode(`\\bm\\.${key}\\b`) || inCode(`['"]${key}['"]`)) return true;
	if (!key.startsWith(PLAYGROUND)) return false;
	const name = key.slice(PLAYGROUND.length);
	return DYNAMIC.some((prefix) => name.startsWith(prefix)) || inCode(`\\.${name}\\b`) || inCode(`['"]${name}['"]`) || inCode(`\\b${name}:`);
}

describe('text keys', () => {
	const en = keysOf('en');

	it('are all used by the code (no orphans)', () => {
		expect(Object.keys(en).filter((key) => !key.startsWith('$') && !isUsed(key))).toEqual([]);
	});

	it.each(['home_', 'standard_', 'impls_', 'ha_', 'status_', 'nav_', 'footer_', 'dev_band_', 'band_'])('with prefix %s are complete in German', (prefix) => {
		const de = keysOf('de');
		const missing = Object.keys(en).filter((key) => key.startsWith(prefix) && !de[key]);
		expect(missing).toEqual([]);
	});

	it('of the old navigation and lists are gone', () => {
		for (const key of ['nav_why', 'nav_how', 'nav_spec', 'nav_faq', 'common_status', 'implement_list_title', 'home_impl_title', 'home_start_title']) {
			expect(en[key], key).toBeUndefined();
		}
	});
});
