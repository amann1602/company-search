// Turns whatever a person types, and every registered name, into the same plain form.

const LEGAL_FORMS = {
  pvt: 'private', pvte: 'private', pte: 'private', privte: 'private', p: 'private',
  ltd: 'limited', ltda: 'limited', lmt: 'limited', limted: 'limited',
};

// Words people add that are never part of a registered name in this list.
const NOISE = new Set(['the', 'and', 'of', 'm', 's', 'ms', 'messrs', 'co', 'company', 'llp']);

// Words nearly every name carries. They help ranking but never decide a match.
export const WEAK_WORDS = new Set(['private', 'limited', 'india']);

export function toWords(text) {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’.]/g, '')          // "Pvt." and "P.V.T." become "pvt"
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map((word) => LEGAL_FORMS[word] ?? word);
}

export function queryWords(text) {
  const words = toWords(text);
  const useful = words.filter((word) => !NOISE.has(word));
  return useful.length ? useful : words;
}

// Company numbers: ignore spaces and dashes, and treat O/0 and I/L/1 as the same character.
export function numberKey(text) {
  return text.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
}

// A rough "sounds like" form for Indian names in English spelling:
// Vasundhara / Wasundra, Yashodeep / Yashodip, Zephyrus / Zefirus.
export function soundKey(word) {
  return word
    .replace(/ph/g, 'f')
    .replace(/ck/g, 'k')
    .replace(/q(u)?/g, 'kv')
    .replace(/w/g, 'v')
    .replace(/([kgtdbjs])h/g, '$1')
    .replace(/ee|ea|ie|y/g, 'i')
    .replace(/oo|ou/g, 'u')
    .replace(/(.)\1+/g, '$1');
}

// Edit distance where swapping two neighbouring letters counts as one mistake.
export function editDistance(a, b, max = Infinity) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let beforeLast = [];
  let last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const change = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + change);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        row[j] = Math.min(row[j], beforeLast[j - 2] + 1);
      }
    }
    if (Math.min(...row) > max && Math.min(...last) > max) return max + 1; // already too different
    beforeLast = last;
    last = row;
  }
  return last[b.length];
}
