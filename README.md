# Productivity Methods Atlas

[Open the Atlas](https://ppeck.me/demo/productivity-methods-atlas/) · [Try the review queue](https://ppeck.me/demo/productivity-methods-atlas/#playground-value-stream-lean) · [Read the project case study](https://ppeck.me/projects/productivity-methods-atlas/)

Choose a method based on what is getting in the way of the work. The Atlas connects 30 methods and 15 failure patterns to 21 worked cases, including eight interactive playgrounds and three guided practice activities. The examples use fictional data. A simulation illustrates how a choice changes a result under its stated assumptions.

For a quick demonstration, change the review wait in the [museum label exercise](https://ppeck.me/demo/productivity-methods-atlas/#playground-value-stream-lean). Both workflows keep 40 minutes of hands-on work. The waiting time accounts for the difference in turnaround.

## Open the Atlas

Open [`dist/productivity_methods_interactive_atlas_expanded.html`](dist/productivity_methods_interactive_atlas_expanded.html) in a browser. Choose a situation on the overview to see its exercise. The top bar opens search and the full navigation menu. Search from any section to find methods, worked cases, failure patterns, or symptoms. The diagnostic map starts with familiar problems and links directly to relevant methods and cases. The Atlas works directly from the file, with no installation or network connection.

Use the Worked cases filter to find playgrounds, visual activities and sample records. Each case has a miniature diagram and a direct link matching the selected format. The practice activities let you check a loan entry, try a threshold for returned listings and connect three observations to a recommendation. Your answers stay in the open page. Open any method or failure pattern card for an illustrative scenario, practical steps, and a check on the outcome. The Failure Matrix links to the corresponding expanded method references. Source Notes collects background reading and citations for the worked cases.

Every method and failure pattern reference links to a worked case. Filter the case library by topic or format. Where available, the case header links straight to a sample record, annotated visual, or playground. Use Back to return to the case, reference, or featured link you opened from. Method details explain the kind of evidence behind the reference and what it covers.

Start with one of these symptoms from the diagnostic map or Decision Guide.

- **I am doing a lot but not finishing.** opens the Kanban and Theory of Constraints case, with an annotated board and a comparison of work-in-progress limits and review capacity.
- **I keep breaking focus to answer messages.** opens the time-blocking case, with a timeline comparing immediate and batched replies using the same simulated arrivals.
- **I saw one good day after a change.** opens the PDSA case, with a run chart for comparing an isolated dip in rework with a sustained shift.
- **My available focus time has dropped.** opens the State case, with a comparison of keeping the plan and adjusting the deliverable to fit the work block.
- **I keep forgetting, re-deciding, or losing context.** opens the Knowledge case, with a sample decision record and a handoff test.
- **I don’t know who can approve this change.** opens the Authority case, with an exercise for routing requests to an approver, backup, or escalation contact.
- **I spotted a mismatch and the work is about to continue.** opens the Safety case, with a near-miss record and evidence the team needs before releasing the batch.
- **The process keeps breaking in the same place.** opens the Value Stream Mapping and Lean case, with an interactive comparison of hands-on work and waiting before and after a change.

To serve the same build locally, run `python scripts/serve_with_boh.py` and open the printed address. The [optional BOH integration](docs/BOH_INTEGRATION_v0_1.md) adds a local evidence view when configured with a BOH library.

## Source layout

| Path | Ownership |
| --- | --- |
| `data/` | Method records, failure patterns, decision rules, diagnostic lenses, failure matrix, source links, and ingestion metadata |
| `docs/` and `cards/` | Source narrative and independently ingestible GoalCards |
| `src/index.html` and `src/sections/` | Page structure, section markup, and diagram |
| `src/features/` | Catalog search and cards, decision tables, case views and models, map and tab interactions, and optional evidence lookup |
| `src/styles/` | Base styles, shared components, section layouts, and print styles |
| `scripts/build_atlas.py` | Assembles a standalone export from the source files and embeds the JSON data |
| `dist/` | Standalone HTML generated from this revision |
| `index.html` and `demo/index.html` | Forward older GitHub Pages links to the portfolio and keep section bookmarks intact |

The browser uses plain HTML, CSS, SVG, and JavaScript. `src/app.js` initializes the features. Catalog filtering runs independently of the DOM, and the evidence module connects only to the optional local bridge. See the [source-of-truth contract](SOURCE_OF_TRUTH.md) for editing guidance.

Use the [shared case template](docs/CASE_TEMPLATE.md) to add a worked example and, where appropriate, a board or interactive model.

## Build and verify

Run from the project root with Python 3.10 or newer.

```sh
python scripts/build_atlas.py
python scripts/build_atlas.py --check
python -m unittest discover -s tests
```

`--check` verifies that the release matches its source. The test suite checks canonical data, GoalCard parity, the standalone build, and the local evidence bridge with a synthetic upstream service.

Run `node --test` with Node.js 22 or newer to verify search, case previews, evidence links, practice activities and playground models. The standalone Atlas runs without Node.js.

## Publishing

Build and check the export, then copy that file unchanged to `public/demo/productivity-methods-atlas/index.html` in the [portfolio repository](https://github.com/ppeck1/ppeck1.github.io). Run `npm run check` there. After deployment, run `python scripts/check_publication.py` from this repository to compare the published demo with the export and check both older entry points.

The [June release](https://github.com/ppeck1/productivity-methods-atlas/tree/2026-06-18) remains available for comparison.
