# MyBonsai – storefront assets

Code, styles and images for the MyBonsai online shop (Ecwid store with Instant Site), plus the weekly species alert job.

This repository is public: jsDelivr serves the files from tagged releases. Never put secret keys, passwords or customer data here.

## What is here

| Path | What it is | How it is used |
| --- | --- | --- |
| `mybonsai-config.js` | Settings: store, categories (by URL slug), species, delivery days, menu, footer, legal links, tracking. | Loaded by the Ecwid BODY code as `mybonsai-config.min.js` |
| `mybonsai.js` | Storefront modules: header search, category and product pages, care guides, follow a species, tree finder, cart and checkout helpers. Each module can be switched off in `mybonsai-config.js` → `modules`. | Loaded by the Ecwid BODY code as `mybonsai.min.js` |
| `mybonsai.css` | All site styles. | Loaded by the Ecwid HEAD code as `mybonsai.min.css` |
| `img/` | Images used in the Instant Site custom sections. | Linked from the sections |
| `jobs/species-digest.mjs`, `jobs/digest-config.json` | Species alert job and its rules. | Run by GitHub Actions |
| `.github/workflows/species-digest.yml` | Schedule and manual run for the job. | GitHub Actions |

jsDelivr minifies the files itself: `https://cdn.jsdelivr.net/gh/DarkMoinar/mybonsai@<version>/mybonsai.min.js` (same for `.min.css` and `mybonsai-config.min.js`).

## Releasing a new version

1. Upload the changed files → Commit changes.
2. Releases → Draft a new release → new tag (for example `1.0.28`) → Publish release.
3. Ecwid: put the new version number in the HEAD code (CSS) and the BODY code (config and JS).
4. Check the live site. Every release stays available, so rolling back means putting the previous version number back.

## Species alerts

Customers follow a species with an Omnisend form, which tags them `follows-<species>`.

- Every Thursday the job checks at 11:00 UK time and sends at 12:00 UK time (GMT and BST handled).
- A follower gets one email when at least 3 new in-stock trees have arrived in the species they follow: up to 5 newest trees, at most once every 60 days.
- The job sends the Omnisend event `species alert`; the Omnisend automation for that event sends the email with 1–5 tree cards.
- Rules live in `jobs/digest-config.json`: `min_trees`, `max_trees_in_email`, `min_days_between`, `schedule`.
- Manual run: Actions → Species alert digest → Run workflow. `dry_run: true` lists who would get an email and sends nothing; `test_email` sends one sample email to that address only.
- Secret: `OMNISEND_API_KEY` (Settings → Secrets and variables → Actions). The Ecwid token in the workflow is the public, read-only storefront token.
- GitHub switches off schedules in public repositories after 60 days without commits; the workflow re-enables itself on every run, so no action is needed.
