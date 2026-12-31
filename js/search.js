// The search engine. No page code in here, so it can be tested on its own.
//
//   text -> words -> what each word could mean -> score every company -> filter -> group by name
//
import { queryWords, numberKey, soundKey, editDistance, WEAK_WORDS } from './normalise.js';

export const MAX_QUERY = 100;
const MAX_WORDS = 10;

const allowedMistakes = (word) => (word.length < 4 ? 0 : word.length < 6 ? 1 : 2);

export function createSearch(companies) {
  const nameVocab = new Set(companies.flatMap((c) => [...c.nameWords, ...c.oldNameWords]));
  const stateVocab = new Set(companies.flatMap((c) => c.stateWords));
  const stateCodes = new Set(companies.map((c) => c.stateCode));
  // The first word of a name is what makes it distinctive: "Bluepeak", not "Trading".
  const brands = new Set(companies.flatMap((c) => [c.nameWords[0], c.oldNameWords[0]]).filter(Boolean));
  const sounds = new Map([...nameVocab, ...stateVocab].map((word) => [word, soundKey(word)]));

  // What could this typed word mean? Returns { known word: closeness 0..1 } from one vocabulary.
  const remembered = new Map();
  function meanings(word, vocab) {
    const key = `${vocab === stateVocab ? 'state' : 'name'} ${word}`;
    if (remembered.size > 2000) remembered.clear();
    if (!remembered.has(key)) remembered.set(key, findMeanings(word, vocab));
    return remembered.get(key);
  }

  function findMeanings(word, vocab) {
    const direct = new Map();
    for (const known of vocab) {
      if (known === word) direct.set(known, 1);
      else if (known.startsWith(word)) direct.set(known, 0.92);
      else if (known.length >= 5 && word.startsWith(known)) direct.set(known, 0.85); // infrastructure -> infra
    }
    if (direct.size) return { found: direct, corrected: false };

    // Nothing starts that way, so assume a spelling mistake and keep only the nearest words.
    const max = allowedMistakes(word);
    const near = [];
    if (max) {
      const sound = soundKey(word);
      for (const known of vocab) {
        const whole = editDistance(word, known, max);
        const soFar = known.length > word.length && word.length >= 5
          ? editDistance(word, known.slice(0, word.length), max) + 0.25 : Infinity;
        const bySound = sound.length >= 4
          ? editDistance(sound, sounds.get(known), max) + 0.5 : Infinity;
        const distance = Math.min(whole, soFar, bySound);
        if (distance <= max) near.push([known, distance]);
      }
    }
    const best = Math.min(...near.map(([, distance]) => distance));
    const found = new Map(near.filter(([, d]) => d <= best + 0.25).map(([known, d]) => [known, 0.8 - d * 0.1]));
    return { found, corrected: found.size > 0 };
  }

  // "blue peak" -> "bluepeak", "bluepeaktrading" -> "bluepeak trading"
  function fixSpacing(words) {
    const out = [];
    for (let i = 0; i < words.length; i++) {
      const joined = words[i] + (words[i + 1] ?? '');
      const pairIsReal = nameVocab.has(words[i]) && nameVocab.has(words[i + 1]);
      if (words[i + 1] && !pairIsReal && joined.length >= 6) {
        const { found } = meanings(joined, nameVocab);
        // Ignore known words that only cover the start of the pair, or "trading mumbai"
        // would be read as "trading" and the unknown word would silently disappear.
        const best = Math.max(0, ...[...found].filter(([known]) => !joined.startsWith(known) || known === joined)
          .map(([, closeness]) => closeness));
        const separately = meanings(words[i + 1], nameVocab).found.size > 0;
        if (best >= (separately ? 0.92 : 0.7)) { out.push(joined); i++; continue; }
      }
      const start = [...nameVocab].find((known) => known.length >= 5 && words[i].startsWith(known)
        && words[i].length - known.length >= 3
        && meanings(words[i].slice(known.length), nameVocab).found.size > 0);
      if (start && brands.has(start)) out.push(start, words[i].slice(start.length));
      else out.push(words[i]);
    }
    return out;
  }

  function readWord(word, wordCount) {
    const read = { word, name: new Map(), state: new Map(), corrected: false, weak: WEAK_WORDS.has(word) };
    if (/\d/.test(word)) {
      read.digits = numberKey(word);
      read.year = /^(19|20)\d\d$/.test(word) ? word : null;
      return read;
    }
    const inName = meanings(word, nameVocab);
    const inState = word.length >= 4 ? meanings(word, stateVocab) : { found: new Map() };
    if (wordCount > 1 && word.length === 2 && stateCodes.has(word)) read.code = word;
    const closeness = (m) => Math.max(0, ...m.found.values());
    // A clean hit on one side beats a guess on the other ("kerala" is a state, not a typo).
    if (!(inName.corrected && closeness(inState) > closeness(inName))) read.name = inName.found;
    if (!(inState.corrected && closeness(inName) >= closeness(inState))) read.state = inState.found;
    read.corrected = Boolean((read.name.size && inName.corrected) || (read.state.size && inState.corrected));
    return read;
  }

  function matchName(reads, nameWords) {
    let total = 0;
    const used = new Set();
    const missed = [];
    for (const read of reads) {
      let best = 0, at = -1;
      nameWords.forEach((known, i) => {
        const closeness = read.name.get(known) ?? 0;
        if (closeness > best && !used.has(i)) { best = closeness; at = i; }
      });
      if (at < 0) { missed.push(read); continue; }
      used.add(at);
      total += best * (at === 0 ? 1.3 : 1);
    }
    return { total, used, missed };
  }

  function scoreCompany(company, reads, onlyWeak) {
    const strong = onlyWeak ? reads : reads.filter((read) => !read.weak);
    const weak = onlyWeak ? [] : reads.filter((read) => read.weak);
    let best = null;

    for (const [field, nameWords] of [['name', company.nameWords], ['oldName', company.oldNameWords]]) {
      if (!nameWords.length) continue;
      const { total, used, missed } = matchName(strong, nameWords);
      let score = total;
      // Words that are not in the name may still be a state, a year or part of the number.
      const explained = missed.every((read) => {
        if (read.year === company.year) { score += 0.9; return true; }
        if (read.digits?.length >= 3 && company.numberKey.includes(read.digits)) { score += 1; return true; }
        if (read.code === company.stateCode) { score += 0.8; return true; }
        const state = Math.max(0, ...company.stateWords.map((word) => read.state.get(word) ?? 0));
        score += state * 0.8;
        return state > 0;
      });
      if (!explained || (field === 'oldName' && used.size === 0)) continue;

      const extra = nameWords.filter((word, i) => !used.has(i) && !WEAK_WORDS.has(word)).length;
      score -= extra * 0.1;
      for (const read of weak) {
        const at = nameWords.indexOf(read.word);
        if (at >= 0) used.add(at); else score -= 0.12;
      }
      nameWords.forEach((word, i) => {
        if (weak.length && WEAK_WORDS.has(word) && !used.has(i)) score -= 0.05;
      });
      if (!weak.some((read) => read.word === 'india') && nameWords.includes('india')) score -= 0.04;
      if (field === 'oldName') score -= 0.15;
      if (!best || score > best.score) best = { company, score, field, hits: [...used] };
    }
    return best;
  }

  function searchNumber(text) {
    const key = numberKey(text);
    const digits = (text.match(/\d/g) ?? []).length; // digits really typed, before O becomes 0
    const oForZero = (text.match(/[\do]/gi) ?? []).length;
    const looksLikeNumber = /^\s*[a-z]?[\d\s-]{5,}/i.test(text) || (key.length >= 15 && oForZero >= 8 && !/\s[a-z]{4,}/i.test(text));
    if (!looksLikeNumber || digits < 5) return null;

    const hit = (company) => ({ company, score: 1, field: 'number', hits: [] });
    const exact = companies.filter((company) => company.numberKey.includes(key));
    if (exact.length) return { matches: exact.map(hit), corrected: false };

    const max = key.length >= 15 ? 3 : key.length >= 10 ? 2 : 1;
    let best = max + 1, near = [];
    for (const company of companies) {
      const full = company.numberKey;
      const distance = Math.min(
        editDistance(key, full, max),
        editDistance(key, full.slice(0, key.length), max),
        editDistance(key, full.slice(-key.length), max),
      );
      if (distance < best) { best = distance; near = []; }
      if (distance === best && distance <= max) near.push(company);
    }
    return { matches: near.map(hit), corrected: true };
  }

  function searchWords(words) {
    const reads = words.map((word) => readWord(word, words.length));
    const onlyWeak = reads.every((read) => read.weak);
    const matches = companies.map((company) => scoreCompany(company, reads, onlyWeak)).filter(Boolean);
    return { reads, matches, corrected: reads.some((read) => read.corrected) };
  }

  // Nothing matched every word: find which shorter searches do work.
  function shorterSearches(words) {
    const strong = words.filter((word) => !WEAK_WORDS.has(word));
    if (strong.length < 2) return [];
    let options = strong.map((_, i) => strong.filter((__, j) => j !== i));
    let working = options.map((kept) => ({ kept, ...searchWords(kept) })).filter((o) => o.matches.length);
    if (!working.length) {
      working = strong.map((word) => ({ kept: [word], ...searchWords([word]) })).filter((o) => o.matches.length);
    }
    const seen = new Set();
    return working
      .map((option) => ({
        words: option.kept,
        dropped: strong.filter((word) => !option.kept.includes(word)),
        matches: option.matches,
        hasBrand: option.reads.some((read) => [...read.name.keys()].some((word) => brands.has(word))),
      }))
      .filter((option) => { const key = option.words.join(' '); return !seen.has(key) && seen.add(key); })
      .sort((a, b) => b.hasBrand - a.hasBrand || a.matches.length - b.matches.length);
  }

  /**
   * search({ text, state, statuses }) ->
   *   kind      'all' | 'found' | 'close' (spelling corrected) | 'partial' (a word left out) | 'none' | 'unreadable'
   *   matches   after filters, best first
   *   beforeFilters   the same matches with no filters, for counts and "clear filters"
   */
  return function search({ text = '', state = '', statuses = [] } = {}) {
    const tooLong = text.length > MAX_QUERY;
    const typed = text.slice(0, MAX_QUERY).trim();
    const result = { kind: 'found', typed, tooLong, corrections: [], dropped: [], suggestions: [] };
    let all;

    if (!typed) {
      result.kind = 'all';
      all = companies.map((company) => ({ company, score: 0, field: null, hits: [] }));
    } else {
      const byNumber = searchNumber(typed);
      const words = queryWords(typed).slice(0, MAX_WORDS);
      if (byNumber) {
        all = byNumber.matches;
        result.byNumber = true;
        result.kind = !all.length ? 'none' : byNumber.corrected ? 'close' : 'found';
      } else if (!words.length) {
        result.kind = 'unreadable';
        all = [];
      } else {
        const spaced = fixSpacing(words);
        const found = searchWords(spaced);
        all = found.matches;
        if (all.length) {
          result.kind = found.corrected ? 'close' : 'found';
          result.corrections = found.reads.filter((read) => read.corrected).map((read) => read.word);
        } else {
          result.suggestions = shorterSearches(spaced);
          const closest = result.suggestions.find((option) => option.hasBrand);
          result.kind = closest ? 'partial' : 'none';
          if (closest) { all = closest.matches; result.dropped = closest.dropped; }
        }
      }
    }

    // "Aarohan Infra India" and "Aarohan Infra (India)" are two companies: brackets break the tie.
    const bracketsDiffer = ({ company }) => company.name.includes('(') !== typed.includes('(');
    all.sort((a, b) => b.score - a.score
      || bracketsDiffer(a) - bracketsDiffer(b)
      || a.company.name.localeCompare(b.company.name)
      || (b.company.status === 'Active') - (a.company.status === 'Active')
      || a.company.incorporated.localeCompare(b.company.incorporated));
    result.beforeFilters = all;
    result.matches = all.filter(({ company }) =>
      (!state || company.state === state) && (!statuses.length || statuses.includes(company.status)));
    return result;
  };
}

// Companies that share an exact name are shown together, so the differences line up.
export function groupByName(matches) {
  const groups = new Map();
  for (const match of matches) {
    if (!groups.has(match.company.name)) groups.set(match.company.name, []);
    groups.get(match.company.name).push(match);
  }
  return [...groups].map(([name, members]) => ({ name, members }));
}
