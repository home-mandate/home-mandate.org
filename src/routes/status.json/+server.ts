import { status } from '#lib/generated/status.ts';
import type { RequestHandler } from './$types';

// The data of /status/ for others to read, written once at build time. The bytes equal
// .generated/status.json (scripts/check-build.ts compares them).
export const prerender = true;

export const GET: RequestHandler = () =>
	new Response(`${JSON.stringify(status, null, '\t')}\n`, { headers: { 'content-type': 'application/json; charset=utf-8' } });
