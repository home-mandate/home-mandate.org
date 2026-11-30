<script lang="ts">
	import Icon from '../Icon.svelte';
	import type { IconName } from '#lib/icons.ts';
	import { m } from '#lib/paraglide/messages.js';

	// Who talks to whom, as an ordered list (readable without the drawing): the assistant,
	// the access service (dashed: only for access from outside) and the home with guardian,
	// Home Assistant and devices. The lines between the boxes are CSS, not content; on
	// narrow screens the chain runs top to bottom.
	type Node = { id: string; icon: IconName; title: () => string; sub: () => string };
	const home: Node[] = [
		{ id: 'guardian', icon: 'shield', title: m.standard_flow_guardian, sub: m.standard_flow_guardian_sub },
		{ id: 'platform', icon: 'home', title: m.standard_flow_platform, sub: m.standard_flow_platform_sub },
		{ id: 'devices', icon: 'device', title: m.standard_flow_devices, sub: m.standard_flow_devices_sub }
	];
</script>

<figure class="figure">
	<ol class="flow">
		<li class="node">
			<span class="icon" aria-hidden="true"><Icon name="agent" size={24} /></span>
			<strong>{m.standard_flow_agent()}</strong>
			<span class="sub">{m.standard_flow_agent_sub()}</span>
		</li>
		<li class="node access">
			<span class="icon" aria-hidden="true"><Icon name="link" size={24} /></span>
			<strong>{m.standard_flow_access()}</strong>
			<span class="sub">{m.standard_flow_access_sub()}</span>
		</li>
		<li class="home">
			<span class="home-label">{m.standard_flow_home()}</span>
			<ol class="flow inner">
				{#each home as node (node.id)}
					<li class="node" class:guardian={node.id === 'guardian'}>
						<span class="icon" aria-hidden="true"><Icon name={node.icon} size={24} /></span>
						<strong>{node.title()}</strong>
						<span class="sub">{node.sub()}</span>
						{#if node.id === 'guardian'}<span class="chip">{m.standard_flow_guardian_chip()}</span>{/if}
					</li>
				{/each}
			</ol>
		</li>
	</ol>
	<figcaption class="notes">
		<span><Icon name="shield" size={20} /><span><strong>{m.standard_flow_key_title()}</strong> {m.standard_flow_key_body()}</span></span>
		<span><Icon name="info" size={20} /><span><strong>{m.standard_flow_sees_title()}</strong> {m.standard_flow_sees_body()}</span></span>
	</figcaption>
</figure>

<style>
	.figure {
		margin: 0;
		padding: 32px;
		border: 1px solid var(--ms-border);
		border-radius: 20px;
		background: var(--ms-surface);
		box-shadow: var(--ms-shadow-1);
	}
	.flow {
		--gap: 40px;
		display: flex;
		align-items: stretch;
		gap: var(--gap);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.flow > li {
		position: relative;
		flex: 1 1 0;
		min-inline-size: 0;
	}
	/* The connecting line to the previous box. */
	.flow > li + li::before {
		content: '';
		position: absolute;
		inset-block-start: 50%;
		inset-inline-start: calc(-1 * var(--gap));
		inline-size: var(--gap);
		block-size: 2px;
		background: var(--ms-border-strong);
	}
	.inner > li + li::before {
		background: var(--ms-allow-border);
	}
	.flow > .home {
		flex: 3 1 0;
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 16px;
		border: 1.5px solid var(--ms-allow-border);
		border-radius: 16px;
		background: var(--ms-allow-bg);
	}
	.home-label {
		font-size: 14px;
		font-weight: 650;
		color: var(--ms-allow-fg);
	}
	.inner {
		--gap: 24px;
		flex: 1;
	}
	.node {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 10px;
		padding: 24px 16px;
		border: 1px solid var(--ms-border);
		border-radius: 14px;
		background: var(--ms-surface);
		text-align: center;
	}
	.node.access {
		border-style: dashed;
		border-color: var(--ms-border-strong);
	}
	.icon {
		display: grid;
		place-items: center;
		inline-size: 52px;
		block-size: 52px;
		border-radius: 12px;
		background: var(--ms-surface-2);
		color: var(--ms-text);
	}
	.guardian .icon {
		background: var(--ms-btn-bg);
		color: var(--ms-btn-fg);
	}
	strong {
		font-size: 17px;
		font-weight: 650;
	}
	.sub {
		font-size: 14px;
		color: var(--ms-text-muted);
	}
	.chip {
		padding: 3px 10px;
		border: 1px solid var(--ms-allow-border);
		border-radius: var(--ms-radius-pill);
		background: var(--ms-allow-bg);
		color: var(--ms-allow-fg);
		font-size: 13px;
		font-weight: 600;
	}
	.notes {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 24px;
		margin-block-start: 28px;
		color: var(--ms-text-muted);
	}
	.notes > span {
		display: flex;
		gap: 12px;
	}
	.notes :global(svg) {
		flex: none;
		margin-block-start: 2px;
		color: var(--ms-text);
	}
	.notes strong {
		font-size: inherit;
		color: var(--ms-text);
	}
	@media (max-width: 1023.98px) {
		.figure {
			padding: 24px;
		}
		.flow {
			--gap: 32px;
			flex-direction: column;
		}
		.inner {
			--gap: 24px;
		}
		.flow > li + li::before {
			inset-block-start: calc(-1 * var(--gap));
			inset-inline-start: 50%;
			inline-size: 2px;
			block-size: var(--gap);
		}
		.notes {
			grid-template-columns: minmax(0, 1fr);
			gap: 16px;
		}
	}
</style>
