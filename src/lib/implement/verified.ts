// The conformance classes of an implementation that a checked report backs, taken from
// the data of /status/ (status.lock.json, checked by scripts/import-status.ts); every
// other declared class is "declared".
import type { ConformanceClass } from '#lib/content/implementations.ts';
import { status } from '#lib/generated/status.ts';
import type { Status } from '#lib/status/types.ts';

export interface VerifiedConformance {
	/** Where the run is published. */
	run: string;
	/** Classes a report shows as passed, with their case counts. */
	classes: Partial<Record<string, { cases: number; passed: number }>>;
}

export type VerifiedList = Readonly<Record<string, VerifiedConformance>>;

/** The checked reports by repository ("home-mandate/spec-ts"): the reference and every implementation. */
export function verifiedFrom(data: Status): VerifiedList {
	const list: Record<string, VerifiedConformance> = {};
	for (const spec of data.specifications) {
		if (spec.plain === 'rulebook') list[spec.repository] = { run: spec.release, classes: spec.report.classes };
	}
	for (const impl of data.implementations) {
		const classes: VerifiedConformance['classes'] = {};
		for (const [name, c] of Object.entries(impl.classes)) {
			if (c.state === 'passed') classes[name] = { cases: c.cases, passed: c.passed };
		}
		list[impl.repository] = { run: impl.release, classes };
	}
	return list;
}

/** The checked reports of this build. */
export const VERIFIED: VerifiedList = verifiedFrom(status);

export function isPassed(verified: VerifiedList, name: string, cls: ConformanceClass): boolean {
	return verified[name]?.classes[cls] !== undefined;
}

export function conformanceRun(verified: VerifiedList, name: string): string | undefined {
	return verified[name]?.run;
}
