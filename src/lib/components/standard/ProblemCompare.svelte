<script lang="ts">
	import Icon from '../Icon.svelte';
	import { m } from '#lib/paraglide/messages.js';

	// Without and with Home-Mandate: the master key against a power of attorney with limits.
	const cards = [
		{
			id: 'without',
			tone: 'deny',
			icon: 'key',
			mark: 'close',
			kicker: m.standard_without,
			title: m.standard_without_title,
			points: [m.standard_without_1, m.standard_without_2, m.standard_without_3]
		},
		{
			id: 'with',
			tone: 'allow',
			icon: 'doc',
			mark: 'check',
			kicker: m.standard_with,
			title: m.standard_with_title,
			points: [m.standard_with_1, m.standard_with_2, m.standard_with_3]
		}
	] as const;
</script>

<div class="compare">
	{#each cards as card (card.id)}
		<article class="card {card.id}" aria-labelledby="compare-{card.id}">
			<div class="head">
				<span class="icon {card.tone}" aria-hidden="true"><Icon name={card.icon} size={24} /></span>
				<span class="titles">
					<span class="kicker">{card.kicker()}</span>
					<h3 id="compare-{card.id}">{card.title()}</h3>
				</span>
			</div>
			<ul>
				{#each card.points as point, i (i)}
					<li><span class="mark {card.tone}" aria-hidden="true"><Icon name={card.mark} size={18} stroke={2.4} /></span>{point()}</li>
				{/each}
			</ul>
		</article>
	{/each}
</div>

<style>
	.compare {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 24px;
	}
	.card {
		display: flex;
		flex-direction: column;
		gap: 18px;
		padding: 32px;
		border: 1px solid var(--ms-border);
		border-radius: var(--ms-radius-lg);
		background: var(--ms-surface);
	}
	.card.with {
		border: 1.5px solid var(--ms-border-strong);
		box-shadow: var(--ms-shadow-1);
	}
	.head {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.icon {
		display: grid;
		place-items: center;
		inline-size: 48px;
		block-size: 48px;
		flex: none;
		border-radius: 12px;
	}
	.icon.deny {
		border: 1px solid var(--ms-deny-border);
		background: var(--ms-deny-bg);
		color: var(--ms-deny-fg);
	}
	.icon.allow {
		border: 1px solid var(--ms-allow-border);
		background: var(--ms-allow-bg);
		color: var(--ms-allow-fg);
	}
	.titles {
		display: flex;
		flex-direction: column;
	}
	.kicker {
		font-size: 14px;
		color: var(--ms-text-muted);
	}
	h3 {
		margin: 0;
		font-size: 24px;
		font-weight: 650;
		letter-spacing: -0.01em;
	}
	ul {
		display: flex;
		flex-direction: column;
		gap: 12px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		gap: 12px;
	}
	.mark {
		flex: none;
		margin-block-start: 2px;
	}
	.mark.deny {
		color: var(--ms-deny-fg);
	}
	.mark.allow {
		color: var(--ms-allow-fg);
	}
	@media (max-width: 767.98px) {
		.compare {
			grid-template-columns: minmax(0, 1fr);
			gap: 16px;
		}
		.card {
			padding: 24px;
		}
	}
</style>
