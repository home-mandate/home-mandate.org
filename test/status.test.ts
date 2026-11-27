import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { render } from 'svelte/server';
import { afterEach, describe, expect, it } from 'vitest';
import { downloadReport } from '../scripts/lib/download.ts';
import { sha256 } from '../scripts/lib/spec.ts';
import { buildStatus, manifestIndex, parseLock, type StatusInputs } from '../scripts/lib/status.ts';
import SpecStatusCard from '../src/lib/components/status/SpecStatusCard.svelte';
import { verifiedFrom } from '../src/lib/implement/verified.ts';
import type { Status } from '../src/lib/status/types.ts';
import { cardClasses, implementationNames, matrixRows, repositoryCount, shortName } from '../src/lib/status/view.ts';

const FIXTURES = new URL('./fixtures/status/', import.meta.url);
const fixture = (name: string): Buffer => readFileSync(new URL(name, FIXTURES));
const LOCK = JSON.parse(fixture('lock.json').toString('utf8')) as { repositories: Record<string, unknown>[] };
const EXPECTED = JSON.parse(fixture('expected.json').toString('utf8')) as Status;

const SPEC_MANIFESTS: [string, string][] = [
	['aa18f0f0dd534ebe8b9b83692cb58e68a568b018510146e261fccd31f181c40a', 'v0.1.0'],
	['07f0f0ecbf9bc52a8e8a53e92b31952099edc4c9d1c56b1366b3ae9abb36ea33', 'v0.1.1'],
	['acdcf7154a94dfd83c0ebec4657a59908c261fab70cc4463ea28f13b3a22bc94', 'v0.2.0']
];
const RELAY_MANIFEST = '2a32617c17e4d00de8109d68f94296a62997491f8a1a7d7601dfd766a96f4d5b';

type Json = Record<string, unknown>;
type Lock = { repositories: Json[] };
const clone = <T>(value: T): T => structuredClone(value);
const entry = (lock: Lock, id: string): Json => lock.repositories.find((r) => r.id === id) as Json;
const release = (lock: Lock, id: string): Json => (entry(lock, id).releases as Json[])[0] as Json;
const report = (lock: Lock, id: string, i = 0): Json => (release(lock, id).reports as Json[])[i] as Json;

/** The fixture file of a report URL: <repository name>-<file>. */
function fixtureFor(url: string): Buffer | undefined {
	const [, repo, file] = /github\.com\/[^/]+\/([^/]+)\/releases\/download\/[^/]+\/(.+)$/.exec(url) ?? [];
	try {
		return fixture(`${repo}-${file}`);
	} catch {
		return undefined; // a URL the test made up: nothing downloaded
	}
}

function inputs(lock: Lock, over: Partial<StatusInputs> = {}): StatusInputs {
	const reports = new Map<string, Buffer>();
	for (const r of lock.repositories) {
		for (const rep of ((r.releases as Json[])[0] as Json).reports as Json[]) {
			const data = fixtureFor(rep.url as string);
			if (data !== undefined) reports.set(rep.url as string, data);
		}
	}
	return {
		reports,
		specManifests: new Map(SPEC_MANIFESTS),
		relayManifests: new Map([[RELAY_MANIFEST, 'v0.1.0']]),
		specLatest: 'v0.2.0',
		relayRequires: 'v0.2.0',
		...over
	};
}

const build = (lock: Lock, over: Partial<StatusInputs> = {}): Status => buildStatus(parseLock(lock), inputs(lock, over));

/** A report with other content: the lock pins its digest, so only the content check can refuse it. */
function withReport(lock: Lock, id: string, data: Buffer, i = 0): StatusInputs {
	report(lock, id, i).sha256 = sha256(data);
	const base = inputs(lock);
	const reports = new Map(base.reports);
	reports.set(report(lock, id, i).url as string, data);
	return { ...base, reports };
}

/** Pins the changed report first, then reads the lock file and builds. */
function buildWith(lock: Lock, id: string, data: Buffer, i = 0): Status {
	const changed = withReport(lock, id, data, i);
	return buildStatus(parseLock(lock), changed);
}

const json = (value: unknown): Buffer => Buffer.from(JSON.stringify(value), 'utf8');
const reportJson = (name: string): Json => JSON.parse(fixture(name).toString('utf8')) as Json;

describe('status from the lock file and the reports', () => {
	it('gives the expected data for the releases of 27 November 2026', () => {
		expect(build(clone(LOCK))).toEqual(EXPECTED);
	});
	it('finds the tested version by the manifest of the report', () => {
		const status = build(clone(LOCK));
		const ha = status.implementations.find((i) => i.id === 'ha-home-mandate');
		expect(ha?.testedSpec).toBe('v0.1.1');
		expect(ha?.behindLatest).toBe(true);
		expect(status.implementations.find((i) => i.id === 'spec-ts')?.behindLatest).toBe(false);
	});
	it('lists a class the project does not claim as not claimed, even with cases in the report', () => {
		const ha = build(clone(LOCK)).implementations.find((i) => i.id === 'ha-home-mandate');
		expect(ha?.classes.signatures).toEqual({ state: 'not-claimed' });
	});
	it('is deterministic: twice the same bytes, and the order of the lock file does not matter', () => {
		const first = JSON.stringify(build(clone(LOCK)));
		expect(JSON.stringify(build(clone(LOCK)))).toBe(first);
		const reversed = clone(LOCK);
		reversed.repositories.reverse();
		expect(JSON.stringify(build(reversed))).toBe(first);
	});
	it('dates the data by the newest release, not by the build', () => {
		expect(build(clone(LOCK)).asOf).toBe('2026-11-26');
	});
});

describe('the lock file must match the schema', () => {
	const cases: [string, (lock: Lock) => void, RegExp][] = [
		['an unknown field at the top', (l) => Object.assign(l, { extra: 1 }), /unknown field "extra"/],
		['an unknown field in an entry', (l) => Object.assign(entry(l, 'spec'), { stars: 5 }), /unknown field "stars"/],
		['an unknown field in a release', (l) => Object.assign(release(l, 'spec'), { notes: '' }), /unknown field "notes"/],
		['an unknown field in a report', (l) => Object.assign(report(l, 'spec'), { size: 1 }), /unknown field "size"/],
		['the tag v1.0', (l) => Object.assign(release(l, 'spec-ts'), { tag: 'v1.0' }), /tag.*does not match/],
		['a pre-release tag', (l) => Object.assign(release(l, 'spec-ts'), { tag: 'v0.2.0-rc.1' }), /tag.*does not match/],
		['a commit of 39 characters', (l) => Object.assign(release(l, 'spec'), { commit: 'a'.repeat(39) }), /commit.*does not match/],
		['an upper-case SHA-256', (l) => Object.assign(report(l, 'spec'), { sha256: 'A'.repeat(64) }), /sha256.*does not match/],
		['no release', (l) => Object.assign(entry(l, 'spec'), { releases: [] }), /exactly one release/],
		['two releases', (l) => Object.assign(entry(l, 'spec'), { releases: [release(l, 'spec'), release(l, 'spec')] }), /exactly one release/],
		['a release without reports', (l) => Object.assign(release(l, 'spec-ts'), { reports: [] }), /1 to 8 reports/],
		['a date that does not exist', (l) => Object.assign(release(l, 'spec'), { date: '2026-02-30' }), /not a date/],
		['a date in another format', (l) => Object.assign(release(l, 'spec'), { date: '19.11.2026' }), /not a date/],
		['an unknown role', (l) => Object.assign(entry(l, 'spec'), { role: 'fan' }), /role.*not one of/],
		['an unknown kind', (l) => Object.assign(entry(l, 'spec-ts'), { kind: 'tool' }), /kind.*not one of/],
		['an unknown claimed class', (l) => Object.assign(entry(l, 'spec-ts'), { claims: ['teleport'] }), /claims\[0\].*not one of/],
		['a class claimed twice', (l) => Object.assign(entry(l, 'spec-ts'), { claims: ['audit', 'audit'] }), /listed twice/],
		['an id twice', (l) => Object.assign(entry(l, 'spec-ts'), { id: 'spec' }), /an id is listed twice/],
		['no access service', (l) => l.repositories.splice(l.repositories.indexOf(entry(l, 'relay-spec')), 1), /exactly one specification "access-service"/],
		['a repository that is no owner/name', (l) => Object.assign(entry(l, 'spec-ts'), { repository: 'spec-ts' }), /repository.*does not match/],
		['the repository "."', (l) => Object.assign(entry(l, 'spec-ts'), { repository: 'home-mandate/.' }), /repository.*does not match/],
		['the repository ".."', (l) => Object.assign(entry(l, 'spec-ts'), { repository: 'home-mandate/..' }), /repository.*does not match/],
		['a repository ending in .git', (l) => Object.assign(entry(l, 'spec-ts'), { repository: 'home-mandate/spec-ts.git' }), /repository.*does not match/],
		['a version number of seven digits', (l) => Object.assign(release(l, 'spec-ts'), { tag: 'v1234567.0.0' }), /tag.*does not match/],
		['a bidi override in a text', (l) => Object.assign(entry(l, 'spec-ts'), { language: 'Type\u202eScript' }), /language: not a text/],
		['a specification with two reports', (l) => Object.assign(release(l, 'spec'), { reports: [report(l, 'spec'), { ...report(l, 'spec'), file: 'conformance-report-x.json', url: 'https://github.com/home-mandate/spec/releases/download/v0.2.0/conformance-report-x.json' }] }), /exactly one report/],
		['a guide that is no site path', (l) => Object.assign(entry(l, 'ha-home-mandate'), { guide: 'https://evil.example/' }), /guide.*does not match/],
		['a specification without frozenSince', (l) => delete entry(l, 'spec').frozenSince, /frozenSince and requires/],
		['a wrong binding for a specification', (l) => Object.assign(report(l, 'relay-spec'), { binding: 'process' }), /binding operator/],
		['a wrong binding for an implementation', (l) => Object.assign(report(l, 'spec-ts'), { binding: 'operator' }), /binding.*not one of/]
	];
	it.each(cases)('rejects %s', (_, change, message) => {
		const lock = clone(LOCK);
		change(lock);
		expect(() => parseLock(lock)).toThrow(message);
	});
	it('rejects a lock file that is not an object or has no repositories', () => {
		expect(() => parseLock(null)).toThrow(/not an object/);
		expect(() => parseLock({ repositories: [] })).toThrow(/1 to 20/);
	});
});

describe('a report counts only from the release of its own repository', () => {
	const base = 'https://github.com/home-mandate/spec-ts/releases/download/v0.2.0/';
	it.each([
		['of another repository', 'https://github.com/home-mandate/spec/releases/download/v0.2.0/conformance-report.json'],
		['over http', `${base.replace('https:', 'http:')}conformance-report.json`],
		['on another host', 'https://evil.example/home-mandate/spec-ts/releases/download/v0.2.0/conformance-report.json'],
		['with ".." in the path', `${base}../v0.1.0/conformance-report.json`],
		['with a query', `${base}conformance-report.json?x=1`],
		['with a fragment', `${base}conformance-report.json#x`],
		['of another tag', 'https://github.com/home-mandate/spec-ts/releases/download/v0.1.0/conformance-report.json'],
		['for another file name', `${base}conformance-report-http.json`]
	])('rejects a report URL %s', (_, value) => {
		const lock = clone(LOCK);
		report(lock, 'spec-ts').url = value;
		expect(() => parseLock(lock)).toThrow(/is not the release download/);
	});
	it('rejects a file name that is not a conformance report', () => {
		const lock = clone(LOCK);
		report(lock, 'spec-ts').file = '../secret.json';
		expect(() => parseLock(lock)).toThrow(/file.*does not match/);
	});
});

describe('the reports must back what the page shows', () => {
	it('rejects bytes that do not match the pinned SHA-256', () => {
		const lock = clone(LOCK);
		const i = inputs(lock);
		const reports = new Map(i.reports);
		reports.set(report(lock, 'spec-ts').url as string, Buffer.from('{}'));
		expect(() => buildStatus(parseLock(lock), { ...i, reports })).toThrow(/SHA-256 is .* status\.lock\.json pins/);
	});
	it('rejects a report that was not downloaded', () => {
		const lock = clone(LOCK);
		const i = inputs(lock);
		const reports = new Map(i.reports);
		reports.delete(report(lock, 'spec-ts').url as string);
		expect(() => buildStatus(parseLock(lock), { ...i, reports })).toThrow(/was not downloaded/);
	});
	const unknownClass = { warp: { cases: 1, passed: 1, failed: 0, skipped: 0, conforms: true } };
	it.each([
		['not JSON', Buffer.from('not json'), /not JSON/],
		['too large', Buffer.alloc(1024 * 1024 + 1, 0x20), /larger than/],
		['without classes', json({ ...reportJson('spec-ts-conformance-report.json'), classes: undefined }), /classes/],
		['with an unknown class', json({ ...reportJson('spec-ts-conformance-report.json'), classes: unknownClass }), /unknown class/]
	])('rejects a report that is %s', (_, data, message) => {
		const lock = clone(LOCK);
		expect(() => buildWith(lock, 'spec-ts', data)).toThrow(message);
	});
	it('rejects a report whose manifest belongs to no imported version', () => {
		const lock = clone(LOCK);
		const data = json({ ...reportJson('spec-ts-conformance-report.json'), manifest: 'c'.repeat(64) });
		expect(() => buildWith(lock, 'spec-ts', data)).toThrow(/belongs to no imported specification version/);
	});
	it.each([
		['failed cases', { cases: 486, passed: 485, failed: 1, skipped: 0, conforms: false }],
		['conforms false', { cases: 486, passed: 486, failed: 0, skipped: 0, conforms: false }],
		['skipped cases', { cases: 486, passed: 480, failed: 0, skipped: 6, conforms: true }]
	])('rejects a claimed class with %s', (_, audit) => {
		const lock = clone(LOCK);
		const original = reportJson('spec-ts-conformance-report.json');
		const data = json({ ...original, classes: { ...(original.classes as Json), audit } });
		expect(() => buildWith(lock, 'spec-ts', data)).toThrow(/claims class audit, but a report shows/);
	});
	it('rejects a claimed class no report covers', () => {
		const lock = clone(LOCK);
		entry(lock, 'spec-ts').claims = ['evaluator', 'pdp'];
		expect(() => build(lock)).toThrow(/claims class pdp, but no report covers it/);
	});
	it('rejects a report about another version than the release', () => {
		const lock = clone(LOCK);
		const data = json({ ...reportJson('spec-ts-conformance-report.json'), implementation: { name: 'home-mandate-spec-ts', version: '0.1.9' } });
		expect(() => buildWith(lock, 'spec-ts', data)).toThrow(/about version 0\.1\.9, the release is v0\.2\.0/);
	});
	it('rejects a report whose binding differs from the lock file', () => {
		const lock = clone(LOCK);
		report(lock, 'ha-home-mandate', 0).binding = 'http';
		expect(() => build(lock)).toThrow(/binding process, status\.lock\.json says http/);
	});
	it('rejects reports of one release that ran different versions', () => {
		const lock = clone(LOCK);
		const data = json({ ...reportJson('ha-home-mandate-conformance-report-http.json'), manifest: SPEC_MANIFESTS[2]?.[0] });
		expect(() => buildWith(lock, 'ha-home-mandate', data, 1)).toThrow(/different specification versions/);
	});
	it('rejects a reference that is not the newest release or ran other cases', () => {
		expect(() => build(clone(LOCK), { specLatest: 'v0.3.0' })).toThrow(/not the newest release/);
		const lock = clone(LOCK);
		const data = json({ ...reportJson('spec-conformance-report.json'), manifest: SPEC_MANIFESTS[1]?.[0] });
		expect(() => buildWith(lock, 'spec', data)).toThrow(/ran the cases of v0\.1\.1/);
	});
	it('rejects a reference class that fails', () => {
		const lock = clone(LOCK);
		const original = reportJson('spec-conformance-report.json');
		const data = json({ ...original, classes: { ...(original.classes as Json), audit: { cases: 2, passed: 1, failed: 1, skipped: 0, conforms: false } } });
		expect(() => buildWith(lock, 'spec', data)).toThrow(/class audit not passed/);
	});
	it('rejects a Relay Specification that requires another core version than imported', () => {
		expect(() => build(clone(LOCK), { relayRequires: 'v0.1.0' })).toThrow(/requires v0\.2\.0, the imported Relay Specification says v0\.1\.0/);
	});
	it('rejects a relay report of another version or with other cases', () => {
		const lock = clone(LOCK);
		const data = json({ ...reportJson('relay-spec-conformance-report.json'), version: '0.0.9' });
		expect(() => buildWith(lock, 'relay-spec', data)).toThrow(/about version 0\.0\.9/);
		expect(() => build(clone(LOCK), { relayManifests: new Map([[RELAY_MANIFEST, 'v0.1.0-rc.2']]) })).toThrow(/ran the cases of v0\.1\.0-rc\.2/);
	});
});

describe('manifestIndex', () => {
	it('names the release when pre-releases share its manifest', () => {
		const index = manifestIndex([
			{ tag: 'v0.1.0-rc.1', manifest: 'm' },
			{ tag: 'v0.1.0', manifest: 'm' },
			{ tag: 'v0.1.1-rc.1', manifest: 'm' },
			{ tag: 'v0.2.0', manifest: 'n' }
		]);
		expect(index.get('m')).toBe('v0.1.0');
		expect(index.get('n')).toBe('v0.2.0');
	});
});

describe('downloadReport', () => {
	let dir = '';
	afterEach(() => {
		if (dir) rmSync(dir, { recursive: true, force: true });
		dir = '';
	});
	const data = Buffer.from('{"report":true}');
	const pinned = sha256(data);
	const url = 'https://github.com/o/r/releases/download/v1.0.0/conformance-report.json';
	const respond = (body: Buffer | string, init: ResponseInit = {}) => (async () => new Response(body.toString(), init)) as typeof fetch;
	const temp = (): string => (dir = mkdtempSync(join(tmpdir(), 'status-')));

	it('downloads, checks and caches the pinned bytes', async () => {
		const cacheDir = temp();
		expect(await downloadReport(url, pinned, { cacheDir, fetch: respond(data) })).toEqual(data);
		const offline = (async () => {
			throw new Error('no network');
		}) as typeof fetch;
		expect(await downloadReport(url, pinned, { cacheDir, fetch: offline })).toEqual(data);
	});
	it('downloads again when the cached file was changed', async () => {
		const cacheDir = temp();
		writeFileSync(join(cacheDir, `${pinned}.json`), 'changed');
		expect(await downloadReport(url, pinned, { cacheDir, fetch: respond(data) })).toEqual(data);
	});
	it('refuses http, a bad digest and a mismatch', async () => {
		const cacheDir = temp();
		await expect(downloadReport(url.replace('https:', 'http:'), pinned, { cacheDir })).rejects.toThrow(/not https/);
		await expect(downloadReport(url, 'XYZ', { cacheDir })).rejects.toThrow(/64 hex/);
		await expect(downloadReport(url, pinned, { cacheDir, fetch: respond('other') })).rejects.toThrow(/SHA-256 is/);
	});
	it('reports HTTP errors and a time-out', async () => {
		const cacheDir = temp();
		await expect(downloadReport(url, pinned, { cacheDir, fetch: respond('', { status: 404 }) })).rejects.toThrow(/HTTP 404/);
		const hang = ((_: unknown, init?: RequestInit) =>
			new Promise((_resolve, reject) => {
				init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
			})) as typeof fetch;
		await expect(downloadReport(url, pinned, { cacheDir, fetch: hang, timeoutMs: 20 })).rejects.toThrow(/timed out/);
	});
	it('stops reading a response without content-length at the limit', async () => {
		const cacheDir = temp();
		let sent = 0;
		const stream = new ReadableStream<Uint8Array>({
			pull(controller) {
				sent += 1;
				controller.enqueue(new Uint8Array(8));
			}
		});
		const endless = (async () => new Response(stream)) as typeof fetch;
		await expect(downloadReport(url, pinned, { cacheDir, fetch: endless, maxBytes: 20 })).rejects.toThrow(/larger than 20/);
		expect(sent).toBeLessThan(10);
	});
	it('refuses more bytes than the limit, by header and by content', async () => {
		const cacheDir = temp();
		const announced = respond(data, { headers: { 'content-length': '999' } });
		await expect(downloadReport(url, pinned, { cacheDir, fetch: announced, maxBytes: 10 })).rejects.toThrow(/larger than 10/);
		await expect(downloadReport(url, pinned, { cacheDir, fetch: respond(data), maxBytes: 10 })).rejects.toThrow(/larger than 10/);
	});
});

describe('what /status/ shows', () => {
	it('starts the table with the reference and marks classes that do not apply', () => {
		const rows = matrixRows(EXPECTED);
		expect(rows.map((r) => r.name)).toEqual(['spec', 'ha-home-mandate', 'spec-ts']);
		expect(rows[0]?.cells.find((c) => c.id === 'pdp')?.cell).toEqual({ state: 'na' });
		expect(rows[1]?.cells.find((c) => c.id === 'signatures')?.cell).toEqual({ state: 'not-claimed' });
		expect(rows[2]?.cells.find((c) => c.id === 'pdp')?.cell).toEqual({ state: 'na' });
		expect(rows[2]?.cells.find((c) => c.id === 'audit')?.cell).toEqual({ state: 'passed', cases: 486, passed: 486 });
	});
	it('lists on a card only the classes that apply to its kind', () => {
		const lib = EXPECTED.implementations.find((i) => i.kind === 'library');
		const guardian = EXPECTED.implementations.find((i) => i.kind === 'guardian');
		expect(lib && cardClasses(lib).map((c) => c.id)).not.toContain('pdp');
		expect(guardian && cardClasses(guardian).map((c) => c.id)).toContain('pdp');
	});
	it('counts repositories and names the implementations for /standard/', () => {
		expect(repositoryCount(EXPECTED)).toBe(4);
		expect(implementationNames(EXPECTED)).toEqual(['Home Assistant', 'TypeScript']);
		expect(shortName('home-mandate/spec')).toBe('spec');
	});
	it('takes the passed classes of the old list from the same data', () => {
		const verified = verifiedFrom(EXPECTED);
		expect(Object.keys(verified)).toEqual(['home-mandate/spec', 'home-mandate/ha-home-mandate', 'home-mandate/spec-ts']);
		expect(verified['home-mandate/ha-home-mandate']?.classes.signatures).toBeUndefined();
		expect(verified['home-mandate/ha-home-mandate']?.run).toBe('https://github.com/home-mandate/ha-home-mandate/releases/tag/v0.1.3');
	});
	it('shows text from the data as text, never as markup', () => {
		const spec = { ...(EXPECTED.specifications[0] as Status['specifications'][number]), name: '<script>alert(1)</script>' };
		const { body } = render(SpecStatusCard, { props: { spec } });
		expect(body).not.toContain('<script>alert(1)');
		expect(body).toContain('&lt;script>alert(1)&lt;/script>');
	});
});
