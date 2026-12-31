// Builds the page from search results. Typed text only ever goes in as text, never as HTML.
import { groupByName } from './search.js';
import { toWords } from './normalise.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key in node) node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.filter((child) => child !== null));
  return node;
}

export const count = (n, one, many) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;

export function formatDate(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return year && month && day ? `${day} ${MONTHS[month - 1]} ${year}` : 'Not given';
}

export function formatRupees(amount) {
  if (!Number.isFinite(amount)) return 'Not given';
  const trim = (n) => String(Number(n.toFixed(2)));
  if (amount >= 1e7) return `₹${trim(amount / 1e7)} crore`;
  if (amount >= 1e5) return `₹${trim(amount / 1e5)} lakh`;
  return `₹${amount.toLocaleString('en-IN')}`;
}

// Marks the words of a name that the search matched.
function marked(name, hits) {
  let at = -1;
  return name.split(' ').flatMap((part, i) => {
    if (toWords(part).length) at++;
    return [i ? ' ' : '', hits.includes(at) ? el('mark', {}, part) : part];
  });
}

function fact(label, value) {
  return el('div', {}, el('dt', {}, label), el('dd', {}, value));
}

function companyRow({ company, field, hits }) {
  const copy = el('button', {
    type: 'button',
    'aria-label': `Copy company number ${company.number}`,
    onclick: async () => {
      try { await navigator.clipboard.writeText(company.number); copy.textContent = 'Copied'; }
      catch { copy.textContent = 'Select the number to copy it'; }
      setTimeout(() => { copy.textContent = 'Copy'; }, 1800);
    },
  }, 'Copy');

  return el('li', { className: 'row' },
    el('dl', { className: 'facts' },
      fact('State', company.state),
      fact('Registered on', formatDate(company.incorporated)),
      fact('Status', el('span', { className: 'status', 'data-status': company.status }, company.status)),
      fact('Paid-up capital', formatRupees(company.capital)),
      el('div', { className: 'number' },
        el('dt', {}, 'Company number'),
        el('dd', {}, field === 'number' ? el('mark', {}, company.number) : company.number, copy))),
    company.oldName
      ? el('p', { className: 'old' }, el('span', {}, 'Old name: '), ...marked(company.oldName, field === 'oldName' ? hits : []))
      : null);
}

export function groupNode({ name, members }, sharedBy) {
  const byName = members.find((match) => match.field === 'name');
  const hidden = sharedBy - members.length;
  let note = null;
  if (sharedBy > 1) {
    note = `${sharedBy} companies have this exact name.`;
    if (hidden) note += ` ${hidden === 1 ? '1 is' : `${hidden} are`} not shown for this search.`;
  }
  return el('article', { className: 'group' },
    el('header', {}, el('div', {},
      el('h3', {}, ...marked(name, byName?.hits ?? [])),
      note && el('p', {}, note))),
    el('ul', { className: 'rows' }, ...members.map(companyRow)));
}

// Column titles, printed once on wide screens. Screen readers and phones use each row's own labels.
export const columnTitles = () => el('div', { className: 'titles', 'aria-hidden': 'true' },
  el('span', {}, 'Name'),
  el('div', { className: 'facts' },
    ...['State', 'Registered on', 'Status', 'Paid-up capital', 'Company number'].map((t) => el('span', {}, t))));

export { groupByName };
