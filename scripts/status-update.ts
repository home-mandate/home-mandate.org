// Run by .github/workflows/status-update.yml and ci.yml, never by the build.
//
//   node scripts/status-update.ts <out-dir>
//     For every repository in status.lock.json: finds its newest stable release with the
//     GitHub API (GH_TOKEN, read only). For a newer release it resolves the tag to its
//     commit, downloads every conformance-report*.json, checks its attestation (made by
//     a workflow of that repository at that tag, on a GitHub-hosted runner) and writes the
//     new status.lock.json - and, for a new release of a specification, spec.lock.json or
//     relay.lock.json - into <out-dir>, with summary.md for the pull request and base (the
//     commit the run started from). A repository that fails is reported and skipped; the
//     others are still updated. Writes changed=true|false and failed=true|false to
//     $GITHUB_OUTPUT and exits 1 if a repository failed.
//
//   node scripts/status-update.ts --attest
//     Checks every report pinned in status.lock.json: same SHA-256 and an attestation of
//     its own repository at its tag. Run by ci.yml, so an entry added by hand is checked too.
//
//   node scripts/status-update.ts --check <dir>
//     Checks what the first step wrote before it is committed: only those files, and
//     status.lock.json passes the same checks as in the build.
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fetchLimited } from './lib/download.ts';
import { sha256 } from './lib/spec.ts';
import { parseLock, type LockEntry } from './lib/status.ts';
import { appendVersion, isNewer, newestRelease, readRelease, reportSummary, updatedEntry } from './lib/status-update.ts';

const ROOT = new URL('..', import.meta.url).pathname;
const API = 'https://api.github.com';
const TIMEOUT_MS = 30_000;
/** The only files the update may hand on. */
const FILES = ['status.lock.json', 'spec.lock.json', 'relay.lock.json', 'summary.md', 'base'];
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

/** gh checks that a workflow of the repository built the file from the tag, on a GitHub-hosted runner. */
function verifyAttestation(file: string, repository: string, tag: string): void {
	execFileSync('gh', ['attestation', 'verify', file, '--repo', repository, '--source-ref', `refs/tags/${tag}`, '--deny-self-hosted-runners'], {
		stdio: ['ignore', 'ignore', 'inherit']
	});
}

interface Update {
	entry: Record<string, unknown>;
	summary: string[];
}

async function update(entry: LockEntry, raw: Record<string, unknown>, cache: string, locks: Map<string, string>): Promise<Update | undefined> {
	const releases = (await (await api(`/repos/${entry.repository}/releases?per_page=30`)).json()) as unknown;
	const release = readRelease(entry.repository, newestRelease(entry.repository, releases));
	if (!isNewer(entry, release)) return undefined;
	const commit = await commitOf(entry.repository, release.tag);
	const digests = new Map<string, string>();
	const summary = [`- ${entry.repository}: ${entry.release.tag} → ${release.tag} (commit \`${commit}\`)`];
	for (const { file, url } of release.files) {
		const data = await fetchLimited(url);
		const digest = sha256(data);
		const path = join(cache, `${digest}.json`);
		writeFileSync(path, data);
		verifyAttestation(path, entry.repository, release.tag);
		digests.set(url, digest);
		summary.push(...reportSummary(entry, file, digest, data));
	}
	if (entry.role === 'specification') {
		const name = LOCK_OF[entry.plain];
		locks.set(name, appendVersion(locks.get(name) as string, entry.repository, release.tag, commit));
	}
	return { entry: updatedEntry(raw, entry, release, commit, digests), summary };
}

function output(values: Record<string, string>): void {
	if (!process.env.GITHUB_OUTPUT) return;
	appendFileSync(process.env.GITHUB_OUTPUT, Object.entries(values).map(([k, v]) => `${k}=${v}\n`).join(''));
}

async function run(out: string): Promise<void> {
	const base = process.env.GITHUB_SHA ?? execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
	if (!SHA1.test(base)) throw new Error(`base commit ${base} is not a SHA-1`);
	const lock = JSON.parse(readFileSync(join(ROOT, 'status.lock.json'), 'utf8')) as { repositories: Record<string, unknown>[] };
	const entries = parseLock(lock);
	const locks = new Map<string, string>(Object.values(LOCK_OF).map((name) => [name, readFileSync(join(ROOT, name), 'utf8')]));
	const before = new Map(locks);
	const cache = mkdtempSync(join(tmpdir(), 'status-update-'));
	const summary: string[] = [];
	const failures: string[] = [];
	const repositories: Record<string, unknown>[] = [];
	for (const [i, entry] of entries.entries()) {
		const raw = lock.repositories[i] as Record<string, unknown>;
		try {
			const next = await update(entry, raw, cache, locks);
			repositories.push(next?.entry ?? raw);
			if (next !== undefined) summary.push(...next.summary);
		} catch (error) {
			repositories.push(raw);
			failures.push(`- ${entry.repository}: ${(error as Error).message}`);
		}
	}
	const changed = summary.length > 0;
	if (changed) {
		const updated = { ...lock, repositories };
		parseLock(updated);
		mkdirSync(out, { recursive: true });
		writeFileSync(join(out, 'status.lock.json'), `${JSON.stringify(updated, null, '\t')}\n`);
		for (const [name, text] of locks) if (text !== before.get(name)) writeFileSync(join(out, name), text);
		writeFileSync(join(out, 'base'), `${base}\n`);
		const skipped = failures.length > 0 ? `\nNot updated (see the run):\n\n${failures.map((f) => f.split(':')[0]).join('\n')}\n` : '';
		writeFileSync(
			join(out, 'summary.md'),
			`New releases for /status/:\n\n${summary.join('\n')}\n${skipped}\nEvery report was downloaded, its SHA-256 pinned and its attestation checked (gh attestation verify: built by a workflow of its repository at the tag, on a GitHub-hosted runner). CI builds the site with the new lock file.\n`
		);
	}
	output({ changed: String(changed), failed: String(failures.length > 0) });
	console.log(changed ? summary.join('\n') : 'No new releases.');
	if (failures.length > 0) {
		console.error(`Not updated:\n${failures.join('\n')}`);
		process.exitCode = 1;
	}
}

/** Every report pinned in status.lock.json: the pinned bytes, attested by its own repository at its tag. */
async function attest(): Promise<void> {
	const entries = parseLock(JSON.parse(readFileSync(join(ROOT, 'status.lock.json'), 'utf8')));
	const cache = mkdtempSync(join(tmpdir(), 'status-attest-'));
	for (const entry of entries) {
		for (const report of entry.release.reports) {
			const data = await fetchLimited(report.url);
			if (sha256(data) !== report.sha256) throw new Error(`${report.url}: SHA-256 is ${sha256(data)}, status.lock.json pins ${report.sha256}`);
			const file = join(cache, `${report.sha256}.json`);
			writeFileSync(file, data);
			verifyAttestation(file, entry.repository, entry.release.tag);
			console.log(`attested: ${report.url}`);
		}
	}
}

function check(dir: string): void {
	const files = readdirSync(dir);
	for (const file of files) if (!FILES.includes(file)) throw new Error(`${dir}: unexpected file ${file}`);
	for (const file of ['status.lock.json', 'base', 'summary.md']) if (!files.includes(file)) throw new Error(`${dir}: ${file} is missing`);
	if (!SHA1.test(readFileSync(join(dir, 'base'), 'utf8').trim())) throw new Error(`${dir}/base: not a commit`);
	parseLock(JSON.parse(readFileSync(join(dir, 'status.lock.json'), 'utf8')));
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

const [mode, dir] = process.argv.slice(2);
if (mode === '--attest') await attest();
else if (mode === '--check' && dir) check(dir);
else if (mode && !mode.startsWith('-')) await run(mode);
else throw new Error('usage: node scripts/status-update.ts <out-dir> | --check <dir> | --attest');
