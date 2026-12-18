#!/usr/bin/env node
// Generate one narration take with Gemini TTS (Interactions API) and write it next to its provenance.
//
// Usage:
//   node tts-take.mjs --voice <name> --style-file style.txt (--text "..." | --text-file line.txt) \
//     --out narration/en/line-05.wav [--model gemini-3.8-flash-tts] [--max-attempts 4]
//
// Writes <out> (WAV) and <out>.json (text, voice, model, style, duration, response id, date). It refuses to
// overwrite either file: move the previous take, with its .json and .check.json, to alt/ first. There is no
// default voice and no default style, because a default silently drifts away from the voice the owner cast.
// Up to 4 attempts per request (429, 5xx and network errors are retried); --max-attempts caps that for a budget.
// The key is read by gemini.mjs (GEMINI_API_KEY_FILE, else GEMINI_API_KEY) and sent only as a request header.
// Exit: 0 written, 1 refused (exists) or API failure, 2 usage.
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {arg, audioOf, maxAttempts, postWithRetry, redact, script} from './gemini.mjs';

const voice = arg('--voice');
const styleFile = arg('--style-file');
const out = arg('--out');
const model = arg('--model') ?? 'gemini-3.8-flash-tts';
const textFile = arg('--text-file');
const text = (textFile ? readFileSync(textFile, 'utf8') : arg('--text') ?? '').trim();
const attempts = maxAttempts();
if (!voice || !styleFile || !out || !text || !out.endsWith('.wav') || Number.isNaN(attempts)) {
	console.error(`usage: node ${script('tts-take.mjs')} --voice <name> --style-file <file> (--text "..." | --text-file <file>) --out <take.wav> [--model <id>] [--max-attempts 1-10]`);
	process.exit(2);
}
const meta = `${out}.json`;
if (existsSync(out) || existsSync(meta)) {
	console.error(`${out} already exists: move it with its .json and .check.json to the folder's alt/ first; takes are never overwritten`);
	process.exit(1);
}
const style = readFileSync(styleFile, 'utf8').trim();

// The style goes in speech_metadata, never in the spoken text: direction pasted into the text gets read aloud.
const body = {
	model,
	input: [{type: 'user_input', content: [{type: 'text', text, annotations: [{type: 'speech_metadata', style}]}]}],
	response_format: {type: 'audio', mime_type: 'audio/wav'}, // 24 kHz mono 16-bit, the default: no sample rate sent
	generation_config: {speech_config: [{voice}]},
};

// Raw 16-bit PCM (audio/l16 or audio/pcm) gets a WAV header; the rate comes from the mime type.
function asWav({mime, data}) {
	if (data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WAVE') return data;
	if (!/audio\/(l16|pcm)/i.test(mime)) throw new Error(`unexpected audio type ${mime || '(none)'}`);
	const rate = Number(/rate=(\d+)/.exec(mime)?.[1] ?? 24000);
	const h = Buffer.alloc(44);
	h.write('RIFF', 0, 'ascii');
	h.writeUInt32LE(36 + data.length, 4);
	h.write('WAVEfmt ', 8, 'ascii');
	h.writeUInt32LE(16, 16);
	h.writeUInt16LE(1, 20); // PCM
	h.writeUInt16LE(1, 22); // mono
	h.writeUInt32LE(rate, 24);
	h.writeUInt32LE(rate * 2, 28);
	h.writeUInt16LE(2, 32);
	h.writeUInt16LE(16, 34);
	h.write('data', 36, 'ascii');
	h.writeUInt32LE(data.length, 40);
	return Buffer.concat([h, data]);
}

// Duration from the WAV header (fmt byte rate and data size).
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
	throw new Error('the WAV has no fmt or data chunk');
}

try {
	const json = await postWithRetry('/interactions', body, {}, attempts);
	const audio = audioOf(json);
	if (!audio) throw new Error(`no audio in the response: ${redact(JSON.stringify(json)).slice(0, 300)}`);
	const wav = asWav(audio);
	const durationSec = Number(wavSeconds(wav).toFixed(3));
	mkdirSync(dirname(out), {recursive: true});
	writeFileSync(out, wav, {flag: 'wx'});
	const record = {text, voice, model, style, durationSec, words: text.split(/\s+/).length, responseId: json.id ?? null, createdAt: new Date().toISOString()};
	writeFileSync(meta, JSON.stringify(record, null, '\t') + '\n', {flag: 'wx'});
	console.log(`wrote ${out} (${durationSec.toFixed(2)} s, ${record.words} words)`);
	const line = textFile ? `--text-file ${textFile}` : `--text ${JSON.stringify(text)}`;
	console.log(`next: node ${script('check-take.mjs')} --wav ${out} ${line} [--max-sec <slot>] [--lang <code>]`);
} catch (err) {
	console.error(`tts-take: ${redact(err.message)}`);
	process.exit(1);
}
