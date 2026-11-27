// The data of /status/ and /status.json, written by scripts/import-status.ts from
// status.lock.json and the checked conformance reports.

/** Classes of mandate-conformance, in the order the site shows them. */
export const SPEC_CLASSES = ['evaluator', 'selection', 'signatures', 'audit', 'audit-anchored', 'pdp'] as const;
/** Classes of relay-conformance, in the order the site shows them. */
export const RELAY_CLASSES = ['metadata', 'enrollment', 'dns', 'relay', 'issuance'] as const;

export type SpecClass = (typeof SPEC_CLASSES)[number];
export type RelayClass = (typeof RELAY_CLASSES)[number];

export type Plain = 'rulebook' | 'access-service';
export type Kind = 'guardian' | 'library';
export type Counts = { cases: number; passed: number };

export type ClassState = ({ state: 'passed' } & Counts) | { state: 'not-claimed' };

export interface SpecificationStatus {
	id: string;
	repository: string;
	plain: Plain;
	name: string;
	version: string;
	date: string;
	/** Since which version the formats are frozen; null: not frozen. */
	frozenSince: string | null;
	/** The version of the core specification it requires (Relay Specification). */
	requires: string | null;
	release: string;
	report: {
		url: string;
		/** What the report is about, e.g. "Home-Mandate reference (Go) 0.2.0". */
		subject: string;
		manifest: string;
		testedSpec: string;
		classes: Record<string, Counts>;
	};
}

export interface ImplementationStatus {
	id: string;
	repository: string;
	kind: Kind;
	platform?: string;
	language: string;
	license: string;
	guide?: string;
	version: string;
	date: string;
	testedSpec: string;
	behindLatest: boolean;
	release: string;
	classes: Record<string, ClassState>;
	reports: { url: string; binding: string }[];
}

export interface Status {
	/** Date of the newest release in status.lock.json (not the build time). */
	asOf: string;
	specLatest: string;
	specifications: SpecificationStatus[];
	implementations: ImplementationStatus[];
}
