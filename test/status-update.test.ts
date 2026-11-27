import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseLock, type LockEntry } from '../scripts/lib/status.ts';
import { appendVersion, bindingOf, isNewer, readRelease, updatedEntry, type ApiRelease } from '../scripts/lib/status-update.ts';

const LOCK = JSON.parse(readFileSync(new URL('./fixtures/status/lock.json', import.meta.url), 'utf8')) as { repositories: Record<string, unknown>[] };
const ENTRIES = parseLock(structuredClone(LOCK));
const byId = (id: string): LockEntry => ENTRIES.find((e) => e.id === id) as LockEntry;
const rawOf = (id: string): Record<string, unknown> => LOCK.repositories.find((r) => r.id === id) as Record<string, unknown>;

const HA = 'home-mandate/ha-home-mandate';
const download = (tag: string, file: string): string => `https://github.com/${HA}/releases/download/${tag}/${file}`;
const asset = (tag: string, name: string) => ({ name, browser_download_url: download(tag, name) });
const apiRelease = (over: Partial<ApiRelease> = {}): ApiRelease => ({
	tag_name: 'v0.1.4',
	published_at: '2026-12-01T10:20:30Z',
	draft: false,
	prerelease: false,
	assets: [asset('v0.1.4', 'conformance-report-process.json'), asset('v0.1.4', 'conformance-report-http.json'), asset('v0.1.4', 'ha-home-mandate.tar.gz')],
	...over
});

describe('readRelease', () => {
	it('takes the tag, the day and the conformance reports of a stable release', () => {
		expect(readRelease(HA, apiRelease())).toEqual({
			tag: 'v0.1.4',
			date: '2026-12-01',
			files: [
				{ file: 'conformance-report-http.json', url: download('v0.1.4', 'conformance-report-http.json') },
				{ file: 'conformance-report-process.json', url: download('v0.1.4', 'conformance-report-process.json') }
			]
		});
	});
	it.each([
		['a draft', { draft: true }, /draft or pre-release/],
		['a pre-release', { prerelease: true }, /draft or pre-release/],
		['a pre-release tag', { tag_name: 'v0.1.4-rc.1' }, /is not vX\.Y\.Z/],
		['a tag with a path', { tag_name: 'v0.1.4/../../x' }, /is not vX\.Y\.Z/],
		['a tag that is no text', { tag_name: 7 }, /is not vX\.Y\.Z/],
		['no publication time', { published_at: null }, /published_at/],
		['a local time', { published_at: '2026-12-01T10:20:30+02:00' }, /published_at/],
		['no assets', { assets: undefined }, /assets are missing/],
		['no report', { assets: [asset('v0.1.4', 'notes.txt')] }, /has no conformance report/],
		['a report served from elsewhere', { assets: [{ name: 'conformance-report.json', browser_download_url: 'https://evil.example/conformance-report.json' }] }, /is not at/],
		['a report of another tag', { assets: [asset('v0.1.3', 'conformance-report.json')] }, /is not at/]
	])('refuses %s', (_, over, message) => {
		expect(() => readRelease(HA, apiRelease(over as Partial<ApiRelease>))).toThrow(message);
	});
	it('ignores files that are not conformance reports, also with tricky names', () => {
		const assets = [asset('v0.1.4', 'conformance-report.json'), { name: '../conformance-report.json', browser_download_url: 'x' }, { name: 5 }];
		expect(readRelease(HA, apiRelease({ assets })).files.map((f) => f.file)).toEqual(['conformance-report.json']);
	});
});

describe('bindingOf', () => {
	it('keeps the binding of a known file and derives it for a new one', () => {
		expect(bindingOf(byId('ha-home-mandate'), 'conformance-report-http.json')).toBe('http');
		expect(bindingOf(byId('spec-ts'), 'conformance-report-http.json')).toBe('http');
		expect(bindingOf(byId('spec-ts'), 'conformance-report-process.json')).toBe('process');
		expect(bindingOf(byId('spec-ts'), 'conformance-report.json')).toBe('process');
		expect(bindingOf(byId('relay-spec'), 'conformance-report-x.json')).toBe('operator');
		expect(bindingOf(byId('spec'), 'conformance-report-x.json')).toBe('process');
	});
	it('refuses a file of an implementation it cannot place', () => {
		expect(() => bindingOf(byId('spec-ts'), 'conformance-report-grpc.json')).toThrow(/no binding known/);
	});
});

describe('isNewer', () => {
	const at = (tag: string) => ({ tag, date: '2026-12-01', files: [] });
	it('compares versions by number, not by text', () => {
		expect(isNewer(byId('ha-home-mandate'), at('v0.1.10'))).toBe(true);
		expect(isNewer(byId('ha-home-mandate'), at('v0.1.3'))).toBe(false);
	});
	it('refuses a latest release older than the pinned one', () => {
		expect(() => isNewer(byId('ha-home-mandate'), at('v0.1.2'))).toThrow(/older than the pinned v0\.1\.3/);
	});
});

describe('updatedEntry', () => {
	const release = readRelease(HA, apiRelease());
	const digests = new Map(release.files.map((f, i) => [f.url, String(i).repeat(64)]));
	it('pins the new release, keeps the order of the known files and the rest of the entry', () => {
		const next = updatedEntry(rawOf('ha-home-mandate'), byId('ha-home-mandate'), release, 'a'.repeat(40), digests);
		const lock = structuredClone(LOCK);
		lock.repositories = lock.repositories.map((r) => (r.id === 'ha-home-mandate' ? next : r));
		const entry = parseLock(lock).find((e) => e.id === 'ha-home-mandate');
		expect(entry?.release.tag).toBe('v0.1.4');
		expect(entry?.release.reports.map((r) => [r.file, r.binding])).toEqual([
			['conformance-report-process.json', 'process'],
			['conformance-report-http.json', 'http']
		]);
		expect(next.claims).toEqual(rawOf('ha-home-mandate').claims);
	});
	it('refuses a commit that is no SHA-1 and a report it has no digest for', () => {
		expect(() => updatedEntry(rawOf('ha-home-mandate'), byId('ha-home-mandate'), release, 'main', digests)).toThrow(/40 hex/);
		expect(() => updatedEntry(rawOf('ha-home-mandate'), byId('ha-home-mandate'), release, 'a'.repeat(40), new Map())).toThrow(/was not downloaded/);
	});
});

describe('appendVersion', () => {
	const text = readFileSync(new URL('../relay.lock.json', import.meta.url), 'utf8');
	it('appends a release in the format of the lock file', () => {
		const commit = 'b'.repeat(40);
		const expected = text.replace(/\n {2}\]\n\}\n$/, `,\n    { "tag": "v0.2.0", "commit": "${commit}" }\n  ]\n}\n`);
		expect(appendVersion(text, 'home-mandate/relay-spec', 'v0.2.0', commit)).toBe(expected);
	});
	it('leaves a known release as it is', () => {
		expect(appendVersion(text, 'home-mandate/relay-spec', 'v0.1.0', '9383a3f81cc2de5b41f2a879d3b5b1797372ec3f')).toBe(text);
	});
	it('refuses another repository and a tag that moved', () => {
		expect(() => appendVersion(text, 'home-mandate/spec', 'v0.2.0', 'b'.repeat(40))).toThrow(/lock file is for/);
		expect(() => appendVersion(text, 'home-mandate/relay-spec', 'v0.1.0', 'c'.repeat(40))).toThrow(/the tag points at/);
	});
});
