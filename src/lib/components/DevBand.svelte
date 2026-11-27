<script lang="ts">
	import Icon from './Icon.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { HA_REPOSITORY, ORG_URL, RELAY_REPOSITORY, SPEC_REPOSITORY } from '#lib/site.ts';

	// The dark band above the footer on every page: everything technical is on GitHub.
	const repos = [
		{ href: SPEC_REPOSITORY, name: 'home-mandate/spec', sub: m.dev_band_spec },
		{ href: RELAY_REPOSITORY, name: 'home-mandate/relay-spec', sub: m.dev_band_relay },
		{ href: HA_REPOSITORY, name: 'home-mandate/ha-home-mandate', sub: m.dev_band_ha },
		{ href: ORG_URL, name: m.dev_band_all(), sub: m.dev_band_all_sub }
	];
</script>

<section class="dev" aria-labelledby="dev-band-title">
	<div class="wrap grid">
		<div class="text">
			<span class="eyebrow-mono mono">{m.dev_band_eyebrow()}</span>
			<h2 id="dev-band-title">{m.dev_band_title()}</h2>
			<p>{m.dev_band_body()}</p>
		</div>
		<ul>
			{#each repos as repo (repo.href)}
				<li>
					<a href={repo.href}>
						<Icon name="github" size={20} />
						<span class="repo"><span class="name mono">{repo.name}</span><span class="sub">{repo.sub()}</span></span>
						<Icon name="arrow-up-right" size={18} /><span class="visually-hidden"> {m.common_external()}</span>
					</a>
				</li>
			{/each}
		</ul>
	</div>
</section>

<style>
	.dev {
		background: var(--ms-band-bg);
		color: var(--ms-band-fg);
	}
	.grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr);
		gap: 64px;
		align-items: start;
		padding-block: 72px;
	}
	.text {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.eyebrow-mono {
		font-size: 13px;
		letter-spacing: 0.04em;
	}
	h2 {
		margin: 0;
		font-size: 28px;
		line-height: 1.2;
		color: inherit;
	}
	p {
		margin: 0;
		max-inline-size: 30em;
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
		border-block-start: 1px solid color-mix(in srgb, var(--ms-band-fg) 25%, transparent);
	}
	li {
		border-block-end: 1px solid color-mix(in srgb, var(--ms-band-fg) 25%, transparent);
	}
	a {
		display: flex;
		align-items: center;
		gap: 16px;
		min-block-size: 60px;
		padding-block: 8px;
		color: inherit;
		text-decoration: none;
	}
	a:hover .name {
		text-decoration: underline;
	}
	a:focus-visible {
		outline-color: var(--ms-band-fg);
	}
	.repo {
		display: flex;
		flex: 1;
		flex-direction: column;
		min-inline-size: 0;
	}
	.name {
		font-size: 15.5px;
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	.sub {
		font-size: 14px;
	}
	@media (max-width: 1023.98px) {
		.grid {
			grid-template-columns: minmax(0, 1fr);
			gap: 28px;
			padding-block: 56px;
		}
	}
	@media print {
		.dev {
			display: none;
		}
	}
</style>
