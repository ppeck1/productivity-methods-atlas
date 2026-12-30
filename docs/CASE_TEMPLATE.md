# Shared case template

Define a case in `data/cases.json`. List the GoalCard IDs of the methods the example applies. Each listed method reference links to the case, and the case links back to those methods. When a case illustrates a failure pattern, add its ID to `caseIds` in `data/failure_references.json`. Feature the case on a map lens or Decision Guide row when it is a useful first example for that symptom. Keep the public fragment `#case-<id>` stable when editing the title.

| Field | Purpose |
| --- | --- |
| `id`, `title`, `summary` | Stable lowercase slug, reader-facing title, and short introduction |
| `methodIds` | Related GoalCard IDs used to link back to the method catalog |
| `searchTerms` | Optional phrases a visitor might use to find the case |
| `example` | Setting, decision, ordered steps, interpreted result, and limits |
| `artifact` | Optional sample record with a `title` and ordered `fields` containing a `label` and `value` |
| `visual` | Optional annotated figure with a `type`, `title`, `caption`, and type-specific data |
| `sources` | Source label, URL, and a note about what the source supports |
| `model` | Optional registered simulation or decision exercise, with its own fixture and any controls or preset |
| `board` | Optional model snapshot with a selected day and a note for each stage |

The shared HTML template and renderer in `src/sections/cases.html` and `src/features/cases.js` handle the reading order, same-page links, sample record, source notes, board, and playground slot. Use the sample record when the reader benefits from seeing the completed decision, handoff, or release evidence. A reading-only case can omit the model and board.

The first case uses the `kanban-flow` model. Its fixture defines the simulation window, arrivals, and drafting capacity. It declares the fixed baseline, the default adjustable scenario, and each allowed control range. The board shows a baseline snapshot, while the playground compares the live scenario against that same baseline. Label modeled outcomes as simulated, describe the queue rules, and report both finished and unfinished work alongside the timing measures.

The `time-blocking` model compares two reply policies within one fixture. The fixture supplies the shared focus block, message arrivals, reply duration, and named reply schedules. The preset selects a schedule and a refocus time. Both policies use that refocus assumption. Show the minute scale and the delay from arrival to completed reply, and report unanswered messages separately.

The `pdsa-run-chart` model uses one baseline and equal-length follow-up scenarios. Each observation supplies `reworked` and `reviewed` counts. The model freezes the median from the baseline, then checks the displayed follow-up for the configured `shiftLength` on either side. Observations on the median do not count toward a shift. The preset selects how many follow-up days to reveal. Keep the chart scale fixed as the visible period changes and retain the counts behind each rate.

The `state-capacity` fixture supplies the work-block length, full brief and smaller summary durations, and routine queue length. The `focusMinutes` control varies the time available for demanding work. Both plans show the deliverable, routine work handled, and unallocated time. The smaller summary assumes an agreed change in scope.

The `authority-routing` fixture lists the driver, escalation contact, informed team, and the approver and backup for each decision type. Each route names its approver and backup or marks either as `null`. The controls select the decision and approver availability. Show the authorized owner when there is one and the escalation contact when the decision is on hold.

The `value-stream` fixture lists each work stage, its hands-on minutes, and its current and proposed wait before that stage. A stage can use `waitLabel` to name an otherwise fixed wait in the playground explanation. The `waitMinutes` control changes one proposed wait. Keep the current workflow and all hands-on durations fixed. Use a common scale across both workflows, and report waiting, work, and elapsed time explicitly.

Decision exercises can register a `mount` function without a simulation. `beforeExample` places the interaction before the worked answer. The `cynefin-ooda` fixture holds fixed invitation counts and the subset of readers who asked about dropping off an item. The `eisenhower-smart` fixture holds today’s capacity, estimated task minutes, the case’s priority choices, goal options, and fictional baseline and trial observations.

Annotated figures appear after the case setting and decision, before the steps. The `form-comparison` type compares field guidance and observed outcomes. The `intake-breakdown` type shows pooled, split, and pilot counts with the follow-up threshold. The `evidence-map` type connects source notes to one recommendation and follow-up check. Keep labels, denominators, and interpretation available as text. Keep limitations visible beside a visual that could suggest a causal result.

Register a playground in `src/app.js` or an annotated visual in `src/features/annotated-case-visuals.js` and add its data validation in `scripts/case_content.py`. Rebuild with `python scripts/build_atlas.py`, then verify the release with `python scripts/build_atlas.py --check`.
