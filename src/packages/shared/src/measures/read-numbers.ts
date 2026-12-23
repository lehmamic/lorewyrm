import { Locale } from '../i18n/locale';

const numberWords: Record<string, number> = {
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  zwei: 2,
  drei: 3,
  vier: 4,
  fünf: 5,
  sechs: 6,
  sieben: 7,
  acht: 8,
  neun: 9,
  zehn: 10,
  elf: 11,
  zwölf: 12,
  fünfzehn: 15,
  zwanzig: 20,
  dreißig: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  vierzig: 40,
  fünfzig: 50,
  sechzig: 60,
  siebzig: 70,
  achtzig: 80,
  neunzig: 90,
  anderthalb: 1.5,
  eineinhalb: 1.5,
  zweieinhalb: 2.5,
};

const vulgarFractions: Record<string, string> = {
  '½': '1/2',
  '¼': '1/4',
  '¾': '3/4',
  '⅓': '1/3',
  '⅔': '2/3',
  '⅛': '1/8',
};

const joinWord = String.raw`[\s\-‑](?:and|und)[\s\-‑]`;
const vulgarPattern = `[${Object.keys(vulgarFractions).join('')}]`;
const plainFraction = String.raw`(?:1/[2348]|2/3|3/4)(?![\d/])`;
const spokenHalf = String.raw`(?:an?[\s\-‑]half|ein(?:en|em|er|es|e)?\s+halbe?[nmrs]?)`;
const mixedEnd = `${joinWord}(?:${plainFraction}|${vulgarPattern}|${spokenHalf})`;
const fractionPattern =
  String.raw`\d+${mixedEnd}|(?:\d+[ \u00a0])?${plainFraction}|` + String.raw`(?:\d+[ \u00a0]?)?${vulgarPattern}`;
const digitPattern = String.raw`(?:\d{1,3}(?:[.,]\d{3})+(?!\d)|\d+)(?:[.,]\d+)?`;
const halfPattern = String.raw`half an?|half|ein(?:en|em|er|es|e)?\s+halbe[nmrs]?|halbe[nmrs]?`;
const onePattern = 'an?|one|ein(?:en|em|er|es|e)?';
const hundredPattern = String.raw`a\shundred(?![\-‑])|one\shundred|(?<=\ba\s)hundred(?=[\-‑])|ein\s?hundert|hundert`;

export const digitsPattern = `(?:${fractionPattern}|${digitPattern})`;

const tens = 'twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety';
const compoundPattern = String.raw`(?:${tens})[\-‑](?:one|two|three|four|five|six|seven|eight|nine)`;
const singleWords = Object.keys(numberWords).sort((left, right) => right.length - left.length);
const wholeWords = [compoundPattern, ...singleWords, 'one', 'ein'];

const allWords = [
  `(?:${wholeWords.join('|')})${mixedEnd}`,
  hundredPattern,
  halfPattern,
  compoundPattern,
  onePattern,
  ...singleWords,
];
const eitherCase = (pattern: string) =>
  pattern.replace(
    /(^|\||\(\?:)(\p{Ll})/gu,
    (_, start: string, letter: string) => `${start}[${letter.toUpperCase()}${letter}]`,
  );

export const wordsPattern = `(?:${eitherCase(allWords.join('|'))})`;

const isOne = new RegExp(`^(?:${onePattern})$`);

function readDigits(text: string): number {
  if (/^\d{1,3}(?:[.,]\d{3})+$/.test(text) && !text.startsWith('0')) {
    return Number(text.replace(/[.,]/g, ''));
  }
  const decimal = Math.max(text.lastIndexOf('.'), text.lastIndexOf(','));
  return decimal < 0
    ? Number(text)
    : Number(`${text.slice(0, decimal).replace(/[.,]/g, '')}.${text.slice(decimal + 1)}`);
}

export function readNumber(text: string): number {
  const written = text.toLowerCase();
  const parts = written.split(new RegExp(joinWord));
  if (parts.length > 1) {
    return parts.reduce((total, part) => total + readNumber(part), 0);
  }
  if (numberWords[written] !== undefined) {
    return numberWords[written];
  }
  if (/hal[bf]/.test(written)) {
    return 0.5;
  }
  if (/hund(?:red|ert)/.test(written)) {
    return 100;
  }
  if (isOne.test(written)) {
    return 1;
  }
  const [ten, one] = written.split(/[-‑]/);
  if (one) {
    return readNumber(ten!) + readNumber(one);
  }
  const spelled = written.replace(new RegExp(vulgarPattern), (sign) => ` ${vulgarFractions[sign]}`).trim();
  return spelled.split(/\s/).reduce((total, part) => {
    const [numerator, denominator] = part.split('/');
    return total + (denominator ? Number(numerator) / Number(denominator) : readDigits(part));
  }, 0);
}

export function isMixedNumber(text: string): boolean {
  return new RegExp(joinWord, 'i').test(text);
}

export function writeNumber(value: number, language: Locale): string {
  const [whole, decimals] = String(value).split('.');
  const [group, point] = language === Locale.German ? ['.', ','] : [',', '.'];
  return `${whole!.replace(/\B(?=(?:\d{3})+$)/g, group)}${decimals ? `${point}${decimals}` : ''}`;
}
