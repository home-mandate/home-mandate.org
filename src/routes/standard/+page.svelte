<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import PageMeta from '#lib/components/PageMeta.svelte';
	import StructuredData from '#lib/components/StructuredData.svelte';
	import StepNumber from '#lib/components/StepNumber.svelte';
	import FlowDiagram from '#lib/components/standard/FlowDiagram.svelte';
	import ProblemCompare from '#lib/components/standard/ProblemCompare.svelte';
	import SpecPart from '#lib/components/standard/SpecPart.svelte';
	import { status } from '#lib/generated/status.ts';
	import { pathIn } from '#lib/locale.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { implementationNames } from '#lib/status/view.ts';

	// Section 1: the standard in everyday words; the specifications themselves stay at
	// /spec/v0/ and /relay/v0/.
	const locale = $derived(getLocale());
	// Pages that explain more, for readers who want to go deeper.
	const readMore = [
		{ path: '/why/', title: m.why_title },
		{ path: '/security/', title: m.security_title },
		{ path: '/faq/', title: m.faq_title }
	];
	const steps = [
		{ title: m.standard_what_1_title, body: m.standard_what_1_body },
		{ title: m.standard_what_2_title, body: m.standard_what_2_body },
		{ title: m.standard_what_3_title, body: m.standard_what_3_body }
	];
	const gains = [
		{
			id: 'house',
			title: m.standard_gain_house,
			points: [
				{ t: m.standard_gain_house_1_title, b: m.standard_gain_house_1_body },
				{ t: m.standard_gain_house_2_title, b: m.standard_gain_house_2_body },
				{ t: m.standard_gain_house_3_title, b: m.standard_gain_house_3_body },
				{ t: m.standard_gain_house_4_title, b: m.standard_gain_house_4_body }
			]
		},
		{
			id: 'maker',
			title: m.standard_gain_maker,
			points: [
				{ t: m.standard_gain_maker_1_title, b: m.standard_gain_maker_1_body },
				{ t: m.standard_gain_maker_2_title, b: m.standard_gain_maker_2_body },
				{ t: m.standard_gain_maker_3_title, b: m.standard_gain_maker_3_body }
			]
		}
	];
	// The implementations come from the data of /status/, not from this file.
	const openFacts = $derived([
		{ label: m.standard_open_owner(), value: m.standard_open_owner_value() },
		{ label: m.standard_open_tests(), value: m.standard_open_tests_value() },
		{ label: m.nav_implementations(), value: implementationNames(status).join(', ') },
		{ label: m.standard_open_more(), value: m.standard_open_more_value() }
	]);
</script>

<PageMeta title="{m.standard_meta_title()} – {m.site_name()}" description={m.standard_meta_description()} />
<StructuredData trail={[{ name: m.nav_standard(), path: '/standard/' }]} />

<section class="wrap intro" aria-labelledby="standard-title">
	<span class="kicker mono">{m.standard_eyebrow()}</span>
	<h1 id="standard-title">{m.standard_title()}</h1>
	<p class="lead">{m.standard_lead()}</p>
</section>

<section class="wrap section" aria-labelledby="standard-problem">
	<div class="head">
		<h2 id="standard-problem">{m.standard_problem_title()}</h2>
		<p class="sub">{m.standard_problem_lead()}</p>
	</div>
	<ProblemCompare />
</section>

<section class="wrap section" aria-labelledby="standard-what">
	<div class="head">
		<h2 id="standard-what">{m.standard_what_title()}</h2>
		<p class="sub">{m.standard_what_lead()}</p>
	</div>
	<ol class="steps">
		{#each steps as step, i (i)}
			<li>
				<StepNumber n={i + 1} size={36} />
				<h3>{step.title()}</h3>
				<p>{step.body()}</p>
			</li>
		{/each}
	</ol>
	<p class="rule"><Icon name="deny" size={22} /><span><strong>{m.home_rule_lead()}</strong> {m.home_rule_body()}</span></p>
</section>

<section class="wrap section" aria-labelledby="standard-gain">
	<div class="head">
		<h2 id="standard-gain">{m.standard_gain_title()}</h2>
		<p class="sub">{m.standard_gain_lead()}</p>
	</div>
	<div class="gains">
		{#each gains as gain (gain.id)}
			<article class="gain {gain.id}" aria-labelledby="gain-{gain.id}">
				<h3 id="gain-{gain.id}">{gain.title()}</h3>
				<ul>
					{#each gain.points as point, i (i)}
						<li><Icon name="check" size={20} stroke={2.4} /><span><strong>{point.t()}</strong> {point.b()}</span></li>
					{/each}
				</ul>
			</article>
		{/each}
	</div>
</section>

<section class="wrap section" aria-labelledby="standard-flow">
	<div class="head">
		<h2 id="standard-flow">{m.standard_flow_title()}</h2>
		<p class="sub">{m.standard_flow_lead()}</p>
	</div>
	<FlowDiagram />
	<a class="text-link more" href={pathIn('/how-it-works/', locale)}>{m.standard_flow_more()}<Icon name="arrow" size={18} /></a>
</section>

<section class="wrap section" aria-labelledby="standard-parts">
	<h2 id="standard-parts">{m.standard_parts_title()}</h2>
	<div class="parts">
		<SpecPart part="rulebook" />
		<SpecPart part="access" />
	</div>
</section>

<section class="wrap section" aria-labelledby="standard-open">
	<div class="open">
		<div class="open-text">
			<h2 id="standard-open">{m.standard_open_title()}</h2>
			<p class="sub">{m.standard_open_body()}</p>
			<a class="text-link" href={pathIn('/implementations/', locale)}>{m.standard_open_link()}<Icon name="arrow" size={18} /></a>
		</div>
		<dl class="open-facts">
			{#each openFacts as fact (fact.label)}
				<div><dt>{fact.label}</dt><dd>{fact.value}</dd></div>
			{/each}
		</dl>
	</div>
</section>

<section class="wrap section" aria-labelledby="standard-everyday">
	<div class="everyday">
		<Icon name="home" size={28} />
		<div>
			<h2 id="standard-everyday">{m.standard_everyday_title()}</h2>
			<p>{m.standard_everyday_body()}</p>
		</div>
		<a class="btn btn-secondary btn-sm" href={pathIn('/everyday/', locale)}>{m.standard_everyday_link()}</a>
	</div>
	<p class="read-more">
		<span>{m.standard_more()}</span>
		{#each readMore as link (link.path)}<a href={pathIn(link.path, locale)}>{link.title()}</a>{/each}
	</p>
</section>

<style>
	.intro {
		display: flex;
		flex-direction: column;
		gap: 20px;
		padding-block: clamp(40px, 6vw, 96px) clamp(24px, 3vw, 40px);
	}
	.intro > * {
		max-inline-size: 860px;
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
	.steps {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 24px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.steps li {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 28px;
		border: 1px solid var(--ms-border);
		border-radius: var(--ms-radius-lg);
		background: var(--ms-surface);
	}
	.steps h3 {
		margin: 0;
		font-size: 20px;
	}
	.steps p {
		margin: 0;
		color: var(--ms-text-muted);
	}
	.rule {
		display: flex;
		gap: 12px;
		align-items: flex-start;
		margin: 24px 0 0;
		padding: 16px 20px;
		border: 1px solid var(--ms-deny-border);
		border-radius: var(--ms-radius);
		background: var(--ms-deny-bg);
	}
	.rule :global(svg) {
		flex: none;
		color: var(--ms-deny-fg);
	}
	.gains {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 24px;
	}
	.gain {
		display: flex;
		flex-direction: column;
		gap: 18px;
		padding: 32px;
		border: 1px solid var(--ms-border);
		border-radius: var(--ms-radius-lg);
		background: var(--ms-surface);
	}
	.gain.house {
		border: 1.5px solid var(--ms-border-strong);
		box-shadow: var(--ms-shadow-1);
	}
	.gain h3 {
		margin: 0;
		font-size: 22px;
	}
	.gain ul {
		display: flex;
		flex-direction: column;
		gap: 14px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.gain li {
		display: flex;
		gap: 12px;
	}
	.gain li :global(svg) {
		flex: none;
		margin-block-start: 3px;
		color: var(--ms-allow-fg);
	}
	.parts {
		display: flex;
		flex-direction: column;
		gap: 24px;
		margin-block-start: 32px;
	}
	.open {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 64px;
		align-items: start;
	}
	.open-text {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	.open-text .text-link {
		min-block-size: 44px;
	}
	.open-facts {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 16px;
		margin: 0;
	}
	.open-facts div {
		padding: 18px 20px;
		border: 1px solid var(--ms-border);
		border-radius: var(--ms-radius);
		background: var(--ms-surface);
	}
	.open-facts dt {
		font-size: 14px;
		color: var(--ms-text-muted);
	}
	.open-facts dd {
		margin: 4px 0 0;
		font-weight: 650;
	}
	.more {
		margin-block-start: 24px;
	}
	.read-more {
		display: flex;
		flex-wrap: wrap;
		gap: 8px 20px;
		margin: 24px 0 0;
		color: var(--ms-text-muted);
	}
	.everyday {
		display: flex;
		align-items: center;
		gap: 20px;
		padding: 24px 28px;
		border: 1px solid var(--ms-border);
		border-inline-start: 3px solid var(--ms-accent);
		border-radius: var(--ms-radius-lg);
		background: var(--ms-surface);
	}
	.everyday > div {
		flex: 1;
	}
	.everyday h2 {
		font-size: 22px;
	}
	.everyday p {
		margin: 4px 0 0;
		color: var(--ms-text-muted);
	}
	.everyday :global(svg) {
		flex: none;
	}
	@media (max-width: 1023.98px) {
		.steps,
		.gains,
		.open {
			grid-template-columns: minmax(0, 1fr);
			gap: 24px;
		}
	}
	@media (max-width: 767.98px) {
		.open-facts {
			grid-template-columns: minmax(0, 1fr);
		}
		.everyday {
			flex-direction: column;
			align-items: flex-start;
		}
		.gain,
		.steps li {
			padding: 24px;
		}
	}
</style>
