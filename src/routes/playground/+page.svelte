<script lang="ts">
	import PageMeta from '#lib/components/PageMeta.svelte';
	import StructuredData from '#lib/components/StructuredData.svelte';
	import Playground from '#lib/components/playground/Playground.svelte';
	import PlaygroundNoScript from '#lib/components/playground/PlaygroundNoScript.svelte';
	import { playgroundTexts } from '#lib/content/pages/playground.ts';
	import { scripts } from '#lib/generated/client.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const texts = playgroundTexts();
</script>

<PageMeta title="{m.playground_meta_title()} – {m.site_name()}" description={m.playground_intro()} />
<StructuredData trail={[{ name: m.nav_playground(), path: '/playground/' }]} />

<svelte:head>
	<script type="module" src={scripts.playground}></script>
</svelte:head>

<div class="wrap playground">
	<header class="intro">
		<span class="kicker mono">{m.playground_eyebrow()}</span>
		<h1>{m.playground_title()}</h1>
		<p class="lead"><span class="long">{m.playground_intro()}</span><span class="short">{m.playground_intro_short()}</span></p>
	</header>
	<PlaygroundNoScript example={data.examples.voice} {texts} />
	<Playground examples={data.examples} {texts} locale={getLocale()} version={data.version} />
</div>

<style>
	.playground {
		display: flex;
		flex-direction: column;
		gap: 28px;
		padding-block: clamp(28px, 4vw, 56px) clamp(56px, 6.7vw, 96px);
	}
	.intro {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.kicker {
		font-size: 13px;
		color: var(--ms-text-muted);
	}
	.lead {
		max-inline-size: 40em;
	}
	.short {
		display: none;
	}
	@media (max-width: 767px) {
		.long {
			display: none;
		}
		.short {
			display: inline;
		}
	}
</style>
