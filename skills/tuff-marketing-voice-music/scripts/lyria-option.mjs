#!/usr/bin/env node
// Generate one music option for an owner audition round with Lyria (Gemini Interactions API).
//
// Usage:
//   node lyria-option.mjs --name K --prompt-file prompt.txt [--out-dir music/options] \
//     [--model lyria-3-pro-preview] [--api-revision 2026-05-20]
//
// Writes <out-dir>/option-<name>.wav and option-<name>.json (prompt, model, section markers, response id, date).
// Refuses to overwrite: every option keeps its own name, so earlier rounds stay comparable.
// One attempt, no retries: a music job is slow and costs money. It waits up to 15 minutes.
// The section markers come back without times, and length requests are not reliable: measure the result.
// "no audio returned" usually means a blocked prompt: describe the sound, never name an artist, song or brand.
// The key is read by gemini.mjs (GEMINI_API_KEY_FILE, else GEMINI_API_KEY) and sent only as a request header.
// Exit: 0 written, 1 refused (exists) or API failure, 2 usage.
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {arg, audioOf, postJson, redact, script} from './gemini.mjs';

const name = arg('--name');
const promptFile = arg('--prompt-file');
const outDir = arg('--out-dir') ?? join('music', 'options');
const model = arg('--model') ?? 'lyria-3-pro-preview';
const revision = arg('--api-revision') ?? '2026-05-20';
if (!name || !/^[A-Za-z0-9-]+$/.test(name) || !promptFile) {
	console.error(`usage: node ${script('lyria-option.mjs')} --name <letters, digits, -> --prompt-file <file> [--out-dir <dir>] [--model <id>]`);
	process.exit(2);
}
const wavPath = join(outDir, `option-${name}.wav`);
const metaPath = join(outDir, `option-${name}.json`);
if (existsSync(wavPath) || existsSync(metaPath)) {
	console.error(`option-${name} already exists in ${outDir}: pick a new name (options are never overwritten)`);
	process.exit(1);
}
const prompt = readFileSync(promptFile, 'utf8').trim();
if (!/instrumental/i.test(prompt)) console.error('warning: the prompt does not say "instrumental"; there is no flag for it, so expect vocals');

try {
	// One attempt only: a music job is slow and costs money, so a failure is reported rather than retried.
	const r = await postJson('/interactions', {model, input: [{type: 'text', text: prompt}], response_format: {type: 'audio', mime_type: 'audio/wav'}},
		{headers: {'Api-Revision': revision}, timeoutMs: 900_000});
	if (r.status < 200 || r.status >= 300) throw new Error(`HTTP ${r.status}: ${r.snippet}`);
	const audio = audioOf(r.json);
	if (!audio) throw new Error(`no audio returned (blocked or refused prompt?): ${r.snippet}`);
	const markers = (r.json.steps ?? []).flatMap((s) => s.content ?? []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
	mkdirSync(outDir, {recursive: true});
	writeFileSync(wavPath, audio.data, {flag: 'wx'});
	const record = {
		status: 'TEMP candidate: check the licence before public use',
		model, prompt, sectionMarkers: markers || null, responseId: r.json.id ?? null, createdAt: new Date().toISOString(),
	};
	writeFileSync(metaPath, JSON.stringify(record, null, '\t') + '\n', {flag: 'wx'});
	console.log(`wrote ${wavPath}\nnext (never trust the prompt's BPM or length): python3 ${script('beat-grid.py')} ${wavPath} --json ${join(outDir, `grid-${name}.json`)}`);
} catch (err) {
	console.error(`lyria-option: ${redact(err.message)}`);
	process.exit(1);
}
