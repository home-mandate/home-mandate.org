<script lang="ts">
	import { urlIn } from '#lib/locale.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { breadcrumbLd, jsonLdScript } from '#lib/seo.ts';

	// JSON-LD of a page in a section: the trail from the home page (BreadcrumbList), and
	// optionally one more block that describes the page itself.
	type Ld = Record<string, unknown>;
	let { trail, data }: { trail: { name: string; path: string }[]; data?: Ld } = $props();
	const locale = $derived(getLocale());
	const crumbs = $derived(breadcrumbLd([{ name: m.site_name(), url: urlIn('/', locale) }, ...trail.map((t) => ({ name: t.name, url: urlIn(t.path, locale) }))]));
</script>

<svelte:head>
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- JSON-LD from our own texts, "<" escaped -->
	{@html jsonLdScript(crumbs)}
	{#if data}
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- JSON-LD from our own texts and status.lock.json, "<" escaped -->
		{@html jsonLdScript(data)}
	{/if}
</svelte:head>
