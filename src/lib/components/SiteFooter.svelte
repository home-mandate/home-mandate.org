<script lang="ts">
	import { page } from '$app/state';
	import Logo from './Logo.svelte';
	import { languages, pathIn } from '#lib/locale.ts';
	import { NAV, type NavId } from '#lib/nav.ts';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { SECURITY_URL, SITE_REPOSITORY, TRANSLATING_URL } from '#lib/site.ts';

	// The same footer on every page: the project, the four sections, help, the project
	// pages and the languages.
	const locale = $derived(getLocale());
	const local = (path: string) => pathIn(path, locale);
	const sections: Record<NavId, () => string> = {
		standard: m.nav_standard,
		implementations: m.nav_implementations,
		playground: m.nav_playground,
		status: m.nav_status
	};
</script>

<footer class="footer" aria-label={m.footer_label()}>
	<div class="wrap grid">
		<div class="about">
			<Logo variant="footer" />
			<p>{m.footer_independent()}</p>
			<p class="muted">{m.footer_license()}</p>
		</div>
		<nav class="col" aria-labelledby="footer-areas">
			<p class="eyebrow" id="footer-areas">{m.footer_areas()}</p>
			{#each NAV as item (item.id)}
				<a href={local(item.path)}>{sections[item.id]()}</a>
			{/each}
		</nav>
		<div class="col">
			<p class="eyebrow">{m.footer_help()}</p>
			<a href={local('/faq/')}>{m.footer_faq()}</a>
			<a href={local('/glossary/')}>{m.footer_glossary()}</a>
			<a href={local('/contact/')}>{m.footer_contact()}</a>
			<a href={SECURITY_URL}>{m.footer_security()}<span class="visually-hidden"> {m.common_external()}</span></a>
		</div>
		<div class="col">
			<p class="eyebrow">{m.footer_project()}</p>
			<a href={local('/about/')}>{m.footer_about()}</a>
			<a href={local('/changelog/')}>{m.footer_changelog()}</a>
			<a href={local('/security/')}>{m.footer_security_page()}</a>
			<a href={SITE_REPOSITORY}>{m.footer_source()}<span class="visually-hidden"> {m.common_external()}</span></a>
			<a href={local('/imprint/')}>{m.footer_imprint()}</a>
			<a href={local('/privacy/')}>{m.footer_privacy()}</a>
			<p class="eyebrow languages">{m.footer_language()}</p>
			{#each languages as language (language.tag)}
				<a
					href={pathIn(page.url.pathname, language.tag)}
					hreflang={language.tag}
					lang={language.tag}
					dir={language.dir}
					aria-current={language.tag === locale ? 'true' : undefined}>{language.name}</a
				>
			{/each}
			<a href={TRANSLATING_URL}>{m.footer_translate()}<span class="visually-hidden"> {m.common_external()}</span></a>
		</div>
	</div>
</footer>

<style>
	.footer {
		border-block-start: 1px solid var(--ms-border);
		background: var(--ms-surface);
		font-size: 15px;
	}
	.footer a {
		color: var(--ms-text);
		text-decoration: none;
	}
	.footer a:hover {
		text-decoration: underline;
	}
	.grid {
		display: grid;
		grid-template-columns: minmax(0, 1.6fr) repeat(3, minmax(0, 1fr));
		gap: 48px;
		padding-block: 64px 56px;
	}
	.about,
	.col {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.about {
		gap: 16px;
	}
	.about p {
		max-inline-size: 30em;
		margin: 0;
	}
	.eyebrow {
		margin: 0;
	}
	.languages {
		margin-block-start: 14px;
	}
	.col a[aria-current='true'] {
		font-weight: 650;
	}
	@media (max-width: 1023.98px) {
		.grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 32px;
		}
		.about {
			grid-column: 1 / -1;
		}
	}
	@media (max-width: 767.98px) {
		.grid {
			grid-template-columns: minmax(0, 1fr);
		}
		.footer a {
			display: inline-flex;
			align-items: center;
			min-block-size: 44px;
		}
		.col {
			gap: 0;
		}
	}
</style>
