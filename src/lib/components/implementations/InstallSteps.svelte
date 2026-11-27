<script lang="ts" module>
	/** The repository users add to the app store, and its guides the steps link to. */
	export const HA_REPOSITORY = 'https://github.com/home-mandate/ha-home-mandate';
	const DOCS = `${HA_REPOSITORY}/blob/main/docs/`;
	export const HA_GUIDES = [`${DOCS}install-ha-os.md#install`, `${DOCS}install-ha-os.md#options`, `${DOCS}usage.md#first-steps`, `${DOCS}agents.md`];
</script>

<script lang="ts">
	import ExternalLink from '../ExternalLink.svelte';
	import Icon from '../Icon.svelte';
	import StepNumber from '../StepNumber.svelte';
	import { m } from '#lib/paraglide/messages.js';

	// Four steps, each with a link to the full guide. The address of step 1 is always
	// readable and selectable; the copy button only shows with JavaScript (site.ts).
	const steps = [
		{ title: m.ha_step1_title, body: m.ha_step1_body },
		{ title: m.ha_step2_title, body: m.ha_step2_body },
		{ title: m.ha_step3_title, body: m.ha_step3_body },
		{ title: m.ha_step4_title, body: m.ha_step4_body }
	];
</script>

<ol class="steps">
	{#each steps as step, i (i)}
		<li>
			<StepNumber n={i + 1} size={36} />
			<div class="body">
				<h3>{step.title()}</h3>
				<p>{step.body()}</p>
				{#if i === 0}
					<div class="address">
						<code id="ha-repository">{HA_REPOSITORY}</code>
						<div class="tools js-only">
							<button type="button" class="copy" data-copy-target="#ha-repository">
								<span class="idle"><Icon name="copy" size={15} stroke={2} />{m.ha_step1_copy()}</span>
								<span class="done"><Icon name="check" size={15} stroke={2.4} />{m.common_copied()}</span>
								<span class="failed"><Icon name="warning" size={15} stroke={2.2} />{m.common_copy_failed()}</span>
							</button>
							<span class="visually-hidden" aria-live="polite" data-copy-status={m.common_copied()} data-copy-failed-status={m.common_copy_failed_status()}></span>
						</div>
					</div>
				{/if}
				<ExternalLink class="guide" href={HA_GUIDES[i] ?? HA_REPOSITORY}>{m.common_github_details()}</ExternalLink>
			</div>
		</li>
	{/each}
</ol>

<style>
	.steps {
		display: flex;
		flex-direction: column;
		gap: 16px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		gap: 18px;
		padding: 24px;
		border: 1px solid var(--ms-border);
		border-radius: var(--ms-radius-lg);
		background: var(--ms-bg);
	}
	.body {
		display: flex;
		flex-direction: column;
		gap: 10px;
		min-inline-size: 0;
	}
	h3 {
		margin: 0;
		font-size: 19px;
	}
	p {
		margin: 0;
		color: var(--ms-text-muted);
	}
	.address {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		padding: 8px 8px 8px 14px;
		border: 1px solid var(--ms-border);
		border-radius: var(--ms-radius);
		background: var(--ms-surface-2);
	}
	.address code {
		flex: 1;
		min-inline-size: 0;
		padding: 0;
		background: none;
		font-size: 14.5px;
		overflow-wrap: anywhere;
		user-select: all;
	}
	.copy {
		display: inline-flex;
		align-items: center;
		min-block-size: 44px;
		padding-inline: 12px;
		border: 1px solid var(--ms-border-strong);
		border-radius: var(--ms-radius-sm);
		background: var(--ms-surface);
		font-size: 13.5px;
		font-weight: 600;
		cursor: pointer;
		white-space: nowrap;
	}
	.copy span {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.copy .done,
	.copy .failed,
	:global(.address .copy[data-copied]) .idle,
	:global(.address .copy[data-copy-failed]) .idle {
		display: none;
	}
	:global(.address .copy[data-copied]) .done,
	:global(.address .copy[data-copy-failed]) .failed {
		display: inline-flex;
	}
	:global(.address .copy[data-copied]) {
		border-color: var(--ms-allow-border);
		background: var(--ms-allow-bg);
		color: var(--ms-allow-fg);
	}
	:global(.address .copy[data-copy-failed]) {
		border-color: var(--ms-deny-border);
		background: var(--ms-deny-bg);
		color: var(--ms-deny-fg);
	}
	.body :global(.guide) {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		align-self: flex-start;
		min-block-size: 44px;
		font-weight: 600;
	}
	@media (max-width: 767.98px) {
		li {
			padding: 20px;
			gap: 14px;
		}
	}
</style>
