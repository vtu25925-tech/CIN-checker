# CIN and LLPIN checker

Paste CINs or LLPINs, one per line. Each is checked and explained. Plain HTML, CSS and JavaScript, no build step.

## Run
Open `index.html`. Test the rules with `node test.js`.

## Publish on GitHub Pages
1. Create a public repository and upload all the files.
2. Settings > Pages > Deploy from a branch > `main`, `/ (root)` > Save.
3. Open the link in a private window to confirm it works without signing in.

## Files
| File | Job |
|---|---|
| `cin.js` | The rules: tidy the input, identify it, check each part |
| `app.js` | The page: results, filters, paging, CSV |
| `index.html`, `styles.css` | Structure and design |
| `test.js` | Tests with awkward inputs |

## CIN format
`L 17110 MH 1973 PLC 019786`: listing (1), industry (5), state or Registrar (2), year (4), type (3), registration number (6).
LLPIN: 3 letters, 4 digits, such as `AAA-1234`.

## Limits
- Checks the format only, not whether the entity exists. There is no check digit.
- The industry code is shown but not looked up.
- The new 2026 codes MR, ME, UW, WR and DC come from a single source. The page asks users to confirm them on MCA.
- Checks up to 5,000 numbers at a time.

## Sources
- https://www.falconebiz.com/blogs/cin-number-meaning-format-and-state-codes-explained.html
- https://www.bajajfinserv.in/what-is-cin
- https://taxguru.in/company-law/mca-defers-registrar-companies-jurisdictions-16th-february-2026.html
- https://learn.cspratik.com/docs/other-resources/registrar-of-companies-roc-jurisdiction-list-india/
