# Morijah Atmodimedjo — Portfolio Site

A fast, static portfolio. No frameworks and no npm dependencies: plain HTML, CSS and a little JavaScript, assembled by one Node script.

## Quick start

```bash
node build.mjs        # builds the site into dist/
node serve.mjs        # preview at http://localhost:8080/morijah-atmodimedjo-projects/
```

Requires Node 18+. Nothing to install.

## Folder map

```
build.mjs            builds src/pages → dist/ (also writes sitemap.xml, robots.txt)
serve.mjs            local preview server (localhost only)
src/layout.mjs       shared <head>, header, footer, site settings (email, LinkedIn, GitHub)
src/pages/           one .html file per page (projects live in src/pages/projects/)
src/data/            chart data, one JSON file per project
src/assets/css/      site.css: design tokens at the top (colors, fonts, spacing)
src/assets/js/       charts.js (SVG chart helpers), main.js (page behavior)
src/assets/img/      headshot, share image (og.png), favicon
tools/               Python scripts that rebuilt chart data from the original course files
```

## Add a new project (about 15 minutes)

1. **Copy a case study.** Duplicate `src/pages/projects/trade-gravity.html` and rename it, e.g. `src/pages/projects/my-project.html`. The URL becomes `/projects/my-project/`.
2. **Edit the first line**, the page's metadata:
   ```html
   <!--meta {"title": "Short title", "description": "Under 160 characters for search and LinkedIn previews.", "nav": "projects"} -->
   ```
3. **Add chart data** (optional). Create `src/data/my-project.json`:
   ```json
   {
     "results": {
       "type": "bars",
       "options": { "min": 0, "max": 100 },
       "highlight": 1,
       "items": [
         { "label": "Before", "value": 40, "display": "40%" },
         { "label": "After",  "value": 65, "display": "65%" }
       ]
     }
   }
   ```
   Put `<!--data:my-project-->` near the top of the page, then place the chart:
   ```html
   <div class="chart" data-chart="spec" data-src="my-project" data-key="results" role="img"
        aria-label="Describe the chart's numbers in words for screen readers."></div>
   ```
   Chart types: `"bars"` (horizontal bars) and `"ci"` (estimate with a confidence interval; see `src/data/gravity.json`).
4. **Add a card** to `src/pages/projects/index.html`. Copy an existing `<a class="card" …>` and set `data-tags` to the filters it should match: `econometrics timeseries ml pricing macro python stata r excel`.
5. **Feature it on Home** (optional): swap one of the three cards in `src/pages/index.html`.
6. Run `node build.mjs`. The build stops with a clear message if the meta line is missing, the description is too long, or a data file is missing.

## Writing rules for this site

- Every number must come from a real file. Log it in `../claims_log.md`.
- Group work says "group" and describes only my part. No classmates' names.
- Skills are labeled by where they were used (coursework / group project / professional), never "expert" or "proficient".
- Headline result: one sentence, 25 words or fewer, plain English. Name the method after explaining it.

## Update the resume

The site serves `src/assets/Morijah-Atmodimedjo-Resume.pdf`, a phone-free copy of the Data Analyst resume. To refresh it, compile the LaTeX source with the phone segment removed and replace that file (keep the same name so links don't break).

## Quality checks before publishing

- Build passes; preview every changed page at phone (375 px), tablet (768 px) and desktop (1440 px) widths.
- Lighthouse (Chrome DevTools → Lighthouse): every category ≥ 90 on mobile and desktop.
- New charts have an `aria-label`, and their key number also appears in the caption text.
