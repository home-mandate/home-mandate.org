// The conformance reports status.lock.json pins, kept in reports/ of this repository: the
// report as published (<sha256>.json) and its attestations as `gh attestation download`
// writes them (<sha256>.jsonl). The build and CI read only these files, so a project that
// later deletes its release or repository stops no deploy; scripts/status-update.ts is the
// only place that reads other repositories, when a report is added or replaced.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkDigest, MAX_REPORT_BYTES } from './conformance.ts';

export const REPORTS_DIR = 'reports';
/** Attestations of one report: a few sigstore bundles of about 7 KiB each. */
export const MAX_BUNDLE_BYTES = 256 * 1024;

const HEX64 = /^[0-9a-f]{64}$/;
const STORED = /^([0-9a-f]{64})\.(json|jsonl)$/;

function stored(dir: string, digest: string, extension: 'json' | 'jsonl', maxBytes: number): Buffer {
	if (!HEX64.test(digest)) throw new Error(`${JSON.stringify(digest)} is not 64 hex digits`);
	const path = join(dir, `${digest}.${extension}`);
	if (!existsSync(path)) throw new Error(`${REPORTS_DIR}/${digest}.${extension} is missing`);
	const data = readFileSync(path);
	if (data.length > maxBytes) throw new Error(`${REPORTS_DIR}/${digest}.${extension} is larger than ${maxBytes} bytes`);
	return data;
}

/** The stored report with this SHA-256; throws if it is missing, too large or not these bytes. */
export function readStoredReport(dir: string, digest: string): Buffer {
	const data = stored(dir, digest, 'json', MAX_REPORT_BYTES);
	const mismatch = checkDigest(data, digest);
	if (mismatch !== undefined) throw new Error(`${REPORTS_DIR}/${digest}.json: ${mismatch}`);
	return data;
}

/** The stored attestations of a report: one JSON object per line, at least one. */
export function readStoredBundle(dir: string, digest: string): Buffer {
	const data = stored(dir, digest, 'jsonl', MAX_BUNDLE_BYTES);
	const lines = data.toString('utf8').split('\n');
	let count = 0;
	for (const [i, line] of lines.entries()) {
		if (line.trim() === '') continue;
		let value: unknown;
		try {
			value = JSON.parse(line);
		} catch {
			value = undefined;
		}
		if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error(`${REPORTS_DIR}/${digest}.jsonl: line ${i + 1} is no JSON object`);
		count += 1;
	}
	if (count === 0) throw new Error(`${REPORTS_DIR}/${digest}.jsonl has no attestation`);
	return data;
}

/** Problems of the store: a pin without report or bundle, a file no pin needs, a file that may not be there. */
export function checkStore(dir: string, pinned: ReadonlySet<string>): string[] {
	const names = existsSync(dir) ? readdirSync(dir) : [];
	const problems: string[] = [];
	for (const digest of pinned) {
		for (const extension of ['json', 'jsonl']) if (!names.includes(`${digest}.${extension}`)) problems.push(`${digest}.${extension} is missing`);
	}
	for (const name of names) {
		const match = STORED.exec(name);
		if (match === null) problems.push(`${name} is not <sha256>.json or <sha256>.jsonl`);
		else if (!pinned.has(match[1] as string)) problems.push(`${name} is not pinned in status.lock.json`);
	}
	return problems;
}

/** Paths (from the repository root) of report and bundle of every digest that is no longer pinned. */
export function obsoleteFiles(before: Iterable<string>, after: ReadonlySet<string>): string[] {
	return [...new Set(before)]
		.filter((digest) => HEX64.test(digest) && !after.has(digest))
		.sort()
		.flatMap((digest) => [`${REPORTS_DIR}/${digest}.json`, `${REPORTS_DIR}/${digest}.jsonl`]);
}

/**
 * Problems of the reports an update hands on (status-update.yml checks them before the
 * commit): only pairs of report and bundle, only for digests the new lock file pins, with
 * the pinned bytes and well-formed attestations.
 */
export function checkAdded(dir: string, pinned: ReadonlySet<string>): string[] {
	const names = existsSync(dir) ? readdirSync(dir) : [];
	const problems: string[] = [];
	const digests = new Set<string>();
	for (const name of names) {
		const match = STORED.exec(name);
		if (match === null) problems.push(`${name} is not <sha256>.json or <sha256>.jsonl`);
		else if (!pinned.has(match[1] as string)) problems.push(`${name} is not pinned in status.lock.json`);
		else digests.add(match[1] as string);
	}
	for (const digest of [...digests].sort()) {
		for (const [extension, read] of [
			['json', readStoredReport],
			['jsonl', readStoredBundle]
		] as const) {
			if (!names.includes(`${digest}.${extension}`)) {
				problems.push(`${digest}.${extension} is missing`);
				continue;
			}
			try {
				read(dir, digest);
			} catch (error) {
				problems.push((error as Error).message);
			}
		}
	}
	return problems;
}

const STORED_PATH = /^reports\/([0-9a-f]{64})\.(json|jsonl)$/;

/** Problems of the files an update removes: only stored files of digests the new lock file no longer pins. */
export function checkRemoved(paths: readonly string[], existing: ReadonlySet<string>, pinned: ReadonlySet<string>): string[] {
	return paths.flatMap((path) => {
		const match = STORED_PATH.exec(path);
		if (match === null) return [`${path} is not ${REPORTS_DIR}/<sha256>.json or ${REPORTS_DIR}/<sha256>.jsonl`];
		if (pinned.has(match[1] as string)) return [`${path} is still pinned`];
		if (!existing.has(path)) return [`${path} is not in the repository`];
		return [];
	});
}
