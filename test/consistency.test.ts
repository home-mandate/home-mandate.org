// Data that must agree with the imported specification.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { vocabulary } from '@home-mandate/spec/browser';
import { spec } from '../src/lib/generated/spec.ts';
import { status } from '../src/lib/generated/status.ts';

const lock = JSON.parse(readFileSync('spec.lock.json', 'utf8')) as { versions: { tag: string }[] };

it('every implementation on /status/ was tested against a specification version the site imports', () => {
	const tags = lock.versions.map((v) => v.tag);
	for (const impl of status.implementations) expect(tags, impl.repository).toContain(impl.testedSpec);
	expect(status.specLatest).toBe(spec.latest.tag);
});

it('the playground evaluates with the vocabulary of the imported specification', () => {
	const file = JSON.parse(readFileSync(`.spec-cache/${spec.latest.tag}/vocabulary/v0.json`, 'utf8')) as {
		categories: Record<string, unknown>;
	};
	expect(JSON.parse(JSON.stringify(vocabulary))).toEqual(file.categories);
});
