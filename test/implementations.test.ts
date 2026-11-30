import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { IMPLEMENTATIONS } from '../src/lib/content/implementations';
import { conformanceRun, isPassed } from '../src/lib/implement/verified';

describe('implementation list', () => {
	it('has unique names, https links and a release tag as spec version', () => {
		const names = IMPLEMENTATIONS.map((i) => i.name);
		expect(new Set(names).size).toBe(names.length);
		for (const impl of IMPLEMENTATIONS) {
			expect(impl.url).toMatch(/^https:\/\//);
			expect(impl.spec).toMatch(/^v[0-9]+\.[0-9]+\.[0-9]+(-[a-z]+\.[0-9]+)?$/);
			expect(impl.kinds.length).toBeGreaterThan(0);
		}
	});
	it('points guides at pages of this site', () => {
		for (const { guide } of IMPLEMENTATIONS) {
			if (guide === undefined) continue;
			expect(guide).toMatch(/^\/[a-z0-9-/]+\/$/);
			expect(existsSync(new URL(`../src/routes${guide}+page.svelte`, import.meta.url))).toBe(true);
		}
	});
});

describe('verified conformance', () => {
	const verified = { a: { run: 'https://r/a', classes: { evaluator: { cases: 3, passed: 3 } } } };
	it('passes only classes a checked report backs', () => {
		expect(isPassed(verified, 'a', 'evaluator')).toBe(true);
		expect(isPassed(verified, 'a', 'pdp')).toBe(false);
		expect(isPassed(verified, 'b', 'evaluator')).toBe(false);
	});
	it('links the run of a checked entry only', () => {
		expect(conformanceRun(verified, 'a')).toBe('https://r/a');
		expect(conformanceRun(verified, 'b')).toBeUndefined();
	});
});
