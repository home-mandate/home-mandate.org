import { describe, expect, it } from 'vitest';
import { activeNav, NAV } from '../src/lib/nav.ts';

describe('main navigation', () => {
	it('has exactly the four sections, in order', () => {
		expect(NAV.map((item) => item.id)).toEqual(['standard', 'implementations', 'playground', 'status']);
		expect(NAV.map((item) => item.path)).toEqual(['/standard/', '/implementations/', '/playground/', '/status/']);
	});

	it.each([
		['/standard/', 'standard'],
		['/why/', 'standard'],
		['/everyday/', 'standard'],
		['/spec/v0/', 'standard'],
		['/spec/v0/v0.2.0/', 'standard'],
		['/relay/v0/', 'standard'],
		['/relay/v0/v0.1.0/', 'standard'],
		['/glossary/', 'standard'],
		['/implementations/', 'implementations'],
		['/implementations/home-assistant/', 'implementations'],
		['/playground/', 'playground'],
		['/status/', 'status'],
		['/implement/', 'status'],
		['/implement/relay/', 'status'],
		['/how-it-works/', 'standard'],
		['/changelog/', 'status'],
		['/changelog/relay/', 'status'],
		['/relay/errors/', 'status'],
		['/relay/errors/bad-request/', 'status']
	])('marks %s as %s', (path, id) => {
		expect(activeNav(path)).toBe(id);
	});

	it.each(['/', '/faq/', '/about/', '/security/', '/contact/', '/imprint/', '/privacy/', '/mandate/v0/'])('marks no section on %s', (path) => {
		expect(activeNav(path)).toBeUndefined();
	});
});
