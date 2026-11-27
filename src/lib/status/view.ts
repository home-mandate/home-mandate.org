// What /status/ shows per class and per row, derived from the generated data only.
import { SPEC_CLASSES, type Counts, type ImplementationStatus, type SpecClass, type Status } from './types.ts';

/** passed: a report shows it; not-claimed: the project does not claim it; na: does not apply to this kind. */
export type Cell = ({ state: 'passed' } & Counts) | { state: 'not-claimed' } | { state: 'na' };

/** The decision service (pdp) is tested over HTTP: it applies to guardians only. */
export function appliesTo(kind: ImplementationStatus['kind'], cls: SpecClass): boolean {
	return cls !== 'pdp' || kind === 'guardian';
}

export function implementationCell(impl: ImplementationStatus, cls: SpecClass): Cell {
	const c = impl.classes[cls];
	if (c?.state === 'passed') return { state: 'passed', cases: c.cases, passed: c.passed };
	return appliesTo(impl.kind, cls) ? { state: 'not-claimed' } : { state: 'na' };
}

/** The classes an implementation card lists: all that apply to its kind. */
export function cardClasses(impl: ImplementationStatus): { id: SpecClass; cell: Cell }[] {
	return SPEC_CLASSES.filter((cls) => appliesTo(impl.kind, cls)).map((id) => ({ id, cell: implementationCell(impl, id) }));
}

export interface MatrixRow {
	name: string;
	version: string;
	testedSpec: string;
	cells: { id: SpecClass; cell: Cell }[];
}

/** "home-mandate/spec-ts" → "spec-ts" */
export function shortName(repository: string): string {
	return repository.slice(repository.indexOf('/') + 1);
}

/** The table: first the reference (the report of the specification), then every implementation. */
export function matrixRows(status: Status): MatrixRow[] {
	const reference = status.specifications.find((s) => s.plain === 'rulebook');
	const rows: MatrixRow[] = [];
	if (reference !== undefined) {
		rows.push({
			name: shortName(reference.repository),
			version: reference.version,
			testedSpec: reference.report.testedSpec,
			cells: SPEC_CLASSES.map((id) => {
				const c = reference.report.classes[id];
				return { id, cell: c === undefined ? { state: 'na' } : { state: 'passed', cases: c.cases, passed: c.passed } };
			})
		});
	}
	for (const impl of status.implementations) {
		rows.push({
			name: shortName(impl.repository),
			version: impl.version,
			testedSpec: impl.testedSpec,
			cells: SPEC_CLASSES.map((id) => ({ id, cell: implementationCell(impl, id) }))
		});
	}
	return rows;
}

/** How many repositories the data comes from. */
export function repositoryCount(status: Status): number {
	return new Set([...status.specifications, ...status.implementations].map((e) => e.repository)).size;
}

/** The names shown under "Implementations" on /standard/: the platform of a guardian, the language of a library. */
export function implementationNames(status: Status): string[] {
	return status.implementations.map((i) => (i.kind === 'guardian' ? (i.platform ?? shortName(i.repository)) : i.language));
}
