<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';
	import { m } from '#lib/paraglide/messages.js';

	// A link to another website: an arrow and, for screen readers, that it opens a new tab
	// (hooks.server.ts adds target="_blank" to every external link).
	let { href, class: className = '', children }: { href: string; class?: string; children: Snippet } = $props();
</script>

<a {href} class={className}
	>{@render children()}<Icon name="arrow-up-right" size={16} /><span class="visually-hidden"> {m.common_external()}</span></a
>
