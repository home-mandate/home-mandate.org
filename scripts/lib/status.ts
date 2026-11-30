// Pure part of scripts/import-status.ts: reads status.lock.json and turns it, with the
// stored reports (reports/) and the imported specification versions, into the data of /status/.
// Every contradiction throws; the build fails rather than shows a value nothing backs.
import type { ClassState, ImplementationStatus, Kind, Plain, SpecificationStatus, Status } from '../../src/lib/status/types.ts';
import {
	checkDigest,
	isPassed,
	parseCoreReport,
	parseRelayReport,
	RELAY_CLASSES,
	reportUrl,
	SPEC_CLASSES,
	type ClassResult,
	type CoreReport,
	type SpecClass
} from './conformance.ts';

export interface LockReport {
	file: string;
	url: string;
	sha256: string;
	binding: string;
}

export interface LockRelease {
	tag: string;
	commit: string;
	date: string;
	reports: LockReport[];
}

interface LockBase {
	id: string;
	repository: string;
	release: LockRelease;
}

export interface LockSpecification extends LockBase {
	role: 'specification';
	name: string;
	plain: Plain;
	frozenSince: string | null;
	requires: string | null;
}

export interface LockImplementation extends LockBase {
	role: 'implementation';
	kind: Kind;
	platform?: string;
	language: string;
	license: string;
	guide?: string;
	claims: SpecClass[];
}

export type LockEntry = LockSpecification | LockImplementation;

const ID = /^[a-z0-9-]{1,40}$/;
// A GitHub owner and repository name; the release URLs are built from it. Not ".", ".."
// or a name ending in .git, which would change the path of an API or download URL.
const REPOSITORY = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/(?!\.\.?$)(?![A-Za-z0-9._-]*\.git$)[A-Za-z0-9._-]{1,100}$/;
// At most six digits per number, so versions compare exactly as numbers.
const TAG = /^v(0|[1-9][0-9]{0,5})\.(0|[1-9][0-9]{0,5})\.(0|[1-9][0-9]{0,5})$/;
const COMMIT = /^[0-9a-f]{40}$/;
const HEX64 = /^[0-9a-f]{64}$/;
const DATE = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/;
const REPORT_FILE = /^conformance-report(-[a-z]+)?\.json$/;
const GUIDE = /^\/[a-z0-9/-]*\/$/;
const MAX_REPOSITORIES = 20;
const MAX_REPORTS = 8;
const KINDS: readonly Kind[] = ['guardian', 'library'];
const PLAINS: readonly Plain[] = ['rulebook', 'access-service'];
/** Which binding a report must have, per kind of entry. */
const SPEC_BINDING: Record<Plain, string> = { rulebook: 'process', 'access-service': 'operator' };
const IMPL_BINDINGS = ['process', 'http'];

const ROOT_FIELDS = ['$schema', 'comment', 'repositories'];
const COMMON_FIELDS = ['id', 'repository', 'role', 'releases'];
const SPEC_FIELDS = [...COMMON_FIELDS, 'name', 'plain', 'frozenSince', 'requires'];
const IMPL_FIELDS = [...COMMON_FIELDS, 'kind', 'platform', 'language', 'license', 'guide', 'claims'];
const RELEASE_FIELDS = ['tag', 'commit', 'date', 'reports'];
const REPORT_FIELDS = ['file', 'url', 'sha256', 'binding'];

type Obj = Record<string, unknown>;

function isObject(value: unknown): value is Obj {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function object(value: unknown, where: string, fields: readonly string[]): Obj {
	if (!isObject(value)) throw new Error(`${where}: not an object`);
	const unknown = Object.keys(value).filter((key) => !fields.includes(key));
	if (unknown.length > 0) throw new Error(`${where}: unknown field ${unknown.map((k) => JSON.stringify(k)).join(', ')}`);
	return value;
}

function matching(value: unknown, pattern: RegExp, where: string): string {
	if (typeof value !== 'string' || !pattern.test(value)) throw new Error(`${where}: ${JSON.stringify(value)} does not match ${pattern}`);
	return value;
}

function short(value: unknown, where: string, max: number): string {
	if (typeof value !== 'string' || value.length === 0 || value.length > max || /[\p{Cc}\p{Cf}]/u.test(value)) {
		throw new Error(`${where}: not a text of 1 to ${max} characters`);
	}
	return value;
}

function optionalTag(value: unknown, where: string): string | null {
	return value === null ? null : matching(value, TAG, where);
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], where: string): T {
	if (typeof value !== 'string' || !(allowed as readonly string[]).includes(value)) {
		throw new Error(`${where}: ${JSON.stringify(value)} is not one of ${allowed.join(', ')}`);
	}
	return value as T;
}

function calendarDate(value: unknown, where: string): string {
	const text = typeof value === 'string' ? value : '';
	const date = DATE.test(text) ? new Date(`${text}T00:00:00Z`) : undefined;
	if (!date || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text) {
		throw new Error(`${where}: ${JSON.stringify(value)} is not a date YYYY-MM-DD`);
	}
	return text;
}

function parseReport(value: unknown, where: string, repository: string, tag: string): LockReport {
	const r = object(value, where, REPORT_FIELDS);
	const file = matching(r.file, REPORT_FILE, `${where}.file`);
	const expected = reportUrl(repository, tag, file);
	if (r.url !== expected) throw new Error(`${where}.url: ${JSON.stringify(r.url)} is not the release download ${expected}`);
	return { file, url: expected, sha256: matching(r.sha256, HEX64, `${where}.sha256`), binding: short(r.binding, `${where}.binding`, 20) };
}

function parseRelease(value: unknown, where: string, repository: string): LockRelease {
	if (!Array.isArray(value) || value.length !== 1) throw new Error(`${where}: needs exactly one release (the newest stable one)`);
	const at = `${where}[0]`;
	const r = object(value[0], at, RELEASE_FIELDS);
	const tag = matching(r.tag, TAG, `${at}.tag`);
	if (!Array.isArray(r.reports) || r.reports.length === 0 || r.reports.length > MAX_REPORTS) {
		throw new Error(`${at}.reports: needs 1 to ${MAX_REPORTS} reports`);
	}
	const reports = r.reports.map((report, i) => parseReport(report, `${at}.reports[${i}]`, repository, tag));
	if (new Set(reports.map((report) => report.file)).size !== reports.length) throw new Error(`${at}.reports: a file is listed twice`);
	return { tag, commit: matching(r.commit, COMMIT, `${at}.commit`), date: calendarDate(r.date, `${at}.date`), reports };
}

function parseSpecification(e: Obj, where: string, base: LockBase): LockSpecification {
	object(e, where, SPEC_FIELDS);
	const plain = oneOf(e.plain, PLAINS, `${where}.plain`);
	if (base.release.reports.length !== 1) throw new Error(`${where}: a specification has exactly one report`);
	for (const report of base.release.reports) {
		if (report.binding !== SPEC_BINDING[plain]) throw new Error(`${where}: report ${report.file} must have binding ${SPEC_BINDING[plain]}`);
	}
	if (!('frozenSince' in e) || !('requires' in e)) throw new Error(`${where}: frozenSince and requires are required (null allowed)`);
	return {
		...base,
		role: 'specification',
		name: short(e.name, `${where}.name`, 80),
		plain,
		frozenSince: optionalTag(e.frozenSince, `${where}.frozenSince`),
		requires: optionalTag(e.requires, `${where}.requires`)
	};
}

function parseImplementation(e: Obj, where: string, base: LockBase): LockImplementation {
	object(e, where, IMPL_FIELDS);
	for (const report of base.release.reports) oneOf(report.binding, IMPL_BINDINGS, `${where}: report ${report.file} binding`);
	if (!Array.isArray(e.claims)) throw new Error(`${where}.claims: not a list`);
	const claims = e.claims.map((c, i) => oneOf(c, SPEC_CLASSES, `${where}.claims[${i}]`));
	if (new Set(claims).size !== claims.length) throw new Error(`${where}.claims: a class is listed twice`);
	return {
		...base,
		role: 'implementation',
		kind: oneOf(e.kind, KINDS, `${where}.kind`),
		...(e.platform === undefined ? {} : { platform: short(e.platform, `${where}.platform`, 40) }),
		language: short(e.language, `${where}.language`, 30),
		license: short(e.license, `${where}.license`, 40),
		...(e.guide === undefined ? {} : { guide: matching(e.guide, GUIDE, `${where}.guide`) }),
		claims
	};
}

function parseEntry(value: unknown, where: string): LockEntry {
	if (!isObject(value)) throw new Error(`${where}: not an object`);
	const role = oneOf(value.role, ['specification', 'implementation'] as const, `${where}.role`);
	const id = matching(value.id, ID, `${where}.id`);
	const repository = matching(value.repository, REPOSITORY, `${where}.repository`);
	const base = { id, repository, release: parseRelease(value.releases, `${where}.releases`, repository) };
	return role === 'specification' ? parseSpecification(value, where, base) : parseImplementation(value, where, base);
}

/** Checks status.lock.json (the rules of status.lock.schema.json and a few more) and reads it. */
export function parseLock(json: unknown): LockEntry[] {
	const root = object(json, 'status.lock.json', ROOT_FIELDS);
	const list = root.repositories;
	if (!Array.isArray(list) || list.length === 0 || list.length > MAX_REPOSITORIES) {
		throw new Error(`status.lock.json: repositories needs 1 to ${MAX_REPOSITORIES} entries`);
	}
	const entries = list.map((entry, i) => parseEntry(entry, `repositories[${i}]`));
	for (const key of ['id', 'repository'] as const) {
		const values = entries.map((e) => e[key].toLowerCase());
		if (new Set(values).size !== values.length) throw new Error(`status.lock.json: an ${key} is listed twice`);
	}
	const plains = entries.flatMap((e) => (e.role === 'specification' ? [e.plain] : []));
	for (const plain of PLAINS) {
		if (plains.filter((p) => p === plain).length !== 1) throw new Error(`status.lock.json: needs exactly one specification "${plain}"`);
	}
	return entries;
}

/** What import-status.ts reads besides the lock file. */
export interface StatusInputs {
	/** The bytes of every report (from reports/), by URL. */
	reports: ReadonlyMap<string, Buffer>;
	/** SHA-256 of conformance/manifest.json → tag, for every imported version of the core specification. */
	specManifests: ReadonlyMap<string, string>;
	/** The same for the Relay Specification. */
	relayManifests: ReadonlyMap<string, string>;
	/** Newest release in spec.lock.json. */
	specLatest: string;
	/** The core version the newest imported Relay Specification requires. */
	relayRequires: string;
}

type Counts = { cases: number; passed: number };

function bytes(inputs: StatusInputs, report: LockReport, where: string): Buffer {
	const data = inputs.reports.get(report.url);
	if (data === undefined) throw new Error(`${where}: ${report.url} was not downloaded`);
	const mismatch = checkDigest(data, report.sha256);
	if (mismatch !== undefined) throw new Error(`${where}: ${report.url}: ${mismatch}`);
	return data;
}

function withReport<T>(where: string, report: LockReport, read: () => T): T {
	try {
		return read();
	} catch (error) {
		throw new Error(`${where}: ${report.url}: ${(error as Error).message}`, { cause: error });
	}
}

function testedVersion(manifests: ReadonlyMap<string, string>, manifest: string, where: string): string {
	const tag = manifests.get(manifest);
	if (tag === undefined) throw new Error(`${where}: the report ran manifest ${manifest}, which belongs to no imported specification version`);
	return tag;
}

function sameVersion(reported: string, tag: string, where: string): void {
	if (`v${reported}` !== tag) throw new Error(`${where}: the report is about version ${reported}, the release is ${tag}`);
}

/** A specification's own report: every class it covers must pass. */
function countsOf<C extends string>(classes: Partial<Record<C, ClassResult>>, order: readonly C[], where: string): Record<string, Counts> {
	const out: Record<string, Counts> = {};
	for (const name of order) {
		const c = classes[name];
		if (c === undefined) continue;
		if (!isPassed(c)) throw new Error(`${where}: class ${name} not passed (${c.passed} of ${c.cases} cases)`);
		out[name] = { cases: c.cases, passed: c.passed };
	}
	return out;
}

const releaseUrl = (e: LockBase): string => `https://github.com/${e.repository}/releases/tag/${e.release.tag}`;

/** parseLock made sure a specification has exactly one report. */
function onlyReport(e: LockSpecification): LockReport {
	return e.release.reports[0] as LockReport;
}

function rulebookReport(e: LockSpecification, report: LockReport, inputs: StatusInputs): SpecificationStatus['report'] {
	const data = bytes(inputs, report, e.id);
	const parsed = withReport(e.id, report, () => parseCoreReport(data));
	sameVersion(parsed.implementation.version, e.release.tag, e.id);
	const testedSpec = testedVersion(inputs.specManifests, parsed.manifest, e.id);
	if (testedSpec !== e.release.tag) throw new Error(`${e.id}: the reference ran the cases of ${testedSpec}, not of its own release ${e.release.tag}`);
	if (e.release.tag !== inputs.specLatest) throw new Error(`${e.id}: ${e.release.tag} is not the newest release in spec.lock.json (${inputs.specLatest})`);
	const subject = `${parsed.implementation.name} ${parsed.implementation.version}`;
	return { url: report.url, subject, manifest: parsed.manifest, testedSpec, classes: countsOf(parsed.classes, SPEC_CLASSES, e.id) };
}

function relayReport(e: LockSpecification, report: LockReport, inputs: StatusInputs): SpecificationStatus['report'] {
	const data = bytes(inputs, report, e.id);
	const parsed = withReport(e.id, report, () => parseRelayReport(data));
	sameVersion(parsed.version, e.release.tag, e.id);
	const testedSpec = testedVersion(inputs.relayManifests, parsed.manifest, e.id);
	if (testedSpec !== e.release.tag) throw new Error(`${e.id}: the report ran the cases of ${testedSpec}, not of ${e.release.tag}`);
	if (e.requires !== inputs.relayRequires) throw new Error(`${e.id}: requires ${e.requires}, the imported Relay Specification says ${inputs.relayRequires}`);
	const subject = `operator ${parsed.operator}, ${parsed.date}`;
	return { url: report.url, subject, manifest: parsed.manifest, testedSpec, classes: countsOf(parsed.classes, RELAY_CLASSES, e.id) };
}

function specification(e: LockSpecification, inputs: StatusInputs): SpecificationStatus {
	const report = onlyReport(e);
	return {
		id: e.id,
		repository: e.repository,
		plain: e.plain,
		name: e.name,
		version: e.release.tag,
		date: e.release.date,
		frozenSince: e.frozenSince,
		requires: e.requires,
		release: releaseUrl(e),
		report: e.plain === 'rulebook' ? rulebookReport(e, report, inputs) : relayReport(e, report, inputs)
	};
}

function claimedState(name: SpecClass, reports: readonly CoreReport[], where: string): ClassState {
	const results = reports.flatMap((r) => (r.classes[name] === undefined ? [] : [r.classes[name]]));
	const [first] = results;
	if (first === undefined) throw new Error(`${where}: claims class ${name}, but no report covers it`);
	for (const c of results) {
		if (!isPassed(c)) throw new Error(`${where}: claims class ${name}, but a report shows ${c.passed} of ${c.cases} passed, ${c.failed} failed, ${c.skipped} skipped`);
	}
	if (results.some((c) => c.cases !== first.cases)) throw new Error(`${where}: the reports disagree on the cases of class ${name}`);
	return { state: 'passed', cases: first.cases, passed: first.passed };
}

function implementationReports(e: LockImplementation, inputs: StatusInputs): CoreReport[] {
	return e.release.reports.map((report) => {
		const data = bytes(inputs, report, e.id);
		const r = withReport(e.id, report, () => parseCoreReport(data));
		if (r.binding !== report.binding) throw new Error(`${e.id}: ${report.url}: binding ${r.binding}, status.lock.json says ${report.binding}`);
		sameVersion(r.implementation.version, e.release.tag, `${e.id}: ${report.url}`);
		return r;
	});
}

function implementation(e: LockImplementation, inputs: StatusInputs): ImplementationStatus {
	const parsed = implementationReports(e, inputs);
	const manifests = [...new Set(parsed.map((r) => r.manifest))];
	if (manifests.length !== 1) throw new Error(`${e.id}: the reports of one release ran different specification versions`);
	const testedSpec = testedVersion(inputs.specManifests, manifests[0] as string, e.id);
	const classes: Record<string, ClassState> = {};
	for (const name of SPEC_CLASSES) {
		classes[name] = e.claims.includes(name) ? claimedState(name, parsed, e.id) : { state: 'not-claimed' };
	}
	return {
		id: e.id,
		repository: e.repository,
		kind: e.kind,
		...(e.platform === undefined ? {} : { platform: e.platform }),
		language: e.language,
		license: e.license,
		...(e.guide === undefined ? {} : { guide: e.guide }),
		version: e.release.tag,
		date: e.release.date,
		testedSpec,
		behindLatest: testedSpec !== inputs.specLatest,
		release: releaseUrl(e),
		classes,
		reports: e.release.reports.map((r) => ({ url: r.url, binding: r.binding }))
	};
}

const PLAIN_ORDER: Record<Plain, number> = { rulebook: 0, 'access-service': 1 };

/** The data of /status/. Deterministic: the same lock file and reports give the same result. */
export function buildStatus(entries: readonly LockEntry[], inputs: StatusInputs): Status {
	const specifications = entries
		.flatMap((e) => (e.role === 'specification' ? [specification(e, inputs)] : []))
		.sort((a, b) => PLAIN_ORDER[a.plain] - PLAIN_ORDER[b.plain]);
	const implementations = entries
		.flatMap((e) => (e.role === 'implementation' ? [implementation(e, inputs)] : []))
		.sort((a, b) => a.id.localeCompare(b.id, 'en'));
	const asOf = entries.map((e) => e.release.date).sort().at(-1) as string;
	return { asOf, specLatest: inputs.specLatest, specifications, implementations };
}

/**
 * SHA-256 of each version's manifest → tag (versions oldest first). Several tags can share
 * a manifest (rc.2 and the release made from it): the newest release wins over pre-releases.
 */
export function manifestIndex(versions: readonly { tag: string; manifest: string }[]): Map<string, string> {
	const index = new Map<string, string>();
	for (const { tag, manifest } of versions) {
		const known = index.get(manifest);
		if (known !== undefined && !known.includes('-') && tag.includes('-')) continue;
		index.set(manifest, tag);
	}
	return index;
}
