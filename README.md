# Company search

A search page over FileSure's list of 600 made-up companies. It finds the right one from a misspelt name, an old name or part of a company number.

**Live page:** https://amann1602.github.io/company-search/

## Run it

```
npm start     # then open http://localhost:8000
npm test      # needs Node 22, takes about 30 seconds
```

There is nothing to install and no build step. Opening `index.html` directly from the folder will not work, because browsers block pages opened that way from loading the CSV.

## How the parts connect

```
data/companies.csv -> data.js -> search.js -> render.js -> page
                                     ^
                    normalise.js ----+        app.js connects the inputs to all of this
```

| File | Job |
| --- | --- |
| `js/data.js` | Loads and checks the CSV, prepares each company once |
| `js/normalise.js` | Puts typed text and registered names into the same plain form |
| `js/search.js` | Decides what matches and in what order. Knows nothing about the page |
| `js/render.js` | Draws results |
| `js/app.js` | Reads the inputs and filters, writes the messages, keeps the address bar in step |

## One search, start to finish: `vasundara chemicls`

1. The text is split into words: `vasundara`, `chemicls`.
2. Neither is a word in the list, so each is compared with every known word. The nearest are `vasundhra` and `chemicals`.
3. Every company is scored. All words must be explained by its name, its old name, its state, its year or its number.
4. The five companies called Vasundhra Chemicals Private Limited come back, shown under one name with their differences lined up.
5. Because words were corrected, the page says "No exact match" instead of pretending.

## Choices

- **Same names are grouped.** 308 of the 600 companies share their exact name with another, and 28 names repeat within one state. The name is printed once and the differences line up beside it.
- **A spelling guess is a last resort.** If a word matches the list as typed, no guessing happens for that word.
- **An unknown word is never dropped quietly.** `kaveriya trading mumbai` says that "mumbai" was left out. `tata steel` finds nothing and offers "steel" instead.
- **Old names can belong to someone else now.** 53 of the 90 old names are the current name of another company, so both are shown and the old name is highlighted.
- **It all runs in the browser.** 600 rows is a small file, so there is no server to run or pay for.

## Decided against

ChatGPT's early plan suggested these. They were left out to keep the page to one job, finding the right company.

- **Company details page.** The list has 7 fields and the results already show all of them.
- **Sorting by date or capital.** The best match should stay on top.
- **Year filter.** A year can be typed with the name: `manthan logistics telangana 2000` finds one company.
- **Dashboard with charts.** Charts do not help anyone find a company.

## Limits

- This would not carry over to every company in India as it is. That needs a search index on a server. `search.js` is separate so it could be replaced without touching the page.
- Names must be typed in English letters.
- Cities are not in the list, so a city cannot be searched.

## Credits

ChatGPT was used first, for research and development help. Claude then wrote the code and tests in this repository. The full chats are in `ai-chats/`. The typeface is Anek Latin by Ek Type (SIL Open Font License, in `fonts/OFL.txt`).
