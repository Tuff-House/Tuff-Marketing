// Smooth per-scene time map for a language version of a film.
//
// Scenes are choreographed once, on the source-language clock; in another language each plays through this map
// (target scene seconds -> source scene seconds), so beats land on the same clause of the translated line. A
// piecewise-linear map steps speed at every anchor (4-8x at pauses: "cut-ins", speed-ups). Here instead:
//   1. anchors must be in order in both languages; on a clash a manual anchor wins over an automatic one;
//   2. anchors closer than mergeSec in the source (and 2 x mergeSec in the target) merge into one moment;
//   3. a guard drops the anchor that pushes any stretch outside rateMin..rateMax of source speed (automatic first);
//   4. a monotone cubic (Fritsch-Carlson weights) runs through what is left, so speed changes gradually.
// Every anchor the curve does not pass through is listed in `dropped` with the reason. If a beat must sit on a
// word anyway, pin it with beatOnWord. Erasable TypeScript only: import it in Remotion; pace-check.ts runs it on
// Node 22.18+. All times are seconds from the scene's start in that language.

export type Anchor = {source: number; target: number; manual?: boolean; label?: string};
export type MapOptions = {mergeSec?: number; rateMin?: number; rateMax?: number};
export type Dropped = {index: number; manual: boolean; label?: string; why: 'outside' | 'order' | 'merged' | 'edge' | 'guard'; detail: string};
export type SceneMap = {
	toSource: (targetSec: number) => number; // what the scene shows at this target second
	toTarget: (sourceSec: number) => number; // exact inverse (bisection)
	accepted: {source: number[]; target: number[]}; // ends + in-order anchors before merging: the straight-line map
	kept: {source: number[]; target: number[]}; // points the curve passes through, ends included
	offsets: number[]; // per input anchor: target second its source moment now lands on, minus its word's onset
	dropped: Dropped[];
};
export const DEFAULTS = {mergeSec: 0.6, rateMin: 0.5, rateMax: 1.6};
type Pts = {s: number[]; t: number[]; ids: number[][]}; // ids: the input anchors behind each point (ends: none)

export const buildSceneMap = (sourceDur: number, targetDur: number, anchors: Anchor[], opts: MapOptions = {}): SceneMap => {
	if (!(sourceDur > 0 && targetDur > 0)) throw new Error(`scene durations must be > 0 (got ${sourceDur}, ${targetDur})`);
	const {mergeSec, rateMin, rateMax} = {...DEFAULTS, ...opts};
	const dropped: Dropped[] = [];
	const name = (i: number) => `${anchors[i].manual ? 'manual' : 'automatic'} anchor "${anchors[i].label ?? i}"`;
	const drop = (ids: number[], why: Dropped['why'], detail: string) => ids.forEach((i) => dropped.push({index: i, manual: !!anchors[i].manual, label: anchors[i].label, why, detail}));
	const isManual = (ids: number[]) => ids.some((i) => anchors[i].manual);

	// 1. inside the scene and in order; manual anchors are placed first, so an automatic one never displaces them
	const placed: number[] = [];
	const inside = (a: Anchor) => a.source > 1e-3 && a.target > 1e-3 && a.source < sourceDur - 1e-3 && a.target < targetDur - 1e-3;
	for (const manualPass of [true, false]) {
		const pass = anchors.map((_, i) => i).filter((i) => !!anchors[i].manual === manualPass).sort((x, y) => anchors[x].source - anchors[y].source);
		for (const i of pass) {
			const a = anchors[i];
			if (!(Number.isFinite(a.source) && Number.isFinite(a.target) && inside(a))) {
				drop([i], 'outside', 'outside the scene');
				continue;
			}
			const before = (b: Anchor) => b.source < a.source - 1e-3 && b.target < a.target - 1e-3;
			const after = (b: Anchor) => b.source > a.source + 1e-3 && b.target > a.target + 1e-3;
			const clash = placed.find((k) => !before(anchors[k]) && !after(anchors[k]));
			if (clash === undefined) placed.push(i);
			else drop([i], 'order', `out of order with ${name(clash)}`);
		}
	}
	placed.sort((x, y) => anchors[x].source - anchors[y].source);
	const p: Pts = {s: [0, ...placed.map((i) => anchors[i].source), sourceDur], t: [0, ...placed.map((i) => anchors[i].target), targetDur], ids: [[], ...placed.map((i) => [i]), []]};

	// 2. merge close neighbours (a pause given as start and end); a manual member sets the merged point
	const m: Pts = {s: [0], t: [0], ids: [[]]};
	const last = p.s.length - 1;
	for (let i = 1; i < last; ) {
		let j = i;
		while (j + 1 < last && p.s[j + 1] - p.s[i] < mergeSec && p.t[j + 1] - p.t[i] < 2 * mergeSec) j++;
		const group = [...Array(j - i + 1).keys()].map((k) => i + k);
		const lead = group.filter((k) => isManual(p.ids[k]));
		const use = lead.length ? lead : group;
		const ms = use.reduce((v, k) => v + p.s[k], 0) / use.length;
		const mt = use.reduce((v, k) => v + p.t[k], 0) / use.length;
		const ids = group.flatMap((k) => p.ids[k]);
		if (ms > m.s[m.s.length - 1] + 0.25 && mt > m.t[m.t.length - 1] + 0.25 && ms < p.s[last] - 0.25 && mt < p.t[last] - 0.25) {
			m.s.push(ms);
			m.t.push(mt);
			m.ids.push(ids);
			const moved = group.filter((k) => use.length > 1 || k !== use[0]); // a lone manual member stays exact
			if (group.length > 1) drop(moved.flatMap((k) => p.ids[k]), 'merged', `merged into one point at source ${ms.toFixed(2)} s`);
		} else drop(ids, 'edge', 'within 0.25 s of the scene edge or the previous point');
		i = j + 1;
	}
	m.s.push(p.s[last]);
	m.t.push(p.t[last]);
	m.ids.push([]);

	// 3. rate = source seconds per target second; drop inner points until every stretch is in range
	const worst = (q: Pts) => {
		let v = 1;
		let at = -1;
		for (let i = 0; i < q.s.length - 1; i++) {
			const r = (q.s[i + 1] - q.s[i]) / (q.t[i + 1] - q.t[i]);
			const x = Math.max(r / rateMax, rateMin / r);
			if (x > v) [v, at] = [x, i];
		}
		return {v, at};
	};
	const without = (q: Pts, k: number): Pts => ({s: q.s.filter((_, i) => i !== k), t: q.t.filter((_, i) => i !== k), ids: q.ids.filter((_, i) => i !== k)});
	let g = m;
	for (;;) {
		const w = worst(g);
		let options = [w.at, w.at + 1].filter((k) => w.at >= 0 && 0 < k && k < g.s.length - 1);
		if (!options.length) break;
		if (options.some((k) => !isManual(g.ids[k]))) options = options.filter((k) => !isManual(g.ids[k]));
		const k = options.reduce((a, b) => (worst(without(g, b)).v < worst(without(g, a)).v ? b : a));
		drop(g.ids[k], 'guard', `would push a stretch outside ${rateMin}-${rateMax}x source speed`);
		g = without(g, k);
	}

	// 4. monotone cubic through what is left
	const [x, y] = [g.t, g.s];
	const n = x.length - 1;
	const h = x.slice(1).map((v, i) => v - x[i]);
	const d = h.map((hi, i) => (y[i + 1] - y[i]) / hi);
	const s: number[] = new Array(n + 1).fill(0);
	[s[0], s[n]] = [d[0], d[n - 1]]; // each end keeps the rate of its own stretch
	for (let i = 1; i < n; i++) {
		const w1 = 2 * h[i] + h[i - 1];
		const w2 = h[i] + 2 * h[i - 1];
		s[i] = d[i - 1] * d[i] <= 0 ? 0 : (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
	}
	const toSource = (v: number): number => {
		if (v <= x[0]) return y[0] + (v - x[0]); // outside the scene (under transitions) time runs at rate 1
		if (v >= x[n]) return y[n] + (v - x[n]);
		let i = 0;
		while (x[i + 1] < v) i++;
		const u = (v - x[i]) / h[i];
		const [u2, u3] = [u * u, u * u * u];
		return (2 * u3 - 3 * u2 + 1) * y[i] + (u3 - 2 * u2 + u) * h[i] * s[i] + (-2 * u3 + 3 * u2) * y[i + 1] + (u3 - u2) * h[i] * s[i + 1];
	};
	const toTarget = (v: number): number => {
		if (v <= y[0]) return x[0] + (v - y[0]);
		if (v >= y[n]) return x[n] + (v - y[n]);
		let [lo, hi] = [x[0], x[n]];
		for (let k = 0; k < 48; k++) {
			const mid = (lo + hi) / 2;
			if (toSource(mid) < v) lo = mid;
			else hi = mid;
		}
		return (lo + hi) / 2;
	};
	const offsets = anchors.map((a) => (Number.isFinite(a.source) ? toTarget(a.source) - a.target : NaN));
	return {toSource, toTarget, accepted: {source: p.s, target: p.t}, kept: {source: g.s, target: g.t}, offsets, dropped};
};

// A beat that must start `sourceLead` seconds before a word whose onset in the target clip is known, where clause
// order differs and no anchor can carry it. Returns the beat in source scene seconds.
export const beatOnWord = (map: SceneMap, targetOnsetSec: number, sourceLead: number) => map.toSource(targetOnsetSec - sourceLead);
