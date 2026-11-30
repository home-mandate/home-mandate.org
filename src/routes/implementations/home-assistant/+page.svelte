<script lang="ts">
	import Callout from '#lib/components/Callout.svelte';
	import ExternalLink from '#lib/components/ExternalLink.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import PageMeta from '#lib/components/PageMeta.svelte';
	import StructuredData from '#lib/components/StructuredData.svelte';
	import RichText from '#lib/components/RichText.svelte';
	import StepNumber from '#lib/components/StepNumber.svelte';
	import InstallSteps from '#lib/components/implementations/InstallSteps.svelte';
	import MoreImplementations from '#lib/components/implementations/MoreImplementations.svelte';
	import PhoneApproval from '#lib/components/implementations/PhoneApproval.svelte';
	import type { IconName } from '#lib/icons.ts';
	import { pathIn, urlIn } from '#lib/locale.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { status } from '#lib/generated/status.ts';
	import { softwareLd } from '#lib/seo.ts';
	import { HA_REPOSITORY } from '#lib/site.ts';

	// Section 2: the guardian for Home Assistant - what it does, what you control and how
	// to install it. Details stay in the repository; the README links #install here.
	const locale = $derived(getLocale());
	// The facts of the structured data come from status.lock.json, like on /status/.
	const ha = status.implementations.find((i) => i.id === 'ha-home-mandate');
	const what: { icon: IconName; title: () => string; body: () => string }[] = [
		{ icon: 'agent', title: m.ha_what_1_title, body: m.ha_what_1_body },
		{ icon: 'doc', title: m.ha_what_2_title, body: m.ha_what_2_body },
		{ icon: 'phone-ask', title: m.ha_what_3_title, body: m.ha_what_3_body },
		{ icon: 'home', title: m.ha_what_4_title, body: m.ha_what_4_body }
	];
	const features: { id: string; icon: IconName; title: () => string; body: () => string }[] = [
		{ id: 'phone', icon: 'phone-ask', title: m.ha_feature_phone_title, body: m.ha_feature_phone_body },
		{ id: 'stop', icon: 'emergency-stop', title: m.ha_feature_stop_title, body: m.ha_feature_stop_body },
		{ id: 'limits', icon: 'limit', title: m.ha_feature_limits_title, body: m.ha_feature_limits_body },
		{ id: 'time', icon: 'time', title: m.ha_feature_time_title, body: m.ha_feature_time_body },
		{ id: 'each', icon: 'person', title: m.ha_feature_each_title, body: m.ha_feature_each_body },
		{ id: 'log', icon: 'log', title: m.ha_feature_log_title, body: m.ha_feature_log_body }
	];
	const needs = [
		{ title: m.ha_need_os_title, body: m.ha_need_os_body },
		{ title: m.ha_need_app_title, body: m.ha_need_app_body },
		{ title: m.ha_need_cert_title, body: m.ha_need_cert_body }
	];
	const faq = [
		{ q: m.ha_faq_official_q, a: m.ha_faq_official_a },
		{ q: m.ha_faq_assist_q, a: m.ha_faq_assist_a },
		{ q: m.ha_faq_exposure_q, a: m.ha_faq_exposure_a },
		{ q: m.ha_faq_wrong_q, a: m.ha_faq_wrong_a }
	];
</script>

<PageMeta title="{m.ha_meta_title()} – {m.site_name()}" description={m.ha_meta_description()} />

<StructuredData
	trail={[
		{ name: m.nav_implementations(), path: '/implementations/' },
		{ name: 'Home Assistant', path: '/implementations/home-assistant/' }
	]}
	data={ha === undefined
		? undefined
		: softwareLd({
				name: m.ha_meta_title(),
				description: m.ha_meta_description(),
				url: urlIn('/implementations/home-assistant/', locale),
				repository: ha.repository,
				version: ha.version,
				date: ha.date,
				license: ha.license,
				platform: ha.platform ?? 'Home Assistant',
				locale
			})}
/>

<section class="wrap hero" aria-labelledby="ha-title">
	<div class="hero-text">
		<span class="kicker mono">{m.ha_eyebrow()}</span>
		<h1 id="ha-title">{m.ha_title()}</h1>
		<p class="lead">{m.ha_lead()}</p>
		<div class="ctas">
			<a class="btn btn-primary" href="#install">{m.ha_cta_install()}</a>
			<ExternalLink class="btn btn-secondary" href={HA_REPOSITORY}><Icon name="github" size={18} />{m.ha_cta_github()}</ExternalLink>
		</div>
		<p class="facts">
			<span class="badge">{m.ha_badge()}</span>
			<span class="muted">{m.ha_facts()}</span>
			<a href={pathIn('/status/', locale)}>{m.ha_status_link()}</a>
		</p>
	</div>
	<PhoneApproval />
</section>

<section class="band" aria-labelledby="ha-what">
	<div class="wrap section">
		<div class="head">
			<h2 id="ha-what">{m.ha_what_title()}</h2>
			<p class="sub">{m.ha_what_lead()}</p>
		</div>
		<ol class="what">
			{#each what as item, i (i)}
				<li>
					<span class="what-top"><StepNumber n={i + 1} /><span class="icon" aria-hidden="true"><Icon name={item.icon} size={22} /></span></span>
					<h3>{item.title()}</h3>
					<p>{item.body()}</p>
				</li>
			{/each}
		</ol>
	</div>
</section>

<section class="wrap section" aria-labelledby="ha-features">
	<div class="head">
		<h2 id="ha-features">{m.ha_features_title()}</h2>
		<p class="sub">{m.ha_features_lead()}</p>
	</div>
	<ul class="features">
		{#each features as feature (feature.id)}
			<li class:stop={feature.id === 'stop'}>
				<span class="icon" aria-hidden="true"><Icon name={feature.icon} size={22} /></span>
				<h3>{feature.title()}</h3>
				<p>{feature.body()}</p>
			</li>
		{/each}
	</ul>
</section>

<section id="install" class="install" aria-labelledby="ha-install">
	<div class="wrap section split">
		<div class="install-text">
			<h2 id="ha-install">{m.ha_install_title()}</h2>
			<p class="sub">{m.ha_install_lead()}</p>
			<div class="need">
				<h3>{m.ha_need_title()}</h3>
				<ul>
					{#each needs as need, i (i)}
						<li><Icon name="check" size={18} stroke={2.4} /><span><strong>{need.title()}</strong> {need.body()}</span></li>
					{/each}
				</ul>
			</div>
			<Callout tone="warn" title={m.ha_warn_title()}>{m.ha_warn_body()}</Callout>
			<p class="container"><RichText text={m.ha_container()} /></p>
		</div>
		<InstallSteps />
	</div>
</section>

<section class="wrap section split" aria-labelledby="ha-faq">
	<div>
		<h2 id="ha-faq">{m.ha_faq_title()}</h2>
		<p class="sub">{m.ha_faq_lead()}</p>
	</div>
	<div class="faq">
		{#each faq as item, i (i)}
			<details open={i === 0}>
				<summary>{item.q()}<Icon name="expand" size={18} /></summary>
				<p>{item.a()}</p>
			</details>
		{/each}
	</div>
</section>

<div class="band">
	<MoreImplementations />
</div>

<style>
	.hero {
		display: grid;
		grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
		gap: 64px;
		align-items: center;
		padding-block: clamp(40px, 6vw, 96px) clamp(48px, 6vw, 104px);
	}
	.hero-text {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
	.kicker {
		font-size: 13px;
		color: var(--ms-text-muted);
	}
	h1 {
		margin: 0;
		font-size: var(--h1-page);
	}
	.lead {
		margin: 0;
		max-inline-size: 36em;
	}
	.ctas {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
	}
	.ctas :global(.btn) {
		gap: 8px;
	}
	.facts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 16px;
		margin: 0;
		font-size: 15px;
	}
	.facts a {
		display: inline-flex;
		align-items: center;
		min-block-size: 44px;
		font-weight: 600;
	}
	.badge {
		padding: 3px 10px;
		border: 1px solid var(--ms-ask-border);
		border-radius: var(--ms-radius-pill);
		background: var(--ms-ask-bg);
		color: var(--ms-ask-fg);
		font-size: 13.5px;
		font-weight: 650;
	}
	.band {
		background: var(--ms-surface-2);
	}
	.head {
		display: flex;
		flex-direction: column;
		gap: 12px;
		max-inline-size: 760px;
		margin-block-end: 40px;
	}
	h2 {
		margin: 0;
		font-size: var(--h2);
	}
	.sub {
		margin: 0;
		color: var(--ms-text-muted);
	}
	h3 {
		margin: 0;
		font-size: 19px;
	}
	.what,
	.features {
		display: grid;
		gap: 20px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.what {
		grid-template-columns: repeat(4, minmax(0, 1fr));
	}
	.features {
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}
	.what li,
	.features li {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 24px;
		border: 1px solid var(--ms-border);
		border-radius: var(--ms-radius-lg);
		background: var(--ms-surface);
	}
	.what p,
	.features p {
		margin: 0;
		color: var(--ms-text-muted);
	}
	.what-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.icon {
		display: grid;
		place-items: center;
		inline-size: 44px;
		block-size: 44px;
		border-radius: 12px;
		background: var(--ms-surface-2);
		color: var(--ms-text);
	}
	.features li.stop {
		border-color: var(--ms-deny-border);
		background: var(--ms-deny-bg);
	}
	.features li.stop .icon {
		background: var(--ms-surface);
		color: var(--ms-deny-fg);
	}
	.install {
		border-block: 1px solid var(--ms-border);
		background: var(--ms-surface);
	}
	.split {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
		gap: 64px;
		align-items: start;
	}
	.install-text {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
	.need {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 20px 24px;
		border: 1px solid var(--ms-border);
		border-radius: var(--ms-radius-lg);
		background: var(--ms-bg);
	}
	.need ul {
		display: flex;
		flex-direction: column;
		gap: 10px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.need li {
		display: flex;
		gap: 10px;
	}
	.need li :global(svg) {
		flex: none;
		margin-block-start: 3px;
		color: var(--ms-allow-fg);
	}
	.container {
		margin: 0;
		color: var(--ms-text-muted);
	}
	.faq {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	details {
		border: 1px solid var(--ms-border);
		border-radius: var(--ms-radius-lg);
		background: var(--ms-surface);
	}
	summary {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-block-size: 56px;
		padding: 12px 20px;
		font-weight: 650;
		cursor: pointer;
		list-style: none;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	details[open] summary :global(svg) {
		transform: rotate(180deg);
	}
	details p {
		margin: 0;
		padding: 0 20px 18px;
		color: var(--ms-text-muted);
	}
	@media (max-width: 1023.98px) {
		.hero,
		.split {
			grid-template-columns: minmax(0, 1fr);
			gap: 40px;
		}
		.what {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.features {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (max-width: 767.98px) {
		.what,
		.features {
			grid-template-columns: minmax(0, 1fr);
			gap: 16px;
		}
	}
</style>
