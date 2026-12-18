// Pace check for a language version's time maps (time-map.ts). Run before every render of the language.
//
// Usage: node scripts/pace-check.ts cues.<lang>.json [--rate-min 0.5] [--rate-max 1.6] [--merge 0.6]
//          [--max-change 0.25] [--max-offset 0.25] [--auto-offset 0.5]
// Needs Node 22.18+ (built-in type stripping) or `npx tsx scripts/pace-check.ts ...`.
//
// Cue file (references/retiming.md §2 says how to build it): one entry per scene. source/target = the scene's
// [start, end] in each film, in film seconds; anchors = matching moments in seconds from each scene's start. One
// anchor per pause, at the next word's onset. "manual": true marks a hand anchor on a measured word onset.
//   {"scenes": [{"id": "S04", "source": [61.0, 68.5], "target": [66.2, 75.1],
//                "anchors": [{"source": 1.62, "target": 1.80, "label": "pause 1"},
//                            {"source": 3.85, "target": 4.62, "manual": true, "label": "word: bar"}]}]}
//
// FAIL (exit 1): speed change within 0.2 s above --max-change; a manual anchor more than --max-offset from its
// word; a manual anchor dropped as outside the scene or out of order (fix the cue file).
// WARN: an automatic anchor more than --auto-offset from its moment (a mispaired clause: hand-anchor the scene);
// any other dropped anchor; curve speed outside the range; a scene with automatic anchors only.
// Every value is compared at the 2 decimals it is printed with.
import {readFileSync} from 'node:fs';
import {buildSceneMap, DEFAULTS, type Anchor, type SceneMap} from './time-map.ts';

type Scene = {id: string; source: [number, number]; target: [number, number]; anchors?: Anchor[]};
const argv = process.argv.slice(2);
function usage(msg: string): never {
	console.error(`${msg}\nusage: node scripts/pace-check.ts cues.<lang>.json [--rate-min 0.5] [--rate-max 1.6] [--merge 0.6] [--max-change 0.25] [--max-offset 0.25] [--auto-offset 0.5]`);
	process.exit(2);
}
const opt = (name: string, dflt: number): number => {
	const i = argv.indexOf(name);
	if (i < 0) return dflt;
	const v = Number(argv[i + 1]);
	if (!Number.isFinite(v)) usage(`${name} needs a number`);
	return v;
};
const file = argv[0];
if (!file || file.startsWith('--')) usage('missing cue file');
const rateMin = opt('--rate-min', DEFAULTS.rateMin);
const rateMax = opt('--rate-max', DEFAULTS.rateMax);
const mergeSec = opt('--merge', DEFAULTS.mergeSec);
const maxChange = opt('--max-change', 0.25);
const maxOffset = opt('--max-offset', 0.25);
const autoOffset = opt('--auto-offset', 0.5);
let scenes: Scene[] = [];
try {
	scenes = JSON.parse(readFileSync(file, 'utf8')).scenes;
	if (!Array.isArray(scenes) || !scenes.length) throw new Error('no "scenes" array');
} catch (e) {
	usage(`cannot read ${file}: ${(e as Error).message}`);
}

const r2 = (v: number) => Math.round(v * 100) / 100; // compare what is printed
const f2 = (v: number) => v.toFixed(2);
// Speed along the curve every 0.02 s of target time: slowest, fastest, largest change within 0.2 s.
const profile = (map: SceneMap, tDur: number) => {
	const r: number[] = [];
	for (let v = 0; v + 0.02 <= tDur + 1e-9; v += 0.02) r.push((map.toSource(v + 0.02) - map.toSource(v)) / 0.02);
	let change = 0;
	for (let i = 0; i + 10 < r.length; i++) change = Math.max(change, Math.abs(r[i + 10] - r[i]));
	return {min: Math.min(...r), max: Math.max(...r), change};
};
const fails: string[] = [];
const warns: string[] = [];
let worstLinear = {jump: 1, where: ''};
let worstSmooth = {change: 0, where: ''};
const pad = (s: string, n: number) => s.padEnd(n);
console.log(`${pad('scene', 8)} ${pad('linear: max jump', 22)} ${pad('smooth: min', 12)} ${pad('max', 6)} ${pad('chg/0.2s', 9)} ${pad('anchors', 9)} worst offset`);

for (const sc of scenes) {
	const ok = (p: unknown) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && p[1] > p[0];
	if (!sc || typeof sc.id !== 'string' || !ok(sc.source) || !ok(sc.target)) {
		fails.push(`${sc?.id ?? '?'}: source and target must be [start, end] with end > start`);
		continue;
	}
	const tDur = sc.target[1] - sc.target[0];
	const anchors = sc.anchors ?? [];
	const map = buildSceneMap(sc.source[1] - sc.source[0], tDur, anchors, {rateMin, rateMax, mergeSec});
	// the straight-line map through the same in-order anchors, for comparison
	const {source: as, target: at} = map.accepted;
	const rates = as.slice(1).map((v, i) => (v - as[i]) / (at[i + 1] - at[i]));
	let jump = {v: 1, at: 0};
	for (let i = 0; i + 1 < rates.length; i++) {
		const v = Math.max(rates[i], rates[i + 1]) / Math.max(1e-6, Math.min(rates[i], rates[i + 1]));
		if (v > jump.v) jump = {v, at: at[i + 1]};
	}
	const prof = profile(map, tDur);
	const outside = new Set(map.dropped.filter((d) => d.why === 'outside').map((d) => d.index));
	let worst = {off: 0, label: ''};
	anchors.forEach((a, i) => {
		if (outside.has(i)) return;
		const off = Math.abs(map.offsets[i]);
		const label = a.label ?? `anchor ${i}`;
		if (off > worst.off) worst = {off, label};
		if (a.manual && r2(off) > maxOffset) fails.push(`${sc.id}: manual anchor "${label}" lands ${f2(map.offsets[i])} s off its word`);
		if (!a.manual && r2(off) > autoOffset) warns.push(`${sc.id}: automatic anchor "${label}" lands ${f2(map.offsets[i])} s from its moment: mispaired clause? hand-anchor this scene`);
	});
	for (const d of map.dropped) {
		if (d.why === 'merged') continue;
		const line = `${sc.id}: dropped ${d.manual ? 'manual' : 'automatic'} anchor "${d.label ?? d.index}": ${d.detail}`;
		if (d.manual && (d.why === 'outside' || d.why === 'order')) fails.push(line);
		else warns.push(line);
	}
	if (r2(prof.change) > maxChange) fails.push(`${sc.id}: speed changes by ${f2(prof.change)} within 0.2 s`);
	if (r2(prof.min) < rateMin || r2(prof.max) > rateMax) warns.push(`${sc.id}: curve speed ${f2(prof.min)}-${f2(prof.max)} leaves ${f2(rateMin)}-${f2(rateMax)}`);
	if (anchors.length && !anchors.some((a) => a.manual)) warns.push(`${sc.id}: automatic anchors only; hand-anchor any beat inside a sentence`);
	const inner = map.kept.source.length - 2;
	console.log(
		`${pad(sc.id, 8)} ${pad(`${f2(jump.v)}x @ ${f2(jump.at)} s`, 22)} ${pad(f2(prof.min), 12)} ${pad(f2(prof.max), 6)} ${pad(f2(prof.change), 9)} ${pad(`${inner}/${anchors.length}`, 9)} ${f2(worst.off)} s${worst.label ? ` (${worst.label})` : ''}`,
	);
	if (jump.v > worstLinear.jump) worstLinear = {jump: jump.v, where: `${sc.id} at ${f2(sc.target[0] + jump.at)} s`};
	if (prof.change > worstSmooth.change) worstSmooth = {change: prof.change, where: sc.id};
}

console.log(`\nlinear map (for comparison): largest speed jump ${f2(worstLinear.jump)}x ${worstLinear.where}`);
console.log(`smooth map: largest speed change within 0.2 s ${f2(worstSmooth.change)} ${worstSmooth.where}`);
for (const w of warns) console.log(`WARN ${w}`);
for (const f of fails) console.log(`FAIL ${f}`);
console.log(fails.length ? `\n${fails.length} failure(s)` : '\nPASS');
process.exit(fails.length ? 1 : 0);
