// Downloads of conformance reports: https only, with a time limit and a size limit that is
// enforced while reading (a response without content-length cannot exhaust memory).
// downloadReport also keeps the pinned bytes in a cache by their SHA-256.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkDigest, MAX_REPORT_BYTES } from './conformance.ts';
import { sha256 } from './spec.ts';

export const FETCH_TIMEOUT_MS = 30_000;
const HEX64 = /^[0-9a-f]{64}$/;

export interface FetchOptions {
	fetch?: typeof globalThis.fetch;
	timeoutMs?: number;
	maxBytes?: number;
}

export interface DownloadOptions extends FetchOptions {
	cacheDir: string;
}

async function readLimited(response: Response, maxBytes: number): Promise<Buffer> {
	if (Number(response.headers.get('content-length') ?? '0') > maxBytes) throw new Error(`larger than ${maxBytes} bytes`);
	if (response.body === null) return Buffer.alloc(0);
	const chunks: Uint8Array[] = [];
	let size = 0;
	const reader = response.body.getReader();
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		size += value.byteLength;
		if (size > maxBytes) {
			await reader.cancel();
			throw new Error(`larger than ${maxBytes} bytes`);
		}
		chunks.push(value);
	}
	return Buffer.concat(chunks);
}

/** The bytes at an https URL, within the time and size limits; throws with the URL in the message. */
export async function fetchLimited(url: string, options: FetchOptions = {}): Promise<Buffer> {
	if (!url.startsWith('https://')) throw new Error(`${url}: not https`);
	const fetch = options.fetch ?? globalThis.fetch;
	try {
		const response = await fetch(url, { signal: AbortSignal.timeout(options.timeoutMs ?? FETCH_TIMEOUT_MS) });
		if (!response.ok) throw new Error(`HTTP ${response.status}`);
		return await readLimited(response, options.maxBytes ?? MAX_REPORT_BYTES);
	} catch (error) {
		const reason = (error as Error).name === 'TimeoutError' ? 'timed out' : (error as Error).message;
		throw new Error(`${url}: ${reason}`, { cause: error });
	}
}

/** A pinned report: from the cache if its bytes still match, else downloaded and checked. */
export async function downloadReport(url: string, pinned: string, options: DownloadOptions): Promise<Buffer> {
	if (!url.startsWith('https://')) throw new Error(`${url}: not https`);
	if (!HEX64.test(pinned)) throw new Error(`${url}: sha256 is not 64 hex digits`);
	const cached = join(options.cacheDir, `${pinned}.json`);
	if (existsSync(cached)) {
		const data = readFileSync(cached);
		if (sha256(data) === pinned) return data;
	}
	const data = await fetchLimited(url, options);
	const mismatch = checkDigest(data, pinned);
	if (mismatch !== undefined) throw new Error(`${url}: ${mismatch}`);
	mkdirSync(options.cacheDir, { recursive: true });
	writeFileSync(cached, data);
	return data;
}
