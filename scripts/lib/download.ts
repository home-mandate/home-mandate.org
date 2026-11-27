// Downloads a pinned report: https only, with a time limit and a size limit, kept in a
// cache by its SHA-256. The bytes count only if they match the pinned digest.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkDigest, MAX_REPORT_BYTES } from './conformance.ts';
import { sha256 } from './spec.ts';

export const FETCH_TIMEOUT_MS = 30_000;
const HEX64 = /^[0-9a-f]{64}$/;

export interface DownloadOptions {
	cacheDir: string;
	fetch?: typeof globalThis.fetch;
	timeoutMs?: number;
	maxBytes?: number;
}

async function readLimited(response: Response, maxBytes: number): Promise<Buffer> {
	const length = Number(response.headers.get('content-length') ?? '0');
	if (length > maxBytes) throw new Error(`larger than ${maxBytes} bytes`);
	const data = Buffer.from(await response.arrayBuffer());
	if (data.length > maxBytes) throw new Error(`larger than ${maxBytes} bytes`);
	return data;
}

export async function downloadReport(url: string, pinned: string, options: DownloadOptions): Promise<Buffer> {
	if (!url.startsWith('https://')) throw new Error(`${url}: not https`);
	if (!HEX64.test(pinned)) throw new Error(`${url}: sha256 is not 64 hex digits`);
	const cached = join(options.cacheDir, `${pinned}.json`);
	if (existsSync(cached)) {
		const data = readFileSync(cached);
		if (sha256(data) === pinned) return data;
	}
	const fetch = options.fetch ?? globalThis.fetch;
	let data: Buffer;
	try {
		const response = await fetch(url, { signal: AbortSignal.timeout(options.timeoutMs ?? FETCH_TIMEOUT_MS) });
		if (!response.ok) throw new Error(`HTTP ${response.status}`);
		data = await readLimited(response, options.maxBytes ?? MAX_REPORT_BYTES);
	} catch (error) {
		const reason = (error as Error).name === 'TimeoutError' ? 'timed out' : (error as Error).message;
		throw new Error(`${url}: ${reason}`, { cause: error });
	}
	const mismatch = checkDigest(data, pinned);
	if (mismatch !== undefined) throw new Error(`${url}: ${mismatch}`);
	mkdirSync(options.cacheDir, { recursive: true });
	writeFileSync(cached, data);
	return data;
}
