// Shared Gemini API access for the tuff-marketing-voice-music scripts (Node 18+, no dependencies).
// The key comes from the file named by GEMINI_API_KEY_FILE, which is preferred: a value set inline on a
// command line (GEMINI_API_KEY=... node ...) can show in shell history and in process listings. Without the
// file variable, GEMINI_API_KEY is used. The key is sent only as the x-goog-api-key request header: never in a
// URL, a log or a file, and any response text printed in an error has the key replaced with ***.
import {readFileSync} from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const BASE = (process.env.GEMINI_API_BASE ?? 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
const HERE = dirname(fileURLToPath(import.meta.url));
export const script = (name) => join(HERE, name); // absolute path of a sibling script, for usage and next-step hints
let key;

export function apiKey() {
	if (key) return key;
	const file = process.env.GEMINI_API_KEY_FILE;
	if (file) {
		let text;
		try {
			text = readFileSync(file, 'utf8');
		} catch {
			throw new Error('GEMINI_API_KEY_FILE is set but the file could not be read.'); // never echo its content
		}
		const lines = text.split(/\r?\n/).map((l) => l.trim().replace(/^export\s+/, '')).filter((l) => l && !l.startsWith('#'));
		const named = lines.find((l) => l.startsWith('GEMINI_API_KEY='));
		const bare = lines.length === 1 && /^[^\s=]+$/.test(lines[0]) ? lines[0] : '';
		key = named ? named.slice('GEMINI_API_KEY='.length).trim().replace(/^["']|["']$/g, '') : bare;
		if (!key) throw new Error('No key in GEMINI_API_KEY_FILE: expected one bare key line, or a GEMINI_API_KEY= line (export allowed).');
		return key;
	}
	key = process.env.GEMINI_API_KEY?.trim();
	if (!key) throw new Error('Set GEMINI_API_KEY_FILE to a file that holds the key (preferred), or set GEMINI_API_KEY.');
	return key;
}

// Replace the key wherever it occurs, before any response or error text is printed.
export const redact = (text) => (key ? String(text).split(key).join('***') : String(text));

// POST JSON and resolve {status, json, snippet}; snippet is the first 300 characters of the body, key redacted.
// node:https rather than fetch: fetch's 10 s connect and 300 s header timeouts break slow links and long music jobs.
export function postJson(path, body, {headers = {}, timeoutMs = 120_000} = {}) {
	const url = new URL(BASE + path);
	const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
	if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) {
		return Promise.reject(new Error('GEMINI_API_BASE must use https (plain http is allowed only for localhost).'));
	}
	const data = Buffer.from(JSON.stringify(body));
	const sent = {'content-type': 'application/json', 'content-length': data.length, ...headers, 'x-goog-api-key': apiKey()};
	return new Promise((resolve, reject) => {
		const req = (url.protocol === 'https:' ? https : http).request(url, {method: 'POST', headers: sent}, (res) => {
			const chunks = [];
			res.on('data', (c) => chunks.push(c));
			res.on('end', () => {
				const text = Buffer.concat(chunks).toString('utf8');
				let json = {};
				try {
					json = JSON.parse(text);
				} catch {}
				resolve({status: res.statusCode, json, snippet: redact(text).slice(0, 300)});
			});
		});
		req.setTimeout(timeoutMs, () => req.destroy(new Error(`no response after ${Math.round(timeoutMs / 1000)} s`)));
		req.on('error', (err) => reject(new Error(`network: ${err.code ?? err.message}`)));
		req.end(data);
	});
}

// Up to `attempts` tries (default 4): 429, 5xx and network errors are retried with a growing back-off
// (3 s, 6 s, 9 s); any other HTTP error, a missing key or a bad base URL fails at once.
export async function postWithRetry(path, body, opts = {}, attempts = 4) {
	let detail = '';
	let tries = 0;
	for (let i = 1; i <= attempts; i++) {
		tries = i;
		try {
			const r = await postJson(path, body, opts);
			if (r.status >= 200 && r.status < 300) return r.json;
			detail = `HTTP ${r.status}: ${r.snippet}`;
			if (r.status !== 429 && r.status < 500) break;
		} catch (err) {
			if (!/^(network:|no response)/.test(err.message)) throw err;
			detail = err.message;
		}
		if (i < attempts) await new Promise((res) => setTimeout(res, 3000 * i));
	}
	const err = new Error(`request failed after ${tries} attempt${tries > 1 ? 's' : ''} (${detail})`);
	err.api = true; // an API or network failure, as opposed to bad usage
	throw err;
}

// The first audio item of an Interactions API response: {mime, data: Buffer} or undefined.
export function audioOf(json) {
	const item = (json.steps ?? []).flatMap((s) => s.content ?? []).find((c) => c.type === 'audio' && c.data);
	return item && {mime: item.mime_type ?? '', data: Buffer.from(item.data, 'base64')};
}

export function arg(name) {
	const i = process.argv.indexOf(name);
	return i > 1 ? process.argv[i + 1] : undefined;
}

// --max-attempts N (1-10), so a strict budget can cap the retries; undefined means the default of 4.
export function maxAttempts() {
	const v = arg('--max-attempts');
	if (v === undefined) return 4;
	const n = Number(v);
	return Number.isInteger(n) && n >= 1 && n <= 10 ? n : NaN;
}
