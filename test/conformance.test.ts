import { describe, expect, it } from 'vitest';
import { checkDigest, isPassed, MAX_REPORT_BYTES, parseCoreReport, parseRelayReport, reportUrl } from '../scripts/lib/conformance.ts';
import { sha256 } from '../scripts/lib/spec.ts';

const MANIFEST = 'a'.repeat(64);
const OTHER = 'b'.repeat(64);
const ok = (cases: number) => ({ cases, passed: cases, failed: 0, skipped: 0, conforms: true });
const bytes = (value: unknown) => Buffer.from(JSON.stringify(value), 'utf8');
const core = (over: Record<string, unknown> = {}) => ({
	spec: 'v0',
	manifest: MANIFEST,
	binding: 'http',
	implementation: { name: 'x', version: '1.2.3' },
	classes: { pdp: ok(5) },
	failures: [],
	...over
});
const relay = (over: Record<string, unknown> = {}) => ({
	spec: 'relay-v0',
	version: '0.1.0',
	manifest: MANIFEST,
	operator: 'op.example.net',
	date: '2026-11-26',
	classes: { dns: ok(9) },
	...over
});

describe('parseCoreReport', () => {
	it('reads the report mandate-conformance writes', () => {
		expect(parseCoreReport(bytes(core()))).toEqual({
			manifest: MANIFEST,
			binding: 'http',
			implementation: { name: 'x', version: '1.2.3' },
			classes: { pdp: ok(5) }
		});
	});
	it.each([
		['not JSON', Buffer.from('{', 'utf8'), /not JSON/],
		['null', bytes(null), /JSON object/],
		['a list', bytes([]), /JSON object/],
		['a short manifest', bytes(core({ manifest: 'x' })), /manifest/],
		['an upper-case manifest', bytes(core({ manifest: 'A'.repeat(64) })), /manifest/],
		['no binding', bytes(core({ binding: undefined })), /binding/],
		['no implementation', bytes(core({ implementation: undefined })), /implementation/],
		['a version that is no version', bytes(core({ implementation: { name: 'x', version: 'v1' } })), /implementation.version/],
		['no classes', bytes(core({ classes: undefined })), /classes/],
		['an unknown class', bytes(core({ classes: { teleport: ok(1) } })), /unknown class "teleport"/],
		['a class that is no object', bytes(core({ classes: { pdp: 1 } })), /pdp is not an object/],
		['a negative count', bytes(core({ classes: { pdp: { ...ok(1), passed: -1 } } })), /pdp lacks/],
		['conforms as text', bytes(core({ classes: { pdp: { ...ok(1), conforms: 'yes' } } })), /pdp lacks/],
		['a control character in the name', bytes(core({ implementation: { name: 'a\u0007b', version: '1.0.0' } })), /control or format characters/],
		['a bidi override in the name', bytes(core({ implementation: { name: 'abc\u202edef', version: '1.0.0' } })), /format characters/],
		['a name of 81 characters', bytes(core({ implementation: { name: 'x'.repeat(81), version: '1.0.0' } })), /short text/]
	])('rejects %s', (_, data, message) => {
		expect(() => parseCoreReport(data)).toThrow(message);
	});
	it('keeps markup in a name as text (the page escapes it)', () => {
		const name = '<script>alert(1)</script>';
		expect(parseCoreReport(bytes(core({ implementation: { name, version: '1.0.0' } }))).implementation.name).toBe(name);
	});
	it('refuses a report above the size limit', () => {
		const big = Buffer.alloc(MAX_REPORT_BYTES + 1, 0x20);
		expect(() => parseCoreReport(big)).toThrow(/larger than/);
	});
});

describe('parseRelayReport', () => {
	it('reads the report relay-conformance writes', () => {
		expect(parseRelayReport(bytes(relay()))).toEqual({ manifest: MANIFEST, version: '0.1.0', operator: 'op.example.net', date: '2026-11-26', classes: { dns: ok(9) } });
	});
	it.each([
		['no version', relay({ version: undefined }), /version/],
		['no date', relay({ date: '26.11.2026' }), /date/],
		['no operator', relay({ operator: '' }), /operator/],
		['a class of the core specification', relay({ classes: { evaluator: ok(1) } }), /unknown class "evaluator"/]
	])('rejects %s', (_, report, message) => {
		expect(() => parseRelayReport(bytes(report))).toThrow(message);
	});
});

describe('reportUrl', () => {
	it('is the release download of the repository', () => {
		expect(reportUrl('home-mandate/spec-ts', 'v1.0.0', 'conformance-report.json')).toBe(
			'https://github.com/home-mandate/spec-ts/releases/download/v1.0.0/conformance-report.json'
		);
	});
});

describe('checkDigest', () => {
	const data = Buffer.from('report', 'utf8');
	it('accepts the pinned bytes', () => {
		expect(checkDigest(data, sha256(data))).toBeUndefined();
	});
	it('names both digests on a mismatch', () => {
		expect(checkDigest(data, OTHER)).toMatch(new RegExp(`${sha256(data)}.*${OTHER}`));
	});
});

describe('isPassed', () => {
	it('passes a class whose every case ran and passed', () => {
		expect(isPassed(ok(3))).toBe(true);
	});
	it.each([
		['a failed case', { ...ok(3), passed: 2, failed: 1, conforms: false }],
		['a skipped case', { ...ok(3), passed: 2, skipped: 1 }],
		['conforms false', { ...ok(3), conforms: false }],
		['no cases', ok(0)]
	])('does not pass %s', (_, c) => {
		expect(isPassed(c)).toBe(false);
	});
});
