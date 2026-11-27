<script lang="ts">
	import ClassPill from './ClassPill.svelte';
	import ExternalLink from '../ExternalLink.svelte';
	import { pathIn } from '#lib/locale.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { formatDate } from '#lib/spec/date.ts';
	import type { SpecificationStatus } from '#lib/status/types.ts';

	// A specification with its newest release and the report it ships.
	let { spec }: { spec: SpecificationStatus } = $props();

	const locale = $derived(getLocale());
	const rulebook = $derived(spec.plain === 'rulebook');
	const state = $derived(spec.frozenSince === null ? m.status_not_frozen() : m.status_frozen_since({ version: spec.frozenSince }));
	const requires = $derived(spec.requires === null ? m.status_requires_none() : m.status_requires_spec({ version: spec.requires }));
</script>

<article class="card" aria-labelledby="spec-{spec.id}">
	<div class="head">
		<div class="title">
			<span class="kicker">{rulebook ? m.status_spec_rulebook() : m.status_spec_access()}</span>
			<h3 id="spec-{spec.id}">{spec.name}</h3>
		</div>
		<span class="version mono">{spec.version}</span>
	</div>
	<dl class="facts">
		<div><dt>{m.status_released()}</dt><dd>{formatDate(spec.date, locale)}</dd></div>
		<div><dt>{m.status_state()}</dt><dd>{state}</dd></div>
		<div><dt>{m.status_requires()}</dt><dd>{requires}</dd></div>
	</dl>
	<div class="report">
		<span class="label">{rulebook ? m.status_report_reference() : m.status_report_operator()}</span>
		<ul class="pills">
			{#each Object.entries(spec.report.classes) as [id, counts] (id)}
				<ClassPill {id} cell={{ state: 'passed', ...counts }} />
			{/each}
		</ul>
	</div>
	<div class="links">
		<a href={pathIn(rulebook ? '/spec/v0/' : '/relay/v0/', locale)}>{m.status_read()}</a>
		<ExternalLink href={spec.release}>{m.status_release()}</ExternalLink>
		<ExternalLink href={spec.report.url}>{m.status_report()}</ExternalLink>
	</div>
</article>

<style>
	.card {
		display: flex;
		flex-direction: column;
		gap: 18px;
		padding: 28px;
		border: 1px solid var(--ms-border);
		border-radius: var(--ms-radius-lg);
		background: var(--ms-surface);
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		justify-content: space-between;
		gap: 12px;
	}
	.title {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.kicker,
	.label {
		font-size: 14px;
		color: var(--ms-text-muted);
	}
	h3 {
		margin: 0;
		font-size: 22px;
		line-height: 1.3;
		font-weight: 650;
	}
	.version {
		padding: 4px 12px;
		border-radius: var(--ms-radius-sm);
		background: var(--ms-btn-bg);
		color: var(--ms-btn-fg);
		font-size: 15px;
		font-weight: 600;
	}
	.facts {
		margin: 0;
		border-block-start: 1px solid var(--ms-border);
		font-size: 15.5px;
	}
	.facts div {
		display: flex;
		justify-content: space-between;
		gap: 16px;
		padding-block: 10px;
		border-block-end: 1px solid var(--ms-border);
	}
	dt {
		color: var(--ms-text-muted);
	}
	dd {
		margin: 0;
		font-weight: 600;
		text-align: end;
	}
	.report {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.pills {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.links {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 20px;
		margin-block-start: auto;
		padding-block-start: 6px;
		font-size: 15px;
	}
	.links :global(a) {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		min-block-size: 44px;
		font-weight: 600;
	}
</style>
