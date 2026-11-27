// Fixed facts about the site and links into the specification repository.
import { relay } from '#lib/generated/relay.ts';
import { spec } from '#lib/generated/spec.ts';

export const SITE_URL = 'https://home-mandate.org';
export const ORG_URL = 'https://github.com/home-mandate';
export const SITE_REPOSITORY = `${ORG_URL}/home-mandate.org`;
export const HA_REPOSITORY = `${ORG_URL}/ha-home-mandate`;
const HA_DOCS = `${HA_REPOSITORY}/blob/main/docs/`;
/** The full guide of each install step on /implementations/home-assistant/ (anchors: scripts/check-guide-anchors.ts). */
export const HA_GUIDES = [`${HA_DOCS}install-ha-os.md#install`, `${HA_DOCS}install-ha-os.md#options`, `${HA_DOCS}usage.md#first-steps`, `${HA_DOCS}agents.md`];
/** How to add an implementation (an entry in status.lock.json, by pull request). */
export const IMPLEMENTATIONS_FILE_URL = `${SITE_REPOSITORY}/blob/main/CONTRIBUTING.md#add-an-implementation`;
export const TRANSLATING_URL = `${SITE_REPOSITORY}/blob/main/TRANSLATING.md`;
export const CONTACT_EMAIL = 'contact@home-mandate.org';

/** Link to a file (optionally a heading) of the specification at the imported release. */
export function specUrl(file = '', anchor = ''): string {
	const base = `${spec.repository}/blob/${spec.latest.tag}/${file}`;
	return anchor === '' ? base : `${base}#${anchor}`;
}

/** Link to a file (optionally a heading) of the Relay Specification at the imported release. */
export function relayUrl(file = '', anchor = ''): string {
	const base = `${relay.repository}/blob/${relay.latest.tag}/${file}`;
	return anchor === '' ? base : `${base}#${anchor}`;
}

/** The specification texts and how to test against them, on GitHub at the imported releases. */
export const SPEC_TEXT_URL = specUrl('SPEC-v0.md');
export const RELAY_TEXT_URL = relayUrl('RELAY-v0.md');
export const SPEC_TESTING_URL = specUrl('README.md', 'testing-an-implementation');
export const RELAY_TESTING_URL = relayUrl('README.md', 'testing-an-operator');

export const SPEC_REPOSITORY = spec.repository;
export const SECURITY_URL = `${spec.repository}/security/advisories/new`;
export const RELAY_REPOSITORY = relay.repository;
