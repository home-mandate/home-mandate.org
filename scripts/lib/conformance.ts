// Pure helpers for the conformance reports shown under /status/: a report is evidence
// only if it is the file status.lock.json pins (SHA-256), lies under the release of its
// own repository and has the form the test tools write (mandate-conformance for the
// core specification, relay-conformance for the Relay Specification).
import { RELAY_CLASSES, SPEC_CLASSES, type RelayClass, type SpecClass } from '../../src/lib/status/types.ts';
import { sha256 } from './spec.ts';

export { RELAY_CLASSES, SPEC_CLASSES, type RelayClass, type SpecClass };

/** Reports larger than this are not reports (today's are below 2 KiB). */
export const MAX_REPORT_BYTES = 1024 * 1024;

export interface ClassResult {
	cases: number;
	passed: number;
	failed: number;
	skipped: number;
	conforms: boolean;
}

/** A report of mandate-conformance. */
export interface CoreReport {
	manifest: string;
	binding: string;
	implementation: { name: string; version: string };
	classes: Partial<Record<SpecClass, ClassResult>>;
}

/** A report of relay-conformance about one operator. */
export interface RelayReport {
	manifest: string;
	version: string;
	operator: string;
	date: string;
	classes: Partial<Record<RelayClass, ClassResult>>;
}

const HEX64 = /^[0-9a-f]{64}$/;
const VERSION = /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/;
const DATE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
/** Text from a report is shown as text; control and format characters (e.g. bidi overrides) and long strings are refused. */
const SAFE_TEXT = /^[^\p{Cc}\p{Cf}]{1,80}$/u;

function isCount(value: unknown): value is number {
	return Number.isInteger(value) && (value as number) >= 0;
}

function isObject(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseClass(name: string, value: unknown): ClassResult {
	if (!isObject(value)) throw new Error(`class ${name} is not an object`);
	const { cases, passed, failed, skipped, conforms } = value;
	if (!isCount(cases) || !isCount(passed) || !isCount(failed) || !isCount(skipped) || typeof conforms !== 'boolean') {
		throw new Error(`class ${name} lacks cases, passed, failed, skipped or conforms`);
	}
	return { cases, passed, failed, skipped, conforms };
}

function parseClasses<C extends string>(value: unknown, known: readonly C[]): Partial<Record<C, ClassResult>> {
	if (!isObject(value)) throw new Error('"classes" is missing');
	const out: Partial<Record<C, ClassResult>> = {};
	for (const [name, result] of Object.entries(value)) {
		if (!(known as readonly string[]).includes(name)) throw new Error(`unknown class ${JSON.stringify(name)}`);
		out[name as C] = parseClass(name, result);
	}
	return out;
}

function text(value: unknown, field: string): string {
	if (typeof value !== 'string' || !SAFE_TEXT.test(value)) throw new Error(`"${field}" is not a short text without control or format characters`);
	return value;
}

function readJson(data: Buffer): Record<string, unknown> {
	if (data.length > MAX_REPORT_BYTES) throw new Error(`larger than ${MAX_REPORT_BYTES} bytes`);
	let json: unknown;
	try {
		json = JSON.parse(data.toString('utf8'));
	} catch {
		throw new Error('not JSON');
	}
	if (!isObject(json)) throw new Error('not a JSON object');
	if (typeof json.manifest !== 'string' || !HEX64.test(json.manifest)) throw new Error('"manifest" is not a SHA-256');
	return json;
}

/** Reads a report of mandate-conformance; throws if it is not one. */
export function parseCoreReport(data: Buffer): CoreReport {
	const json = readJson(data);
	const { binding, implementation } = json;
	if (typeof binding !== 'string') throw new Error('"binding" is missing');
	if (!isObject(implementation)) throw new Error('"implementation" is missing');
	const version = implementation.version;
	if (typeof version !== 'string' || !VERSION.test(version)) throw new Error('"implementation.version" is not a version');
	return {
		manifest: json.manifest as string,
		binding,
		implementation: { name: text(implementation.name, 'implementation.name'), version },
		classes: parseClasses(json.classes, SPEC_CLASSES)
	};
}

/** Reads a report of relay-conformance; throws if it is not one. */
export function parseRelayReport(data: Buffer): RelayReport {
	const json = readJson(data);
	const { version, date } = json;
	if (typeof version !== 'string' || !VERSION.test(version)) throw new Error('"version" is not a version');
	if (typeof date !== 'string' || !DATE.test(date)) throw new Error('"date" is not a date');
	return {
		manifest: json.manifest as string,
		version,
		operator: text(json.operator, 'operator'),
		date,
		classes: parseClasses(json.classes, RELAY_CLASSES)
	};
}

/**
 * The only address a report of this release may have: the release download of its own
 * repository. Another repository, host, scheme, a path with "..", a query or a fragment
 * cannot match.
 */
export function reportUrl(repository: string, tag: string, file: string): string {
	return `https://github.com/${repository}/releases/download/${tag}/${file}`;
}

/** The pinned digest must match the downloaded bytes. */
export function checkDigest(data: Buffer, expected: string): string | undefined {
	const actual = sha256(data);
	return actual === expected ? undefined : `SHA-256 is ${actual}, status.lock.json pins ${expected}`;
}

/** Every case of the class ran and passed. */
export function isPassed(c: ClassResult): boolean {
	return c.conforms && c.cases > 0 && c.passed === c.cases && c.failed === 0 && c.skipped === 0;
}
