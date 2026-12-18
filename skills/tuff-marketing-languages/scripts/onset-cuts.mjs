#!/usr/bin/env node
// Word onsets without timestamps, step 1 of 2. Use it when the only transcriber for a language returns plain text
// (no word timestamps) and no forced aligner covers the language well.
// It cuts a narration clip at every energy dip and writes the PREFIX (start to cut) and the SUFFIX (cut to end)
// of each cut as WAV files. Step 2 is yours: transcribe every prefix and suffix (tuff-marketing-voice-music's
// check-take.mjs prints a "transcript", or use any plain-text transcriber), align each transcript to the script
// line, and read the onsets off the cuts (references/retiming.md, "Word onsets"). About 2 calls per cut: roughly
// 76 for one 22-word clip. Delete the WAVs once the transcripts are saved (about 8 MB per clip).
//
// Usage: node scripts/onset-cuts.mjs clip.wav outdir [--dip 0.3] [--min-ms 30] [--pause-ms 150]
//   dip = at least --min-ms of 10 ms windows quieter than --dip x the loud level (95th-percentile RMS)
// Writes outdir/cuts.json plus prefix-NN.wav and suffix-NN.wav (16 kHz mono). Needs ffmpeg.
// cuts.json: firstOnset (end of leading silence), lastOffset (start of trailing silence), and per cut its time
// (the quietest window), dipStart, dipEnd and pause (a dip of at least --pause-ms). The word after a dip starts
// at about its dipEnd: a pause anchor goes there, one per pause.
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, readdirSync, writeFileSync} from 'node:fs';
import {basename, join} from 'node:path';

const argv = process.argv.slice(2);
const opt = (n, d) => {
	const i = argv.indexOf(n);
	const v = i < 0 ? d : Number(argv[i + 1]);
	if (!(v > 0)) fail(`${n} needs a positive number`);
	return v;
};
function fail(msg) {
	console.error(`${msg}\nusage: node scripts/onset-cuts.mjs clip.wav outdir [--dip 0.3] [--min-ms 30] [--pause-ms 150]`);
	process.exit(2);
}
const [clip, outDir] = argv.filter((a, i) => !a.startsWith('--') && !['--dip', '--min-ms', '--pause-ms'].includes(argv[i - 1]));
if (!clip || !outDir) fail('need a clip and an output folder');
if (!existsSync(clip)) fail(`not found: ${clip}`);
if (existsSync(outDir) && readdirSync(outDir).length) fail(`${outDir} is not empty; pick a new folder`);
const dip = opt('--dip', 0.3);
const minWin = Math.max(1, Math.round(opt('--min-ms', 30) / 10));
const pauseSec = opt('--pause-ms', 150) / 1000;

const RATE = 16000;
const WIN = RATE / 100; // 10 ms
const r = spawnSync('ffmpeg', ['-v', 'error', '-i', clip, '-ac', '1', '-ar', String(RATE), '-f', 's16le', '-'], {maxBuffer: 1 << 30});
if (r.error || r.status !== 0) fail(`ffmpeg could not read ${clip}: ${r.error?.message ?? r.stderr.toString().trim()}`);
const n = r.stdout.length >> 1;
const pcm = new Int16Array(n);
for (let i = 0; i < n; i++) pcm[i] = r.stdout.readInt16LE(2 * i);

const rms = [];
for (let k = 0; k * WIN + WIN <= n; k++) {
	let s = 0;
	for (let i = k * WIN; i < (k + 1) * WIN; i++) s += pcm[i] * pcm[i];
	rms.push(Math.sqrt(s / WIN));
}
if (rms.length < 10) fail('clip is shorter than 0.1 s');
const loud = [...rms].sort((a, b) => a - b)[Math.floor(rms.length * 0.95)];
const quiet = rms.map((v) => v < dip * loud);

const sec = (k) => +(k / 100).toFixed(3);
let firstOnset = 0;
let lastOffset = sec(rms.length);
const cuts = [];
for (let k = 0; k < rms.length; ) {
	if (!quiet[k]) {
		k++;
		continue;
	}
	let e = k;
	while (e + 1 < rms.length && quiet[e + 1]) e++;
	if (k === 0) firstOnset = sec(e + 1);
	else if (e === rms.length - 1) lastOffset = sec(k);
	else if (e - k + 1 >= minWin) {
		// cut in the middle of the quietest windows, so neither piece ends on a clipped word tail
		const low = Math.min(...rms.slice(k, e + 1)) * 1.05 + 1;
		const idx = [];
		for (let j = k; j <= e; j++) if (rms[j] <= low) idx.push(j);
		cuts.push({cut: sec(idx[idx.length >> 1] + 0.5), dipStart: sec(k), dipEnd: sec(e + 1), pause: (e + 1 - k) / 100 >= pauseSec - 1e-9});
	}
	k = e + 1;
}

const wav = (from, to) => {
	const data = Buffer.alloc((to - from) * 2);
	for (let i = from; i < to; i++) data.writeInt16LE(pcm[i], 2 * (i - from));
	const h = Buffer.alloc(44);
	h.write('RIFF', 0);
	h.writeUInt32LE(36 + data.length, 4);
	h.write('WAVEfmt ', 8);
	h.writeUInt32LE(16, 16);
	h.writeUInt16LE(1, 20); // PCM
	h.writeUInt16LE(1, 22); // mono
	h.writeUInt32LE(RATE, 24);
	h.writeUInt32LE(RATE * 2, 28);
	h.writeUInt16LE(2, 32);
	h.writeUInt16LE(16, 34);
	h.write('data', 36);
	h.writeUInt32LE(data.length, 40);
	return Buffer.concat([h, data]);
};
mkdirSync(outDir, {recursive: true});
cuts.forEach((c, i) => {
	const at = Math.round(c.cut * RATE);
	c.n = i + 1;
	c.prefix = `prefix-${String(c.n).padStart(2, '0')}.wav`;
	c.suffix = `suffix-${String(c.n).padStart(2, '0')}.wav`;
	writeFileSync(join(outDir, c.prefix), wav(0, at));
	writeFileSync(join(outDir, c.suffix), wav(at, n));
});
writeFileSync(join(outDir, 'cuts.json'), `${JSON.stringify({clip: basename(clip), sec: +(n / RATE).toFixed(3), firstOnset, lastOffset, dip, cuts}, null, 1)}\n`);
console.log(`${basename(clip)}: ${cuts.length} cuts (${cuts.filter((c) => c.pause).length} pauses), first onset ${firstOnset} s, last offset ${lastOffset} s -> ${join(outDir, 'cuts.json')}`);
if (!cuts.length) console.log('No inner dips: lower --dip or --min-ms, or treat the clip as one phrase.');
