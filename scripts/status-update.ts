// Run by .github/workflows/status-update.yml, never by the build.
//
//   node scripts/status-update.ts <out-dir>
//     For every repository in status.lock.json: reads its latest stable release from the
//     GitHub API (GH_TOKEN, read only). For a newer release it resolves the tag to its
//     commit, downloads every conformance-report*.json, checks its attestation
//     (gh attestation verify) and writes the new status.lock.json - and, for a new
//     release of a specification, spec.lock.json or relay.lock.json - into <out-dir>,
//     with summary.md for the pull request. Writes changed=true|false to $GITHUB_OUTPUT.
//
//   node scripts/status-update.ts --attest
//     Checks every report pinned in status.lock.json: same SHA-256 and an attestation of
//     its own repository. Run by ci.yml, so an entry added by hand is checked as well.
//
//   node scripts/status-update.ts --check <dir>
//     Checks what the first step wrote before it is committed: only those files, and
//     status.lock.json passes the same checks as in the build.
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MAX_REPORT_BYTES } from './lib/conformance.ts';
import { sha256 } from './lib/spec.ts';
import { parseLock, type LockEntry } from './lib/status.ts';
import { appendVersion, isNewer, readRelease, updatedEntry, type ApiRelease } from './lib/status-update.ts';

const ROOT = new URL('..', import.meta.url).pathname;
const API = 'https://api.github.com';
const TIMEOUT_MS = 30_000;
/** The only files the update may change. */
const FILES = ['status.lock.json', 'spec.lock.json', 'relay.lock.json', 'summary.md'];
const LOCK_OF = { rulebook: 'spec.lock.json', 'access-service': 'relay.lock.json' } as const;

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

/** Downloads a report within the size limit; the attestation, not this download, is what is trusted. */
async function download(url: string): Promise<Buffer> {
	const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
	if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
	if (Number(response.headers.get('content-length') ?? '0') > MAX_REPORT_BYTES) throw new Error(`${url}: larger than ${MAX_REPORT_BYTES} bytes`);
	const data = Buffer.from(await response.arrayBuffer());
	if (data.length > MAX_REPORT_BYTES) throw new Error(`${url}: larger than ${MAX_REPORT_BYTES} bytes`);
	return data;
}

/** gh checks that the file was built by a workflow of the repository (Sigstore attestation). */
function verifyAttestation(file: string, repository: string): void {
	execFileSync('gh', ['attestation', 'verify', file, '--repo', repository], { stdio: ['ignore', 'ignore', 'inherit'] });
}

async function update(entry: LockEntry, raw: Record<string, unknown>, cache: string, locks: Map<string, string>): Promise<Record<string, unknown> | undefined> {
	const release = readRelease(entry.repository, (await (await api(`/repos/${entry.repository}/releases/latest`)).json()) as ApiRelease);
	if (!isNewer(entry, release)) return undefined;
	const commit = await commitOf(entry.repository, release.tag);
	const digests = new Map<string, string>();
	for (const { url } of release.files) {
		const data = await download(url);
		const digest = sha256(data);
		const file = join(cache, `${digest}.json`);
		writeFileSync(file, data);
		verifyAttestation(file, entry.repository);
		digests.set(url, digest);
	}
	if (entry.role === 'specification') {
		const name = LOCK_OF[entry.plain];
		locks.set(name, appendVersion(locks.get(name) as string, entry.repository, release.tag, commit));
	}
	console.log(`${entry.repository}: ${entry.release.tag} -> ${release.tag} (${commit})`);
	return updatedEntry(raw, entry, release, commit, digests);
}

async function run(out: string): Promise<void> {
	const lock = JSON.parse(readFileSync(join(ROOT, 'status.lock.json'), 'utf8')) as { repositories: Record<string, unknown>[] };
	const entries = parseLock(lock);
	const locks = new Map<string, string>(Object.values(LOCK_OF).map((name) => [name, readFileSync(join(ROOT, name), 'utf8')]));
	const before = new Map(locks);
	const cache = mkdtempSync(join(tmpdir(), 'status-update-'));
	const changes: string[] = [];
	const repositories: Record<string, unknown>[] = [];
	for (const [i, entry] of entries.entries()) {
		const raw = lock.repositories[i] as Record<string, unknown>;
		const next = await update(entry, raw, cache, locks);
		repositories.push(next ?? raw);
		if (next !== undefined) changes.push(`- ${entry.repository}: ${entry.release.tag} → ${(next.releases as { tag: string }[])[0]?.tag}`);
	}
	const changed = changes.length > 0;
	if (changed) {
		const updated = { ...lock, repositories };
		parseLock(updated);
		mkdirSync(out, { recursive: true });
		writeFileSync(join(out, 'status.lock.json'), `${JSON.stringify(updated, null, '\t')}\n`);
		for (const [name, text] of locks) if (text !== before.get(name)) writeFileSync(join(out, name), text);
		writeFileSync(
			join(out, 'summary.md'),
			`New releases for /status/:\n\n${changes.join('\n')}\n\nEvery report was downloaded, its SHA-256 pinned and its attestation checked (gh attestation verify). CI builds the site with the new lock file.\n`
		);
	}
	if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
	console.log(changed ? changes.join('\n') : 'No new releases.');
}

function check(dir: string): void {
	const files = readdirSync(dir);
	for (const file of files) if (!FILES.includes(file)) throw new Error(`${dir}: unexpected file ${file}`);
	if (!files.includes('status.lock.json')) throw new Error(`${dir}: status.lock.json is missing`);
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

/** Every report pinned in status.lock.json: the pinned bytes, attested by its own repository. */
async function attest(): Promise<void> {
	const entries = parseLock(JSON.parse(readFileSync(join(ROOT, 'status.lock.json'), 'utf8')));
	const cache = mkdtempSync(join(tmpdir(), 'status-attest-'));
	for (const entry of entries) {
		for (const report of entry.release.reports) {
			const data = await download(report.url);
			if (sha256(data) !== report.sha256) throw new Error(`${report.url}: SHA-256 is ${sha256(data)}, status.lock.json pins ${report.sha256}`);
			const file = join(cache, `${report.sha256}.json`);
			writeFileSync(file, data);
			verifyAttestation(file, entry.repository);
			console.log(`attested: ${report.url}`);
		}
	}
}

const [mode, dir] = process.argv.slice(2);
if (mode === '--attest') await attest();
else if (mode === '--check' && dir) check(dir);
else if (mode && !mode.startsWith('-')) await run(mode);
else throw new Error('usage: node scripts/status-update.ts <out-dir> | --check <dir> | --attest');
