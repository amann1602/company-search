import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { toCompanies, parseCsv } from '../js/data.js';
import { createSearch, groupByName } from '../js/search.js';
import { editDistance } from '../js/normalise.js';

const companies = toCompanies(readFileSync(new URL('../data/companies.csv', import.meta.url), 'utf8'));
const search = createSearch(companies);
const names = (text, filters) => search({ text, ...filters }).matches.map((m) => m.company.name);
const top = (text) => search({ text }).matches[0]?.company;

// ---- the list itself

test('all 600 companies load, with unique numbers that agree with the state and year columns', () => {
  const codes = { 'Uttar Pradesh': 'up', Delhi: 'dl', Gujarat: 'gj', Rajasthan: 'rj', Karnataka: 'ka',
    Maharashtra: 'mh', 'West Bengal': 'wb', 'Tamil Nadu': 'tn', Kerala: 'kl', Telangana: 'tg' };
  assert.equal(companies.length, 600);
  assert.equal(new Set(companies.map((c) => c.number)).size, 600);
  for (const c of companies) {
    assert.equal(c.stateCode, codes[c.state], c.number);
    assert.equal(c.number.slice(8, 12), c.year, c.number);
  }
});

test('CSV cells with commas and quotes survive', () => {
  assert.deepEqual(parseCsv('a,b\r\n"x, y","say ""hi"""\r\n'), [['a', 'b'], ['x, y', 'say "hi"']]);
});

// ---- every company can be found

test('every company is found by its exact name, in the first group', () => {
  for (const c of companies) {
    const [first] = groupByName(search({ text: c.name }).matches);
    assert.equal(first.name, c.name);
    assert.ok(first.members.some((m) => m.company === c), c.name);
  }
});

test('every company is found by its number, alone', () => {
  for (const c of companies) {
    assert.deepEqual(search({ text: c.number.toLowerCase() }).matches.map((m) => m.company), [c]);
  }
});

test('every company with an old name is found by it, and marked as an old-name match', () => {
  for (const c of companies.filter((x) => x.oldName)) {
    const hit = search({ text: c.oldName }).matches.find((m) => m.company === c);
    assert.equal(hit?.field, 'oldName', `${c.oldName} -> ${c.name}`);
  }
});

test('every name survives one spelling mistake, at every letter of its first word', () => {
  const failed = [];
  for (const name of new Set(companies.map((c) => c.name))) {
    const [brand, ...rest] = name.split(' ');
    for (let i = 1; i < brand.length; i++) {
      const missing = brand.slice(0, i) + brand.slice(i + 1);
      const swapped = brand.slice(0, i - 1) + brand[i] + brand[i - 1] + brand.slice(i + 1);
      const wrong = `${brand.slice(0, i)}x${brand.slice(i + 1)}`;
      for (const typo of [missing, swapped, wrong]) {
        if (top(`${typo} ${rest.join(' ')}`)?.name !== name) failed.push(`${typo} ${rest.join(' ')}`);
      }
    }
  }
  assert.deepEqual(failed, []);
});

test('every number survives one wrong character', () => {
  for (const c of companies) {
    for (const i of [0, 3, 7, 10, 13, 17, 20]) {
      const typo = `${c.number.slice(0, i)}9${c.number.slice(i + 1)}`;
      assert.ok(search({ text: typo }).matches.some((m) => m.company === c), typo);
    }
  }
});

// ---- the way people type

for (const [typed, expected] of [
  ['vasundara chemicls', 'Vasundhra Chemicals Private Limited'],
  ['Wasundhara Chemicals', 'Vasundhra Chemicals Private Limited'],
  ['zefirus logistics', 'Zephyrus Logistics Private Limited'],
  ['yashodip agro pvt ltd', 'Yashodeep Agro Private Limited'],
  ['orkidale foods pvt ltd', 'Orchidale Foods Private Limited'],
  ['blue peak trading', 'Bluepeak Trading Private Limited'],
  ['bluepeaktrading', 'Bluepeak Trading Private Limited'],
  ['trading bluepeak', 'Bluepeak Trading Private Limited'],
  ['M/s. Girnar Infrastructure Pvt. Ltd.', 'Girnar Infra Private Limited'],
  ['GIRNAR INFRA (I) LTD', 'Girnar Infra (India) Limited'],
  ['sahyadri health care', 'Sahyadriya Healthcare Private Limited'],
]) {
  test(`"${typed}" finds ${expected}`, () => assert.equal(top(typed)?.name, expected));
}

test('"India" and "Limited" choose between near-twins', () => {
  assert.equal(top('kaveriya trading private limited').name, 'Kaveriya Trading Private Limited');
  assert.equal(top('kaveriya trading india').name, 'Kaveriya Trading India Private Limited');
  assert.equal(top('udayan healthcare limited').name, 'Udayan Healthcare Limited');
  assert.equal(top('udayan healthcare pvt ltd').name, 'Udayan Healthcare Private Limited');
});

test('an old name now used by another company shows both', () => {
  const { matches } = search({ text: 'Udayan Healthcare Limited' });
  assert.equal(matches[0].field, 'name');
  assert.ok(matches.some((m) => m.field === 'oldName' && m.company.name === 'Vasundhra Packaging Limited'));
});

test('a state or year typed with the name narrows the results', () => {
  const inKarnataka = search({ text: 'kaveriya trading karnataka' }).matches;
  assert.equal(inKarnataka.length, 2);
  assert.ok(inKarnataka.every((m) => m.company.state === 'Karnataka'));
  assert.equal(search({ text: 'manthan logistics telangana 2000' }).matches.length, 1);
  assert.ok(search({ text: 'foods UP' }).matches.every((m) => m.company.state === 'Uttar Pradesh'));
});

test('company numbers work in parts, with spaces, and with O typed for 0', () => {
  assert.equal(top('100137').number, 'U26441RJ1988PLC100137');
  assert.equal(top('U26441 RJ 1988 PLC 100137').number, 'U26441RJ1988PLC100137');
  assert.equal(top('U63241UP2O23PTC1OOOOO').number, 'U63241UP2023PTC100000');
});

// ---- saying no clearly

test('unknown companies give nothing, not a bad guess', () => {
  for (const text of ['Reliance Industries', 'Tata Steel', 'Infosys', 'Wipro', 'Mahindra', 'Sharma Traders',
    'Zomato', 'Godrej', 'asdfghjkl', '99999999']) {
    const result = search({ text });
    assert.equal(result.kind, 'none', text);
    assert.equal(result.matches.length, 0, text);
  }
});

test('an unknown extra word is reported, never silently ignored', () => {
  const result = search({ text: 'kaveriya trading mumbai' });
  assert.equal(result.kind, 'partial');
  assert.deepEqual(result.dropped, ['mumbai']);
  assert.ok(result.matches.length > 0);
});

test('empty, symbols, other scripts and very long text are all handled', () => {
  assert.equal(search({ text: '   ' }).kind, 'all');
  assert.equal(search({ text: '   ' }).matches.length, 600);
  assert.equal(search({ text: '???' }).kind, 'unreadable');
  assert.equal(search({ text: 'कावेरीया' }).kind, 'unreadable');
  assert.equal(search({ text: 'x'.repeat(50000) }).tooLong, true);
  assert.ok(!search({ text: 'averyverylongname'.repeat(30) }).byNumber, 'letters are not a number');
  assert.equal(search({ text: '<img src=x onerror=alert(1)>' }).matches.length, 0);
});

// ---- filters

test('state and status filters combine, and the unfiltered matches are kept', () => {
  const result = search({ text: 'kaveriya trading', state: 'Karnataka', statuses: ['Active'] });
  assert.ok(result.matches.length > 0);
  assert.ok(result.matches.every(({ company: c }) => c.state === 'Karnataka' && c.status === 'Active'));
  assert.ok(result.beforeFilters.length > result.matches.length);
  assert.equal(names('', { statuses: ['Active', 'Strike Off'] }).length, 339 + 85);
});

test('swapped letters count as one mistake', () => assert.equal(editDistance('udayan', 'uadyan'), 1));
