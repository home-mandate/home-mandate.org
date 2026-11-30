import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { checkAdded, checkRemoved, checkStore, MAX_BUNDLE_BYTES, obsoleteFiles, readStoredBundle, readStoredReport } from '../scripts/lib/reports.ts';
import { sha256 } from '../scripts/lib/spec.ts';

const REPORT = Buffer.from('{"manifest":"x","classes":{}}');
const SHA = sha256(REPORT);
const BUNDLE = '{"mediaType":"application/vnd.dev.sigstore.bundle.v0.3+json"}\n{"mediaType":"application/vnd.dev.sigstore.bundle.v0.3+json"}\n';

let dir = '';
afterEach(() => {
	if (dir) rmSync(dir, { recursive: true, force: true });
	dir = '';
});
/** A store with the given files (name -> content). */
function store(files: Record<string, string | Buffer> = {}): string {
	dir = mkdtempSync(join(tmpdir(), 'reports-'));
	for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content);
	return dir;
}

describe('readStoredReport', () => {
	it('returns the stored bytes when they have the pinned SHA-256', () => {
		expect(readStoredReport(store({ [`${SHA}.json`]: REPORT }), SHA)).toEqual(REPORT);
	});
	it('refuses a missing report, changed bytes and a report over the limit', () => {
		expect(() => readStoredReport(store(), SHA)).toThrow(/is missing/);
		expect(() => readStoredReport(store({ [`${SHA}.json`]: 'changed' }), SHA)).toThrow(/SHA-256 is/);
		const big = Buffer.alloc(1024 * 1024 + 1, 32);
		expect(() => readStoredReport(store({ [`${sha256(big)}.json`]: big }), sha256(big))).toThrow(/larger than/);
	});
	it('refuses a digest that is no SHA-256, so no path leaves the store', () => {
		const d = store();
		for (const bad of ['../x', SHA.toUpperCase(), `${SHA}0`, '']) expect(() => readStoredReport(d, bad)).toThrow(/64 hex/);
	});
});

describe('readStoredBundle', () => {
	it('returns the attestations, one JSON object per line', () => {
		expect(readStoredBundle(store({ [`${SHA}.jsonl`]: BUNDLE }), SHA).toString()).toBe(BUNDLE);
	});
	it('refuses a missing bundle, an empty one, a line that is no JSON object and one over the limit', () => {
		expect(() => readStoredBundle(store(), SHA)).toThrow(/is missing/);
		expect(() => readStoredBundle(store({ [`${SHA}.jsonl`]: '\n' }), SHA)).toThrow(/no attestation/);
		expect(() => readStoredBundle(store({ [`${SHA}.jsonl`]: '{"a":1}\nnot json\n' }), SHA)).toThrow(/line 2/);
		expect(() => readStoredBundle(store({ [`${SHA}.jsonl`]: '[1]\n' }), SHA)).toThrow(/line 1/);
		expect(() => readStoredBundle(store({ [`${SHA}.jsonl`]: '{}'.padEnd(MAX_BUNDLE_BYTES + 1, ' ') }), SHA)).toThrow(/larger than/);
	});
});

describe('checkStore', () => {
	it('accepts exactly a report and its bundle for every pin', () => {
		expect(checkStore(store({ [`${SHA}.json`]: REPORT, [`${SHA}.jsonl`]: BUNDLE }), new Set([SHA]))).toEqual([]);
	});
	it('names a missing report or bundle', () => {
		expect(checkStore(store({ [`${SHA}.jsonl`]: BUNDLE }), new Set([SHA]))).toEqual([`${SHA}.json is missing`]);
		expect(checkStore(store({ [`${SHA}.json`]: REPORT }), new Set([SHA]))).toEqual([`${SHA}.jsonl is missing`]);
	});
	it('names files no pin needs, and files that may not be there at all', () => {
		const orphan = 'b'.repeat(64);
		const d = store({ [`${SHA}.json`]: REPORT, [`${SHA}.jsonl`]: BUNDLE, [`${orphan}.json`]: '{}', 'README.md': 'x', [`${SHA.toUpperCase()}.json`]: '{}' });
		mkdirSync(join(d, 'sub'));
		expect(checkStore(d, new Set([SHA])).sort()).toEqual(
			[
				`${orphan}.json is not pinned in status.lock.json`,
				`${SHA.toUpperCase()}.json is not <sha256>.json or <sha256>.jsonl`,
				'README.md is not <sha256>.json or <sha256>.jsonl',
				'sub is not <sha256>.json or <sha256>.jsonl'
			].sort()
		);
	});
	it('needs the directory only when something is pinned', () => {
		expect(checkStore(join(tmpdir(), 'no-such-reports-dir'), new Set())).toEqual([]);
		expect(checkStore(join(tmpdir(), 'no-such-reports-dir'), new Set([SHA]))).toEqual([`${SHA}.json is missing`, `${SHA}.jsonl is missing`]);
	});
});

describe('obsoleteFiles', () => {
	it('names report and bundle of every digest that is no longer pinned', () => {
		const old = 'c'.repeat(64);
		expect(obsoleteFiles([SHA, old], new Set([SHA]))).toEqual([`reports/${old}.json`, `reports/${old}.jsonl`]);
		expect(obsoleteFiles([SHA], new Set([SHA, old]))).toEqual([]);
	});
});

describe('checkAdded', () => {
	it('accepts a report and its bundle for a digest the new lock file pins', () => {
		expect(checkAdded(store({ [`${SHA}.json`]: REPORT, [`${SHA}.jsonl`]: BUNDLE }), new Set([SHA]))).toEqual([]);
	});
	it('refuses a file of a digest the new lock file does not pin, a half pair and a bad name', () => {
		const other = sha256(Buffer.from('other'));
		expect(checkAdded(store({ [`${other}.json`]: 'other', [`${other}.jsonl`]: BUNDLE }), new Set([SHA]))).toEqual([
			`${other}.json is not pinned in status.lock.json`,
			`${other}.jsonl is not pinned in status.lock.json`
		]);
		expect(checkAdded(store({ [`${SHA}.json`]: REPORT }), new Set([SHA]))).toEqual([`${SHA}.jsonl is missing`]);
		expect(checkAdded(store({ 'x.json': '{}' }), new Set())).toEqual(['x.json is not <sha256>.json or <sha256>.jsonl']);
	});
	it('checks bytes and attestations of what it accepts', () => {
		expect(checkAdded(store({ [`${SHA}.json`]: 'changed', [`${SHA}.jsonl`]: BUNDLE }), new Set([SHA]))[0]).toMatch(/SHA-256 is/);
		expect(checkAdded(store({ [`${SHA}.json`]: REPORT, [`${SHA}.jsonl`]: 'x' }), new Set([SHA]))[0]).toMatch(/line 1/);
	});
});

describe('checkRemoved', () => {
	const old = 'c'.repeat(64);
	it('accepts removing stored files of a digest that is no longer pinned', () => {
		const existing = new Set([`reports/${old}.json`, `reports/${old}.jsonl`]);
		expect(checkRemoved([`reports/${old}.json`, `reports/${old}.jsonl`], existing, new Set([SHA]))).toEqual([]);
	});
	it('refuses removing a pinned report, a file that is not there and any other path', () => {
		const existing = new Set([`reports/${SHA}.json`]);
		expect(checkRemoved([`reports/${SHA}.json`, `reports/${old}.json`, 'status.lock.json', 'reports/../x.json'], existing, new Set([SHA]))).toEqual([
			`reports/${SHA}.json is still pinned`,
			`reports/${old}.json is not in the repository`,
			'status.lock.json is not reports/<sha256>.json or reports/<sha256>.jsonl',
			'reports/../x.json is not reports/<sha256>.json or reports/<sha256>.jsonl'
		]);
	});
});
