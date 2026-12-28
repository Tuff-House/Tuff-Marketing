#!/usr/bin/env node
// Check one narration take against its script line: fit, read-aloud guards, transcript and word error rate (WER).
//
// Usage:
//   node check-take.mjs --wav narration/en/line-05.wav (--text "..." | --text-file line.txt) [--lang en] \
//     [--max-sec 6.65] [--wps 2.5] [--no-transcript] [--transcribe-model gemini-3.5-transcribe] [--max-attempts 4]
//
//   --max-sec  the longest clip the slot can hold (slot - voice start offset - 0.2 s). Leave it out for a
//              casting line, which has no slot (aim for about 12 s, give or take 2 s).
//   --wps      words per second of this voice and language (default 2.5, English). For another language pass
//              the median of that language's approved clips.
//   --lang     the take's language (en, ru, ar, uz; default en). It selects the comparison normalisation in
//              text-fold.mjs and nothing else: SCORING ONLY. The take's text, the transcript in the report,
//              the screen text and the subtitles are never rewritten. `uz` folds the 2026 Latin alphabet,
//              the legacy Latin spelling, Cyrillic Uzbek and digits into one comparison form.
// Read-aloud guards: a clip longer than 1.6 x words / wps + 1 s, or a transcript with more than 10% extra
// (inserted) words, means the style was read aloud or the take loops.
// Prints the report and writes it beside the take as <take>.wav.check.json (a re-check replaces it), so a take
// is three files that move and rename together: X.wav, X.wav.json, X.wav.check.json.
// Up to 4 attempts per transcript request (429, 5xx and network errors retried); --max-attempts caps that.
// Exit: 0 every check passed; 1 a check failed; 2 usage or unreadable input; 3 API or network failure (the take
// is unchecked: never count it as a pass). A pass is necessary, not sufficient: an ear check, and outside the
// source language a native listen, still decide. Digits are flagged for a listen instead of being scored.
import {readFileSync, writeFileSync} from 'node:fs';
import {arg, maxAttempts, postWithRetry, redact, script} from './gemini.mjs';
import {align, tokens} from './text-fold.mjs';

const wavPath = arg('--wav');
const textFile = arg('--text-file');
const lang = (arg('--lang') ?? 'en').toLowerCase();
const maxSec = arg('--max-sec') === undefined ? undefined : Number(arg('--max-sec'));
const wps = Number(arg('--wps') ?? 2.5);
const model = arg('--transcribe-model') ?? 'gemini-3.5-transcribe';
const attempts = maxAttempts();
let ref = '';
let wav;
try {
	ref = (textFile ? readFileSync(textFile, 'utf8') : arg('--text') ?? '').trim();
	if (wavPath && ref) wav = readFileSync(wavPath);
} catch (err) {
	console.error(`check-take: cannot read input (${err.code ?? err.message})`);
	process.exit(2);
}
if (!wavPath || !ref || Number.isNaN(maxSec) || !(wps > 0) || Number.isNaN(attempts)) {
	console.error(`usage: node ${script('check-take.mjs')} --wav <take.wav> (--text "..." | --text-file <file>) [--lang en] [--max-sec N] [--wps 2.5] [--no-transcript] [--max-attempts 1-10]`);
	process.exit(2);
}

function wavSeconds(buf) {
	let off = 12;
	let byteRate = 0;
	while (off + 8 <= buf.length) {
		const id = buf.toString('ascii', off, off + 4);
		const size = buf.readUInt32LE(off + 4);
		if (id === 'fmt ') byteRate = buf.readUInt32LE(off + 16);
		if (id === 'data' && byteRate) return Math.min(size, buf.length - off - 8) / byteRate;
		off += 8 + size + (size % 2);
	}
	throw new Error('not a WAV file with fmt and data chunks');
}

async function transcribe(buf) {
	const instruction = 'Transcribe this audio verbatim. Write all numbers as words. Keep the original language and script; do not translate. Output only the transcript.';
	const json = await postWithRetry(`/models/${encodeURIComponent(model)}:generateContent`, {
		contents: [{parts: [{text: instruction}, {inline_data: {mime_type: 'audio/wav', data: buf.toString('base64')}}]}],
		generationConfig: {temperature: 0}, // plain text: the transcribe model rejects JSON mode
	}, {}, attempts);
	return (json.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join(' ').trim();
}

let durationSec;
try {
	durationSec = Number(wavSeconds(wav).toFixed(3));
} catch (err) {
	console.error(`check-take: ${err.message}`);
	process.exit(2);
}
const words = tokens(ref, lang).length;
const report = {wav: wavPath, lang, words, durationSec, readAloudGuardSec: Number((1.6 * words / wps + 1.0).toFixed(2))};
const failures = [];
const listen = [];
if (maxSec !== undefined) {
	report.maxSec = maxSec;
	report.fit = durationSec <= maxSec;
	if (!report.fit) failures.push(`long by ${(durationSec - maxSec).toFixed(2)} s: re-time the slot or reword; never speed the voice up`);
}
if (durationSec > report.readAloudGuardSec) failures.push('far longer than the words need: style read aloud or a loop; regenerate');
report.numbersFlag = /\d/.test(ref);
if (!process.argv.includes('--no-transcript')) {
	try {
		report.transcript = await transcribe(wav);
	} catch (err) {
		console.error(`check-take: transcript failed, so the take is unchecked: ${redact(err.message)}`);
		process.exit(err.api ? 3 : 2); // 3: API or network; 2: no key or a bad base URL (setup)
	}
	report.transcribeModel = model;
	const {wer, insertions} = align(ref, report.transcript, lang);
	Object.assign(report, {wer: Number(wer.toFixed(3)), insertions, insertionRate: Number((insertions / Math.max(1, words)).toFixed(3))});
	report.numbersFlag ||= /\d/.test(report.transcript);
	const extra = `${insertions} extra words heard (${Math.round(report.insertionRate * 100)}%): style read aloud? shorten the style, try another voice`;
	if (report.insertionRate > 0.1) (report.numbersFlag ? listen : failures).push(extra);
	if (report.wer > 0.1) (report.numbersFlag ? listen : failures).push(`WER ${report.wer} > 0.1: redraw the take (up to 3), then reword`);
}
if (report.numbersFlag) listen.push('digits in the line or transcript: transcript checks are not scored as failures, check every number by ear');
Object.assign(report, {pass: failures.length === 0, failures, listenFor: listen});
writeFileSync(`${wavPath}.check.json`, JSON.stringify(report, null, 1) + '\n');
console.log(JSON.stringify(report, null, 1));
process.exit(report.pass ? 0 : 1);
