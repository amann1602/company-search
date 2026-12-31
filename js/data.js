// Loads the CSV and turns each row into a record the search can use.
import { toWords, numberKey } from './normalise.js';

const COLUMNS = ['company_number', 'name', 'old_name', 'state', 'incorporated', 'status', 'paid_up_capital_inr'];

export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((cells) => cells.some(Boolean));
}

export function toCompanies(csvText) {
  const [header = [], ...rows] = parseCsv(csvText.replace(/^\uFEFF/, ''));
  const missing = COLUMNS.filter((column) => !header.includes(column));
  if (missing.length) throw new Error(`Company list is missing: ${missing.join(', ')}`);
  const at = Object.fromEntries(COLUMNS.map((column) => [column, header.indexOf(column)]));

  return rows.map((cells) => {
    const get = (column) => (cells[at[column]] ?? '').trim();
    const number = get('company_number');
    return {
      number,
      name: get('name'),
      oldName: get('old_name'),
      state: get('state'),
      incorporated: get('incorporated'),
      status: get('status'),
      capital: Number(get('paid_up_capital_inr')),
      // Prepared once so that each keystroke only compares.
      nameWords: toWords(get('name')),
      oldNameWords: toWords(get('old_name')),
      stateWords: toWords(get('state')),
      stateCode: number.slice(6, 8).toLowerCase(),
      year: get('incorporated').slice(0, 4),
      numberKey: numberKey(number),
    };
  });
}

export async function loadCompanies(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Company list returned ${response.status}`);
  return toCompanies(await response.text());
}
