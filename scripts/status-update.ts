// Run by .github/workflows/status-update.yml and ci.yml, never by the build.
//
//   node scripts/status-update.ts <out-dir>
//     For every repository in status.lock.json: finds its newest stable release with the
//     GitHub API (GH_TOKEN, read only). For a newer release it resolves the tag to its
//     commit, downloads every conformance-report*.json and its attestations, checks them
//     (made by a workflow of that repository at that tag, on a GitHub-hosted runner) and
//     writes the new status.lock.json - and, for a new release of a specification,
//     spec.lock.json or relay.lock.json - into <out-dir>, the new reports with their
//     attestations into <out-dir>/reports/, the stored files no longer pinned into
//     <out-dir>/removed, summary.md for the pull request and base (the commit the run started
//     from). A repository that fails is reported and skipped; the others are still updated.
//     Writes changed=true|false and failed=true|false to $GITHUB_OUTPUT and exits 1 if a
//     repository failed.
//
//   node scripts/status-update.ts --attest
//     Checks every report pinned in status.lock.json from reports/: the pinned SHA-256 and
//     its stored attestation (its own repository, its tag, a GitHub-hosted runner). Offline
//     except for the sigstore trust root, so a deleted release elsewhere fails no CI run.
//
//   node scripts/status-update.ts --store
//     Fills reports/ for status.lock.json: downloads every pinned report that is not stored
//     yet with its attestations, checks both and stores them. For entries added by hand.
//
//   node scripts/status-update.ts --paths <file>
//     Checks the changed paths listed in <file> (one per line, as git diff --name-only writes
//     them): a pull request of branch status/update may change only the lock files and
//     reports/. Run by ci.yml with the code of the default branch.
//
//   node scripts/status-update.ts --check <dir>
//     Checks what the first step wrote before it is committed: only those files, status.lock.json
//     passes the same checks as in the build, the new reports are pinned and their stored
//     attestations verify again, and only stored files that are no longer pinned are removed.
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fetchLimited } from './lib/download.ts';
import { checkAdded, checkHandoff, checkRemoved, checkStore, MAX_BUNDLE_BYTES, mergeBundles, planHandoff, readStoredBundle, readStoredReport, REPORTS_DIR, updatePathProblems } from './lib/reports.ts';
import { checkDigest } from './lib/conformance.ts';
import { sha256 } from './lib/spec.ts';
import { parseLock, type LockEntry } from './lib/status.ts';
import { appendVersion, isNewer, newestRelease, readRelease, reportSummary, updatedEntry } from './lib/status-update.ts';

const ROOT = new URL('..', import.meta.url).pathname;
const API = 'https://api.github.com';
const TIMEOUT_MS = 30_000;
/** The only files the update may hand on. */
const FILES = ['status.lock.json', 'spec.lock.json', 'relay.lock.json', 'summary.md', 'base', REPORTS_DIR, 'removed'];
const STORE = join(ROOT, REPORTS_DIR);
const LOCK_OF = { rulebook: 'spec.lock.json', 'access-service': 'relay.lock.json' } as const;
const SHA1 = /^[0-9a-f]{40}$/;

async function api(path: string, accept = 'application/vnd.github+json'): Promise<Response> {
	const token = process.env.GH_TOKEN;
	if (!token) throw new Error('GH_TOKEN is not set');
	const response = await fetch(`${API}${path}`, {
		headers: { authorization: `Bearer ${token}`, accept, 'x-github-api-version': '2022-11-28', 'user-agent': 'home-mandate.org-status-update' },
		signal: AbortSignal.timeout(TIMEOUT_MS)
	});
	if (!response.ok) throw new Error(`GET ${path}: HTTP ${response.status}`);
	return response;
}

async function commitOf(repository: string, tag: string): Promise<string> {
	return (await (await api(`/repos/${repository}/commits/${tag}`, 'application/vnd.github.sha')).text()).trim();
}

/** Where a report was built: its repository, the release tag and the commit the tag pins. */
interface Source {
	repository: string;
	tag: string;
	commit: string;
}

/**
 * gh checks, against the stored attestations, that a workflow of the repository built the
 * file from the tag at that commit, on a GitHub-hosted runner. No GitHub API call: only the
 * sigstore trust root. One matching attestation in the bundle is enough.
 */
function verifyAttestation(file: string, bundle: string, source: Source): void {
	const args = ['--bundle', bundle, '--repo', source.repository, '--source-ref', `refs/tags/${source.tag}`, '--source-digest', source.commit, '--deny-self-hosted-runners'];
	execFileSync('gh', ['attestation', 'verify', file, ...args], { stdio: ['ignore', 'ignore', 'inherit'] });
}

function sourceOf(entry: LockEntry): Source {
	return { repository: entry.repository, tag: entry.release.tag, commit: entry.release.commit };
}

/** The attestations of a downloaded file, as gh attestation download writes them (one bundle per line). */
function downloadBundle(file: string, repository: string): Buffer {
	const dir = mkdtempSync(join(tmpdir(), 'status-bundle-'));
	execFileSync('gh', ['attestation', 'download', file, '--repo', repository], { cwd: dir, stdio: ['ignore', 'ignore', 'inherit'] });
	const [name, ...more] = readdirSync(dir).filter((n) => n.endsWith('.jsonl'));
	if (name === undefined || more.length > 0) throw new Error(`${repository}: gh attestation download wrote no single bundle`);
	const data = readFileSync(join(dir, name));
	if (data.length > MAX_BUNDLE_BYTES) throw new Error(`${repository}: the attestations of ${file} are larger than ${MAX_BUNDLE_BYTES} bytes`);
	return data;
}

/**
 * Downloads a report and its attestations and checks both in a directory of its own; only
 * then writes them to dir as <sha256>.json and <sha256>.jsonl (attestations stored there
 * already are kept: two entries may pin the same bytes).
 */
async function fetchAttested(url: string, source: Source, dir: string, pinned?: string): Promise<{ digest: string; data: Buffer }> {
	const data = await fetchLimited(url);
	const digest = sha256(data);
	if (pinned !== undefined) {
		const mismatch = checkDigest(data, pinned);
		if (mismatch !== undefined) throw new Error(`${url}: ${mismatch}`);
	}
	const work = mkdtempSync(join(tmpdir(), 'status-report-'));
	const report = join(work, `${digest}.json`);
	writeFileSync(report, data);
	const bundle = join(work, `${digest}.jsonl`);
	writeFileSync(bundle, downloadBundle(report, source.repository));
	readStoredBundle(work, digest);
	verifyAttestation(report, bundle, source);
	mkdirSync(dir, { recursive: true });
	const stored = join(dir, `${digest}.jsonl`);
	writeFileSync(stored, mergeBundles(existsSync(stored) ? readFileSync(stored) : undefined, readFileSync(bundle)));
	writeFileSync(join(dir, `${digest}.json`), data);
	return { digest, data };
}

interface Update {
	entry: Record<string, unknown>;
	summary: string[];
	/** Digests of the new release's reports. */
	digests: string[];
}

async function update(entry: LockEntry, raw: Record<string, unknown>, store: string, locks: Map<string, string>): Promise<Update | undefined> {
	const releases = (await (await api(`/repos/${entry.repository}/releases?per_page=30`)).json()) as unknown;
	const release = readRelease(entry.repository, newestRelease(entry.repository, releases));
	if (!isNewer(entry, release)) return undefined;
	const commit = await commitOf(entry.repository, release.tag);
	const digests = new Map<string, string>();
	const summary = [`- ${entry.repository}: ${entry.release.tag} → ${release.tag} (commit \`${commit}\`)`];
	for (const { file, url } of release.files) {
		const { digest, data } = await fetchAttested(url, { repository: entry.repository, tag: release.tag, commit }, store);
		digests.set(url, digest);
		summary.push(...reportSummary(entry, file, digest, data));
	}
	if (entry.role === 'specification') {
		const name = LOCK_OF[entry.plain];
		locks.set(name, appendVersion(locks.get(name) as string, entry.repository, release.tag, commit));
	}
	return { entry: updatedEntry(raw, entry, release, commit, digests), summary, digests: [...digests.values()] };
}

function output(values: Record<string, string>): void {
	if (!process.env.GITHUB_OUTPUT) return;
	appendFileSync(process.env.GITHUB_OUTPUT, Object.entries(values).map(([k, v]) => `${k}=${v}\n`).join(''));
}

const SUMMARY_END =
	'Every report was downloaded, its SHA-256 pinned and its attestation checked (gh attestation verify: built by a workflow of its repository from the tag at its commit, on a GitHub-hosted runner); report and attestations are stored in reports/, those no longer pinned are removed. CI builds the site with the new lock file.';

interface Handoff {
	lock: { repositories: Record<string, unknown>[] };
	repositories: Record<string, unknown>[];
	entries: LockEntry[];
	/** Where fetchAttested put the downloaded reports and attestations. */
	fetched: string;
	/** Digests of the reports of the repositories that updated. */
	updated: ReadonlySet<string>;
	locks: ReadonlyMap<string, string>;
	before: ReadonlyMap<string, string>;
	base: string;
	summary: string[];
	failures: string[];
}

/** Writes what job "pull-request" commits: lock files, reports and attestations, removals, summary and base. */
function writeHandoff(out: string, h: Handoff): void {
	const updatedLock = { ...h.lock, repositories: h.repositories };
	const pinned = new Set(parseLock(updatedLock).flatMap((e) => e.release.reports.map((r) => r.sha256)));
	const pinnedBefore = new Set(h.entries.flatMap((e) => e.release.reports.map((r) => r.sha256)));
	const stored = (digest: string): Buffer => readFileSync(join(STORE, `${digest}.jsonl`));
	const merged = (digest: string): Buffer => mergeBundles(stored(digest), readFileSync(join(h.fetched, `${digest}.jsonl`)));
	const plan = planHandoff({ pinnedBefore, pinned, updated: h.updated, bundleChanged: (d) => !merged(d).equals(stored(d)) });
	mkdirSync(join(out, REPORTS_DIR), { recursive: true });
	for (const digest of plan.reports) for (const extension of ['json', 'jsonl']) writeFileSync(join(out, REPORTS_DIR, `${digest}.${extension}`), readFileSync(join(h.fetched, `${digest}.${extension}`)));
	for (const digest of plan.bundles) writeFileSync(join(out, REPORTS_DIR, `${digest}.jsonl`), merged(digest));
	if (plan.removed.length > 0) writeFileSync(join(out, 'removed'), `${plan.removed.join('\n')}\n`);
	writeFileSync(join(out, 'status.lock.json'), `${JSON.stringify(updatedLock, null, '\t')}\n`);
	for (const [name, text] of h.locks) if (text !== h.before.get(name)) writeFileSync(join(out, name), text);
	writeFileSync(join(out, 'base'), `${h.base}\n`);
	const skipped = h.failures.length > 0 ? `\nNot updated (see the run):\n\n${h.failures.map((f) => f.split(':')[0]).join('\n')}\n` : '';
	writeFileSync(join(out, 'summary.md'), `New releases for /status/:\n\n${h.summary.join('\n')}\n${skipped}\n${SUMMARY_END}\n`);
}

async function run(out: string): Promise<void> {
	const base = process.env.GITHUB_SHA ?? execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
	if (!SHA1.test(base)) throw new Error(`base commit ${base} is not a SHA-1`);
	const lock = JSON.parse(readFileSync(join(ROOT, 'status.lock.json'), 'utf8')) as { repositories: Record<string, unknown>[] };
	const entries = parseLock(lock);
	const locks = new Map<string, string>(Object.values(LOCK_OF).map((name) => [name, readFileSync(join(ROOT, name), 'utf8')]));
	const before = new Map(locks);
	// New reports are written here first; only those of repositories that updated are handed on.
	const fetched = mkdtempSync(join(tmpdir(), 'status-update-'));
	const summary: string[] = [];
	const failures: string[] = [];
	const repositories: Record<string, unknown>[] = [];
	const updated = new Set<string>();
	for (const [i, entry] of entries.entries()) {
		const raw = lock.repositories[i] as Record<string, unknown>;
		try {
			const next = await update(entry, raw, fetched, locks);
			repositories.push(next?.entry ?? raw);
			if (next !== undefined) summary.push(...next.summary);
			for (const digest of next?.digests ?? []) updated.add(digest);
		} catch (error) {
			repositories.push(raw);
			failures.push(`- ${entry.repository}: ${(error as Error).message}`);
		}
	}
	const changed = summary.length > 0;
	if (changed) writeHandoff(out, { lock, repositories, entries, fetched, updated, locks, before, base, summary, failures });
	output({ changed: String(changed), failed: String(failures.length > 0) });
	console.log(changed ? summary.join('\n') : 'No new releases.');
	if (failures.length > 0) {
		console.error(`Not updated:\n${failures.join('\n')}`);
		process.exitCode = 1;
	}
}

function pinnedEntries(): LockEntry[] {
	return parseLock(JSON.parse(readFileSync(join(ROOT, 'status.lock.json'), 'utf8')));
}

function storeProblems(entries: LockEntry[]): string[] {
	return checkStore(STORE, new Set(entries.flatMap((e) => e.release.reports.map((r) => r.sha256))));
}

/** Every report pinned in status.lock.json, from reports/: the pinned bytes, attested by its own repository at its tag. */
function attest(): void {
	const entries = pinnedEntries();
	const problems = storeProblems(entries);
	if (problems.length > 0) throw new Error(`${REPORTS_DIR}/ does not match status.lock.json:\n${problems.join('\n')}`);
	for (const entry of entries) {
		for (const report of entry.release.reports) {
			readStoredReport(STORE, report.sha256);
			readStoredBundle(STORE, report.sha256);
			verifyAttestation(join(STORE, `${report.sha256}.json`), join(STORE, `${report.sha256}.jsonl`), sourceOf(entry));
			console.log(`attested: ${report.url}`);
		}
	}
}

/** Downloads, checks and stores every pinned report that reports/ does not hold yet. */
async function store(): Promise<void> {
	const entries = pinnedEntries();
	for (const entry of entries) {
		for (const report of entry.release.reports) {
			if (existsSync(join(STORE, `${report.sha256}.json`)) && existsSync(join(STORE, `${report.sha256}.jsonl`))) continue;
			await fetchAttested(report.url, sourceOf(entry), STORE, report.sha256);
			console.log(`stored: ${report.url}`);
		}
	}
	const problems = storeProblems(entries);
	if (problems.length > 0) throw new Error(`${REPORTS_DIR}/ does not match status.lock.json:\n${problems.join('\n')}`);
}

function check(dir: string): void {
	const files = readdirSync(dir);
	for (const file of files) if (!FILES.includes(file)) throw new Error(`${dir}: unexpected file ${file}`);
	for (const file of ['status.lock.json', 'base', 'summary.md']) if (!files.includes(file)) throw new Error(`${dir}: ${file} is missing`);
	if (!SHA1.test(readFileSync(join(dir, 'base'), 'utf8').trim())) throw new Error(`${dir}/base: not a commit`);
	const entries = parseLock(JSON.parse(readFileSync(join(dir, 'status.lock.json'), 'utf8')));
	const pinned = new Set(entries.flatMap((e) => e.release.reports.map((r) => r.sha256)));
	const removed = files.includes('removed') ? readFileSync(join(dir, 'removed'), 'utf8').split('\n').filter((line) => line !== '') : [];
	const existing = new Set((existsSync(STORE) ? readdirSync(STORE) : []).map((name) => `${REPORTS_DIR}/${name}`));
	const added = join(dir, REPORTS_DIR);
	if (existsSync(added) && !lstatSync(added).isDirectory()) throw new Error(`${dir}: ${REPORTS_DIR} is not a directory`);
	const names = existsSync(added) ? readdirSync(added) : [];
	const problems = [...checkAdded(added, pinned, existing), ...checkRemoved(removed, existing, pinned), ...checkHandoff({ added: names, removed, existing, pinned })];
	if (problems.length > 0) throw new Error(`${dir}:\n${problems.join('\n')}`);
	// The token of the next step writes to the repository: check the attestations here again.
	for (const name of names.filter((n) => n.endsWith('.jsonl'))) {
		const digest = name.slice(0, -'.jsonl'.length);
		const report = existsSync(join(added, `${digest}.json`)) ? join(added, `${digest}.json`) : join(STORE, `${digest}.json`);
		for (const entry of entries.filter((e) => e.release.reports.some((r) => r.sha256 === digest))) verifyAttestation(report, join(added, name), sourceOf(entry));
	}
	for (const name of Object.values(LOCK_OF)) {
		if (!existsSync(join(dir, name))) continue;
		const current = JSON.parse(readFileSync(join(ROOT, name), 'utf8')) as { repository: string; versions: unknown[] };
		const next = JSON.parse(readFileSync(join(dir, name), 'utf8')) as { repository: string; versions: unknown[] };
		const kept = JSON.stringify(next.versions.slice(0, current.versions.length)) === JSON.stringify(current.versions);
		if (next.repository !== current.repository || !kept || next.versions.length !== current.versions.length + 1) {
			throw new Error(`${name}: may only gain one version`);
		}
	}
	console.log(`${dir}: ${files.join(', ')} checked`);
}

/** The changed paths of an update pull request: only lock files and stored reports. */
function paths(file: string): void {
	const problems = updatePathProblems(readFileSync(file, 'utf8').split('\n'));
	if (problems.length > 0) throw new Error(`an update pull request may change only the lock files and ${REPORTS_DIR}/, not:\n${problems.join('\n')}`);
	console.log('changed paths: lock files and reports only');
}

const [mode, dir] = process.argv.slice(2);
if (mode === '--attest') attest();
else if (mode === '--paths' && dir) paths(dir);
else if (mode === '--store') await store();
else if (mode === '--check' && dir) check(dir);
else if (mode && !mode.startsWith('-')) await run(mode);
else throw new Error('usage: node scripts/status-update.ts <out-dir> | --check <dir> | --paths <file> | --attest | --store');
