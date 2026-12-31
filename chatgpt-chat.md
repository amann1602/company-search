## Q: 
4. Implement fuzzy search5. Implement filters and results6. Test the complete application

## A: 
# **FileSure Take-Home Project: Implementation Phase**

Now we move from planning to development. The next three stages will make the application functional.

4.  Implement fuzzy search.
    
5.  Implement filters and results.
    
6.  Test the complete application.
    

I recommend using **Next.js + TypeScript + Tailwind CSS**, with the 600 company records loaded from your CSV.

## **4. Implement fuzzy search**

### **What is fuzzy search?**

Normal search requires an exact or close text match. Fuzzy search can also find results when users make spelling mistakes or type incomplete company names.

For example:

| 
User searches

 | 

Expected result

 |
| --- | --- |
| 

`Tata`

 | 

Tata companies

 |
| 

`Ttaa`

 | 

Tata companies

 |
| 

`Relianc`

 | 

Reliance companies

 |
| 

`Infosys`

 | 

Infosys companies

 |
| 

`Infosy`

 | 

Infosys companies

 |

### **Recommended implementation**

Use the `Fuse.js` library.

Install:

Bash

```plain text
npm install fuse.js
```

Create:

`src/lib/search.ts`

TypeScript

```plain text
import Fuse from "fuse.js";

export interface Company {
  company_number: string;
  name: string;
  old_name: string;
  state: string;
  incorporated: string;
  status: string;
  paid_up_capital_inr: number;
}

export function createCompanySearch(companies: Company[]) {
  return new Fuse(companies, {
    keys: [
      { name: "name", weight: 0.45 },
      { name: "company_number", weight: 0.35 },
      { name: "old_name", weight: 0.15 },
      { name: "state", weight: 0.05 },
    ],
    threshold: 0.35,
    ignoreLocation: true,
    minMatchCharLength: 2,
    shouldSort: true,
  });
}
```

**Why these settings?**

*   `threshold: 0.35` allows reasonable spelling mistakes without making results excessively broad.
    
*   `ignoreLocation: true` searches across the full company name.
    
*   `keys` makes company name and CIN more important than other fields.
    
*   Previous company names are also searchable.
    

### **Search behaviour**

## **Company Search Preview**

Example search behaviourFuzzy matching

The live Fuse.js search will use your complete CSV dataset. This is an illustrative interaction.

## **5. Implement filters and results**

The search engine should work together with filters, not separately.

### **Filters to implement**

1.  Company status.
    
2.  State.
    
3.  Incorporation year.
    
4.  Paid-up capital.
    
5.  Sorting options.
    

### **Recommended filtering logic**

The correct processing order is:

```plaintext
CSV Data
   ↓
Fuzzy Search
   ↓
Apply Status Filter
   ↓
Apply State Filter
   ↓
Apply Year Filter
   ↓
Apply Capital Filter
   ↓
Sort Results
   ↓
Pagination
   ↓
Display Results
```

Create `src/lib/filter.ts`:

TypeScript

```plain text
import type { Company } from "./search";

export interface Filters {
  status: string;
  state: string;
  year: string;
  minCapital: number;
  maxCapital: number;
  sort: string;
}

export function filterCompanies(
  companies: Company[],
  filters: Filters
) {
  let result = companies.filter((company) => {
    const year = new Date(company.incorporated).getFullYear();

    return (
      (!filters.status || company.status === filters.status) &&
      (!filters.state || company.state === filters.state) &&
      (!filters.year || year === Number(filters.year)) &&
      company.paid_up_capital_inr >= filters.minCapital &&
      company.paid_up_capital_inr <= filters.maxCapital
    );
  });

  switch (filters.sort) {
    case "name":
      result.sort((a, b) => a.name.localeCompare(b.name));
      break;

    case "capital":
      result.sort(
        (a, b) => b.paid_up_capital_inr - a.paid_up_capital_inr
      );
      break;

    case "oldest":
      result.sort(
        (a, b) => a.incorporated.localeCompare(b.incorporated)
      );
      break;

    case "newest":
      result.sort(
        (a, b) => b.incorporated.localeCompare(a.incorporated)
      );
      break;
  }

  return result;
}
```

### **Results table design**

## **Companies Directory**

Recommended table layout

Search company name or CIN...

**Filters**

Status · State · Year · Capital

**Company** **Status**

Chandika Textiles Private Limited

U63241UP2023PTC100000Strike Off

Bluepeak Infra India Limited

U26441RJ1988PLC100137Active

Showing results from 600 recordsPrevious1Next

**Important:** Show the company number below the company name because duplicate company names exist in the dataset.

### **Pagination implementation**

Use 10 or 20 records per page.

TypeScript

```plain text
export function paginate<T>(
  data: T[],
  page: number,
  pageSize = 10
) {
  const start = (page - 1) * pageSize;

  return {
    results: data.slice(start, start + pageSize),
    totalPages: Math.ceil(data.length / pageSize),
    totalResults: data.length,
  };
}
```

Reset the current page to 1 whenever the search query or filters change. Also provide a **Clear All Filters** button.

## **6. Test the complete application**

Testing is important because FileSure is primarily a company-data search platform.

### **A. Functional testing checklist**

**Testing progress**

# **0****/****15**

**Data**

Load all 600 CSV records

**Search**

Search exact company nameSearch using incorrect spellingSearch using CINSearch using previous company name

**Filters**

Filter Active companiesFilter by stateFilter by incorporation yearSort by paid-up capitalCombine search and multiple filtersClear all filters

**Pagination**

Navigate between pages

**UI**

Display no-results messageOpen correct company profile

**Responsive**

Test mobile and desktop layouts

### **B. Edge cases to test**

| 
Scenario

 | 

Expected behaviour

 |
| --- | --- |
| 

Empty search

 | 

Show all companies

 |
| 

Invalid company name

 | 

No results message

 |
| 

Wrong CIN

 | 

No results message

 |
| 

Multiple filters

 | 

Show matching records only

 |
| 

Duplicate company names

 | 

Show separate CINs

 |
| 

Missing old name

 | 

Search still works

 |
| 

Page exceeds results

 | 

Return to valid page

 |
| 

Capital boundary

 | 

Include matching boundary values

 |

### **C. Automated testing**

Install Vitest:

Bash

```plain text
npm install -D vitest
```

Example test:

TypeScript

```plain text
import { describe, it, expect } from "vitest";
import { createCompanySearch } from "./search";

describe("Company Search", () => {
  const companies = [
    {
      company_number: "U12345MH2020PTC123456",
      name: "Tata Technologies Limited",
      old_name: "",
      state: "Maharashtra",
      incorporated: "2020-01-01",
      status: "Active",
      paid_up_capital_inr: 1000000,
    },
  ];

  const fuse = createCompanySearch(companies);

  it("finds company by name", () => {
    expect(fuse.search("Tata").length).toBeGreaterThan(0);
  });

  it("finds company by CIN", () => {
    expect(
      fuse.search("U12345MH2020PTC123456").length
    ).toBe(1);
  });
});
```

Run:

Bash

```plain text
npx vitest run
```

### **D. Final application verification**

Run the following before submission:

Bash

```plain text
npm run build
npm run start
```

Verify:

*   No TypeScript errors.
    
*   No broken navigation.
    
*   No console errors.
    
*   All 600 records load correctly.
    
*   Search and filters work together.
    
*   Company profile URLs work.
    
*   Website works on mobile and desktop.
    

## **Final deliverables for FileSure**

**Expected completed features**

*   Fuzzy company search using Fuse.js.
*   Search by CIN, current name and old name.
*   Multiple filters.
*   Sorting and pagination.
*   Company details page.
*   Responsive dashboard.
*   Automated tests.
*   README with installation and usage instructions.

**My suggestion:** Before writing more code, share your existing project folder or ZIP. I can then integrate these features into your actual application instead of giving you disconnected code snippets, and help get the FileSure assignment ready for submission.

## Q: 
7. Improve the design8. Deployment and GitHub

## A: 
# **FileSure Take-Home Project: Final Phase**

Now we will complete the final two stages:

7.  Improve the design and make the platform look production-ready.
    
8.  Deploy the application and publish the source code on GitHub.
    

The goal is to deliver a polished company intelligence platform that looks professional to the FileSure hiring team.

## **7. Improve the design**

### **A. Design direction**

I recommend a **premium dark navy + white SaaS dashboard**, with blue accents, clean typography and minimal animations.

![Data Appending Services | Enrich Your Database | Acelerar | Acelerar](https://images.openai.com/static-rsc-4/QeMipLr3ukppqRVCYDtrw8Nx3MpxaeFpnGYcY5fs2ZoTLbp4qZJfBRXv_X0KnDsAmStRcJkVMO6txxXRencHFCIaz2mkErAc3PYGJAj3uU1Zf82cRwdNtDE3pNKsTTtYTbVEPjk30vxWj7yS7IINQe971qPX-cYJByqwdTkMwtc?purpose=inline)

![Get Started](https://images.openai.com/static-rsc-4/HMipiLrqnjCYQMPMIF0g28F2adto5IyBNpyCK-z3wp6Pn4uBsLqihTAVMtqnWTwu5g8osk4uj7wW-TBr-zy-6xviDDamPZdAT7qEZ-r0SW-VTr8RDZ5DzL3k3aPra_MAWSdnlnD1GF-tY1ndNiLBjIC8-5d4_U2NKY9IuKO9xoA?purpose=inline)

![PerformX AI | From Digital Foundation to Intelligent Performance](https://images.openai.com/static-rsc-4/YwFq58PKdHrePXUiPej0mVyCfnm2dzwrM4ZAnAUCam3SKFp-RPXxBuTFr4oGZh4Bu-sWjfeDHhtxz9cShAVmuecYSuTqeVt2xUgNZ1XcDB5fVacIsvanrsPzfKElmmDHmmKMuYz_uqnLHsKw9hTWBpg4ebxAJianJ1YoEV_p1x0?purpose=inline)

![How to navigate Firmable](https://images.openai.com/static-rsc-4/jN2g1ylrdzKA3RGvlfeA8EpzK7Q6jrjd-p9a8vLPnOY7oSEhwjsl6s7Dt8R_FAmn0i5ZTRohuvRZGbpwTUh7GTLaDYRbl9ZKpKKj2Uslf5_VULPCB-yISzBevLRFKcVu5sID7fOrhoaPQ8PnLzwXXyy0j50yaUYtmVi0a6OF07I?purpose=inline)

### **B. Improve the main dashboard**

Your dashboard should have:

*   Fixed sidebar navigation.
    
*   Top navigation with search.
    
*   Four summary statistic cards.
    
*   Company status distribution chart.
    
*   State-wise company distribution.
    
*   Recent company records.
    
*   Clear status badges.
    

### **C. Improve the search experience**

[help.firmable.com](https://help.firmable.com/how-to-get-around-firmable?utm_source=chatgpt.com)

Recommended improvements:

| 
Component

 | 

Improvement

 |
| --- | --- |
| 

Search bar

 | 

Large search input with search icon

 |
| 

Search results

 | 

Highlight matching text

 |
| 

Filters

 | 

Clean dropdowns and range controls

 |
| 

Status

 | 

Colored status badges

 |
| 

Table

 | 

Row hover and clear spacing

 |
| 

Pagination

 | 

Page numbers and result count

 |
| 

Empty state

 | 

Helpful no-results message

 |
| 

Loading

 | 

Skeleton placeholders

 |

### **D. Improve company profile**

![Platform by CB Insights | SoftwareOne Marketplace](https://images.openai.com/static-rsc-4/xly5YfsM_H2MHHxcuFZ1Uxf9CrJxKq8MckGeffz1z8WezKmbK3Uia2DXMJjTj5WGYQNmCXKR8LBcbxbLH3j5OwKSOdG6zfBG0qwEIRd1U6lyhAHEwm8oFwKa8PYuHKeSjxOKHq9l1GUqh82cOg8tCHFReoVoKGn-AUi0aevXzvM?purpose=inline)

[platform.softwareone.com](https://platform.softwareone.com/product/platform/PCP-0604-1833?utm_source=chatgpt.com)

Company details should have a structured layout:

1.  Company identity and CIN.
    
2.  Registration status.
    
3.  Incorporation information.
    
4.  Registered state.
    
5.  Previous company names.
    
6.  Paid-up capital.
    

Do not show fake director or financial information. Those datasets are not in the supplied CSV.

### **E. Design improvements checklist**

**Design checklist**

0/12

Consistent typography and font sizesProfessional logo and brandingResponsive sidebar navigationConsistent card spacing and shadowsReadable company tableClear status badgesSearch result highlightingFilter reset buttonLoading and empty statesMobile-friendly layoutsAccessible colors and contrastSubtle hover transitions

## **8. Deployment and GitHub**

I recommend using **GitHub + Vercel** because it provides a simple deployment workflow for Next.js applications.

### **A. Push project to GitHub**

![Reproducibility 05: Making Changes with Git and GitHub 🐱 – OSU Code Club](https://images.openai.com/static-rsc-4/NwxAVVBfgxgmYzqXvIOMN-3G44w_Hsn5IkjLZcF89zX_i9dwgaDc9cvRh9iLTDlFN9PGpmYKhW8QbdKMpc8e9BmX1opaGjN3FIxlibNdm41Lc7MQfV_GY1IqeCORqoSgCJpAs6BnlrLkg4TrWvJbVd5sdADoQnAEr0sRr7Y4nDs?purpose=inline)

[osu-codeclub.github.io](https://osu-codeclub.github.io/posts/S08E10_reprod_05/index.html?utm_source=chatgpt.com)

**Step 1: Create a repository**

1.  Open [GitHub – New Repository](https://github.com/new?utm_source=chatgpt.com).
    
2.  Repository name: `filesure-company-search`
    
3.  Description: `Indian Company Search and Intelligence Platform`
    
4.  Select Public (if permitted by the assignment).
    
5.  Click Create Repository.
    

**Step 2: Push your code**

Open terminal inside your project folder:

Bash

```plain text
git init

git add .

git commit -m "Initial FileSure implementation"

git branch -M main

git remote add origin https://github.com/YOUR_USERNAME/filesure-company-search.git

git push -u origin main
```

Replace `YOUR_USERNAME` with your GitHub username.

If Git is already initialized, don't repeat `git init` or add a second remote.

### **B. Deploy using Vercel**

![](https://images.openai.com/static-rsc-4/oo7cVFZo4-2pG1xYSzc2z37WxfyK7H74hWkx0scxJFuvZa4QbMpgSsEj5mYTVnK6DBbfoHtwPiKp0S5bLW0nRqy_FPClonFDdUcMZtSEjlpDlfoAAjO2UFHhf0hp6raW03YU_an3TrEh8tYuZicCV3fcG8Dvz76OgnusWm8toXg?purpose=inline)

[juejin.cn](https://juejin.cn/post/7143067114025254919?utm_source=chatgpt.com)

**Step 1:** Open [Vercel – Deploy Project](https://vercel.com/new?utm_source=chatgpt.com).

**Step 2:**

*   Sign in using GitHub.
    
*   Import `filesure-company-search`.
    
*   Select Next.js as framework.
    
*   Confirm the root directory.
    
*   Add required environment variables, if any.
    

**Step 3:** Click Deploy.

Vercel will build and deploy your website.

Your website will receive a public URL similar to:

`https://filesure-company-search.vercel.app`

This is an example URL, not a confirmed deployment.

### **C. Test the deployed website**

Check these items after deployment:

*   Homepage loads successfully.
*   Search works.
*   Fuzzy search works.
*   Filters work together.
*   Pagination works.
*   Company detail pages open.
*   CSV data loads in production.
*   Mobile responsiveness works.
*   No console or build errors.

### **D. Prepare your README**

Your GitHub repository should have a professional README.

Use this structure:

```markdown
# FileSure – Company Search Platform

## Overview
An Indian company search platform built to explore
and filter company registration records.

## Features
- Fuzzy company search
- Search by company name and CIN
- Search previous company names
- State and status filters
- Incorporation year filtering
- Paid-up capital filtering
- Sorting and pagination
- Company detail pages
- Responsive dashboard

## Technology Stack
- Next.js
- React
- TypeScript
- Tailwind CSS
- Fuse.js
- Recharts

## Dataset
Contains 600 company records.

## Installation

npm install

npm run dev

## Production Build

npm run build

## Live Demo
[Add deployed URL]

## GitHub
[Add repository URL]
```

### **E. Final submission checklist**

## **FileSure submission**

Completion

**0****/****9**

GitHub repository createdSource code pushed successfullyREADME completedApplication deployed on VercelLive website testedSearch and filters verifiedResponsive design verifiedNo sensitive credentials committedAssignment requirements reviewed

## **Final recommendation**

Your submission should contain three things:

**GitHub**

Source code

**Vercel**

Live website

**README**

Documentation

**One important next step:** Upload your current project ZIP or share your GitHub repository URL. I can review the actual implementation, improve the UI, fix bugs and help prepare the final submission.

## Q: 
companies.csvSpreadsheet

1. Understand the assignment and CSV2. Plan the website architecture3. Design the UI/UX

## A: 
# **FileSure Take-Home Project: Planning Phase**

We will approach this in three stages:

1.  Understand the assignment and CSV data.
    
2.  Plan the website architecture.
    
3.  Design the UI/UX.
    

The goal should be to build a professional **Indian Company Search Platform** that feels like a real SaaS product, not just a basic college project.

## **1. Understand the assignment and CSV**

Based on the FileSure assignment context, the platform deals with Indian company and LLP records, including company master data, directors, financials, filings and original MCA documents.

### **CSV analysis**

I inspected your uploaded `companies.csv`.

**Dataset overview**

# **600**

Company records

# **7**

Columns

# **339**

Active companies

# **90**

Records with old names

No missing values in company number, name, state, incorporation date, status or paid-up capital. The old_name field is optional.

### **Available CSV columns**

| 
Column

 | 

Meaning

 |
| --- | --- |
| 

`company_number`

 | 

CIN / company identifier

 |
| 

`name`

 | 

Current company name

 |
| 

`old_name`

 | 

Previous company name

 |
| 

`state`

 | 

Registered state

 |
| 

`incorporated`

 | 

Incorporation date

 |
| 

`status`

 | 

Company registration status

 |
| 

`paid_up_capital_inr`

 | 

Paid-up capital in INR

 |

### **Company status distribution**

Company status distribution

Distribution across 600 records.

Active

Amalgamated

Strike Off

Under Liquidation

### **Important observations**

*   600 total records.
    
*   339 Active companies.
    
*   91 Amalgamated companies.
    
*   85 Strike Off companies.
    
*   85 Under Liquidation companies.
    
*   90 companies have previous names.
    
*   No duplicate company numbers.
    
*   176 duplicate current company names, so company number must be used as the unique identifier.
    
*   Incorporation dates range from 1985 to 2024.
    
*   Paid-up capital ranges from ₹2 lakh to ₹4.99 crore.
    

**Conclusion:** The CSV is suitable for building a company directory with search, filters, company profiles and analytics.

## **2. Plan the website architecture**

I recommend a clean, modular architecture that can be implemented within the approximately 3-hour take-home project timeframe.

### **Recommended technology stack**

| 
Layer

 | 

Technology

 | 

Purpose

 |
| --- | --- | --- |
| 

Frontend

 | 

Next.js + React

 | 

Website

 |
| 

Language

 | 

TypeScript

 | 

Maintainable code

 |
| 

Styling

 | 

Tailwind CSS

 | 

Responsive UI

 |
| 

Components

 | 

shadcn/ui

 | 

Professional components

 |
| 

Icons

 | 

Lucide React

 | 

Icons

 |
| 

Data

 | 

CSV → JSON

 | 

Company records

 |
| 

Search

 | 

Client-side search

 | 

Search and filtering

 |
| 

Charts

 | 

Recharts

 | 

Dashboard analytics

 |

### **Website structure**

**FileSure**

Platform

**Frontend – Next.js**

Dashboard

Company Search

Company Profile

Analytics

**Data processing layer**

CSV parsing · Search indexing · Filtering · Formatting

**companies.csv**

600 company records · 7 fields

### **Main pages**

1.  **Dashboard:** Total companies, active companies, company status and incorporation trends.
    
2.  **Search:** Search by company name, CIN, previous name or state.
    
3.  **Company details:** Complete information about the selected company.
    
4.  **Analytics:** State-wise company distribution, status breakdown and capital insights.
    

### **Suggested project folder structure**

```plaintext
filesure/
├── public/
│   └── logo.svg
├── data/
│   └── companies.json
├── src/
│   ├── app/
│   │   ├── page.tsx
│   │   ├── companies/
│   │   │   ├── page.tsx
│   │   │   └── [cin]/page.tsx
│   │   └── analytics/
│   │       └── page.tsx
│   ├── components/
│   │   ├── Sidebar.tsx
│   │   ├── Header.tsx
│   │   ├── SearchBar.tsx
│   │   ├── CompanyTable.tsx
│   │   ├── StatCard.tsx
│   │   └── Charts.tsx
│   └── lib/
│       ├── data.ts
│       └── utils.ts
├── package.json
└── README.md
```

For the initial submission, avoid unnecessary backend complexity. Use the supplied CSV as the data source and build a working frontend around it.

## **3. Design the UI/UX**

My recommendation is a modern financial-data dashboard inspired by professional platforms such as Bloomberg, Crunchbase and modern SaaS analytics tools.

### **Visual direction**

**FileSure**

Indian Company IntelligenceConcept

# **Company Intelligence Dashboard**

Explore and understand Indian company records.

# **600**

Total companies

# **339**

Active companies

# **85**

Strike off

# **₹238L**

Average paid-up capital

**Recently added companies**

**Company name**

**Status**

Chandika Textiles Private Limited

U63241UP2023PTC100000Strike Off

Bluepeak Infra India Limited

U26441RJ1988PLC100137ActiveIllustrative dashboard layout using actual records from your CSV.

### **UI color palette**

| 
Element

 | 

Color

 |
| --- | --- |
| 

Primary

 | 

Navy blue

 |
| 

Background

 | 

#F8FAFC

 |
| 

Cards

 | 

White

 |
| 

Primary accent

 | 

#2563EB

 |
| 

Active status

 | 

Green

 |
| 

Strike Off

 | 

Red

 |
| 

Secondary text

 | 

Slate gray

 |

### **Essential UI features**

**Company search page**

*   Large search bar.
    
*   Search by company name or CIN.
    
*   State dropdown.
    
*   Company status filter.
    
*   Incorporation year filter.
    
*   Sort by company name, date and capital.
    
*   Pagination.
    
*   Clickable company records.
    

**Company profile page**

Display:

*   Company name and CIN.
    
*   Current and previous company names.
    
*   Incorporation date.
    
*   State.
    
*   Registration status.
    
*   Paid-up capital.
    

**Dashboard**

*   Summary statistics.
    
*   Company status chart.
    
*   State-wise distribution.
    
*   Incorporation year chart.
    
*   Recent company records.
    

## **4. Recommended development priorities**

| 
Priority

 | 

Feature

 | 

Importance

 |
| --- | --- | --- |
| 

1

 | 

Company search

 | 

Critical

 |
| 

2

 | 

Search filters

 | 

Critical

 |
| 

3

 | 

Company details

 | 

Critical

 |
| 

4

 | 

Dashboard analytics

 | 

High

 |
| 

5

 | 

Responsive design

 | 

High

 |
| 

6

 | 

Loading and empty states

 | 

Medium

 |
| 

7

 | 

Extra animations

 | 

Low

 |

## **5. Three-hour execution plan**

1.  **0–25 minutes: Setup**
    
    Create Next.js project, install dependencies and convert CSV to JSON.
    
2.  **25–70 minutes: Dashboard**
    
    Build sidebar, navigation, statistics and charts.
    
3.  **70–125 minutes: Company search**
    
    Implement search, filters, sorting and pagination.
    
4.  **125–155 minutes: Company profile**
    
    Create dynamic company detail pages.
    
5.  **155–180 minutes: Final testing**
    
    Check responsiveness, search accuracy, edge cases and README.
    

**My recommendation:** Prioritize a fully working company search experience over decorative features. Search accuracy, useful filters, clear company details and polished presentation will make the strongest impression.

One important distinction: the CSV only contains company master information. It does not provide directors, financial statements, filing history or original MCA documents. Do not display fabricated information for those sections.

## Q: 
9. Important: AI evaluation preparation

## A: 
# **9. Important: AI Evaluation Preparation – FileSure**

This is an important stage of your take-home assignment. FileSure explicitly says that candidates are expected to use AI tools. Therefore, the evaluation is likely to focus not only on the final website but also on **how you used AI, your technical decisions, your understanding of the code and your ability to explain your work.**

Your objective should be to demonstrate that you used AI as a development assistant, not as a replacement for your own understanding.

## **A. What you should prepare for**

I recommend preparing for these six evaluation areas:

| 
Evaluation area

 | 

What you should demonstrate

 |
| --- | --- |
| 

Assignment understanding

 | 

Understand the problem and dataset

 |
| 

AI usage

 | 

Explain how you used AI effectively

 |
| 

Technical implementation

 | 

Explain search, filters and architecture

 |
| 

UI/UX

 | 

Justify design decisions

 |
| 

Testing

 | 

Show how you verified correctness

 |
| 

Ownership

 | 

Explain and modify your code independently

 |

## **B. Understand your project technically**

These are the most important concepts you should be able to explain.

### **1. Why did you use Fuse.js?**

**Answer:**

I used Fuse.js because it provides fuzzy searching. Users can find companies even when they make small spelling mistakes or enter incomplete names.

For example, searching `Relianc` can return `Reliance`.

### **2. How does fuzzy search work?**

**Answer:**

Fuzzy search compares the user's input against available company records and calculates how closely they match. It ranks relevant results and displays the most relevant companies first.

### **3. How do filters work?**

**Answer:**

First, I search the company dataset. Then I apply filters such as company status, state, incorporation year and paid-up capital. Finally, I sort and paginate the filtered results.

### **4. Why is CIN important?**

**Answer:**

CIN is a unique Corporate Identity Number. Since multiple companies can have similar or identical names, CIN helps identify the correct company record.

### **5. Why did you use client-side filtering?**

**Answer:**

The provided dataset contains only 600 records, so client-side search and filtering are sufficient for this assignment. It avoids unnecessary backend complexity and provides fast interactions.

## **C. How to explain your AI usage**

This is particularly important because FileSure explicitly encourages AI-assisted development.

If they ask, "How did you use AI in this project?", use this answer:

**Suggested interview answer:**

"I used AI tools like ChatGPT to understand the assignment, plan the website architecture, identify suitable technologies and accelerate development.

I used AI assistance for implementing fuzzy search, designing filtering logic, debugging and improving the UI.

However, I reviewed the generated code, tested the functionality and made sure I understood the implementation. I treated AI as a development assistant rather than blindly accepting its output."

### **Prepare these examples of AI usage**

| 
Task

 | 

How AI helped

 |
| --- | --- |
| 

Dataset analysis

 | 

Understand CSV structure

 |
| 

Architecture

 | 

Plan frontend components

 |
| 

Fuzzy search

 | 

Implement Fuse.js

 |
| 

Filtering

 | 

Develop filtering logic

 |
| 

UI design

 | 

Improve dashboard layout

 |
| 

Debugging

 | 

Identify and fix errors

 |
| 

Testing

 | 

Generate test cases

 |
| 

Documentation

 | 

Prepare README

 |

Keep actual prompts and examples of your AI-assisted changes. Don't claim you used a tool or performed a test unless you actually did.

## **D. Important technical interview questions**

Here are additional questions the evaluator might ask.

**Q6. Why did you choose Next.js instead of normal React?**

Answer: Next.js provides a structured application architecture, file-based routing and convenient deployment. It also makes it easier to organize company search and dynamic company detail pages.

**Q7. What happens when a user searches for a company that doesn't exist?**

Answer: The application displays a clear no-results message and allows the user to modify their search or clear filters.

**Q8. How do you handle duplicate company names?**

Answer: I use the company number or CIN as the unique identifier instead of the company name.

**Q9. How would you scale this application to millions of records?**

Answer: I would move search and filtering to a backend API, use a database with indexed fields, implement server-side pagination and consider a dedicated search engine such as Elasticsearch or OpenSearch.

**Q10. What are the limitations of your application?**

Answer: The current application uses the supplied CSV, which contains basic company information. It does not contain director information, financial statements or original MCA filing documents. These would require additional verified data sources.

**Q11. How did you test the application?**

Answer: I tested exact searches, spelling mistakes, CIN searches, combined filters, pagination, duplicate names and empty results. I also checked the production build and responsive layouts.

**Q12. What would you improve with more time?**

Answer: I would add verified MCA document integration, richer company profiles, server-side search, advanced analytics and user authentication.

## **E. Prepare a live demonstration**

If the evaluator asks you to demonstrate your application, follow this sequence.

## **5-minute FileSure demo**

1.  **Introduction – 30 seconds**
    
    Explain the purpose of FileSure and the problem your platform solves.
    
2.  **Dashboard – 45 seconds**
    
    Show total records, active companies and company status analytics.
    
3.  **Fuzzy search – 60 seconds**
    
    Search for a company using its name, an incomplete name and an intentional spelling mistake.
    
4.  **Filters – 60 seconds**
    
    Filter companies by state, status and incorporation year.
    
5.  **Company details – 45 seconds**
    
    Open a company profile and explain its CIN, status and paid-up capital.
    
6.  **Technical explanation – 60 seconds**
    
    Explain your architecture, AI usage, testing and future improvements.
    

## **F. Be ready for practical coding questions**

The evaluator may ask you to modify your application during the interview.

Practice these five tasks:

1.  Add a new filter for company status.
    
2.  Change fuzzy search sensitivity.
    
3.  Add sorting by paid-up capital.
    
4.  Fix a bug in pagination.
    
5.  Add a new field to the company profile.
    

You should be able to locate the relevant file and explain what you are changing.

## **G. AI evaluation questions you must not miss**

These questions test whether you genuinely understand the application.

| 
Question

 | 

What they are checking

 |
| --- | --- |
| 

Did AI write all your code?

 | 

Your ownership

 |
| 

How did you verify AI-generated code?

 | 

Critical thinking

 |
| 

Did you encounter incorrect AI suggestions?

 | 

Debugging ability

 |
| 

Why did you select this architecture?

 | 

Technical judgment

 |
| 

Can you change the code without AI?

 | 

Independent skills

 |
| 

What would happen with 1 million records?

 | 

Scalability understanding

 |

**Important:** Never pretend that AI-generated code was entirely written manually. Be transparent about your process and demonstrate that you can explain and modify it.

## **H. Final AI evaluation checklist**

**AI evaluation readiness**

# **1****/10**

I understand every major project componentI can explain Fuse.js and fuzzy searchI understand the filtering and sorting logicI can explain my CSV datasetI can explain my technology choicesI can demonstrate the application without assistanceI have tested the main functionalityI can explain my AI prompts and workflowI can identify limitations of the projectI can debug and modify the code independently

## **My final advice for your FileSure assignment**

Your strongest approach is to prepare three things:

1.  **Working product:** A polished website with reliable search and filters.
    
2.  **Technical understanding:** Ability to explain every important implementation decision.
    
3.  **AI development workflow:** Evidence of how you used AI, reviewed its suggestions and improved the result.
    

Remember: the company has explicitly encouraged AI usage. You don't need to prove that you can avoid AI. You need to prove that you can use AI intelligently to build a working product.

**Next step:** Practice a mock FileSure technical evaluation, including live coding and AI-related questions, so you can confidently explain your project.

