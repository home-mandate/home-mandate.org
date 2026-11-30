// Pure part of scripts/status-update.ts (run by .github/workflows/status-update.yml):
// turns the newest stable release of a repository, as the GitHub API reports it, into
// the new entry of status.lock.json. Everything from the API is checked before use.
import { isPassed, parseCoreReport, parseRelayReport, reportUrl, type ClassResult } from './conformance.ts';
import type { LockEntry, LockReport } from './status.ts';

/** The fields of GET /repos/{owner}/{repo}/releases/latest the update uses. */
export interface ApiRelease {
	tag_name: unknown;
	published_at: unknown;
	draft: unknown;
	prerelease: unknown;
	assets: unknown;
}

export interface NewRelease {
	tag: string;
	date: string;
	/** Report files attached to the release: name and download URL. */
	files: { file: string; url: string }[];
}

const TAG = /^v(0|[1-9][0-9]{0,5})\.(0|[1-9][0-9]{0,5})\.(0|[1-9][0-9]{0,5})$/;
const REPORT_FILE = /^conformance-report(-[a-z]+)?\.json$/;
const PUBLISHED = /^([0-9]{4}-[0-9]{2}-[0-9]{2})T[0-9:.]+Z$/;
const MAX_ASSETS = 100;

/** Checks the release the API reports; throws on anything that is not a stable release with reports. */
export function readRelease(repository: string, release: ApiRelease): NewRelease {
	const where = `${repository}: latest release`;
	if (release.draft !== false || release.prerelease !== false) throw new Error(`${where} is a draft or pre-release`);
	if (typeof release.tag_name !== 'string' || !TAG.test(release.tag_name)) throw new Error(`${where}: tag ${JSON.stringify(release.tag_name)} is not vX.Y.Z`);
	const tag = release.tag_name;
	const published = typeof release.published_at === 'string' ? PUBLISHED.exec(release.published_at) : null;
	if (!published?.[1]) throw new Error(`${where}: published_at ${JSON.stringify(release.published_at)} is not a UTC time`);
	if (!Array.isArray(release.assets) || release.assets.length > MAX_ASSETS) throw new Error(`${where}: assets are missing`);
	const files: NewRelease['files'] = [];
	for (const asset of release.assets as { name?: unknown; browser_download_url?: unknown }[]) {
		if (typeof asset.name !== 'string' || !REPORT_FILE.test(asset.name)) continue;
		const url = reportUrl(repository, tag, asset.name);
		if (asset.browser_download_url !== url) throw new Error(`${where}: ${asset.name} is not at ${url}`);
		files.push({ file: asset.name, url });
	}
	if (files.length === 0) throw new Error(`${where} ${tag} has no conformance report`);
	files.sort((a, b) => (a.file < b.file ? -1 : 1));
	return { tag, date: published[1], files };
}

/** The binding of a report file: as before for a known file, else by its name. */
export function bindingOf(entry: LockEntry, file: string): string {
	const known = entry.release.reports.find((r) => r.file === file);
	if (known !== undefined) return known.binding;
	if (entry.role === 'specification') return entry.plain === 'rulebook' ? 'process' : 'operator';
	const suffix = /^conformance-report-([a-z]+)\.json$/.exec(file)?.[1];
	if (suffix === undefined) return 'process';
	if (suffix === 'process' || suffix === 'http') return suffix;
	throw new Error(`${entry.id}: no binding known for ${file}`);
}

/**
 * The newest stable release by version number, not the one GitHub calls "latest" (that is
 * the newest by date: a backport such as v0.1.4 after v0.2.0 would win). Drafts,
 * pre-releases and tags that are not vX.Y.Z are skipped.
 */
export function newestRelease(repository: string, releases: unknown): ApiRelease {
	if (!Array.isArray(releases)) throw new Error(`${repository}: the list of releases is not a list`);
	const stable = (releases as ApiRelease[]).filter(
		(r) => typeof r === 'object' && r !== null && r.draft === false && r.prerelease === false && typeof r.tag_name === 'string' && TAG.test(r.tag_name)
	);
	const [newest] = stable.sort((a, b) => compareTags(b.tag_name as string, a.tag_name as string));
	if (newest === undefined) throw new Error(`${repository}: no stable release vX.Y.Z`);
	return newest;
}

export function compareTags(a: string, b: string): number {
	const pa = a.slice(1).split('.').map(Number);
	const pb = b.slice(1).split('.').map(Number);
	for (let i = 0; i < 3; i++) {
		const d = (pa[i] ?? 0) - (pb[i] ?? 0);
		if (d !== 0) return d;
	}
	return 0;
}

/** Whether the API's release is newer than the pinned one (an older "latest" is refused). */
export function isNewer(entry: LockEntry, release: NewRelease): boolean {
	const order = compareTags(release.tag, entry.release.tag);
	if (order < 0) throw new Error(`${entry.id}: the latest release ${release.tag} is older than the pinned ${entry.release.tag}`);
	return order > 0;
}

/** The JSON object of a lock entry with the new release (the shape of status.lock.json). */
export function updatedEntry(raw: Record<string, unknown>, entry: LockEntry, release: NewRelease, commit: string, digests: ReadonlyMap<string, string>): Record<string, unknown> {
	if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error(`${entry.id}: commit ${JSON.stringify(commit)} is not 40 hex digits`);
	// Known files keep their place in the lock file, new ones follow by name: small diffs.
	const known = entry.release.reports.map((r) => r.file);
	const rank = (file: string): number => (known.includes(file) ? known.indexOf(file) : known.length);
	const files = [...release.files].sort((a, b) => rank(a.file) - rank(b.file) || (a.file < b.file ? -1 : 1));
	const reports: LockReport[] = files.map(({ file, url }) => {
		const sha256 = digests.get(url);
		if (sha256 === undefined) throw new Error(`${entry.id}: ${url} was not downloaded`);
		return { file, url, sha256, binding: bindingOf(entry, file) };
	});
	return { ...raw, releases: [{ tag: release.tag, commit, date: release.date, reports }] };
}

/** spec.lock.json and relay.lock.json list one version per line; a new release is appended. */
export function appendVersion(lockText: string, repository: string, tag: string, commit: string): string {
	const lock = JSON.parse(lockText) as { repository: string; versions: { tag: string; commit: string }[] };
	if (lock.repository !== `https://github.com/${repository}.git`) throw new Error(`lock file is for ${lock.repository}, not ${repository}`);
	const known = lock.versions.find((v) => v.tag === tag);
	if (known !== undefined) {
		if (known.commit !== commit) throw new Error(`${repository} ${tag}: the lock file pins ${known.commit}, the tag points at ${commit}`);
		return lockText;
	}
	const versions = [...lock.versions, { tag, commit }];
	const lines = versions.map((v) => `    { "tag": ${JSON.stringify(v.tag)}, "commit": ${JSON.stringify(v.commit)} }`);
	return `{\n  "repository": ${JSON.stringify(lock.repository)},\n  "versions": [\n${lines.join(',\n')}\n  ]\n}\n`;
}

/**
 * What a reviewer of the pull request checks for one new report: its digest, what it is
 * about and every class with its counts; claimed classes that do not pass are marked.
 */
export function reportSummary(entry: LockEntry, file: string, digest: string, data: Buffer): string[] {
	const relay = entry.role === 'specification' && entry.plain === 'access-service';
	const report = relay ? parseRelayReport(data) : parseCoreReport(data);
	const subject = 'operator' in report ? `operator ${report.operator}, ${report.date}` : `${report.implementation.name} ${report.implementation.version}`;
	const claims: readonly string[] = entry.role === 'implementation' ? entry.claims : [];
	const classes = Object.entries(report.classes as Record<string, ClassResult>).map(([name, c]) => {
		const mark = isPassed(c) ? 'passed' : claims.includes(name) ? '**claimed, not passed**' : 'not passed';
		return `${name} ${c.passed}/${c.cases} ${mark}`;
	});
	// Text from the report stays code in the pull request: no links, no mentions.
	const code = `\`${subject.replace(/`/g, "'")}\``;
	return [`  - \`${file}\` SHA-256 \`${digest}\`: ${code}, manifest \`${report.manifest.slice(0, 12)}…\``, `    ${classes.join(' · ')}`];
}
