<script lang="ts">
	import Icon from '../Icon.svelte';
	import { m } from '#lib/paraglide/messages.js';

	// A drawn notification on a phone: Home-Mandate asks before the front door opens. The
	// "buttons" are a picture of buttons, not controls; the figure caption says what happens.
</script>

<figure class="phone">
	<div class="screen" aria-hidden="true">
		<div class="bar"><span>{m.ha_phone_time()}</span><span>{m.ha_phone_app()}</span></div>
		<div class="note">
			<span class="kicker"><Icon name="phone-ask" size={16} />{m.ha_phone_kicker()}</span>
			<span class="text">{m.ha_phone_text()}</span>
			<span class="question">{m.ha_phone_question()}</span>
			<div class="actions">
				<span class="allow">{m.ha_phone_allow()}</span>
				<span class="deny">{m.ha_phone_deny()}</span>
			</div>
		</div>
	</div>
	<p class="visually-hidden">{m.ha_phone_kicker()}: {m.ha_phone_text()} {m.ha_phone_question()}</p>
	<figcaption>{m.ha_phone_caption()}</figcaption>
</figure>

<style>
	.phone {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 16px;
		margin: 0;
	}
	.screen {
		display: flex;
		flex-direction: column;
		gap: 14px;
		inline-size: min(100%, 340px);
		padding: 18px 16px 28px;
		border: 10px solid var(--ms-btn-bg);
		border-radius: 36px;
		background: var(--ms-surface-2);
		box-shadow: var(--ms-shadow-2);
	}
	.bar {
		display: flex;
		justify-content: space-between;
		padding-inline: 6px;
		font-size: 13px;
		font-weight: 600;
		color: var(--ms-text-muted);
	}
	.note {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 16px;
		border: 1px solid var(--ms-border);
		border-radius: 18px;
		background: var(--ms-surface);
		box-shadow: var(--ms-shadow-1);
	}
	.kicker {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 13px;
		font-weight: 650;
		color: var(--ms-ask-fg);
	}
	.text {
		font-weight: 600;
	}
	.question {
		color: var(--ms-text-muted);
	}
	.actions {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
		margin-block-start: 6px;
	}
	.actions span {
		padding-block: 10px;
		border-radius: 12px;
		font-weight: 650;
		text-align: center;
	}
	.allow {
		border: 1px solid var(--ms-allow-border);
		background: var(--ms-allow-bg);
		color: var(--ms-allow-fg);
	}
	.deny {
		border: 1px solid var(--ms-deny-border);
		background: var(--ms-deny-bg);
		color: var(--ms-deny-fg);
	}
	figcaption {
		font-size: 15px;
		font-weight: 600;
		color: var(--ms-text-muted);
		text-align: center;
	}
</style>
