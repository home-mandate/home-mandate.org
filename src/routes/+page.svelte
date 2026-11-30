<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import AreaCards from '#lib/components/home/AreaCards.svelte';
	import MandateCard from '#lib/components/home/MandateCard.svelte';
	import Scenario from '#lib/components/home/Scenario.svelte';
	import ThreeDecisions from '#lib/components/home/ThreeDecisions.svelte';
	import PageMeta from '#lib/components/PageMeta.svelte';
	import { pathIn, urlIn } from '#lib/locale.ts';
	import { jsonLdScript, websiteLd } from '#lib/seo.ts';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';

	// The home page: the promise, three answers, three requests, four sections.
	const locale = $derived(getLocale());
	const facts = [m.home_fact_free, m.home_fact_local, m.home_fact_nocode];
</script>

<PageMeta title={m.home_meta_title()} description={m.home_meta_description()} />

<svelte:head>
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- JSON-LD from our own texts, "<" escaped -->
	{@html jsonLdScript(websiteLd({ name: m.site_name(), description: m.site_description(), url: urlIn('/', locale), locale }))}
</svelte:head>

<section class="hero" aria-labelledby="home-title">
	<div class="wrap grid">
		<div class="intro">
			<h1 id="home-title">{m.home_title()}</h1>
			<p class="lead">{m.home_lead()}</p>
			<div class="actions">
				<a class="btn btn-primary" href="{pathIn('/implementations/home-assistant/', locale)}#install"
					>{m.home_cta_install()}<Icon name="arrow" size={18} stroke={2} /></a
				>
				<a class="btn btn-secondary" href={pathIn('/playground/', locale)}>{m.home_cta_try()}</a>
			</div>
			<ul class="facts">
				{#each facts as fact, i (i)}
					<li><Icon name="check" size={18} stroke={2.4} />{fact()}</li>
				{/each}
			</ul>
		</div>
		<MandateCard />
	</div>
</section>

<ThreeDecisions />
<Scenario />
<AreaCards />

<style>
	.hero {
		padding-block: clamp(40px, 6.7vw, 96px) clamp(48px, 7.2vw, 104px);
	}
	.grid {
		display: grid;
		grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
		align-items: center;
		gap: clamp(40px, 5.6vw, 80px);
	}
	.intro {
		display: flex;
		flex-direction: column;
		gap: 28px;
	}
	h1 {
		font-size: var(--h1-home);
		line-height: 1.08;
		letter-spacing: -0.025em;
	}
	.lead {
		max-inline-size: 34em;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		margin-block-start: 8px;
	}
	.facts {
		display: flex;
		flex-wrap: wrap;
		gap: 8px 20px;
		margin: 4px 0 0;
		padding: 0;
		list-style: none;
		font-size: 15px;
		color: var(--ms-text-muted);
	}
	.facts li {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.facts :global(svg) {
		color: var(--ms-allow-fg);
	}

	@media (max-width: 1023.98px) {
		.grid {
			grid-template-columns: minmax(0, 1fr);
		}
		.grid > :global(figure) {
			max-inline-size: 600px;
		}
	}
	@media (max-width: 767.98px) {
		.grid {
			gap: 36px;
		}
		.intro {
			gap: 20px;
		}
		h1 {
			line-height: 1.12;
			letter-spacing: -0.02em;
		}
		.actions {
			flex-direction: column;
			gap: 10px;
			margin-block-start: 4px;
		}
	}
</style>
