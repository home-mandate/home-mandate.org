<script lang="ts">
	import { CLASS_LABEL } from './ClassPill.svelte';
	import Icon from '../Icon.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { SPEC_CLASSES, type Status } from '#lib/status/types.ts';
	import { matrixRows } from '#lib/status/view.ts';

	// Every implementation and the reference against every class of the core
	// specification. On narrow screens only the table scrolls, not the page; the region
	// is focusable so it can be scrolled with the keyboard.
	let { status }: { status: Status } = $props();
	const rows = $derived(matrixRows(status));
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="scroll" role="region" aria-labelledby="matrix-caption" tabindex="0">
	<table>
		<caption id="matrix-caption" class="visually-hidden">{m.status_matrix_caption()}</caption>
		<thead>
			<tr>
				<th scope="col" class="start">{m.status_matrix_impl()}</th>
				<th scope="col" class="start">{m.status_matrix_tested()}</th>
				{#each SPEC_CLASSES as id (id)}
					<th scope="col"><span class="label">{CLASS_LABEL[id]?.()}</span><span class="id mono">{id}</span></th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{#each rows as row (row.name)}
				<tr>
					<th scope="row" class="start"><span class="mono">{row.name}</span> <span class="muted mono small">{row.version}</span></th>
					<td class="start mono">{row.testedSpec}</td>
					{#each row.cells as { id, cell } (id)}
						<td>
							{#if cell.state === 'passed'}
								<span class="passed"
									><Icon name="check" size={15} stroke={2.6} /><span class="visually-hidden">{m.status_matrix_passed()}</span
									><span class="mono">{cell.passed}</span></span
								>
							{:else if cell.state === 'not-claimed'}
								<span class="open">{m.status_not_claimed()}</span>
							{:else}
								<span class="na"><span aria-hidden="true">–</span><span class="visually-hidden">{m.status_matrix_na()}</span></span>
							{/if}
						</td>
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	/* relative: the visually hidden texts in the cells are absolutely positioned and
	   must scroll with the table, not widen the page. */
	.scroll {
		position: relative;
		overflow-x: auto;
		border: 1px solid var(--ms-border);
		border-radius: 14px;
		background: var(--ms-bg);
	}
	table {
		inline-size: 100%;
		min-inline-size: 760px;
		border-collapse: collapse;
		font-size: 15px;
	}
	th,
	td {
		padding: 14px 12px;
		border-block-end: 1px solid var(--ms-border);
		text-align: center;
		vertical-align: middle;
	}
	tbody tr:last-child > * {
		border-block-end: 0;
	}
	thead th {
		background: var(--ms-surface);
		font-weight: 650;
	}
	.start {
		padding-inline-start: 18px;
		text-align: start;
	}
	th[scope='row'] {
		font-weight: 600;
		white-space: nowrap;
	}
	.label {
		display: block;
	}
	.id {
		display: block;
		font-size: 12px;
		font-weight: 400;
		color: var(--ms-text-muted);
	}
	.small {
		font-size: 13px;
		font-weight: 400;
	}
	.passed {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		color: var(--ms-allow-fg);
		font-weight: 600;
	}
	.open {
		font-size: 13px;
		color: var(--ms-text-muted);
	}
	.na {
		color: var(--ms-text-muted);
	}
</style>
