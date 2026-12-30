# Methods Atlas BOH integration v0.1

The generated Atlas includes an optional **Evidence** panel. Ask a question such
as "When should I use Kanban, and what should I avoid?" and read the cited source
guidance. It does not generate an answer or promote project notes to authority.

## Start a connected view

This optional view needs a running local Bag of Holding (BOH) service with an
indexed library. The Atlas itself works offline without a service or credential.

With the retrieval credential already supplied securely to the process through
`BOH_CONSUMER_TOKEN`, run the following command from the project root.

```powershell
python scripts/serve_with_boh.py --boh-url http://127.0.0.1:BOH_PORT --library-id LIBRARY_ID
```

Replace `BOH_PORT` with the service port and `LIBRARY_ID` with its logical library
ID (`lib-` followed by 12 lowercase hexadecimal digits). Open the printed local
address, then choose **Evidence**. The default Atlas port is 8766. `--port 0`
selects an available port. Stop the server with Ctrl+C. The credential must be a
retrieval credential, never an operator token. Keep its value out of files,
command arguments, browser storage and saved reports.

Without BOH options, `python scripts/serve_with_boh.py` serves the standalone
Atlas. The Evidence section appears when the local bridge reports a configured
library. The standalone catalog also runs directly from the generated HTML file.

## Evidence behavior

- Explore project notes includes eligible advisory drafts. Reviewed evidence
  only uses BOH strict-answer mode, which withholds the current unreviewed notes.
- The panel preserves citations, authority/lifecycle labels, indexed coverage,
  warnings and exclusions. It shows when eligible sources are absent, withheld,
  or unavailable. Editing a question or mode clears the previous evidence.
- The initial lookup and all cited documents share a 40-second wait budget.
  If a slow citation uses the remaining time, the panel still receives the
  initial passages, warnings and completed documents. Unfinished citations
  appear as unavailable. A read already in progress may finish in the
  background. The browser stops waiting after 45 seconds.
- The panel shows initial passages separately from the current source text.
  A visible warning explains that the reader cannot verify an exact match
  with the indexed file.
- Quoted/identifier lookup coverage applies to the eligible indexed snapshot.
  Complete coverage does not mean a complete answer or continuously fresh files.
- The panel renders source text literally with `textContent`. The bridge keeps
  the retrieval credential out of browser responses.

## Implementation and boundaries

`scripts/boh_consumer.py` uses Python's standard library to retrieve initial
passages and read each unique citation through the local BOH HTTP API.

`scripts/serve_with_boh.py` binds only 127.0.0.1. The upstream origin and library
are fixed at startup. Browser requests cannot override them, provide an operator
token or request filesystem/API mutation routes. Host and Origin checks reject
other browser origins. The bridge limits request size, sanitizes errors and
disables response caching. Use it on a trusted local machine. Logical library
filters do not enforce access control between users.

`src/sections/evidence.html` holds the panel markup and
`src/features/evidence.js` owns its interactions. `scripts/build_atlas.py`
embeds both in the standalone release.

## Validation

```powershell
python scripts/build_atlas.py
python scripts/build_atlas.py --check
python -m unittest discover -s tests -p test_boh_integration.py
node --check src/features/evidence.js
```

The tests use a simulated local service and synthetic credentials. They cover
fixed library scope, request validation, unavailable and withheld results,
slow citation reads, upstream failure and offline operation. They require no
live BOH account or library.
