#!/usr/bin/env node
// Strings check for a language version: compares a language's strings table with the source table.
//
// Usage: node scripts/strings-check.mjs strings/en.json strings/ar.json [--keep "Brewline,QR"] [--rtl] [--latin-ok]
//        node scripts/strings-check.mjs strings/en.json --pseudo arabic|cyrillic|hebrew out.json [--grow 0.3]
// Tables are flat {"id": "text"} or nested objects (ids become dotted paths; array items get their index).
// Non-string values (numbers, booleans) are code values and are skipped.
// FAIL (exit 1): keys missing from the target, keys the source doesn't have, empty values.
// Reported for a look (no failure): values identical to the source (maybe untranslated); Latin words in a
// non-Latin target; in a right-to-left table, Latin or digit-and-symbol runs not wrapped in U+2066 … U+2069,
// which can reverse on screen ("ISO 9001", "+4.3 %", "2024 (2025)"). Words in --keep are ignored.
// --pseudo writes a stand-in table before translations exist: letters become letters of the target script and
// each value grows by --grow (default 30 %); placeholders ({name}, {{x}}, %s, <b>) are kept. Render the film with
// it to find overflow and fallback-font problems early. Never ship it.
import {existsSync, readFileSync, writeFileSync} from 'node:fs';

const argv = process.argv.slice(2);
function fail(msg) {
	console.error(`${msg}\nusage: node scripts/strings-check.mjs source.json target.json [--keep "A,B"] [--rtl] [--latin-ok]\n       node scripts/strings-check.mjs source.json --pseudo arabic|cyrillic|hebrew out.json [--grow 0.3]`);
	process.exit(2);
}
const opt = (n) => {
	const i = argv.indexOf(n);
	if (i < 0) return undefined;
	if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) fail(`${n} needs a value`);
	return argv[i + 1];
};
const load = (f) => {
	if (!existsSync(f)) fail(`not found: ${f}`);
	try {
		return JSON.parse(readFileSync(f, 'utf8'));
	} catch (e) {
		fail(`${f} is not valid JSON: ${e.message}`);
	}
};
const flat = (o, pre = '', out = new Map()) => {
	for (const [k, v] of Object.entries(o)) {
		const id = pre ? `${pre}.${k}` : k;
		if (v && typeof v === 'object') flat(v, id, out);
		else if (typeof v === 'string') out.set(id, v);
	}
	return out;
};
const src = flat(load(argv[0] ?? fail('missing source table')));
const PH = /(\{\{?[^}]*\}?\}|%[sd]|<[^>]+>)/; // placeholders: {name}, {{x}}, %s, <b>
const bare = (v) => v.replace(new RegExp(PH.source, 'g'), ' ');

const pseudo = opt('--pseudo');
if (pseudo) {
	const letters = {arabic: 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي', cyrillic: 'абвгдежзийклмнопрстуфхцчшщыэюя', hebrew: 'אבגדהוזחטיכלמנסעפצקרשת'}[pseudo];
	const out = argv[argv.indexOf('--pseudo') + 2];
	if (!letters || !out || out.startsWith('--')) fail('--pseudo needs arabic, cyrillic or hebrew, then an output file');
	if (existsSync(out)) fail(`${out} exists; pick a new name`);
	const grow = Number(opt('--grow') ?? 0.3);
	let n = 0;
	const stand = (text) => {
		const parts = text.split(PH).map((p, i) => (i % 2 ? p : p.replace(/[A-Za-z]/g, () => letters[n++ % letters.length])));
		const extra = Math.ceil(bare(text).trim().length * grow);
		return parts.join('') + (extra ? ` ${Array.from({length: extra}, () => letters[n++ % letters.length]).join('')}` : '');
	};
	const table = Object.fromEntries([...src].map(([k, v]) => [k, stand(v)]));
	writeFileSync(out, `${JSON.stringify(table, null, 1)}\n`);
	console.log(`${src.size} stand-in strings (+${Math.round(grow * 100)} %) -> ${out} (flat ids; layout checks only)`);
	process.exit(0);
}

const tgtFile = argv[1];
if (!tgtFile || tgtFile.startsWith('--')) fail('missing target table');
const tgt = flat(load(tgtFile));
const keep = new Set((opt('--keep') ?? '').split(',').map((w) => w.trim().toLowerCase()).filter(Boolean));
const RTL_LETTER = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const rtl = argv.includes('--rtl') || [...tgt.values()].some((v) => RTL_LETTER.test(v));
const latinTarget = argv.includes('--latin-ok') || ![...tgt.values()].some((v) => /[^\u0000-\u024F\s\d\p{P}\p{S}\p{Cf}]/u.test(bare(v)));
const show = (v) => JSON.stringify(v.length > 60 ? `${v.slice(0, 57)}...` : v);

const missing = [...src.keys()].filter((k) => !tgt.has(k));
const unknown = [...tgt.keys()].filter((k) => !src.has(k));
const empty = [...tgt].filter(([, v]) => !v.trim()).map(([k]) => k);
const same = [...tgt].filter(([k, v]) => src.get(k) === v && /\p{L}{2,}/u.test(v) && !keep.has(v.trim().toLowerCase()));
const latin = latinTarget ? [] : [...tgt].filter(([, v]) => (bare(v).match(/[A-Za-z]{3,}/g) ?? []).some((w) => !keep.has(w.toLowerCase())));
// Latin or digit runs outside an isolate, in values that hold right-to-left letters
const loose = [];
if (rtl) {
	for (const [k, v] of tgt) {
		if (!RTL_LETTER.test(v)) continue;
		const outside = bare(v).replace(/[\u2066-\u2068][^\u2069]*\u2069/g, (m) => ' '.repeat(m.length));
		const runs = (outside.match(/[A-Za-z0-9][A-Za-z0-9 .,:%+\-/()]*[A-Za-z0-9%)]|[A-Za-z]/g) ?? []).filter((r) => /[A-Za-z]/.test(r) || /\d[^\s\d]|[^\s\d]\d/.test(r.trim()));
		const bad = runs.filter((r) => !keep.has(r.trim().toLowerCase()));
		if (bad.length) loose.push([k, bad.map((r) => r.trim()).join(' | ')]);
	}
}

console.log(`keys: source ${src.size}, target ${tgt.size}${rtl ? ' (right-to-left)' : ''}`);
const list = (title, items, fmt) => {
	console.log(`${title}: ${items.length}`);
	for (const it of items.slice(0, 40)) console.log(`  ${fmt(it)}`);
	if (items.length > 40) console.log(`  ... ${items.length - 40} more`);
};
list('MISSING (in source, not in target)', missing, (k) => k);
list('UNKNOWN (in target, not in source)', unknown, (k) => k);
list('EMPTY', empty, (k) => k);
list('SAME AS SOURCE (maybe untranslated)', same, ([k, v]) => `${k}: ${show(v)}`);
if (!latinTarget) list('LATIN WORDS IN TARGET', latin, ([k, v]) => `${k}: ${show(v)}`);
if (rtl) list('UNISOLATED LATIN/DIGIT RUNS (wrap in U+2066 … U+2069)', loose, ([k, r]) => `${k}: ${r}`);
const bad = missing.length + unknown.length + empty.length;
console.log(bad ? `\nFAIL: ${missing.length} missing, ${unknown.length} unknown, ${empty.length} empty` : '\nPASS: 0 missing, 0 unknown, 0 empty');
process.exit(bad ? 1 : 0);
