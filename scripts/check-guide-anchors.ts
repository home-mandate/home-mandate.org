// Checks that the guides /implementations/home-assistant/ links (HA_GUIDES) exist on the
// main branch of ha-home-mandate and have the headings the anchors point to. Uses the
// network, so it is not part of the build or of CI: run it by hand when the page or the
// guides change. Run with: pnpm check:guides
import { headingAnchors } from './lib/anchors.ts';
import { HA_GUIDES } from '../src/lib/site.ts';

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

const problems = (await Promise.all(HA_GUIDES.map(check))).filter((p) => p !== undefined);
if (problems.length > 0) {
	console.error(problems.join('\n'));
	process.exit(1);
}
console.log(`Guides checked:\n${HA_GUIDES.join('\n')}`);
