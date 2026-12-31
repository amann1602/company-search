// Connects the page to the search: reads the inputs, runs the search, draws the answer.
import { loadCompanies } from './data.js';
import { createSearch, MAX_QUERY } from './search.js';
import { el, count, groupByName, groupNode, columnTitles } from './render.js';

const PAGE = 20;
const STATUSES = ['Active', 'Strike Off', 'Under Liquidation', 'Amalgamated'];
const $ = (id) => document.getElementById(id);
const quote = (text) => `“${text.length > 60 ? `${text.slice(0, 60)}…` : text}”`;

let search;
let nameCounts;
let states = [];
let shown = PAGE;
const view = { text: '', state: '', statuses: [] };

// ---- address bar: every search can be bookmarked or sent to someone

function readAddress() {
  const params = new URLSearchParams(location.search);
  view.text = params.get('q') ?? '';
  view.state = states.includes(params.get('state')) ? params.get('state') : '';
  view.statuses = params.getAll('status').filter((status) => STATUSES.includes(status));
}

function writeAddress() {
  const params = new URLSearchParams();
  if (view.text.trim()) params.set('q', view.text.trim().slice(0, MAX_QUERY));
  if (view.state) params.set('state', view.state);
  view.statuses.forEach((status) => params.append('status', status));
  const query = params.toString();
  history.replaceState(null, '', query ? `?${query}` : location.pathname);
}

// ---- changes

function update(changes) {
  Object.assign(view, changes);
  shown = PAGE;
  writeAddress();
  draw();
}

const searchFor = (text) => { update({ text }); $('q').focus(); };
const clearFilters = () => update({ state: '', statuses: [] });

// ---- drawing

function drawFilters(result) {
  const all = result.beforeFilters.map((match) => match.company);
  const inState = all.filter((c) => !view.state || c.state === view.state);
  const inStatus = all.filter((c) => !view.statuses.length || view.statuses.includes(c.status));

  $('state').replaceChildren(
    el('option', { value: '' }, `All states (${inStatus.length})`),
    ...states.map((state) => el('option', { value: state },
      `${state} (${inStatus.filter((c) => c.state === state).length})`)));
  $('state').value = view.state;

  for (const label of $('statuses').children) {
    const input = label.querySelector('input');
    input.checked = view.statuses.includes(input.value);
    label.querySelector('small').textContent = inState.filter((c) => c.status === input.value).length;
  }
  $('reset').hidden = !view.state && !view.statuses.length;
}

const heading = (text) => el('h2', {}, text);
const line = (text) => el('p', {}, text);
const tips = (...items) => el('ul', {}, ...items.map((item) => el('li', {}, item)));
const actions = (...buttons) => el('div', { className: 'actions' },
  ...buttons.map(([label, onclick]) => el('button', { type: 'button', onclick }, label)));

function summaryFor(result) {
  const { kind, typed, matches, beforeFilters } = result;
  const found = count(matches.length, 'company', 'companies');
  const out = [];

  if (kind === 'unreadable') {
    out.push(heading('Type a name in English letters, or a company number'),
      line('Names in this list are written in English letters, for example Kaveriya Trading.'),
      actions(['Clear search', () => searchFor('')]));
  } else if (kind === 'none') {
    out.push(heading(result.byNumber ? `No company has a number like ${quote(typed)}` : `No company matches ${quote(typed)}`));
    out.push(result.byNumber
      ? tips('A full company number has 21 characters, like U26441RJ1988PLC100137.', 'The last 6 digits are enough.', 'You can also search by name.')
      : tips('Try only the first word of the name.', 'Try the company’s old name.', 'Try the company number, or its last 6 digits.'));
    const shorter = result.suggestions.slice(0, 3).map(({ words, matches: m }) =>
      [`Search ${quote(words.join(' '))} (${m.length})`, () => searchFor(words.join(' '))]);
    out.push(actions(...shorter, ['Clear search', () => searchFor('')]));
  } else if (!matches.length) {
    const where = [view.state && `in ${view.state}`, view.statuses.length && `with status ${view.statuses.join(' or ')}`]
      .filter(Boolean).join(' ');
    out.push(heading(`Nothing ${where}${typed ? ` for ${quote(typed)}` : ''}`),
      line(`${count(beforeFilters.length, 'company matches', 'companies match')} without these filters.`),
      actions(['Clear filters', clearFilters]));
  } else if (kind === 'all') {
    out.push(heading(view.state || view.statuses.length ? found : `All ${found}`), line('In A to Z order.'));
  } else if (kind === 'partial') {
    out.push(heading(`No company matches all of ${quote(typed)}`),
      line(`Leaving out ${quote(result.dropped.join(' '))} gives ${found}:`));
  } else if (kind === 'close') {
    out.push(heading(`${found} close to ${quote(typed)}`),
      line(result.byNumber ? 'No company has exactly that number. This is the nearest, so check yours carefully.'
        : 'No exact match. Showing the nearest spelling.'));
  } else {
    out.push(heading(`${found} for ${quote(typed)}`));
    const old = matches.filter((match) => match.field === 'oldName').length;
    if (old) out.push(line(`${old === matches.length ? 'Found' : `${old} found`} by old name.`));
  }
  if (result.tooLong) out.splice(1, 0, line(`That is longer than any company name, so only the first ${MAX_QUERY} characters were searched.`));
  return out;
}

function draw() {
  document.body.classList.toggle('searching', Boolean(view.text.trim()));
  if ($('q').value !== view.text) $('q').value = view.text;
  $('clear').hidden = !view.text;
  if (!search) return;

  const result = search(view);
  drawFilters(result);
  if (!result.matches.length) $('reset').hidden = true; // the message has its own button
  $('summary').replaceChildren(...summaryFor(result));

  const groups = groupByName(result.matches);
  $('list').replaceChildren(...(groups.length ? [columnTitles()] : []), ...groups.slice(0, shown).map((group) => groupNode(group, nameCounts.get(group.name))));
  const left = groups.length - shown;
  $('more').hidden = left <= 0;
  $('more').textContent = `Show ${count(Math.min(PAGE, left), 'more name', 'more names')}`;
}

// ---- wiring

for (const status of STATUSES) {
  $('statuses').append(el('label', {},
    el('input', { type: 'checkbox', value: status }), el('span', {}, status, el('small', {}))));
}

$('q').addEventListener('input', (event) => update({ text: event.target.value }));
$('form').addEventListener('submit', (event) => {
  event.preventDefault();
  $('q').blur(); // puts the phone keyboard away so the results are visible
});
$('clear').addEventListener('click', () => searchFor(''));
$('try').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (button) update({ text: button.dataset.q });
});
$('state').addEventListener('change', (event) => update({ state: event.target.value }));
$('statuses').addEventListener('change', () => update({
  statuses: [...$('statuses').querySelectorAll('input:checked')].map((input) => input.value),
}));
$('reset').addEventListener('click', clearFilters);
$('more').addEventListener('click', () => {
  const firstNew = shown;
  shown += PAGE;
  draw();
  const next = $('list').querySelectorAll('.group')[firstNew];
  if (next) { next.tabIndex = -1; next.focus({ preventScroll: true }); }
});

async function start() {
  $('summary').replaceChildren(line('Loading the company list…'));
  try {
    const companies = await loadCompanies('data/companies.csv');
    states = [...new Set(companies.map((c) => c.state))].sort();
    nameCounts = new Map();
    for (const { name } of companies) nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);
    search = createSearch(companies);
    const typedWhileLoading = $('q').value;
    readAddress();
    if (typedWhileLoading) view.text = typedWhileLoading;
    draw();
    if (matchMedia('(hover: hover)').matches) $('q').focus({ preventScroll: true });
  } catch (error) {
    console.error(error);
    $('summary').replaceChildren(heading('The company list did not load'),
      line('Check your internet connection, then try again.'), actions(['Try again', start]));
  }
}

start();
