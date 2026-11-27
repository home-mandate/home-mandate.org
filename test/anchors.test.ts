import { describe, expect, it } from 'vitest';
import { headingAnchors } from '../scripts/lib/anchors.ts';
import { HA_GUIDES } from '../src/lib/site.ts';

describe('headingAnchors', () => {
	it('gives the anchors GitHub gives', () => {
		const anchors = headingAnchors('# Home-Mandate as an app\n## Install\n## Options\n### `public_url`\n## First steps\n### 1. Set up approvers\n## Install\n');
		expect([...anchors]).toEqual(['home-mandate-as-an-app', 'install', 'options', 'public_url', 'first-steps', '1-set-up-approvers', 'install-1']);
	});
	it('ignores headings in code fences', () => {
		expect([...headingAnchors('```sh\n# not a heading\n```\n## Real\n')]).toEqual(['real']);
	});
});

describe('the guides of the install steps', () => {
	it('are four files of ha-home-mandate on main', () => {
		expect(HA_GUIDES).toHaveLength(4);
		for (const url of HA_GUIDES) expect(url).toMatch(/^https:\/\/github\.com\/home-mandate\/ha-home-mandate\/blob\/main\/docs\/[a-z-]+\.md(#[a-z0-9-]+)?$/);
	});
});
