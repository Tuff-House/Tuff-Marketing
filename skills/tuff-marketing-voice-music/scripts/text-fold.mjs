// Comparison-only text normalisation for the narration checks (used by check-take.mjs).
//
// SCORING ONLY. Nothing here ever reaches the screen, the subtitles, the strings table or a take's text: it
// normalises the two COPIES that word error rate (WER) compares, so the score counts words, not spelling
// conventions. The `say` text and the transcript are stored and printed exactly as written.
//
// NFKD plus dropping marks makes the compare accent-blind for most languages: e-acute = e, Cyrillic yo = ye,
// Arabic tashkeel and hamza seats disappear. Languages whose spelling conventions need more get a branch:
//   ar  tatweel, alef wasla, alef maqsura, ta marbuta, Arabic-Indic digits
//   uz  the 2026 Latin alphabet, the legacy Latin spelling, Cyrillic Uzbek and digits folded into one form
// en and ru need no branch: NFKD and mark-dropping already cover them.
//
// Tests: `node --test scripts/` in this skill's folder (no network, no API key).

// ---------------------------------------------------------------------------------------------- Uzbek
// Uzbek is written three ways and a transcriber may answer in any of them, so all three fold to ONE
// comparison form: the legacy Latin spelling, lower-cased, with every apostrophe mark written as ASCII '.
// This mirrors the `foldLegacy` helper an Uzbek product keeps for its own fuzzy matching: fold for
// comparison, never store or show the result.
const UZ_APOSTROPHES = "ʻʼ‘’ʹ′´`'";
// The 2026 alphabet (Oʻ→Ö, Gʻ→Ğ, Sh→Ş, Ch→Ç, tutuq belgisi ʼ) back to the legacy letters. Romanian ș and a
// Turkish-layout ı are included: they are typed for ş and i on keyboards that lack the Uzbek letters.
const UZ_NEW_LETTERS = {ö: "o'", ğ: "g'", ş: 'sh', ç: 'ch', 'ș': 'sh', 'ı': 'i'};
// Uzbek Cyrillic → the same legacy Latin spelling. е is handled separately (ye or e by position).
const UZ_CYRILLIC = {
	а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm',
	н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 's', ч: 'ch', ш: 'sh', щ: 'sh',
	ъ: "'", ь: '', э: 'e', ю: 'yu', я: 'ya', ў: "o'", қ: 'q', ғ: "g'", ҳ: 'h',
};
const UZ_UNITS = ['nol', 'bir', 'ikki', 'uch', "to'rt", 'besh', 'olti', 'yetti', 'sakkiz', "to'qqiz"];
const UZ_TENS = ['', "o'n", 'yigirma', "o'ttiz", 'qirq', 'ellik', 'oltmish', 'yetmish', 'sakson', "to'qson"];
const UZ_SCALES = [[1_000_000_000, 'milliard'], [1_000_000, 'million'], [1000, 'ming']];

/** An integer 0–999,999,999,999 as Uzbek words in the legacy spelling ("yetti ming besh yuz"). */
export function uzNumberWords(value) {
	if (value === 0) return UZ_UNITS[0];
	const out = [];
	let rest = value;
	for (const [size, name] of UZ_SCALES) {
		if (rest >= size) {
			out.push(uzNumberWords(Math.floor(rest / size)), name);
			rest %= size;
		}
	}
	if (rest >= 100) {
		out.push(UZ_UNITS[Math.floor(rest / 100)], 'yuz');
		rest %= 100;
	}
	if (rest >= 20 || rest === 10) out.push(UZ_TENS[Math.floor(rest / 10)]);
	else if (rest > 10) out.push(UZ_TENS[1], UZ_UNITS[rest - 10]);
	if (rest % 10 && rest > 20) out.push(UZ_UNITS[rest % 10]);
	else if (rest < 10 && rest > 0) out.push(UZ_UNITS[rest]);
	return out.join(' ');
}

// Every Uzbek word that can be part of a number, in the legacy spelling the fold produces. Digits expand into
// these same words, so an expanded "21000" is read exactly like the spoken "yigirma bir ming".
const UZ_NUMBER_WORDS = new Set([...UZ_UNITS, ...UZ_TENS.slice(1), 'yuz', 'ming', 'million', 'milliard']);

/**
 * Drop a "bir" that OPENS a number phrase right before yuz or ming: "bir yuz" = "yuz", "bir ming" = "ming".
 * Inside a compound the same word is a units digit and has to stay — "yigirma bir ming" is 21,000, and folding
 * it to "yigirma ming" would score 20,000 as a perfect read. So it goes only at the start of the text or after
 * a word that is not itself a number word, and only where the next word is exactly "yuz" or "ming": "yuzaki",
 * "minglab" and "yuzta" are not numbers.
 */
function uzOptionalBir(t) {
	const words = [...t.matchAll(/[\p{L}\p{N}']+/gu)];
	let [out, cut] = ['', 0];
	for (let k = 0; k < words.length; k++) {
		const next = words[k + 1];
		if (words[k][0] !== 'bir' || !next || (next[0] !== 'yuz' && next[0] !== 'ming')) continue;
		// only a plain gap between the two words: a comma or a bracket means they are not one phrase
		if (!/^\s+$/.test(t.slice(words[k].index + words[k][0].length, next.index))) continue;
		const prev = words[k - 1]?.[0];
		if (prev !== undefined && UZ_NUMBER_WORDS.has(prev)) continue; // a compound's units digit: keep it
		out += t.slice(cut, words[k].index);
		cut = next.index;
	}
	return out + t.slice(cut);
}

// A decimal or grouping separator inside a number, as a marker WORD: the tokenisation below strips
// punctuation ([^\p{L}\p{N}\s']), so a bare '.' or ',' would not survive to tell the two forms apart.
const UZ_SEPARATORS = {'.': 'nuqta', ',': 'vergul'};

// A whole written number: an optional run of digits, then any number of separator-plus-digits groups, else a
// bare digit run. The leading `\d*` is EMPTY for a decimal written without its leading zero (".05", ",5"), and
// that is the point: matching the number form before the bare `\d+` fallback is what stops ".05", ".5" and "5"
// from all expanding to "besh". A separator that follows a digit is always consumed by the group that starts at
// that digit, because the scan runs left to right — so "0.05" is one match, never "0" plus ".05".
const UZ_NUMBER_FORM = /\d*(?:[.,]\d+)+|\d+/gu;

// A minus sign ('-' or U+2212) that belongs to the number: the punctuation strip drops the sign, so "-0,05"
// and "0,05" would otherwise compare equal. It counts as a sign only directly before a digit or a
// leading-separator decimal AND with no letter or digit in front of it, so a range ("5-7"), a hyphenated name
// ("COVID-19") and a spaced dash ("2020 - 2021") all read exactly as they did before.
const UZ_SIGN = /(?<![\p{L}\d])[-−](?=[.,]?\d)/gu;

/**
 * Digit runs → Uzbek number words, but only where the run is a STANDALONE whole number, and a minus sign →
 * the word "minus".
 * A run inside a formatted number — a '.' or ',' next to digits, as in "0,05", "1,5", "1.000" or a fraction
 * written without its leading zero (".05") — keeps its digits, leading zeros and all, with the separators
 * written out as marker words. Expanding each run on its own would drop a fraction's leading zeros: "0,05" and
 * "0,5" would both read "nol besh" and a wrong amount would score as a perfect read. Digits plus the separator
 * are injective — two different written amounts can never produce the same tokens, and a cluster's digits never
 * collide with an expanded integer ("1.000" is `1 nuqta 000`, the bare "1000" is "ming"). The cost is that a
 * formatted number no longer matches its spoken words, which is the safe direction: a false mismatch only sends
 * a number to the ear, where the digit flag (`numbersFlag`) sends every number anyway.
 * Sentence punctuation is unaffected, because a separator only joins the number when a digit follows it with no
 * space: "besh. 5" and "5. 5" both read "besh besh". A '.' straight after a word ("yil.5") is read as a decimal
 * separator rather than a full stop, which is a false mismatch against "yil. 5"; the alternative — ignoring a
 * separator that follows a letter — would put "narx.05" and "narx.5" back on the same tokens, and a false
 * equality between two amounts is the one outcome this fold must not produce.
 */
function uzDigits(t) {
	return t.replace(UZ_SIGN, 'minus ').replace(UZ_NUMBER_FORM, (m) => (/[.,]/.test(m)
		? m.replace(/[.,]/gu, (c) => ` ${UZ_SEPARATORS[c]} `)
		: (m.length > 12 ? m : uzNumberWords(Number(m)))));
}

/**
 * Uzbek text (2026 Latin, legacy Latin or Cyrillic) → one lower-cased legacy-Latin comparison form.
 * Whole numbers written in digits become words, because the transcriber writes "7500" where the script has
 * words and the other way round; a decimal or grouped number keeps its digits (see `uzDigits`). Never show or
 * store the result.
 */
export function uzFold(text) {
	let t = text.normalize('NFC')
		// An acronym's Uzbek suffix: the transcriber writes "AI dan" where the script has "AI’dan". Two or more
		// CAPITALS of any alphabet before the mark, so the 2026 "MÇJ’dan", the legacy "MCHJ’dan" and the
		// Cyrillic "МЧЖ’дан" all split the same way; a legacy "O'n" or "G'oya" is untouched (one capital).
		.replace(new RegExp(`(\\p{Lu}{2,})[${UZ_APOSTROPHES}](?=\\p{Ll})`, 'gu'), '$1 ')
		.replace(/İ/gu, 'i') // Turkish İ, before lower-casing: toLowerCase would give i + U+0307
		.toLowerCase();
	// Cyrillic е: "ye" at the start of a word and after a vowel, "e" after a consonant.
	t = t.replace(/е/gu, (_m, at) => (/[аеёиоуўэюяы]/u.test(t[at - 1] ?? '') || !/\p{L}/u.test(t[at - 1] ?? '') ? 'ye' : 'e'))
		.replace(/[Ѐ-ӿ]/gu, (c) => UZ_CYRILLIC[c] ?? c)
		.replace(/[öğşçșı]/gu, (c) => UZ_NEW_LETTERS[c])
		.replace(new RegExp(`[${UZ_APOSTROPHES}]`, 'gu'), "'");
	// Digits before the "bir" rule, so both sides are judged on one stream of number words.
	return uzOptionalBir(uzDigits(t));
}

// ---------------------------------------------------------------------------------------- Tokens and WER
/** A text as comparison tokens. `code` is the take's language; an unknown code gets the default treatment. */
export function tokens(s, code = 'en') {
	let t = code === 'uz' ? uzFold(s) : s;
	t = t.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[‘’]/g, "'");
	if (code === 'ar') {
		// tatweel; alef wasla, alef maqsura and ta marbuta as the transcriber tends to write them; Arabic-Indic digits
		t = t.replace(/ـ/g, '').replace(/ٱ/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
			.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
	}
	return t.replace(/[-‐-―]/g, ' ').replace(/[^\p{L}\p{N}\s']/gu, ' ').replace(/(^|\s)'|'(\s|$)/g, ' ')
		.split(/\s+/).filter(Boolean);
}

/** Word-level Levenshtein with a backtrace: total errors, and how many words the transcript added. */
export function align(refText, hypText, code) {
	const a = tokens(refText, code);
	const b = tokens(hypText, code);
	const d = Array.from({length: a.length + 1}, (_, i) => Array.from({length: b.length + 1}, (_, j) => (i ? (j ? 0 : i) : j)));
	for (let i = 1; i <= a.length; i++)
		for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
	let [i, j, insertions] = [a.length, b.length, 0];
	while (i > 0 || j > 0) {
		if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) [i, j] = [i - 1, j - 1];
		else if (j > 0 && d[i][j] === d[i][j - 1] + 1) [j, insertions] = [j - 1, insertions + 1];
		else i -= 1;
	}
	return {wer: a.length ? d[a.length][b.length] / a.length : 0, insertions};
}
