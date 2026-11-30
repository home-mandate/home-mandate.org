<script lang="ts">
	import Icon from '../Icon.svelte';
	import type { IconName } from '#lib/icons.ts';
	import { pathIn } from '#lib/locale.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';

	// The four sections of the site, each card one link.
	const areas: { n: number; path: string; icon: IconName; title: () => string; body: () => string; link: () => string }[] = [
		{ n: 1, path: '/standard/', icon: 'doc', title: m.nav_standard, body: m.home_area1_body, link: m.home_area1_link },
		{ n: 2, path: '/implementations/home-assistant/', icon: 'shield', title: m.nav_implementations, body: m.home_area2_body, link: m.home_area2_link },
		{ n: 3, path: '/playground/', icon: 'play', title: m.nav_playground, body: m.home_area3_body, link: m.home_area3_link },
		{ n: 4, path: '/status/', icon: 'test', title: m.nav_status, body: m.home_area4_body, link: m.home_area4_link }
	];
	const locale = $derived(getLocale());
</script>

<section class="areas" aria-labelledby="home-areas">
	<div class="wrap section">
		<div class="head">
			<h2 id="home-areas">{m.home_areas_title()}</h2>
			<p>{m.home_areas_lead()}</p>
		</div>
		<ul class="grid">
			{#each areas as area (area.n)}
				<li>
					<a href={pathIn(area.path, locale)} data-area={area.n}>
						<span class="top">
							<span class="icon" aria-hidden="true"><Icon name={area.icon} size={22} /></span>
							<span class="who mono">{m.common_area()} · {area.title()}</span>
						</span>
						<span class="title">{area.title()}</span>
						<span class="body">{area.body()}</span>
						<span class="link">{area.link()}<Icon name="arrow" size={18} /></span>
					</a>
				</li>
			{/each}
		</ul>
	</div>
</section>

<style>
	.areas {
		background: var(--ms-surface-2);
	}
	.head {
		display: flex;
		flex-direction: column;
		gap: 12px;
		max-inline-size: 760px;
		margin-block-end: 40px;
	}
	h2 {
		margin: 0;
		font-size: var(--h2);
	}
	.head p {
		margin: 0;
		color: var(--ms-text-muted);
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 24px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
	}
	a {
		display: flex;
		flex-direction: column;
		gap: 14px;
		inline-size: 100%;
		padding: 24px;
		border: 1px solid var(--ms-border);
		border-radius: var(--ms-radius-lg);
		background: var(--ms-surface);
		color: var(--ms-text);
		text-decoration: none;
		transition:
			border-color var(--ms-dur) var(--ms-ease),
			box-shadow var(--ms-dur) var(--ms-ease);
	}
	a:hover {
		border-color: var(--ms-border-strong);
		box-shadow: var(--ms-shadow-1);
	}
	/* Icon above the label: the label stays on one line, left-aligned, in every language. */
	.top {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 14px;
	}
	.icon {
		display: grid;
		place-items: center;
		inline-size: 44px;
		block-size: 44px;
		border-radius: 11px;
		background: var(--ms-surface-2);
	}
	.who {
		font-size: 13px;
		color: var(--ms-text-muted);
	}
	.title {
		font-size: 24px;
		hyphens: auto;
		font-weight: 650;
		letter-spacing: -0.01em;
	}
	.body {
		color: var(--ms-text-muted);
	}
	.link {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-block-start: auto;
		padding-block-start: 8px;
		color: var(--ms-accent);
		font-weight: 600;
	}
	a:hover .link {
		text-decoration: underline;
	}
	/* Four columns only where a card is wide enough for "Section · Implementations" on one line. */
	@media (max-width: 1439.98px) {
		.grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (max-width: 767.98px) {
		.grid {
			grid-template-columns: minmax(0, 1fr);
			gap: 16px;
		}
		a {
			padding: 24px;
		}
	}
</style>
