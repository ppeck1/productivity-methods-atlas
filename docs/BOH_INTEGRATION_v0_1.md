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
library. At startup the bridge checks the library list for a single visible
match. The panel shows the selected library's display name. A missing or
different scope in the search response stops the lookup before any citation
is opened. The standalone catalog also runs directly from the generated HTML file.

## Evidence behavior

- Open a method or failure pattern and choose **Find evidence for this method**
  or **Find evidence for this pattern**. The Atlas fills in the plain title and
  keeps the current evidence mode. Check the library name and choose **Find
  evidence** to submit. Use the back link to return to that reference.
  Opening another reference's evidence clears the old results and cancels
  the prior browser request. No question or source text travels in a share URL.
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
- The panel highlights a method action and a failure condition when both are
  present. Expand the passage list for each citation or open the full text.
  Counts distinguish returned passages from successfully opened sources.
- A revision-bound citation opens the retained indexed body in the same
  library. The reader checks document, revision, artifact and chunk identity
  and checks the body digest when BOH provides verified metadata. It labels
  unverified copies and never substitutes the latest file on failure.
  Older citations without a revision open the current file with a warning
  that it can differ from the indexed passages.
- Quoted/identifier lookup coverage applies to the eligible indexed snapshot.
  Complete coverage does not mean a complete answer or continuously fresh files.
  If a search reaches a limit, the panel reports incomplete coverage, even
  when zero passages arrive. For a quoted phrase you can remove the quotes,
  check the wording and submit a new ranked search in the same evidence mode.
  The panel never retries in another mode on its own.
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
python -m unittest discover -s tests -p "test_boh*.py"
node --test tests/evidence.test.cjs
```

The tests use a simulated local service and synthetic credentials. They cover
fixed library scope, request validation, unavailable and withheld results,
slow citation reads, retained revision integrity, unavailable revisions,
incomplete exact lookups, upstream failure and offline operation. They require no
live BOH account or library.
