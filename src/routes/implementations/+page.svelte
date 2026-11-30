<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import PageMeta from '#lib/components/PageMeta.svelte';
	import StructuredData from '#lib/components/StructuredData.svelte';
	import MoreImplementations from '#lib/components/implementations/MoreImplementations.svelte';
	import { pathIn } from '#lib/locale.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';

	// Section 2: where Home-Mandate runs today. The list with conformance classes lives
	// under /status/.
</script>

<PageMeta title="{m.impls_meta_title()} – {m.site_name()}" description={m.impls_meta_description()} />
<StructuredData trail={[{ name: m.nav_implementations(), path: '/implementations/' }]} />

<section class="wrap intro" aria-labelledby="impls-title">
	<span class="kicker mono">{m.impls_eyebrow()}</span>
	<h1 id="impls-title">{m.impls_title()}</h1>
	<p class="lead">{m.impls_lead()}</p>
</section>

<section class="wrap section" aria-labelledby="impls-ha">
	<a class="ha" href={pathIn('/implementations/home-assistant/', getLocale())}>
		<span class="icon" aria-hidden="true"><Icon name="shield" size={32} /></span>
		<span class="text">
			<h2 id="impls-ha">{m.impls_ha_title()}</h2>
			<span class="body">{m.impls_ha_body()}</span>
			<span class="link">{m.impls_ha_link()}<Icon name="arrow" size={18} /></span>
		</span>
	</a>
</section>

<MoreImplementations />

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
	.ha {
		display: flex;
		gap: 28px;
		align-items: flex-start;
		padding: 40px;
		border: 1.5px solid var(--ms-border-strong);
		border-radius: 20px;
		background: var(--ms-surface);
		box-shadow: var(--ms-shadow-1);
		color: var(--ms-text);
		text-decoration: none;
		transition: box-shadow var(--ms-dur) var(--ms-ease);
	}
	.ha:hover {
		box-shadow: var(--ms-shadow-2);
	}
	.icon {
		display: grid;
		place-items: center;
		inline-size: 72px;
		block-size: 72px;
		flex: none;
		border-radius: 16px;
		background: var(--ms-btn-bg);
		color: var(--ms-btn-fg);
	}
	.text {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	h2 {
		margin: 0;
		font-size: var(--h2);
	}
	.body {
		max-inline-size: 40em;
		color: var(--ms-text-muted);
	}
	.link {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: var(--ms-accent);
		font-weight: 600;
	}
	.ha:hover .link {
		text-decoration: underline;
	}
	@media (max-width: 767.98px) {
		.ha {
			flex-direction: column;
			gap: 20px;
			padding: 24px;
		}
		.icon {
			inline-size: 56px;
			block-size: 56px;
		}
	}
</style>
