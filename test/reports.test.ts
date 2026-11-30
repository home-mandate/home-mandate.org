import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { checkAdded, checkHandoff, checkRemoved, checkStore, MAX_BUNDLE_BYTES, mergeBundles, obsoleteFiles, planHandoff, readStoredBundle, readStoredReport, updatePathProblems } from '../scripts/lib/reports.ts';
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
		expect(checkAdded(store({ [`${SHA}.json`]: REPORT, [`${SHA}.jsonl`]: BUNDLE }), new Set([SHA]), new Set())).toEqual([]);
	});
	it('refuses a file of a digest the new lock file does not pin, a half pair and a bad name', () => {
		const other = sha256(Buffer.from('other'));
		expect(checkAdded(store({ [`${other}.json`]: 'other', [`${other}.jsonl`]: BUNDLE }), new Set([SHA]), new Set())).toEqual([
			`${other}.json is not pinned in status.lock.json`,
			`${other}.jsonl is not pinned in status.lock.json`
		]);
		expect(checkAdded(store({ [`${SHA}.json`]: REPORT }), new Set([SHA]), new Set())).toEqual([`${SHA}.jsonl is missing`]);
		expect(checkAdded(store({ 'x.json': '{}' }), new Set(), new Set())).toEqual(['x.json is not <sha256>.json or <sha256>.jsonl']);
	});
	it('accepts new attestations alone for a report that is stored already (a new tag, the same bytes)', () => {
		expect(checkAdded(store({ [`${SHA}.jsonl`]: BUNDLE }), new Set([SHA]), new Set([`reports/${SHA}.json`]))).toEqual([]);
		expect(checkAdded(store({ [`${SHA}.jsonl`]: BUNDLE }), new Set([SHA]), new Set())).toEqual([`${SHA}.json is missing`]);
	});
	it('refuses a link instead of a file', () => {
		const d = store({ [`${SHA}.json`]: REPORT });
		symlinkSync(join(d, `${SHA}.json`), join(d, `${SHA}.jsonl`));
		expect(checkAdded(d, new Set([SHA]), new Set())).toContain(`${SHA}.jsonl is not a regular file`);
	});
	it('checks bytes and attestations of what it accepts', () => {
		expect(checkAdded(store({ [`${SHA}.json`]: 'changed', [`${SHA}.jsonl`]: BUNDLE }), new Set([SHA]), new Set())[0]).toMatch(/SHA-256 is/);
		expect(checkAdded(store({ [`${SHA}.json`]: REPORT, [`${SHA}.jsonl`]: 'x' }), new Set([SHA]), new Set())[0]).toMatch(/line 1/);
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

describe('planHandoff', () => {
	const [a, b, c] = ['a', 'b', 'c'].map((x) => x.repeat(64)) as [string, string, string];
	it('hands on new reports, new attestations of a report kept by a new tag, and removes what is no longer pinned', () => {
		const plan = planHandoff({ pinnedBefore: new Set([a, b]), pinned: new Set([b, c]), updated: new Set([b, c]), bundleChanged: (d) => d === b });
		expect(plan).toEqual({ reports: [c], bundles: [b], removed: [`reports/${a}.json`, `reports/${a}.jsonl`] });
	});
	it('keeps the attestations of a report whose bundle did not change, and ignores repositories that did not update', () => {
		const plan = planHandoff({ pinnedBefore: new Set([a, b]), pinned: new Set([a, b]), updated: new Set([b]), bundleChanged: () => false });
		expect(plan).toEqual({ reports: [], bundles: [], removed: [] });
		const failed = planHandoff({ pinnedBefore: new Set([a]), pinned: new Set([a]), updated: new Set(), bundleChanged: () => true });
		expect(failed.bundles).toEqual([]);
	});
});

describe('checkHandoff', () => {
	const old = 'c'.repeat(64);
	const stored = new Set([`reports/${SHA}.json`, `reports/${SHA}.jsonl`, `reports/${old}.json`, `reports/${old}.jsonl`]);
	it('accepts a hand-off after which reports/ holds every pinned report with its attestations', () => {
		expect(checkHandoff({ added: [], removed: [`reports/${old}.json`, `reports/${old}.jsonl`], existing: stored, pinned: new Set([SHA]) })).toEqual([]);
	});
	it('names a pinned report that would be missing after the commit', () => {
		const next = 'd'.repeat(64);
		expect(checkHandoff({ added: [`${next}.json`], removed: [], existing: stored, pinned: new Set([SHA, next]) })).toEqual([`reports/${next}.jsonl would be missing`]);
	});
});

describe('mergeBundles', () => {
	it('keeps every attestation once, the stored ones first', () => {
		const stored = Buffer.from('{"a":1}\n{"b":2}\n');
		expect(mergeBundles(stored, Buffer.from('{"b":2}\n{"c":3}\n')).toString()).toBe('{"a":1}\n{"b":2}\n{"c":3}\n');
		expect(mergeBundles(undefined, Buffer.from('{"c":3}')).toString()).toBe('{"c":3}\n');
		expect(mergeBundles(stored, stored).equals(stored)).toBe(true);
	});
});

describe('updatePathProblems', () => {
	it('allows the lock files and stored reports, nothing else', () => {
		expect(updatePathProblems(['status.lock.json', 'spec.lock.json', 'relay.lock.json', `reports/${SHA}.json`, `reports/${SHA}.jsonl`])).toEqual([]);
	});
	it('names every other path, also look-alikes', () => {
		const bad = [
			'scripts/status-update.ts',
			'.github/workflows/ci.yml',
			'reports/README.md',
			`reports/${SHA.toUpperCase()}.json`,
			`reports/sub/${SHA}.json`,
			`reports/../${SHA}.json`,
			'status.lock.json.bak',
			'./status.lock.json',
			'docs/status.lock.json'
		];
		expect(updatePathProblems(['status.lock.json', ...bad])).toEqual(bad);
	});
	it('ignores empty lines', () => {
		expect(updatePathProblems(['', 'status.lock.json', ''])).toEqual([]);
	});
});
