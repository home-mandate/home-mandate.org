<script lang="ts">
	import ExternalLink from '../ExternalLink.svelte';
	import Icon from '../Icon.svelte';
	import { pathIn } from '#lib/locale.ts';
	import { RELAY_TEXT_URL, SPEC_TEXT_URL } from '#lib/site.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';

	// One of the two parts of the standard: the rulebook (the specification) or the access
	// service (the Relay Specification). Text on the left, facts on the right.
	let { part }: { part: 'rulebook' | 'access' } = $props();

	const texts = {
		rulebook: {
			kicker: m.standard_rulebook_kicker,
			title: m.standard_rulebook_title,
			body: m.standard_rulebook_body,
			forYou: m.standard_rulebook_for_you,
			who: m.standard_rulebook_who,
			read: m.standard_rulebook_read,
			github: m.standard_rulebook_github,
			path: '/spec/v0/',
			repository: SPEC_TEXT_URL,
			icon: 'doc'
		},
		access: {
			kicker: m.standard_access_kicker,
			title: m.standard_access_title,
			body: m.standard_access_body,
			forYou: m.standard_access_for_you,
			who: m.standard_access_who,
			read: m.standard_access_read,
			github: m.standard_access_github,
			path: '/relay/v0/',
			repository: RELAY_TEXT_URL,
			icon: 'link'
		}
	} as const;
	const t = $derived(texts[part]);
	const locale = $derived(getLocale());
</script>

<article class="part" aria-labelledby="part-{part}">
	<div class="text">
		<span class="kicker"><Icon name={t.icon} size={18} />{t.kicker()}</span>
		<h3 id="part-{part}">{t.title()}</h3>
		<p>{t.body()}</p>
		<p class="for-you"><strong>{m.common_for_you()}</strong> {t.forYou()}</p>
		<div class="links">
			<a class="btn btn-secondary btn-sm" href={pathIn(t.path, locale)}>{t.read()}</a>
			<ExternalLink class="text-link" href={t.repository}>{t.github()}</ExternalLink>
		</div>
	</div>
	<dl class="facts">
		<div><dt>{m.standard_fact_status()}</dt><dd><a href={pathIn('/status/', locale)}>{m.standard_fact_status_value()}</a></dd></div>
		<div><dt>{m.standard_fact_who()}</dt><dd>{t.who()}</dd></div>
		<div><dt>{m.standard_fact_open()}</dt><dd>{m.standard_fact_open_value()}</dd></div>
	</dl>
</article>

<style>
	.part {
		display: grid;
		grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
		gap: 48px;
		padding: 32px;
		border: 1px solid var(--ms-border);
		border-radius: var(--ms-radius-lg);
		background: var(--ms-surface);
	}
	.text {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.kicker {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-size: 14px;
		color: var(--ms-text-muted);
	}
	h3 {
		margin: 0;
		font-size: 26px;
		font-weight: 650;
	}
	p {
		margin: 0;
		max-inline-size: 40em;
	}
	.for-you {
		padding: 14px 16px;
		border-inline-start: 3px solid var(--ms-allow-border);
		border-radius: var(--ms-radius-sm);
		background: var(--ms-allow-bg);
	}
	.links {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px 24px;
		margin-block-start: 6px;
	}
	.links :global(.text-link) {
		min-block-size: 44px;
	}
	.facts {
		align-self: start;
		margin: 0;
		border-block-start: 1px solid var(--ms-border);
	}
	.facts div {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding-block: 12px;
		border-block-end: 1px solid var(--ms-border);
	}
	dt {
		font-size: 14px;
		color: var(--ms-text-muted);
	}
	dd {
		margin: 0;
		font-weight: 600;
	}
	dd a {
		display: inline-flex;
		min-block-size: 44px;
		align-items: center;
	}
	@media (max-width: 1023.98px) {
		.part {
			grid-template-columns: minmax(0, 1fr);
			gap: 24px;
			padding: 24px;
		}
	}
</style>
