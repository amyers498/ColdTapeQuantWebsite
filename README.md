# Cold Tape Quantitative — website (pre-launch draft)

Status: **Draft for Founder review. Not for publication.** This draft is stored in the private GitHub repository `amyers498/ColdTapeQuantWebsite`. It has not been deployed or published publicly.
Public launch: Monday, January 4, 2027. Reports are not posted until after launch.

## Preview locally

From this folder (`/workspace/ctq/site`):

```bash
cd /workspace/ctq/site
python3 -m http.server 8765 --bind 127.0.0.1
```

Then open http://127.0.0.1:8765/ in a browser. Opening `index.html` directly from disk also works, because every path is relative.

## Pages

| File | Page | Contents |
|---|---|---|
| `index.html` | Home | Identity statement, launch date, what CTQ publishes, principles (written down, checked afterward, percentages only), cadence summary, accountability band. |
| `research.html` | Research & Publications | Pre-launch status (no reports posted until after January 4, 2027), planned cadence table (regular weekly report; monthly; quarterly in April, July, October; annual in January), edition structure from the editorial template, teaser note (teasers begin once social accounts are up; no social links), empty archive. No report bodies. |
| `performance.html` | Performance | Hypothetical paper model portfolio, percentages-only surface. Every figure shows **Data unavailable** because no verified performance dataset exists yet. Reporting standard, full Publisher's Exemption disclaimer and standalone legend. |
| `about.html` | About & Method | Independent research desk, focus areas (Energy; Power & Infrastructure; Industrials & AI Physical Infrastructure), method, model portfolio books. |
| `disclosures.html` | Disclosures | Standard Publisher's Exemption disclaimer, impersonal/educational statement, hypothetical paper model explanation, real-money holdings sentence, verification policy, standalone legend. |
| `404.html` | Not found | Simple not-found page using the same header and footer. |

Every page carries the full standard disclaimer and the standalone legend in the footer, a "Pre-launch draft" ribbon, and `<meta name="robots" content="noindex, nofollow">`.

## Structure

```
site/
  index.html  research.html  performance.html  about.html  disclosures.html  404.html
  css/site.css
  assets/img/    official logo lockups, Option B monogram, favicons (derived from brand/official)
  assets/fonts/  Cormorant Garamond (variable) and Source Sans Pro, subset to WOFF
  README.md
  .gitignore
```

Static HTML and CSS only. No JavaScript, no build step, no third-party requests, no analytics, no forms.

## Brand

- Kit: Heritage Institutional Serif, `/workspace/ctq/brand/official/`.
- Colors: midnight navy `#0C1B33`, burnished bronze `#9A7B4F`, archival cream `#FAF8F3`.
- Header/footer wordmark: official lockup `ctq_official_transparent_navy.png` / `ctq_official_transparent_white.png`, trimmed to its ink bounds and resized (artwork unchanged).
- Hero monogram: **Option B — Bespoke Editorial Ligature**, from `ctq_official_avatar_transparent_navy.png`.
- Favicon / Apple touch icon: Option B monogram on cream, from `ctq_official_avatar_cream.png`.
- Type: Cormorant Garamond for headlines and body, Source Sans Pro for labels and navigation. These are the families used by the launch teaser cards (`brand/launch_teasers/build_launch_teasers.py`). Both are open-source fonts under the SIL Open Font License.

## Compliance rules applied

- Percentages only. No dollar amounts, account balances, share/coin counts, account identifiers, or credentials anywhere in the site. `/workspace/ctq/.env` was not read into or copied to the site.
- Only verified desk data. No verified performance dataset was found, so the performance page shows "Data unavailable". The Issue 00 mock figures are labeled illustrative placeholder data and were not used.
- Standard disclaimer, verbatim from `drive_sync/01_Research_Letters/CTQ_editorial_template.md`:

  > Cold Tape Quantitative ("CTQ") is an independent research publication—not a registered investment adviser, broker-dealer, or fiduciary—published solely for impersonal, educational, and informational purposes under the Publisher's Exemption, not as investment advice or a solicitation. All portfolio weights and returns reflect a hypothetical paper-trading model portfolio reported strictly in percentages, and simulated performance is not indicative of future results. CTQ or its founder may hold or trade mentioned securities, options, or digital assets in real-money accounts without notice.

- Standalone legend, verbatim:

  > Impersonal research, not advice (non-RIA) · Hypothetical paper model (% only) · CTQ or its founder may hold or trade mentioned assets in real-money accounts without notice.

## Domains

- Canonical domain: **coldtapequant.com** (set in each page's `<link rel="canonical">`).
- Planned: **coldtapequantitative.com** will be bought later and will **redirect to coldtapequant.com**. This is documented only. No DNS, redirect, or hosting has been configured.

## Repository readiness

This draft is stored on `main` in the private GitHub repository `amyers498/ColdTapeQuantWebsite`. It contains no secrets and no `.env`. The repository is private, GitHub Pages is off, and the site has not been deployed or published publicly.

## Before public launch (checklist)

- Keep the "Pre-launch draft" ribbon (`.draft-ribbon` block in each page) and the `noindex, nofollow` tag until the January 4, 2027 launch. Remove them only with Founder approval.
- Replace "Data unavailable" on the performance page only with verified, percentages-only figures.
- Add social links only after official accounts exist and are confirmed.
- Founder approval is required before any live public change.
