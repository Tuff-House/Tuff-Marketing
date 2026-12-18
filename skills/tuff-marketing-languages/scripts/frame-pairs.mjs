#!/usr/bin/env node
// Frame pairs for the language review. For every scene in the cue file it writes the source frame and the
// language frame of the same moment side by side (source left), and index.tsv so each pair can be cited.
// Optional OCR lists candidate defects; optional regression mode measures pixel differences.
//
// Usage: node scripts/frame-pairs.mjs cues.<lang>.json source.mp4 target.mp4 outdir [--fractions 0.15,0.4,0.65,0.9]
//          [--width 960] [--keep "Brewline,QR"] [--latin-ok]
//          [--ocr ara+eng [--source-ocr eng]]                       (Tesseract)
//          [--ocr-cmd "swift <skill>/scripts/vision-ocr.swift {img} ar-SA,en-US" [--source-ocr-cmd "..."]]
//          [--regress [--block-max 16]]                              (two renders of the same language)
// Needs ffmpeg and Node 22.18+ (it imports time-map.ts). outdir must be new or empty: evidence is never overwritten.
// Moments: each fraction of the target scene, and the source moment the scene's time map shows there.
// index.tsv: pair, scene, fraction, source_sec, target_sec, then OCR word counts, ssim, block_max, flags, details.
// OCR flags: MISSING (target shows under half the source's words), SAME (a word of 4+ letters identical in both
// frames, so maybe untranslated), LATIN (a Latin word in a non-Latin target; --latin-ok for Latin scripts).
// Words in --keep (brand and product names) are ignored. --ocr-cmd runs through sh with {img} replaced.
// --regress flags CHANGED when any 8x8 block differs by more than --block-max grey levels (whole-frame SSIM is
// also printed, but it misses small changes: a faint 24x12 box still scores 0.9999).
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {buildSceneMap} from './time-map.ts';

const argv = process.argv.slice(2);
const VALUED = new Set(['--fractions', '--ocr', '--source-ocr', '--ocr-cmd', '--source-ocr-cmd', '--keep', '--width', '--block-max']);
function fail(msg) {
	console.error(`${msg}\nusage: node scripts/frame-pairs.mjs cues.json source.mp4 target.mp4 outdir [--fractions ...] [--ocr langs | --ocr-cmd "cmd {img}"] [--keep "Name,QR"] [--latin-ok] [--regress [--block-max 16]] [--width 960]`);
	process.exit(2);
}
const opt = (n, d) => {
	const i = argv.indexOf(n);
	if (i < 0) return d;
	if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) fail(`${n} needs a value`);
	return argv[i + 1];
};
const [cueFile, srcFile, tgtFile, outDir] = argv.filter((a, i) => !a.startsWith('--') && !VALUED.has(argv[i - 1]));
if (!outDir) fail('need a cue file, two videos and an output folder');
const fractions = opt('--fractions', '0.15,0.4,0.65,0.9').split(',').map(Number);
if (fractions.some((f) => !(f >= 0 && f <= 1))) fail('--fractions must be numbers from 0 to 1');
const width = Number(opt('--width', '960'));
const blockMax = Number(opt('--block-max', '16'));
const tess = opt('--ocr', null);
const ocrCmd = opt('--ocr-cmd', null);
const ocr = {target: ocrCmd ?? tess, source: opt('--source-ocr-cmd', null) ?? (ocrCmd ?? opt('--source-ocr', 'eng'))};
const useOcr = Boolean(tess || ocrCmd);
const regress = argv.includes('--regress');
const keep = new Set(opt('--keep', '').split(',').map((w) => w.trim().toLowerCase()).filter(Boolean));
const latinOk = argv.includes('--latin-ok');
for (const f of [cueFile, srcFile, tgtFile]) if (!existsSync(f)) fail(`not found: ${f}`);
if (existsSync(outDir) && readdirSync(outDir).length) fail(`${outDir} is not empty; pick a new folder`);

const run = (cmd, args) => {
	const r = spawnSync(cmd, args, {encoding: 'utf8', maxBuffer: 1 << 26});
	if (r.error || r.status !== 0) throw new Error(`${cmd} failed: ${r.error?.message ?? ((r.stderr || r.stdout).trim().split('\n').pop() || `exit status ${r.status}`)}`);
	return r;
};
const quote = (s) => `'${s.replaceAll("'", "'\\''")}'`;
const words = (text) => text.match(/[\p{L}\p{M}]{2,}/gu)?.filter((w) => !keep.has(w.toLowerCase())) ?? [];
const readText = (img, how) => words(ocrCmd ? run('sh', ['-c', how.replaceAll('{img}', quote(img))]).stdout : run('tesseract', [img, 'stdout', '-l', how, '--psm', '11']).stdout);
if (tess) {
	try {
		run('tesseract', ['--version']);
	} catch {
		fail('--ocr needs tesseract on PATH (brew install tesseract tesseract-lang, or apt install tesseract-ocr-<lang>); on macOS use --ocr-cmd with vision-ocr.swift');
	}
}
mkdirSync(join(outDir, useOcr ? 'ocr' : ''), {recursive: true});

const scenes = JSON.parse(readFileSync(cueFile, 'utf8')).scenes ?? [];
const tsv = ['pair\tscene\tfraction\tsource_sec\ttarget_sec\tsource_words\ttarget_words\tssim\tblock_max\tflags\tdetails'];
let [pairs, flagged] = [0, 0];
for (const sc of scenes) {
	const sDur = sc.source[1] - sc.source[0];
	const tDur = sc.target[1] - sc.target[0];
	if (!(sDur > 0 && tDur > 0)) {
		console.error(`skip ${sc.id}: bad source/target span`);
		continue;
	}
	const map = buildSceneMap(sDur, tDur, sc.anchors ?? []);
	for (const f of fractions) {
		const tt = (sc.target[0] + f * tDur).toFixed(3);
		const ts = (sc.source[0] + Math.min(sDur, Math.max(0, map.toSource(f * tDur)))).toFixed(3);
		const name = `${sc.id}-${String(Math.round(f * 100)).padStart(2, '0')}`;
		const both = ['-v', 'error', '-ss', ts, '-i', srcFile, '-ss', tt, '-i', tgtFile];
		run('ffmpeg', [...both, '-filter_complex', `[0:v]scale=${width}:-2[a];[1:v]scale=${width}:-2[b];[a][b]hstack`, '-frames:v', '1', join(outDir, `${name}.png`)]);
		pairs++;
		const row = {sw: '', tw: '', ssim: '', block: '', flags: [], details: []};
		if (regress) {
			const g = '[0:v]format=gray,split[a1][a2];[1:v]format=gray,split[b1][b2];[a1][b1]ssim[s];[a2][b2]blend=all_mode=difference,scale=iw/8:ih/8:flags=area,signalstats,metadata=print:key=lavfi.signalstats.YMAX:file=-[d]';
			const r = run('ffmpeg', [...both.slice(2), '-v', 'info', '-nostats', '-filter_complex', g, '-map', '[s]', '-map', '[d]', '-frames:v', '1', '-f', 'null', '-']);
			row.block = Number(r.stdout.match(/YMAX=([\d.]+)/)?.[1] ?? NaN);
			row.ssim = r.stderr.match(/All:([\d.]+)/)?.[1] ?? '';
			if (!(row.block <= blockMax)) row.flags.push('CHANGED');
		}
		if (useOcr) {
			const si = join(outDir, 'ocr', `${name}-source.png`);
			const ti = join(outDir, 'ocr', `${name}-target.png`);
			run('ffmpeg', ['-v', 'error', '-ss', ts, '-i', srcFile, '-frames:v', '1', si]);
			run('ffmpeg', ['-v', 'error', '-ss', tt, '-i', tgtFile, '-frames:v', '1', ti]);
			let sw = [];
			let tw = [];
			try {
				[sw, tw] = [readText(si, ocr.source), readText(ti, ocr.target)];
			} catch (e) {
				fail(`OCR failed on ${name}: ${e.message}`);
			}
			[row.sw, row.tw] = [sw.length, tw.length];
			if (sw.length >= 4 && tw.length < sw.length / 2) row.flags.push('MISSING');
			const tset = new Set(tw.map((w) => w.toLowerCase()));
			const same = [...new Set(sw.map((w) => w.toLowerCase()))].filter((w) => w.length >= 4 && tset.has(w));
			if (same.length) {
				row.flags.push('SAME');
				row.details.push(`same: ${same.join(' ')}`);
			}
			const latin = latinOk ? [] : [...new Set(tw.filter((w) => /^[A-Za-z]{3,}$/.test(w)))];
			if (latin.length) {
				row.flags.push('LATIN');
				row.details.push(`latin: ${latin.join(' ')}`);
			}
		}
		if (row.flags.length) flagged++;
		tsv.push([name, sc.id, f, ts, tt, row.sw, row.tw, row.ssim, row.block, row.flags.join(','), row.details.join('; ')].join('\t'));
	}
}
writeFileSync(join(outDir, 'index.tsv'), `${tsv.join('\n')}\n`);
console.log(`${pairs} pairs in ${outDir} (source left, target right), listed in index.tsv; ${flagged} flagged`);
console.log('Open every pair at full size: OCR does not see clipped, mirrored or misplaced text.');
