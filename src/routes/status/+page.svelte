<script lang="ts">
	import ExternalLink from '#lib/components/ExternalLink.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import PageMeta from '#lib/components/PageMeta.svelte';
	import StructuredData from '#lib/components/StructuredData.svelte';
	import ConformanceMatrix from '#lib/components/status/ConformanceMatrix.svelte';
	import ImplStatusCard from '#lib/components/status/ImplStatusCard.svelte';
	import SpecStatusCard from '#lib/components/status/SpecStatusCard.svelte';
	import { status } from '#lib/generated/status.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { urlIn } from '#lib/locale.ts';
	import { datasetLd } from '#lib/seo.ts';
	import { RELAY_TESTING_URL, SPEC_TESTING_URL } from '#lib/site.ts';
	import { formatDate } from '#lib/spec/date.ts';
	import { repositoryCount } from '#lib/status/view.ts';

	// Section 4: versions and conformance reports, only from status.lock.json and the
	// reports scripts/import-status.ts checked.
	// The description names the current versions, from the same data as the page.
	const versionOf = (id: string): string => [...status.specifications, ...status.implementations].find((e) => e.id === id)?.version ?? '';
	const description = $derived(m.status_meta_description({ spec: versionOf('spec'), relay: versionOf('relay-spec'), ha: versionOf('ha-home-mandate') }));
	const open = [
		{ title: m.status_open_1_title, body: m.status_open_1_body },
		{ title: m.status_open_2_title, body: m.status_open_2_body },
		{ title: m.status_open_3_title, body: m.status_open_3_body },
		{ title: m.status_open_4_title, body: m.status_open_4_body }
	];
</script>

<PageMeta title="{m.status_meta_title()} – {m.site_name()}" description={description} />
<StructuredData
	trail={[{ name: m.nav_status(), path: '/status/' }]}
	data={datasetLd({ name: m.status_meta_title(), description, url: urlIn('/status/', getLocale()), modified: status.asOf, locale: getLocale() })}
/>

<section class="wrap intro" aria-labelledby="status-title">
	<span class="kicker mono">{m.status_eyebrow()}</span>
	<h1 id="status-title">{m.status_title()}</h1>
	<p class="lead">{m.status_lead()}</p>
	<p class="source">
		<span class="as-of"><span class="dot" aria-hidden="true"></span>{m.status_as_of({ date: formatDate(status.asOf, getLocale()) })}</span>
		<span class="muted">{m.status_source({ count: repositoryCount(status) })}</span>
		<a href="/status.json">{m.status_json()}</a>
	</p>
</section>

<section class="wrap section" aria-labelledby="status-specs">
	<h2 id="status-specs">{m.status_specs_title()}</h2>
	<div class="grid2">
		{#each status.specifications as spec (spec.id)}
			<SpecStatusCard {spec} />
		{/each}
	</div>
</section>

<section class="wrap section" aria-labelledby="status-impls">
	<h2 id="status-impls">{m.status_impls_title()}</h2>
	<p class="sub">{m.status_impls_lead()}</p>
	<div class="stack">
		{#each status.implementations as impl (impl.id)}
			<ImplStatusCard {impl} specLatest={status.specLatest} />
		{/each}
	</div>
</section>

<section class="wrap section" aria-labelledby="status-matrix">
	<h2 id="status-matrix">{m.status_matrix_title()}</h2>
	<p class="sub">{m.status_matrix_lead()}</p>
	<ConformanceMatrix {status} />
</section>

<section class="wrap section" aria-labelledby="status-open">
	<div class="split">
		<div>
			<h2 id="status-open">{m.status_open_title()}</h2>
			<p class="sub">{m.status_open_lead()}</p>
			<div class="tools">
				<ExternalLink href={SPEC_TESTING_URL}>{m.status_open_spec_tools()}</ExternalLink>
				<ExternalLink href={RELAY_TESTING_URL}>{m.status_open_relay_tools()}</ExternalLink>
			</div>
		</div>
		<ul class="checks">
			{#each open as point (point.title)}
				<li><Icon name="check" size={20} stroke={2.4} /><span><strong>{point.title()}</strong> {point.body()}</span></li>
			{/each}
		</ul>
	</div>
</section>

<style>
	.intro {
		display: flex;
		flex-direction: column;
		gap: 20px;
		padding-block: clamp(40px, 6vw, 96px) clamp(24px, 3vw, 40px);
	}
	.intro > * {
		max-inline-size: 860px;
	}
	.kicker {
		font-size: 13px;
		color: var(--ms-text-muted);
	}
	h1 {
		margin: 0;
		font-size: var(--h1-page);
	}
	.lead {
		margin: 0;
		max-inline-size: 36em;
	}
	.source {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		align-self: flex-start;
		gap: 8px 18px;
		margin: 4px 0 0;
		padding: 12px 16px;
		border: 1px solid var(--ms-border);
		border-radius: 12px;
		background: var(--ms-surface);
		font-size: 15px;
	}
	.source a {
		display: inline-flex;
		align-items: center;
		min-block-size: 44px;
		font-weight: 600;
	}
	.as-of {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-weight: 600;
	}
	.dot {
		inline-size: 8px;
		block-size: 8px;
		border-radius: 50%;
		background: var(--ms-allow-fg);
	}
	h2 {
		margin: 0 0 24px;
		font-size: var(--h2);
	}
	.sub {
		margin: -8px 0 24px;
		max-inline-size: 44em;
		color: var(--ms-text-muted);
	}
	.grid2 {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 24px;
	}
	.stack {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
	.split {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 80px;
	}
	.tools {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.tools :global(a) {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-block-size: 44px;
		font-weight: 600;
	}
	.checks {
		display: flex;
		flex-direction: column;
		gap: 18px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.checks li {
		display: flex;
		gap: 14px;
		align-items: flex-start;
	}
	.checks li :global(svg) {
		margin-block-start: 3px;
		color: var(--ms-allow-fg);
	}
	@media (max-width: 1023.98px) {
		.grid2,
		.split {
			grid-template-columns: minmax(0, 1fr);
			gap: 32px;
		}
	}
</style>
