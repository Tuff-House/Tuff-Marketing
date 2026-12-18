// time.ts: the film's clock (tuff-marketing-film, references/timing-model.md). Copy it into the film's src/.
// Erasable TypeScript only: Remotion bundles it, and Node 22.18+ runs it directly for QA exports.
//
// Film seconds = seconds on this language's film. Scene seconds = seconds from a row's start on the SOURCE
// language's line. Scenes are written once, in scene seconds; a language version adds per-row scene maps built
// with tuff-marketing-languages/scripts/time-map.ts (buildSceneMap), and nothing in the scenes changes.

export type Row = {id: string; startSec: number; durationSec: number; voStartSec: number};
export type Manifest = {rows: Record<string, {file: string; durationSec: number}>};
export type Grid = {beatSec: number; firstBeatSec: number};
// What buildSceneMap returns, reduced to what the clock needs: target scene s -> source scene s, and back.
export type SceneMap = {toSource: (targetSec: number) => number; toTarget: (sourceSec: number) => number};
export type ClockInput = {
	rows: Row[]; // this language's rows file (rows.py)
	manifest: Manifest; // this language's narration manifest (manifest.py)
	grid?: Grid; // this cut's beat grid (tuff-marketing-voice-music beat-grid.py --json); no grid = no snapping
	sourceRows?: Row[]; // the source language's rows; omit for the source language itself
	maps?: Record<string, SceneMap>; // per row id, language versions only
	beats?: Record<string, Record<string, number>>; // per row: word key -> onset (s) in THIS language's clip
};
export type Card = {row: string; text: string; settled: number; leaves: number; next?: string; stat?: boolean};

export const makeClock = (c: ClockInput) => {
	const mine = new Map(c.rows.map((r) => [r.id, r]));
	const source = new Map((c.sourceRows ?? c.rows).map((r) => [r.id, r]));
	const row = (id: string): Row => {
		const r = mine.get(id);
		if (!r) throw new Error(`time.ts: no row ${id} in this language's rows file`);
		return r;
	};
	const srow = (id: string): Row => source.get(id) ?? row(id);
	const toScene = (id: string, rowSec: number) => (c.maps?.[id] ? c.maps[id].toSource(rowSec) : rowSec);
	const fromScene = (id: string, sceneSec: number) => (c.maps?.[id] ? c.maps[id].toTarget(sceneSec) : sceneSec);

	// ---- row level, film seconds ----
	const rowStart = (id: string) => row(id).startSec;
	const rowEnd = (id: string) => row(id).startSec + row(id).durationSec;
	const voEnd = (id: string) => {
		const clip = c.manifest.rows[id];
		return clip ? rowStart(id) + row(id).voStartSec + clip.durationSec : rowStart(id);
	};
	// The nearest beat of the bed within `max` seconds, else the time itself. The narration never moves.
	const beat = (sec: number, max = 0.25) => {
		if (!c.grid) return sec;
		const g = c.grid;
		const b = g.firstBeatSec + Math.round((sec - g.firstBeatSec) / g.beatSec) * g.beatSec;
		return Math.abs(b - sec) <= max ? b : sec;
	};
	// When a row's layer arrives: never before the previous voice ended + 1 s (the settle rule); on a beat when
	// one is within 0.12 s of the row's start.
	const cutInto = (id: string) => {
		const i = c.rows.findIndex((r) => r.id === id);
		const earliest = i > 0 ? Math.max(voEnd(c.rows[i - 1].id) + 1.0, rowStart(id) - 0.12) : rowStart(id);
		const b = beat(rowStart(id) - 0.05);
		return earliest <= b && b <= rowStart(id) + 0.12 ? b : Math.max(earliest, rowStart(id) - 0.1);
	};

	// ---- scene level ----
	// A moment on the row's narration, as the scene writes it: `clipSec` into the SOURCE clip, in scene seconds.
	const svo = (id: string, clipSec: number) => srow(id).voStartSec + clipSec;
	// Film seconds -> the scene's seconds. `next`: the following row, for a scene that runs across two rows.
	const sceneT = (t: number, id: string, next?: string) => {
		const local = t - rowStart(id);
		if (next && local >= row(id).durationSec) return srow(id).durationSec + toScene(next, t - rowStart(next));
		return toScene(id, local);
	};
	// The scene's own second -> film seconds: where a sound effect that marks a scene event goes.
	const sceneAt = (id: string, sceneSec: number, next?: string) => {
		const d = srow(id).durationSec;
		return next && sceneSec >= d ? rowStart(next) + fromScene(next, sceneSec - d) : rowStart(id) + fromScene(id, sceneSec);
	};
	// A beat on one named word whose place differs by language: starts `lead` s before the word's onset in this
	// language's clip (from `beats`). Source language, or no onset given: the scene's own value.
	const sceneBeat = (id: string, key: string, srcSceneSec: number, lead: number) => {
		const onset = c.beats?.[id]?.[key];
		return onset === undefined || !c.maps?.[id] ? srcSceneSec : toScene(id, row(id).voStartSec + onset - lead);
	};
	// Card times in scene seconds -> film seconds, for the card-hold check (card_holds.py).
	const filmCards = (cards: Card[]) =>
		cards.map((k) => ({row: k.row, text: k.text, stat: !!k.stat, settled: sceneAt(k.row, k.settled, k.next), leaves: sceneAt(k.row, k.leaves, k.next)}));

	return {row, rowStart, rowEnd, voEnd, beat, cutInto, svo, sceneT, sceneAt, sceneBeat, filmCards};
};
export type Clock = ReturnType<typeof makeClock>;
