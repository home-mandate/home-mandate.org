<script lang="ts">
	import ClassPill from './ClassPill.svelte';
	import ExternalLink from '../ExternalLink.svelte';
	import Icon from '../Icon.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { formatDate } from '#lib/spec/date.ts';
	import type { ImplementationStatus } from '#lib/status/types.ts';
	import { cardClasses } from '#lib/status/view.ts';

	// An implementation: its newest release, the version it was tested against and the
	// classes its published reports show as passed.
	let { impl, specLatest }: { impl: ImplementationStatus; specLatest: string } = $props();

	const kind = $derived(
		impl.kind === 'guardian' ? m.status_kind_guardian({ platform: impl.platform ?? impl.repository }) : m.status_kind_library({ language: impl.language })
	);
	const reportLabel = (binding: string): string => {
		if (impl.reports.length === 1) return m.status_report();
		return binding === 'http' ? m.status_report_http() : m.status_report_process();
	};
</script>

<article class="card" aria-labelledby="impl-{impl.id}">
	<div class="head">
		<div class="title">
			<span class="kicker">{kind}</span>
			<h3 id="impl-{impl.id}" class="mono">{impl.repository}</h3>
		</div>
		<div class="release">
			<span class="version mono">{impl.version}</span>
			<span class="date">{formatDate(impl.date, getLocale())}</span>
		</div>
	</div>
	<p class="tested">
		<span class="muted">{m.status_implements()}</span>
		<span class="mono strong">{m.status_spec_version({ version: impl.testedSpec })}</span>
		{#if impl.behindLatest}
			<span class="chip ask"><Icon name="info" size={14} stroke={2.4} />{m.status_latest_is({ version: specLatest })}</span>
		{:else}
			<span class="chip allow"><Icon name="check" size={14} stroke={2.6} />{m.status_current()}</span>
		{/if}
	</p>
	<ul class="pills">
		{#each cardClasses(impl) as { id, cell } (id)}
			<ClassPill {id} {cell} />
		{/each}
	</ul>
	<div class="links">
		<ExternalLink href={impl.release}>{m.status_release()}</ExternalLink>
		{#each impl.reports as report (report.url)}
			<ExternalLink href={report.url}>{reportLabel(report.binding)}</ExternalLink>
		{/each}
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
		gap: 12px 24px;
	}
	.title {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-inline-size: 0;
	}
	.kicker,
	.date {
		font-size: 14px;
		color: var(--ms-text-muted);
	}
	h3 {
		margin: 0;
		font-size: 19px;
		line-height: 1.35;
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	.release {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}
	.version {
		padding: 4px 12px;
		border-radius: var(--ms-radius-sm);
		background: var(--ms-btn-bg);
		color: var(--ms-btn-fg);
		font-size: 15px;
		font-weight: 600;
	}
	.tested {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 12px;
		margin: 0;
		font-size: 15.5px;
	}
	.strong {
		font-weight: 600;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 3px 10px 3px 7px;
		border-radius: var(--ms-radius-pill);
		font-size: 13.5px;
		font-weight: 600;
	}
	.ask {
		border: 1px solid var(--ms-ask-border);
		background: var(--ms-ask-bg);
		color: var(--ms-ask-fg);
	}
	.allow {
		border: 1px solid var(--ms-allow-border);
		background: var(--ms-allow-bg);
		color: var(--ms-allow-fg);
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
