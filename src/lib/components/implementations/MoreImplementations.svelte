<script lang="ts">
	import Icon from '../Icon.svelte';
	import { pathIn } from '#lib/locale.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { IMPLEMENTATIONS_FILE_URL } from '#lib/site.ts';

	// More implementations: how to add one (CONTRIBUTING.md) and all of them with their
	// test reports (/status/). Used on /implementations/ and the Home Assistant page.
</script>

<section class="wrap section" aria-labelledby="impls-more">
	<div class="more">
		<div class="text">
			<h2 id="impls-more">{m.impls_more_title()}</h2>
			<p>{m.impls_more_body()}</p>
		</div>
		<div class="cards">
			<a class="card" href={IMPLEMENTATIONS_FILE_URL}>
				<Icon name="plus" size={22} />
				<span><strong>{m.impls_more_add()}</strong><span class="sub">{m.impls_more_add_sub()}</span></span>
				<Icon name="arrow-up-right" size={18} /><span class="visually-hidden"> {m.common_external()}</span>
			</a>
			<a class="card" href={pathIn('/status/', getLocale())}>
				<Icon name="test" size={22} />
				<span><strong>{m.impls_more_status()}</strong><span class="sub">{m.impls_more_status_sub()}</span></span>
				<Icon name="arrow" size={18} />
			</a>
		</div>
	</div>
</section>

<style>
	.more {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 48px;
		align-items: center;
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
	p {
		margin: 0;
		color: var(--ms-text-muted);
	}
	.cards {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.card {
		display: flex;
		align-items: center;
		gap: 16px;
		min-block-size: 72px;
		padding: 16px 20px;
		border: 1px solid var(--ms-border);
		border-radius: var(--ms-radius-lg);
		background: var(--ms-surface);
		color: var(--ms-text);
		text-decoration: none;
		transition: border-color var(--ms-dur) var(--ms-ease);
	}
	.card:hover {
		border-color: var(--ms-border-strong);
	}
	.card > span:not(.visually-hidden) {
		display: flex;
		flex: 1;
		flex-direction: column;
	}
	.sub {
		font-size: 14px;
		color: var(--ms-text-muted);
	}
	@media (max-width: 1023.98px) {
		.more {
			grid-template-columns: minmax(0, 1fr);
			gap: 24px;
		}
	}
</style>
