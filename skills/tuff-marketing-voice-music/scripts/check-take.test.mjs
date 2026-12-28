// Offline tests for the take-check normalisation (no network, no API key, no ffmpeg).
//
//   cd <this skill's folder> && node --test scripts/
//
// Every example is fictional: the Brewline café point-of-sale app, and neutral Uzbek phrases. The Uzbek cases
// are the spelling conventions a transcriber really answered in; the en/ru/ar cases pin the behaviour those
// languages had before the Uzbek branch existed, so a change there fails here.
import {spawnSync} from 'node:child_process';
import {mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import assert from 'node:assert/strict';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {align, tokens, uzFold, uzNumberWords} from './text-fold.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const wer = (ref, hyp, code) => align(ref, hyp, code).wer;

// ------------------------------------------------------------------- Uzbek: one comparison form, three spellings
test('uz: the 2026 letters fold to the legacy spelling the transcriber writes', () => {
	// ö = oʻ, ğ = gʻ, ş = sh, ç = ch
	assert.equal(wer('Tölovni telefon orqali qiling.', "To'lovni telefon orqali qiling.", 'uz'), 0);
	assert.equal(wer('Yangi çoy va issiq nonuşta.', 'Yangi choy va issiq nonushta.', 'uz'), 0);
	assert.equal(wer('Boğdagi kafe ertalab oçiladi.', "Bog'dagi kafe ertalab ochiladi.", 'uz'), 0);
	assert.equal(wer('Şirin qahva.', 'Shirin qahva.', 'uz'), 0); // capital digraph
});

test('uz: every apostrophe mark is one mark, including the tutuq belgisi', () => {
	// U+02BB, U+2018, U+2019, U+02BC, a backtick and ASCII ' all read as the same mark
	assert.equal(wer('Oʻn besh daqiqa', "O'n besh daqiqa", 'uz'), 0);
	assert.equal(wer('O‘n besh daqiqa', 'O’n besh daqiqa', 'uz'), 0);
	assert.equal(wer('Buyurtma e’lon qilindi.', "Buyurtma e'lon qilindi.", 'uz'), 0);
	assert.equal(wer('Buyurtma eʼlon qilindi.', 'Buyurtma e`lon qilindi.', 'uz'), 0);
});

test('uz: a Cyrillic Uzbek transcript scores against a Latin script line', () => {
	assert.equal(wer('Har kuni yangi non.', 'Ҳар куни янги нон.', 'uz'), 0);
	assert.equal(wer("Qahva so'raysizmi?", 'Қаҳва сўрайсизми?', 'uz'), 0);
	// Cyrillic е is "ye" opening a word and after a vowel, "e" after a consonant
	assert.equal(wer('Yetti kishi keldi.', 'Етти киши келди.', 'uz'), 0);
});

test('uz: digits and their words are the same, in either direction', () => {
	assert.equal(wer('Buyurtma yetti ming besh yuz.', 'Buyurtma 7500.', 'uz'), 0); // words in the line, digits heard
	assert.equal(wer('Ön olti stol band.', '16 stol band.', 'uz'), 0); // digits in the line, words heard
	assert.equal(wer('Yigirma besh daqiqa.', '25 daqiqa.', 'uz'), 0);
	assert.equal(uzNumberWords(7500), 'yetti ming besh yuz');
	assert.equal(uzNumberWords(16), "o'n olti");
	assert.equal(uzNumberWords(2026), 'ikki ming yigirma olti');
	assert.equal(uzNumberWords(0), 'nol');
	assert.equal(uzNumberWords(905), "to'qqiz yuz besh");
	// A "bir" that OPENS a number phrase is optional in Uzbek, so the fold drops it on both sides
	assert.equal(uzNumberWords(100), 'bir yuz');
	assert.equal(uzFold('100 ta stol'), 'yuz ta stol');
	assert.equal(wer('Bir yuz besh', '105', 'uz'), 0);
	assert.equal(wer('Bir ming', 'Ming', 'uz'), 0);
	assert.equal(wer('Bir yuz', 'Yuz', 'uz'), 0);
	assert.equal(wer("1000 so'm", "Ming so'm", 'uz'), 0);
	assert.equal(uzFold('1000'), 'ming');
});

test('uz: a compound number keeps its "bir", so a wrong amount still scores', () => {
	// "yigirma bir ming" is 21,000: fold the digit away and 20,000 would score as a perfect read
	assert.equal(uzNumberWords(21000), 'yigirma bir ming');
	assert.equal(uzFold('21000'), 'yigirma bir ming');
	assert.ok(wer('Yigirma bir ming', 'Yigirma ming', 'uz') > 0);
	assert.ok(wer("21000 so'm", "20000 so'm", 'uz') > 0);
	assert.ok(wer('Uch yuz bir ming', 'Uch yuz ming', 'uz') > 0);
	assert.ok(wer('301000', '300000', 'uz') > 0);
	// and the digits still read as the spoken compound, in either direction
	assert.equal(wer('Ikki yuz bir ming', '201000', 'uz'), 0);
	assert.equal(wer('Yigirma bir ming', '21000', 'uz'), 0);
	// a word that merely begins with yuz or ming is not a number
	assert.equal(uzFold('bir yuzaki gap'), 'bir yuzaki gap');
	assert.equal(uzFold('bir minglab stol'), 'bir minglab stol');
});

test('uz: a decimal or grouped number keeps its digits, so two amounts never fold equal', () => {
	// Expanding each digit run on its own drops a fraction's leading zeros: 0,05 and 0,5 both read "nol besh"
	assert.ok(wer('0,05', '0,5', 'uz') > 0); // the decimal comma Uzbek writes
	assert.ok(wer('0.05', '0.5', 'uz') > 0);
	assert.ok(wer('1.01', '1.1', 'uz') > 0);
	assert.ok(wer("Narxi 1,05 million so'm.", "Narxi 1,5 million so'm.", 'uz') > 0);
	// a grouping separator is not the same written amount as the bare integer either
	assert.ok(wer('1.000', '1000', 'uz') > 0);
	assert.ok(wer('1.000.000', '1000000', 'uz') > 0);
	// the digits and the separator survive the punctuation strip, which is what keeps the two forms apart
	assert.deepEqual(tokens('0,05', 'uz'), ['0', 'vergul', '05']);
	assert.deepEqual(tokens('0,5', 'uz'), ['0', 'vergul', '5']);
	assert.deepEqual(tokens('1.000', 'uz'), ['1', 'nuqta', '000']);
	// the same written number on both sides still scores 0, in any of the three alphabets
	assert.equal(wer("Narxi 1,5 million so'm.", "Narxi 1,5 million so'm.", 'uz'), 0);
	assert.equal(wer("Narxi 1,5 million so'm.", 'Нархи 1,5 миллион сўм.', 'uz'), 0);
	// and a standalone whole number beside a formatted one is still expanded into its words
	assert.equal(uzFold('7500 va 0,05'), 'yetti ming besh yuz va 0 vergul 05');
	assert.equal(wer('7500 va 0,05', 'Yetti ming besh yuz va 0,05', 'uz'), 0);
});

test('uz: a decimal written without its leading zero is still not the bare integer', () => {
	// ".05", ".5" and "5" are three different amounts: a fallback digit run would expand all three to "besh"
	assert.ok(wer('.05', '.5', 'uz') > 0);
	assert.ok(wer('.05', '5', 'uz') > 0);
	assert.ok(wer('.5', '5', 'uz') > 0);
	assert.ok(wer(',05', ',5', 'uz') > 0); // the decimal comma Uzbek writes
	assert.ok(wer("Narxi ,05 so'm.", "Narxi ,5 so'm.", 'uz') > 0);
	assert.deepEqual(tokens('.05', 'uz'), ['nuqta', '05']);
	assert.deepEqual(tokens('.5', 'uz'), ['nuqta', '5']);
	assert.deepEqual(tokens(',05', 'uz'), ['vergul', '05']);
	// the same written amount on both sides still scores 0
	assert.equal(wer('Narxi .05', 'Narxi .05', 'uz'), 0);
	// sentence punctuation is not a decimal separator: a digit has to follow it with no space
	assert.equal(uzFold('Besh. 5'), 'besh. besh');
	assert.equal(wer('Besh. 5', '5. besh', 'uz'), 0);
	assert.equal(uzFold('Shu yil, 5 ta stol.'), 'shu yil, besh ta stol.');
});

test('uz: a minus sign is kept as a word, so a negative amount is not the positive one', () => {
	assert.ok(wer('-0.05', '0.05', 'uz') > 0);
	assert.ok(wer('-5', '5', 'uz') > 0);
	assert.ok(wer('−5', '5', 'uz') > 0); // U+2212, which the punctuation strip would also drop
	assert.equal(uzFold('-5'), 'minus besh');
	assert.equal(uzFold('-0,05'), 'minus 0 vergul 05');
	assert.equal(wer('-5', 'Minus besh', 'uz'), 0); // and it reads as the spoken word
	// a hyphen that is not a sign is left where it was: a range, a hyphenated name, a spaced dash
	assert.equal(uzFold('5-7 stol'), 'besh-yetti stol');
	assert.equal(uzFold('COVID-19'), "covid-o'n to'qqiz");
	assert.equal(uzFold('2020 - 2021'), 'ikki ming yigirma - ikki ming yigirma bir');
	assert.deepEqual(tokens('5-7 stol', 'uz'), ['besh', 'yetti', 'stol']); // the hyphen splits, as before
});

test('uz: an acronym keeps its Uzbek suffix when the transcriber writes it apart', () => {
	assert.equal(wer('AI’dan foydalaning.', 'AI dan foydalaning.', 'uz'), 0);
	// The same acronym in all three spellings splits the same way, so the suffix never costs an error
	assert.equal(wer('MÇJ’dan', 'MCHJ’dan', 'uz'), 0);
	assert.equal(wer('MÇJ’dan', 'МЧЖ’дан', 'uz'), 0);
	assert.equal(wer('MÇJ’dan', 'MCHJ dan', 'uz'), 0);
	assert.equal(uzFold('MÇJ’dan'), 'mchj dan');
	assert.equal(uzFold('MCHJ’dan'), 'mchj dan');
	assert.equal(uzFold('МЧЖ’дан'), 'mchj dan');
	// Two capitals are needed, so a legacy word is never split: O'n stays one word
	assert.equal(uzFold("O'n"), "o'n");
	assert.equal(uzFold('Ön'), "o'n");
	assert.equal(uzFold("G'oya"), "g'oya");
	assert.equal(uzFold('Ğoya'), "g'oya");
	assert.equal(wer("G'oya", 'Ğoya', 'uz'), 0);
});

test('uz: real misreads still score', () => {
	assert.equal(wer('Qahva issiq.', 'Qahva sovuq.', 'uz'), 0.5); // a wrong word is still a wrong word
	assert.equal(wer('Tölov', 'Tolov', 'uz'), 1); // ö is not folded into a bare o: a vowel misread stays visible
	assert.ok(wer('Buyurtma tayyor.', 'Buyurtma tayyor emas.', 'uz') > 0); // an inserted word
});

test('uz: the fold is comparison-only and leaves no half-folded text', () => {
	assert.equal(uzFold('Tölovni'), "to'lovni");
	assert.equal(uzFold('Қаҳва'), 'qahva');
	assert.match(uzFold('Yangi çoy'), /^[a-z' ]+$/); // one script, one case, one apostrophe mark
});

// -------------------------------------------------------------------------- en, ru and ar are unaffected
test('en: unchanged, and digits are not expanded', () => {
	assert.deepEqual(tokens('Brewline opens at 7.', 'en'), ['brewline', 'opens', 'at', '7']);
	assert.deepEqual(tokens('twelve ninety-nine', 'en'), ['twelve', 'ninety', 'nine']);
	assert.deepEqual(tokens("the barista's café", 'en'), ['the', "barista's", 'cafe']);
	assert.ok(wer('Brewline opens at seven.', 'Brewline opens at 7.', 'en') > 0); // still flagged, as before
});

test('en: the Uzbek fold does not leak into another language', () => {
	assert.deepEqual(tokens('Tölovni çoy', 'en'), ['tolovni', 'coy']); // NFKD drops the marks, as it always did
	assert.deepEqual(tokens('Tölovni çoy', 'ru'), ['tolovni', 'coy']);
});

test('ru: unchanged', () => {
	assert.deepEqual(tokens('Всё ещё кофе', 'ru'), ['все', 'еще', 'кофе']); // ё = е after NFKD
	assert.equal(wer('Ещё один кофе', 'Еще один кофе', 'ru'), 0);
	assert.deepEqual(tokens('ИИ-сервисы', 'ru'), ['ии', 'сервисы']); // hyphen splits, as before
});

test('ar: unchanged', () => {
	assert.deepEqual(tokens('ٱلقهوة', 'ar'), ['القهوه']); // alef wasla, ta marbuta
	assert.deepEqual(tokens('قهــوة', 'ar'), ['قهوه']); // tatweel dropped
	assert.deepEqual(tokens('٧', 'ar'), ['7']); // Arabic-Indic digit
	assert.deepEqual(tokens('قهــوة', 'en'), ['قهــوة']); // only --lang ar folds these
});

test('an unknown language code gets the default treatment', () => {
	assert.deepEqual(tokens('Café Brewline', 'de'), ['cafe', 'brewline']);
});

// ---------------------------------------------------------------- check-take.mjs end to end, without a network
function writeWav(path, seconds) {
	const [rate, bytesPerSample] = [48000, 2];
	const data = Buffer.alloc(Math.round(seconds * rate) * bytesPerSample); // silence is enough: only the length is read
	const head = Buffer.alloc(44);
	head.write('RIFF', 0);
	head.writeUInt32LE(36 + data.length, 4);
	head.write('WAVEfmt ', 8);
	head.writeUInt32LE(16, 16);
	head.writeUInt16LE(1, 20); // PCM
	head.writeUInt16LE(1, 22); // mono
	head.writeUInt32LE(rate, 24);
	head.writeUInt32LE(rate * bytesPerSample, 28);
	head.writeUInt16LE(bytesPerSample, 32);
	head.writeUInt16LE(8 * bytesPerSample, 34);
	head.write('data', 36);
	head.writeUInt32LE(data.length, 40);
	writeFileSync(path, Buffer.concat([head, data]));
	return path;
}

test('check-take.mjs --lang uz --no-transcript: scores the fit and never rewrites the line', () => {
	const dir = mkdtempSync(join(tmpdir(), 'check-take-'));
	const wav = writeWav(join(dir, 'line-01.wav'), 3.0);
	const say = 'Tölovni telefon orqali qiling, çoy esa stolda.'; // 2026 alphabet, as the screen text has it
	const run = spawnSync(process.execPath, [join(HERE, 'check-take.mjs'), '--wav', wav, '--text', say,
		'--lang', 'uz', '--wps', '2.1', '--max-sec', '4.0', '--no-transcript'], {encoding: 'utf8'});
	assert.equal(run.status, 0, run.stderr);
	const report = JSON.parse(readFileSync(`${wav}.check.json`, 'utf8'));
	assert.equal(report.lang, 'uz');
	assert.equal(report.words, 7); // tokens of the folded copy, so a spelled-out number counts as its words
	assert.equal(report.durationSec, 3);
	assert.equal(report.fit, true);
	assert.deepEqual(report.failures, []);
	// The report holds no folded text: the fold exists only inside the comparison
	assert.ok(!JSON.stringify(report).includes("to'lovni"), 'the folded form must not be stored');
	assert.ok(!JSON.stringify(report).includes('choy'), 'the folded form must not be stored');
});

test('check-take.mjs: a take longer than its slot fails, in any language', () => {
	const dir = mkdtempSync(join(tmpdir(), 'check-take-'));
	const wav = writeWav(join(dir, 'line-02.wav'), 6.0);
	const run = spawnSync(process.execPath, [join(HERE, 'check-take.mjs'), '--wav', wav,
		'--text', '16 stol band.', '--lang', 'uz', '--wps', '2.1', '--max-sec', '4.0', '--no-transcript'],
	{encoding: 'utf8'});
	assert.equal(run.status, 1);
	const report = JSON.parse(readFileSync(`${wav}.check.json`, 'utf8'));
	assert.equal(report.pass, false);
	assert.ok(report.failures.some((f) => f.startsWith('long by 2.00 s')), JSON.stringify(report.failures));
	assert.equal(report.numbersFlag, true); // digits in the line: checked by ear, not scored
	assert.ok(report.listenFor.some((l) => l.startsWith('digits in the line')));
});
