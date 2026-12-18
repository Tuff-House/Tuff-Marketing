#!/usr/bin/env node
// check-spec.mjs: lint a promo script spec in the tuff-marketing-script row format. Options and messages:
// references/spec-format.md. FAIL: ids, timing, word counts, voice + settle per row, card length, footnote marks
// vs source lines, never-say phrases (+ simple English inflections), partial or paraphrased brand pack §1 lines,
// runtime. WARN: narrated words > 110 % of the word-budget guide. Exit 0 PASS, 1 FAIL, 2 usage. No deps, no network.
import { readFileSync } from 'node:fs';

const opt = { wps: '2.5', 'calm-wps': '2.0', settle: '1.0', 'max-card-words': '7', calm: '', 'locked-sim': '0.6' };
const files = [];
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) argv[i].startsWith('--') ? (opt[argv[i].slice(2)] = argv[++i] ?? '') : files.push(argv[i]);
if (files.length !== 1) { console.error('usage: node check-spec.mjs <spec.md> [--brand-pack file] [--total m:ss] ...'); process.exit(2); }

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const read = (p) => { try { return readFileSync(p, 'utf8'); } catch { console.error(`cannot read ${p}`); process.exit(2); } };
const toSec = (t) => t.trim().split(':').map(Number).reduce((a, v) => a * 60 + v, 0);
const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const countWords = (s) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
const norm = (s) => s.replace(/[‘’]/g, "'").replace(/[“”«»]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const toks = (s) => norm(s).match(/[\p{L}\p{M}\p{N}]+(?:['.-][\p{L}\p{M}\p{N}]+)*/gu) ?? [];
const has = (c, l) => ` ${c.join(' ')} `.includes(` ${l.join(' ')} `);
const stripSup = (s) => s.replace(new RegExp(`[${SUP}]`, 'g'), '');
function lcs(a, b) {
  let prev = new Array(b.length + 1).fill(0);
  for (const x of a) prev = b.reduce((cur, y, j) => (cur.push(x === y ? prev[j] + 1 : Math.max(prev[j + 1], cur[j])), cur), [0]);
  return prev[b.length];
}
// Best word-level similarity (2·LCS / total length) between a locked line and any window of the text.
function similarity(c, l) {
  let best = 0;
  for (let len = Math.min(Math.max(1, l.length - 2), c.length); len <= Math.min(c.length, l.length + 2); len++) {
    for (let i = 0; i + len <= c.length; i++) best = Math.max(best, (2 * lcs(c.slice(i, i + len), l)) / (len + l.length));
  }
  return best;
}
// One column of the table under a brand pack heading; skips header, separator, empty, "e.g." and TBD cells.
function sectionCells(path, headingRe, col) {
  const out = [];
  let inSection = false, row = 0;
  for (const line of read(path).split('\n')) {
    if (/^#{1,3}\s/.test(line)) { inSection = headingRe.test(line); row = 0; continue; }
    if (!inSection || !line.trim().startsWith('|')) continue;
    const cell = (line.split('|')[col] ?? '').trim();
    if (++row > 1 && cell && !/^:?-{3,}:?$/.test(cell) && !/^(e\.g\.|tbd\b)/i.test(cell)) out.push(cell);
  }
  return out;
}

const phrases = [], locked = [];
if (opt['brand-pack']) {
  for (const cell of sectionCells(opt['brand-pack'], /never say/i, 1)) {
    const quoted = [...cell.matchAll(/["“`]([^"”`]+)["”`]/g)].map((m) => m[1]);
    phrases.push(...(quoted.length ? quoted : [cell]));
  }
  for (const cell of sectionCells(opt['brand-pack'], /locked lines/i, 2)) {
    const raw = cell.replace(/[`"“”]/g, '').trim();
    if (toks(raw).length) locked.push({ raw, t: toks(raw) });
  }
}
if (opt['never-say']) phrases.push(...read(opt['never-say']).split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')));
const SUFFIX = '(?:s|es|d|ed|ing|ly|er|ers|est)?'; // only after a phrase that ends in a Latin letter
const matchers = [...new Set(phrases.map(norm))].map((p) => ({
  p, re: new RegExp(`(?<![\\p{L}\\p{N}_])${esc(p)}${/[a-z]$/.test(p) ? SUFFIX : ''}(?![\\p{L}\\p{N}_])`, 'u'),
}));

const clips = opt.clips ? JSON.parse(read(opt.clips)) : {};
const calmRows = new Set(opt.calm.split(',').map((s) => s.trim()).filter(Boolean));
const [wps, calmWps, settle, maxCard, lockedSim] = ['wps', 'calm-wps', 'settle', 'max-card-words', 'locked-sim'].map((k) => Number(opt[k]));
const fails = [], seen = new Set();
const used = new Map(), notes = new Map(); // footnote mark -> first row using it / its source line
let prevEnd = null, totalWords = 0, rowCount = 0, inFence = false;

read(files[0]).split('\n').forEach((line, i) => {
  if (/^\s*(```|~~~)/.test(line)) { inFence = !inFence; return; }
  if (inFence) return; // code blocks are examples, not the script
  const note = line.match(new RegExp(`^\\s*(?:[-*>]\\s*)?([${SUP}]+)\\s+(\\S.*)$`));
  if (note) {
    const [, mark, text] = note;
    if (notes.has(mark)) fails.push(`line ${i + 1}: footnote ${mark} is defined twice`);
    notes.set(mark, text);
    if (text.split(',').filter((s) => s.trim()).length < 4 || !/\b(1[89]|20)\d\d\b/.test(text)) {
      fails.push(`line ${i + 1}: footnote ${mark} is not "<publisher>, <title>, <year>, <population>"`);
    }
    return;
  }
  if (!line.startsWith('| **R')) return;
  const cells = line.split('|').slice(1, -1).map((c) => c.trim());
  const head = cells[0].match(/^\*\*(R[\w.-]*)\*\*\s+([\d:.]+)\s*[-–]\s*([\d:.]+)/);
  if (!head || cells.length < 3) { fails.push(`line ${i + 1}: row is not "| **Rn** m:ss-m:ss | narration | cards | picture |"`); return; }
  const [, id, a, b] = head;
  const dur = toSec(b) - toSec(a);
  rowCount += 1;
  if (seen.has(id)) fails.push(`${id} (line ${i + 1}): duplicate row id`);
  seen.add(id);
  if (!(dur > 0)) fails.push(`${id}: end ${b} is not after start ${a}`);
  if (prevEnd !== null && Math.abs(toSec(a) - prevEnd) > 0.01) fails.push(`${id}: starts at ${a} but the previous row ends at ${fmt(prevEnd)} (gap or overlap)`);
  prevEnd = toSec(b);

  for (const m of (cells[1] + cells[2]).matchAll(new RegExp(`[${SUP}]+`, 'g'))) if (!used.has(m[0])) used.set(m[0], id);
  const declared = cells[1].match(/\[(\d+)\]\s*$/);
  let vo = cells[1].replace(/\[\d+\]\s*$/, '').trim();
  const silent = !/^["“«]/.test(vo);
  vo = silent ? '' : stripSup(vo.replace(/^["“«]/, '').replace(/["”»]$/, ''));
  const n = countWords(vo);
  totalWords += n;
  if (!silent && !declared) fails.push(`${id}: narration has no [word count]`);
  if (declared && Number(declared[1]) !== n) fails.push(`${id}: declares [${declared[1]}] words, counted ${n}`);
  const voice = clips[id] ?? n / (calmRows.has(id) ? calmWps : wps);
  if (n > 0 && dur + 0.01 < voice + settle) {
    const how = clips[id] !== undefined ? `measured clip ${voice.toFixed(2)} s` : `${n} words ≈ ${voice.toFixed(2)} s`;
    fails.push(`${id}: ${dur.toFixed(1)} s row, needs ≥ ${(voice + settle).toFixed(2)} s (${how} + ${settle} s settle)`);
  }

  const cards = [...cells[2].matchAll(/`([^`]+)`/g)].map((m) => stripSup(m[1]).replace(/\*/g, '').trim());
  for (const c of cards) if (countWords(c) > maxCard) fails.push(`${id}: card "${c}" has ${countWords(c)} words (max ${maxCard})`);
  const hay = norm([vo, ...cards].join(' | '));
  for (const { p, re } of matchers) if (re.test(hay)) fails.push(`${id}: never-say phrase "${p}"`);

  const joined = toks(cards.join(' '));
  for (const L of locked) {
    for (const [kind, text] of [['narration', vo], ...cards.map((c) => ['card', c])]) {
      const c = toks(text);
      if (!c.length || has(c, L.t) || (kind === 'card' && has(joined, L.t))) continue;
      const s = similarity(c, L.t);
      if (s >= lockedSim) fails.push(`${id}: ${kind} "${text}" is a partial or paraphrased locked line (${s.toFixed(2)} like "${L.raw}")`);
    }
  }
});

for (const [mark, id] of used) if (!notes.has(mark)) fails.push(`${id}: footnote ${mark} has no source line`);
for (const mark of notes.keys()) if (!used.has(mark)) fails.push(`footnote ${mark} is never used in a row`);
if (rowCount === 0) fails.push('no rows found (a row line starts with "| **R")');
const runtime = prevEnd ?? 0;
if (opt.total && Math.abs(runtime - toSec(opt.total)) > 0.5) fails.push(`runtime ${fmt(runtime)} does not match --total ${opt.total}`);
const budgetWps = Number(opt['budget-wps'] || (runtime <= 120 ? 1.5 : 1.9));
const rate = runtime > 0 ? (totalWords / runtime).toFixed(2) : '0';
console.log(`${rowCount} rows · ${totalWords} narrated words · runtime ${fmt(runtime)} · ${rate} words/s overall · ` +
  `${matchers.length} never-say phrases · ${locked.length} locked lines · ${notes.size} source lines`);
if (runtime > 0 && totalWords > budgetWps * runtime * 1.1) {
  console.log(`WARN ${totalWords} narrated words is over 110 % of the ≈ ${Math.round(budgetWps * runtime)}-word guide for ` +
    `${fmt(runtime)} (${budgetWps} words/s); cut explanation or confirm the length with the owner`);
}
for (const f of fails) console.log(`FAIL ${f}`);
console.log(fails.length ? `FAIL (${fails.length})` : 'PASS');
process.exit(fails.length ? 1 : 0);
