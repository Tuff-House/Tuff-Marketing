#!/usr/bin/env node
// Render-side time check for a language version: which source-film moment does each frame of the language film
// show, and how fast does its picture run? It reads only the two rendered files, so it proves which time map a
// render really used and finds cut-ins, skips and speed steps. Needs only ffmpeg.
//
// Usage: node scripts/frame-match.mjs source.mp4 target.mp4 [--mirror] [--src-range a:b --tgt-range c:d]
//          [--fps 6] [--window 30] [--rate-min 0.5] [--rate-max 1.6] [--step 1.8] [--min-matched 0.3] [--csv out.csv]
//   --mirror     right-to-left film: try each target frame flipped and unflipped, keep the closer match
//   --*-range    compare only these film seconds (e.g. one scene and its neighbours)
//   --window     search +/- this many seconds around the proportional position in the source
//   --step       flag a speed change bigger than this factor within 0.5 s
// A frame counts as matched only when its best match is clearly better than any other (distinct), the frame is
// not part of a hold, and its difference is under --max-diff (8) and under 1.5x the local median difference
// (blurred transitions match badly everywhere). A skip or a jump back is flagged only between matched frames at
// most 1 s apart, and only when the next matched frame confirms the new position. Exit: 0 clean, 1 spans flagged, 2 bad usage, 3 too few frames matched to judge
// (under --min-matched): then rely on frame pairs and move sheets, and say so in the hand-off.
import {spawnSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';

const argv = process.argv.slice(2);
const VALUED = new Set(['--fps', '--window', '--rate-min', '--rate-max', '--step', '--min-matched', '--max-diff', '--csv', '--src-range', '--tgt-range']);
function fail(msg) {
	console.error(`${msg}\nusage: node scripts/frame-match.mjs source.mp4 target.mp4 [--mirror] [--src-range a:b --tgt-range c:d] [--fps 6] [--window 30] [--rate-min 0.5] [--rate-max 1.6] [--step 1.8] [--min-matched 0.3] [--max-diff 8] [--csv out.csv]`);
	process.exit(2);
}
const val = (n) => {
	const i = argv.indexOf(n);
	if (i < 0) return undefined;
	if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) fail(`${n} needs a value`);
	return argv[i + 1];
};
const num = (n, d) => {
	const v = val(n) === undefined ? d : Number(val(n));
	if (!Number.isFinite(v) || v <= 0) fail(`${n} needs a positive number`);
	return v;
};
const range = (n) => {
	const v = val(n);
	if (v === undefined) return null;
	const [a, b] = v.split(':').map(Number);
	if (!(a >= 0 && b > a)) fail(`${n} needs start:end in seconds, end > start`);
	return [a, b];
};
const [srcFile, tgtFile] = argv.filter((a, i) => !a.startsWith('--') && !VALUED.has(argv[i - 1]));
if (!srcFile || !tgtFile) fail('need a source and a target video');
const fps = num('--fps', 6);
const [windowSec, rateMin, rateMax, stepMax, minMatched, maxDiff] = [num('--window', 30), num('--rate-min', 0.5), num('--rate-max', 1.6), num('--step', 1.8), num('--min-matched', 0.3), num('--max-diff', 8)];
const csvFile = val('--csv');
const [sr, tr] = [range('--src-range'), range('--tgt-range')];
const [W, H, P] = [64, 36, 64 * 36];
const f2 = (v) => v.toFixed(2);
const r2 = (v) => Math.round(v * 100) / 100; // compare what is printed

const grab = (file, rg) => {
	const cut = rg ? ['-ss', String(rg[0]), '-t', String(rg[1] - rg[0])] : [];
	const r = spawnSync('ffmpeg', ['-v', 'error', ...cut, '-i', file, '-vf', `fps=${fps},scale=${W}:${H}:flags=area,format=gray`, '-f', 'rawvideo', '-'], {maxBuffer: 1 << 30});
	if (r.error || r.status !== 0) fail(`ffmpeg could not read ${file}: ${r.error?.message ?? r.stderr.toString().trim()}`);
	return {buf: r.stdout, n: Math.floor(r.stdout.length / P), t0: rg ? rg[0] : 0};
};
const S = grab(srcFile, sr);
const T = grab(tgtFile, tr);
if (S.n < 4 || T.n < 4) fail('a video (or range) is too short to compare');
let F = null; // target frames mirrored left-right
if (argv.includes('--mirror')) {
	F = Buffer.alloc(T.buf.length);
	for (let f = 0; f < T.n; f++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) F[f * P + y * W + x] = T.buf[f * P + y * W + (W - 1 - x)];
}
const diff = (a, ai, b, bi) => {
	let s = 0;
	for (let k = 0, p = ai * P, q = bi * P; k < P; k++) s += Math.abs(a[p + k] - b[q + k]);
	return s / P; // mean grey difference, 0..255
};

const win = Math.round(windowSec * fps);
const rows = [];
for (let i = 0; i < T.n; i++) {
	const j0 = Math.round((i * (S.n - 1)) / (T.n - 1));
	const [lo, hi] = [Math.max(0, j0 - win), Math.min(S.n - 1, j0 + win)];
	const d = new Float64Array(hi - lo + 1);
	let bj = lo;
	for (let j = lo; j <= hi; j++) {
		d[j - lo] = F ? Math.min(diff(T.buf, i, S.buf, j), diff(F, i, S.buf, j)) : diff(T.buf, i, S.buf, j);
		if (d[j - lo] < d[bj - lo]) bj = j;
	}
	let second = Infinity;
	for (let j = lo; j <= hi; j++) if (Math.abs(j - bj) > 2) second = Math.min(second, d[j - lo]);
	const best = d[bj - lo];
	const distinct = second === Infinity ? 0 : (second - best) / (second + 1e-6);
	const isStatic = i > 0 && diff(T.buf, i, T.buf, i - 1) < 0.5;
	rows.push({tt: T.t0 + i / fps, ts: S.t0 + bj / fps, best, distinct, isStatic, ok: false, rate: NaN});
}
const half = Math.round(2 * fps); // local median difference over +/- 2 s
rows.forEach((r, i) => {
	const near = rows.slice(Math.max(0, i - half), i + half + 1).map((x) => x.best).sort((a, b) => a - b);
	r.ok = r.distinct > 0.2 && !r.isStatic && r.best <= maxDiff && r.best <= 1.5 * near[near.length >> 1];
});

// Skips and jumps back: confirmed only when the next matched frame continues from the new position.
const normal = (a, b) => b.ts - a.ts >= -2 / fps && b.ts - a.ts <= rateMax * (b.tt - a.tt) + 2 / fps;
const flags = [];
const trusted = rows.filter((r) => r.ok);
for (let k = 1; k < trusted.length; k++) {
	const [a, b, c] = [trusted[k - 1], trusted[k], trusted[k + 1]];
	if (normal(a, b) || b.tt - a.tt > 1) continue; // across a longer unmatched gap a jump can't be judged
	if (c && c.tt - b.tt <= 1 && normal(b, c) && !normal(a, c)) {
		const ds = b.ts - a.ts;
		flags.push({t: b.tt, kind: ds > 0 ? 'skip' : 'back', why: ds > 0 ? `skip: source jumps ${f2(ds)} s in ${f2(b.tt - a.tt)} s (cut-in)` : `back: source goes back ${f2(-ds)} s`});
	} else {
		b.ok = false; // a lone outlier, not a jump
		trusted.splice(k--, 1);
	}
}
// Local speed: least-squares slope of source time over target time within +/- 0.75 s of matched frames.
const fit = Math.max(2, Math.round(0.75 * fps));
rows.forEach((r, i) => {
	const pts = rows.slice(Math.max(0, i - fit), i + fit + 1).filter((x) => x.ok);
	if (pts.length < 4 || pts[pts.length - 1].tt - pts[0].tt < 0.75) return;
	const mx = pts.reduce((a, x) => a + x.tt, 0) / pts.length;
	const my = pts.reduce((a, x) => a + x.ts, 0) / pts.length;
	r.rate = pts.reduce((a, x) => a + (x.tt - mx) * (x.ts - my), 0) / pts.reduce((a, x) => a + (x.tt - mx) ** 2, 0);
});
const lag = Math.max(1, Math.round(0.5 * fps));
rows.forEach((r, i) => {
	if (!Number.isFinite(r.rate)) return;
	if (r2(r.rate) < rateMin || r2(r.rate) > rateMax) flags.push({t: r.tt, kind: 'speed', why: `speed ${f2(r.rate)}x outside ${f2(rateMin)}-${f2(rateMax)}x`});
	const o = rows[i + lag];
	if (o && Number.isFinite(o.rate) && r.rate > 0 && o.rate > 0 && r2(Math.max(r.rate, o.rate) / Math.min(r.rate, o.rate)) > stepMax)
		flags.push({t: r.tt, kind: 'step', why: `speed step ${f2(r.rate)}x -> ${f2(o.rate)}x within 0.5 s`});
});

const spans = []; // same-kind flags less than 1 s apart become one span
for (const f of flags.sort((a, b) => a.t - b.t)) {
	const last = spans.findLast((s) => s.kind === f.kind);
	if (last && f.t - last.to < 1) last.to = f.t;
	else spans.push({kind: f.kind, from: f.t, to: f.t, why: f.why});
}
const share = rows.filter((r) => r.ok).length / rows.length;
const rates = rows.map((r) => r.rate).filter(Number.isFinite).sort((a, b) => a - b);
console.log(`frames: source ${S.n}, target ${T.n} at ${fps} fps; matched ${(share * 100).toFixed(0)} %; median speed ${rates.length ? f2(rates[rates.length >> 1]) : 'n/a'}x`);
for (const s of spans.sort((a, b) => a.from - b.from)) console.log(`${f2(s.from)}-${f2(s.to)} s  ${s.why}`);
if (csvFile) {
	const line = (r) => [r.tt, r.ts, r.best, r.distinct, r.isStatic ? 1 : 0, r.ok ? 1 : 0, r.rate].map((v) => +v.toFixed(3)).join(',');
	writeFileSync(csvFile, `t_target,t_source,diff,distinct,static,matched,rate\n${rows.map(line).join('\n')}\n`);
}
if (share < minMatched) {
	console.log(`CANNOT JUDGE: only ${(share * 100).toFixed(0)} % of frames matched (minimum ${(minMatched * 100).toFixed(0)} %). Rely on frame pairs and move sheets, and say so in the hand-off.`);
	process.exit(3);
}
console.log(spans.length ? `${spans.length} flagged span(s): look at each on a move sheet` : 'no flagged spans');
process.exit(spans.length ? 1 : 0);
