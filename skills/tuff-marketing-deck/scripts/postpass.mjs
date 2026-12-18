#!/usr/bin/env node
// Language post-pass and check for a pptxgenjs deck. Run it last: after writeFile() and after any theme step.
//   node postpass.mjs deck.pptx <lang-tag> [--font Arial] [--check-only]     e.g.  node postpass.mjs deck-ar.pptx ar-SA
// Fixes:
//  1. Theme fonts: the stock theme leaves the complex-script font empty and maps Arabic headings to Times New Roman,
//     so PowerPoint draws Arabic titles in a serif face while Keynote looks fine. Sets cs and Arab/Hebr to --font.
//  2. Proofing language: pptxgenjs tags runs lang="en-US"; retags them (altLang is left alone).
//  3. RTL paragraphs (ar, he, fa, ur, ps, yi, ckb): pptxgenjs drops rtlMode on run arrays, on layout text objects and
//     on speaker notes. Every paragraph holding RTL letters gets rtl="1" (notes also algn="r"), and its first text run
//     starts with U+200F, because Keynote ignores rtl="1" and takes direction from the first strong character.
//  4. Removes ZIP folder entries (JSZip re-adds them; cloud services fail to open such files).
// Then checks: any RTL paragraph without rtl="1", or builder leaks ("[object Object]", "undefined", "NaN") in text,
// fail with exit 1. --check-only runs the checks without writing.
// Needs jszip resolvable from the working folder (npm i jszip). Rewrites the file in place.
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createRequire} from 'node:module';

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const [file, lang] = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--font');
if (!file || !/^[a-z]{2,3}-[A-Z]{2}$/.test(lang ?? '')) {
	console.error('usage: node postpass.mjs deck.pptx <lang-tag like ar-SA> [--font Arial] [--check-only]');
	process.exit(2);
}
const font = opt('--font', 'Arial');
const checkOnly = flag('--check-only');
const RTL = ['ar', 'he', 'fa', 'ur', 'ps', 'yi', 'ckb'].includes(lang.split('-')[0]);
const RTL_CHARS = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const RLM = '\u200F';
const texts = (p) => [...p.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1]).join('');

function fixParagraphs(x, isNotes) {
	let n = 0;
	const out = x.replace(/<a:p>([\s\S]*?)<\/a:p>/g, (whole, inner) => {
		if (!RTL_CHARS.test(texts(inner))) return whole;
		let body = inner;
		if (/^<a:pPr\b/.test(body)) {
			body = body.replace(/^<a:pPr\b([^>]*?)(\/?)>/, (m, attrs, slash) => {
				let a = /\srtl="/.test(attrs) ? attrs.replace(/\srtl="[^"]*"/, ' rtl="1"') : `${attrs} rtl="1"`;
				if (isNotes && !/\salgn="/.test(a)) a += ' algn="r"';
				return `<a:pPr${a}${slash}>`;
			});
		} else {
			body = `<a:pPr rtl="1"${isNotes ? ' algn="r"' : ''}/>` + body;
		}
		body = body.replace(/<a:t>(?!\u200F)/, `<a:t>${RLM}`);
		if (body !== inner) n++;
		return `<a:p>${body}</a:p>`;
	});
	return [out, n];
}

function check(name, x, problems) {
	for (const m of x.matchAll(/<a:p>([\s\S]*?)<\/a:p>/g)) {
		const t = texts(m[1]);
		if (/\[object Object\]|(^|\s)(undefined|NaN)(\s|$)/.test(t)) problems.push(`${name}: builder leak in "${t.slice(0, 60)}"`);
		if (RTL && RTL_CHARS.test(t) && !/<a:pPr\b[^>]*\srtl="1"/.test(m[1])) problems.push(`${name}: RTL paragraph without rtl="1": "${t.slice(0, 60)}"`);
	}
}

const JSZip = createRequire(join(process.cwd(), 'noop.js'))('jszip');
const zip = await JSZip.loadAsync(readFileSync(file));
const tally = {theme: 0, tagged: 0, rtl: 0};
const problems = [];
for (const name of Object.keys(zip.files)) {
	const isTheme = /^ppt\/theme\/theme\d+\.xml$/.test(name);
	const isText = /^ppt\/(slides|notesSlides|slideLayouts|slideMasters)\/[^/]+\.xml$/.test(name);
	if (!isTheme && !isText) continue;
	let x = await zip.file(name).async('string');
	const before = x;
	if (!checkOnly && isTheme) {
		x = x.replace(/<a:cs typeface="[^"]*"\/>/g, `<a:cs typeface="${font}"/>`)
			.replace(/<a:font script="(Arab|Hebr)" typeface="[^"]*"\/>/g, `<a:font script="$1" typeface="${font}"/>`);
		tally.theme += x !== before;
	}
	if (!checkOnly && isText) {
		const t0 = x;
		x = x.replace(/ lang="en-US"/g, ` lang="${lang}"`);
		tally.tagged += x !== t0;
		if (RTL) {
			let n;
			[x, n] = fixParagraphs(x, name.startsWith('ppt/notesSlides/'));
			tally.rtl += n;
		}
	}
	if (isText) check(name, x, problems);
	if (x !== before) zip.file(name, x);
}
if (!checkOnly) {
	for (const name of Object.keys(zip.files)) if (zip.files[name].dir) delete zip.files[name];
	writeFileSync(file, await zip.generateAsync({type: 'nodebuffer', compression: 'DEFLATE'}));
	console.log(`${file}: ${tally.theme} theme part(s) -> ${font}, ${tally.tagged} part(s) tagged ${lang}` + (RTL ? `, ${tally.rtl} RTL paragraph(s) fixed` : ''));
}
for (const p of problems) console.error('FAIL', p);
console.log(problems.length ? `${problems.length} problem(s)` : 'check OK');
process.exit(problems.length ? 1 : 0);
