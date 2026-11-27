<script lang="ts" module>
	import { m } from '#lib/paraglide/messages.js';

	/** Plain names of the conformance classes; the identifier stays visible where space allows. */
	export const CLASS_LABEL: Record<string, () => string> = {
		evaluator: m.status_class_evaluator,
		selection: m.status_class_selection,
		signatures: m.status_class_signatures,
		audit: m.status_class_audit,
		'audit-anchored': m.status_class_audit_anchored,
		pdp: m.status_class_pdp,
		metadata: m.status_class_metadata,
		enrollment: m.status_class_enrollment,
		dns: m.status_class_dns,
		relay: m.status_class_relay,
		issuance: m.status_class_issuance
	};
</script>

<script lang="ts">
	import Icon from '../Icon.svelte';
	import type { Cell } from '#lib/status/view.ts';

	// One class of a report: passed with its counts, or not claimed (dashed). A class that
	// does not apply (na) is not listed: cardClasses leaves it out, so nothing renders here.
	let { id, cell }: { id: string; cell: Cell } = $props();
	const label = $derived(CLASS_LABEL[id]?.() ?? id);
</script>

{#if cell.state === 'passed'}
	<li class="pill passed" title={id}>
		<Icon name="check" size={14} stroke={2.6} />{label}<span class="visually-hidden">: {m.status_matrix_passed()}</span>
		<span class="count mono">{cell.passed}/{cell.cases}</span>
	</li>
{:else if cell.state === 'not-claimed'}
	<li class="pill open" title={id}>{label}<span class="note">{m.status_not_claimed()}</span></li>
{/if}

<style>
	.pill {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 4px 10px 4px 7px;
		border-radius: var(--ms-radius-pill);
		font-size: 13.5px;
		font-weight: 600;
	}
	.passed {
		border: 1px solid var(--ms-allow-border);
		background: var(--ms-allow-bg);
		color: var(--ms-allow-fg);
	}
	.open {
		padding-inline-start: 10px;
		border: 1px dashed var(--ms-border-strong);
		color: var(--ms-text-muted);
		font-weight: 400;
	}
	.count {
		font-weight: 500;
	}
	.note {
		font-size: 12.5px;
	}
</style>
