# Cold Tape Quantitative — website

Public static site repository for Cold Tape Quantitative (`coldtapequant.com`).
Official launch: Monday, January 4, 2027. Reports are not posted until after launch.

## Preview locally

From the repository root:

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

Then open http://127.0.0.1:8765/ in a browser. A local server is required for the holdings snapshot and research archive, which are read with `fetch`. Opening a page from disk still shows the static copy, with holdings and archive falling back to their unavailable or empty states.

## Pages

| File | Page | Contents |
|---|---|---|
| `index.html` | Home | Identity statement, launch date, AI-and-founder opening naming Adrian Myers, holdings strip labeled Model portfolio, what CTQ publishes, principles (written down, checked afterward, reported in percent), cadence summary, accountability band, and a newsletter signup (`#subscribe`) for the research letters. |
| `research.html` | Research & Publications | Newsletter signup (`#subscribe`) near the top, pre-launch status (no reports posted until after January 4, 2027), planned cadence table (regular weekly report; monthly; quarterly in April, July, October; annual in January), edition structure from the editorial template, archive listing with cadence filters. Editions are readable inline on this page, with a PDF link and the standing AI-and-Founder line. No report bodies are posted before launch. |
| `performance.html` | Performance | Model portfolio performance, reported in percent. Reads `data/holdings.json` and optional `data/performance.json`. With no verified performance series, the cumulative-return chart shows **Data unavailable**. Reporting standard, full Publisher's Exemption disclaimer and standalone legend. |
| `about.html` | About & Method | Independent research firm powered by AI, with its founder, Adrian Myers. The Desk section (`about.html#the-desk`) shows Adrian Myers as Founder, Robert as COO AI desk, and the specialist AI desks. Focus areas, method, model portfolio books. |
| `disclosures.html` | Disclosures | Standard Publisher's Exemption disclaimer, impersonal/educational statement, hypothetical simulated model portfolio explanation, real-money holdings sentence, verification policy, standalone legend. |
| `404.html` | Not found | Simple not-found page using the same header and footer. Marked `noindex`. |
| `research/edition-template.html` | Edition template | Placeholder structure for a future HTML edition. Includes the standing line that the edition was prepared by CTQ's AI research desks under the Founder's mandate and reviewed by the Founder before publication. No report content. Marked `noindex` and omitted from the sitemap. |
| `robots.txt` | Crawl rules | Allows indexing of the public site, disallows the edition template, and points to the sitemap. |
| `sitemap.xml` | Sitemap | Lists the five public HTML pages with `lastmod` `2026-12-23`. |

Every page carries the full standard disclaimer and the standalone legend in the footer, and a pre-launch ribbon. The default ribbon reads `PRE-LAUNCH · Officially launching January 4, 2027`. With `body.season-newyear`, it reads `New Year · Opening season 2027 · PRE-LAUNCH · Officially launching January 4, 2027`.

Public pages (`index.html`, `research.html`, `performance.html`, `about.html`, `disclosures.html`) include Open Graph and Twitter/X Card tags. The share image is `assets/img/og-card.png` (1200×630). `index.html` and `about.html` include Organization JSON-LD; `index.html` also includes WebSite JSON-LD. Page titles, meta descriptions, and social-card copy use “independent quantitative research desk” and “public model portfolio.”

## Structure

```
site/
  index.html  research.html  performance.html  about.html  disclosures.html  404.html
  robots.txt  sitemap.xml  CNAME
  css/site.css  css/data-layer.css  css/season.css
  js/site.js  js/data-layer.js  js/archive-filters.js  js/desk.js
  js/holdings.js  js/archive.js
  data/holdings.json
  data/archive.json
  data/performance.json   optional; not present until a verified series exists
  research/edition-template.html
  research/editions/     HTML editions, added after launch
  research/pdf/          matching PDFs, added after launch
  assets/img/            official logo lockups, Option B monogram, favicons, og-card.png
  assets/fonts/          Cormorant Garamond (variable) and Source Sans Pro, subset to WOFF
  README.md
  .gitignore
```

Static HTML and CSS, with a small amount of self-hosted JavaScript. No build step and no analytics. Home and Research include a native newsletter signup that posts to Kit form `10377214`. The footer Subscribe link points to `/research#subscribe`, or to `#subscribe` on pages that already carry the form. Motion respects `prefers-reduced-motion`.

## Data layer

Home and Performance load `css/data-layer.css` and `js/data-layer.js`. Research loads `css/data-layer.css` and `js/archive-filters.js`. The earlier `js/holdings.js` and `js/archive.js` files remain in the repository.

- Home shows a holdings strip labeled **Model portfolio**, read from `data/holdings.json`. The strip carries Margaret's data-surface subtitle and the standalone legend.
- Data surfaces on Performance and the edition template keep this subtitle immediately adjacent to the figures: `Published figures reflect CTQ's hypothetical simulated model portfolio (percentages only), not real-money account performance.`
- Performance reads `data/holdings.json` and, if present, optional `data/performance.json`. Charts are SVG drawn in the browser. The browser never calls a brokerage API.
- `data/performance.json` is not in the repository. Until a verified series is supplied, the cumulative-return chart shows **Data unavailable**.
- Holdings tickers may include symbols such as `BTC/USD` and option symbols such as `ETN270115P00320000`.
- Research archive cadence filters keep the standing edition line.

## Holdings snapshot

The Performance page and the Home holdings strip read `data/holdings.json`. The browser never calls a brokerage API, and the site contains no API credentials.

Schema:

```json
{
  "schema": "ctq-public-holdings",
  "version": 1,
  "status": "available",
  "as_of": "ISO 8601 timestamp",
  "as_of_label": "human-readable Central Time label",
  "model": "hypothetical simulated model portfolio",
  "holdings": [
    {"ticker": "XOM", "book": "Core" | "Tactical" | "Meme", "weight_pct": number, "return_pct": number}
  ]
}
```

`status` is `"available"` or `"unavailable"`. `book` is `"Core"`, `"Tactical"`, or `"Meme"`. The page shows only ticker, book, percent weight, and percent return. Each row expands by click or keyboard to the same fields.

- If `status` is `"unavailable"`, or the file cannot be read, the page shows **Data unavailable**.
- If `status` is `"available"` and `holdings` is empty, the page says there are no open model holdings as of that time.
- `data/holdings.json` is the sanitized snapshot generated on the desk side. It currently records the available snapshot.

To update holdings, replace `data/holdings.json` only. No site rebuild is required.

## Research archive

`research.html` reads `data/archive.json` and lists editions. Cadence filters cover All, Weekly, Monthly, Quarterly, and Annual. Each listed edition can be read inline on the Research page itself, and the matching PDF remains linked. The standing edition line stays with each inline edition. The current index is empty. Reports are not posted until after January 4, 2027.

To add an edition after launch, with Founder approval:

1. Copy `research/edition-template.html` to `research/editions/<id>.html`. Fill the placeholders. Keep the required disclaimer, standalone legend, percentages-only rule, standing AI-and-Founder line, and pre-launch strip until launch. The Research archive also inserts that standing line with each inline edition.
2. Place the matching PDF at `research/pdf/<id>.pdf`.
3. Add an entry to `data/archive.json`:

```json
{
  "id": "weekly-2027-01-09",
  "type": "weekly",
  "title": "Weekly report — January 9, 2027",
  "published": "2027-01-09",
  "html": "research/editions/weekly-2027-01-09.html",
  "pdf": "research/pdf/weekly-2027-01-09.pdf"
}
```

`type` is `weekly`, `monthly`, `quarterly`, or `annual`. Quarterly letters are issued in April, July, and October. The annual letter is issued in January. Do not add actual report content before launch.

## Social accounts

The footer links to the live accounts on X (https://x.com/ColdTapeQuant, labeled @ColdTapeQuant) and LinkedIn (https://www.linkedin.com/company/cold-tape-quantitative/, labeled Cold Tape Quantitative), and includes a Subscribe link for the research letters. Instagram is not active and is not listed.

## Newsletter signup

Home (`/#subscribe`) and Research (`/research#subscribe`) carry a native HTML form for Kit form `CTQ Research Letters — Website` (form ID `10377214`, UID `b3b403b755`). The form posts `email_address` to `https://app.kit.com/forms/10377214/subscriptions`. With JavaScript, `js/site.js` submits the same payload with `fetch` and `Accept: application/json`, then shows: `You're subscribed to Cold Tape Quantitative research letters.` Kit uses instant single opt-in, so no confirmation email is required. Without JavaScript, the browser posts the form to Kit directly.

## Brand

- Kit: Heritage Institutional Serif.
- Colors: midnight navy `#0C1B33`, burnished bronze `#9A7B4F`, archival cream `#FAF8F3`.
- Header/footer wordmark: official lockup, trimmed to its ink bounds and resized (artwork unchanged).
- Hero monogram: **Option B — Bespoke Editorial Ligature**.
- Favicon / Apple touch icon: Option B monogram on cream.
- Type: Cormorant Garamond for headlines and body, Source Sans Pro for labels and navigation. Both are open-source fonts under the SIL Open Font License.

## Compliance rules applied

- Percentages only. No dollar amounts, account balances, share/coin counts, account identifiers, or credentials anywhere in the site.
- Only verified desk data. No verified performance dataset was found, so the performance summary shows "Data unavailable". `data/holdings.json` is the sanitized snapshot generated on the desk side and currently records the available snapshot.
- Standard disclaimer, verbatim:

  > Cold Tape Quantitative ("CTQ") is an independent research publication—not a registered investment adviser, broker-dealer, or fiduciary—published solely for impersonal, educational, and informational purposes under the Publisher's Exemption, not as investment advice or a solicitation. All portfolio weights and returns reflect a hypothetical simulated model portfolio reported strictly in percentages, and simulated performance is not indicative of future results. CTQ or its founder may hold or trade mentioned securities, options, or digital assets in real-money accounts without notice.

- Standalone legend, verbatim:

  > Impersonal research, not advice (non-RIA) · Hypothetical simulated model portfolio (% only) · CTQ or its founder may hold or trade mentioned assets in real-money accounts without notice.

## Domains

- Canonical domain: **coldtapequant.com** (set in each page's `<link rel="canonical">` and in the repository-root `CNAME` file for GitHub Pages).
- Crawl files: `https://coldtapequant.com/robots.txt` and `https://coldtapequant.com/sitemap.xml`.
- Planned: **coldtapequantitative.com** will be bought later and will **redirect to coldtapequant.com**. This is documented only. No DNS or redirect has been configured for that planned domain.

## Repository readiness

This repository is the public static site for Cold Tape Quantitative at `coldtapequant.com`. It contains no secrets and no `.env`. GitHub Pages custom-domain hosting uses the root `CNAME` file.

## Before official launch (checklist)

- Keep the pre-launch ribbon (`.draft-ribbon` block in each page) until the January 4, 2027 launch. Remove it only with Founder approval.
- Seasonal theme: each page currently uses `body.season-newyear` and `css/season.css` for a quiet New Year / 2027 opening-season accent. Remove that body class on every page to turn the theme off.
- Replace "Data unavailable" on the performance page only with verified, percentages-only figures.
- Update holdings by replacing `data/holdings.json` with the sanitized snapshot generated on the desk side. Never place API credentials in the site.
- Add `data/performance.json` only when a verified percentages-only series exists. Do not invent performance figures.
- List only live, confirmed social accounts in the footer.
- Post reports only after January 4, 2027, and only with Founder approval.
- Founder approval is required before any live public change.
