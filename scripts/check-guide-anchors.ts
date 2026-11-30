// Checks that the GitHub files the site links with an anchor exist and have the headings the
// anchors point to: the guides of /implementations/home-assistant/ (HA_GUIDES, main branch of
// ha-home-mandate) and the specification texts and test guides (at the imported releases). Uses the
// network, so it is not part of the build or of CI: run it by hand when the page or the
// guides change. Run with: pnpm check:guides
import { headingAnchors } from './lib/anchors.ts';
import { HA_GUIDES, RELAY_TESTING_URL, RELAY_TEXT_URL, SPEC_TESTING_URL, SPEC_TEXT_URL } from '../src/lib/site.ts';

const LINKS = [...HA_GUIDES, SPEC_TEXT_URL, RELAY_TEXT_URL, SPEC_TESTING_URL, RELAY_TESTING_URL];

const TIMEOUT_MS = 30_000;
const GUIDE = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/blob\/([^/]+)\/([^#]+)(?:#(.+))?$/;

async function check(url: string): Promise<string | undefined> {
	const match = GUIDE.exec(url);
	if (!match) return `${url}: not a GitHub file link`;
	const [, repository, ref, path, anchor] = match;
	const response = await fetch(`https://raw.githubusercontent.com/${repository}/${ref}/${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
	if (!response.ok) return `${url}: HTTP ${response.status}`;
	if (anchor === undefined) return undefined;
	return headingAnchors(await response.text()).has(anchor) ? undefined : `${url}: no heading for #${anchor}`;
}

const problems = (await Promise.all(LINKS.map(check))).filter((p) => p !== undefined);
if (problems.length > 0) {
	console.error(problems.join('\n'));
	process.exit(1);
}
console.log(`Checked:\n${LINKS.join('\n')}`);
