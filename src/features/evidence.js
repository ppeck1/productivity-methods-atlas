/* The optional local evidence view only renders source text as plain text. */
function evidenceOutcome(wire, docs, mode) {
  const count = wire.context_packs.length;
  const exact = wire.retrieval?.exact_lookup;
  const opened = docs.filter(doc => typeof doc.body === 'string').length;
  const totals = count + ' passage' + (count === 1 ? '' : 's') + ' · ' +
    opened + ' of ' + docs.length + ' source' + (docs.length === 1 ? '' : 's') + ' opened';
  if (exact && exact.state !== 'complete') {
    const limit = exact.reason === 'work_budget' ? 'BOH reached its search limit.' :
      exact.reason === 'field_budget' ? 'Some fields were too large to check.' : 'BOH checked only part of the index.';
    return {
      status: 'Exact search incomplete' + (count ? ' · ' + totals : ''),
      note: limit + (count ? ' More matches may exist.' : ' There may still be a match.'),
      incomplete: true
    };
  }
  if (count) return {status: totals, note: exact ? 'Exact search covered the eligible index.' : ''};
  if (mode === 'strict_answer') return {
    status: 'No eligible reviewed evidence returned.',
    note: 'This mode withholds unreviewed notes. Choose Explore project notes to include advisory sources.'
  };
  return {status: exact ? 'No eligible exact match in the index.' : 'No eligible passages returned for this question.'};
}

function evidenceHighlights(packs) {
  const label = pack => String(pack.heading_path || '').split(' > ').pop().trim();
  const content = packs.filter(pack => pack.text?.trim() && !/^#{1,6}\s+[^\n]+$/.test(pack.text.trim()));
  const primary = content.find(pack => label(pack) === 'Method action') || content[0];
  const caution = content.find(pack => label(pack) === 'Failure condition');
  return [...new Set([primary, caution].filter(Boolean))].map(pack => ({
    title: label(pack) || 'Retrieved passage', value: pack.text, caution: pack === caution
  }));
}

function evidenceSourceNote(doc) {
  if (doc.revision_id != null) {
    if (typeof doc.body !== 'string') return 'The cited revision could not be opened. No current file was substituted.';
    return doc.reader_matches_cited_revision === true ?
      'Verified copy of the cited revision. The current file may differ.' :
      'The cited revision opened, but its contents could not be verified.';
  }
  return typeof doc.body === 'string' ?
    'This citation has no saved revision. The current file may differ from the indexed passages.' :
    'The current file could not be opened. Only the indexed passages are available.';
}

function mountEvidence() {
  if (location.protocol !== 'http:' || location.hostname !== '127.0.0.1') return;

  const section = document.getElementById('boh-evidence');
  const nav = document.getElementById('boh-nav');
  const form = document.getElementById('boh-form');
  const button = document.getElementById('boh-submit');
  const status = document.getElementById('boh-status');
  const results = document.getElementById('boh-results');
  const question = document.getElementById('boh-question');
  const mode = document.getElementById('boh-mode');
  let ready = false;
  function clearPrevious() {
    if (!ready) return;
    results.replaceChildren();
    status.textContent = 'Select Find evidence to run this search.';
  }
  question.addEventListener('input', clearPrevious);
  mode.addEventListener('change', clearPrevious);
  function text(tag, value, parent, className = '') {
    const element = document.createElement(tag);
    element.textContent = String(value ?? '');
    element.className = className;
    parent.appendChild(element);
    return element;
  }
  function render(delivery) {
    const wire = delivery.retrieval_result;
    const docs = delivery.documents;
    if (!wire || !Array.isArray(wire.context_packs) || !Array.isArray(docs)) throw new Error('invalid');
    const packs = wire.context_packs;
    const outcome = evidenceOutcome(wire, docs, mode.value);
    status.textContent = outcome.status;
    if (outcome.note) text('p', outcome.note, results, outcome.incomplete ? 'callout warn' : 'mini');
    const quoted = question.value.trim().match(/^"([^"]+)"$/);
    if (outcome.incomplete && quoted?.[1].trim()) {
      const edit = text('button', 'Remove quotes and edit question', results, 'btn');
      edit.type = 'button';
      edit.addEventListener('click', () => {
        question.value = quoted[1].trim();
        clearPrevious();
        question.focus();
      });
    }
    for (const doc of docs) {
      const matches = packs.filter(pack => pack.doc_id === doc.doc_id);
      const selected = matches.find(pack => pack.citation_uri === doc.citation_uri) || matches[0];
      const card = text('article', '', results, 'card boh-source');
      const labels = [];
      if (doc.do_not_treat_as_canonical) labels.push('Advisory only');
      if (selected?.review_state?.review_count === 0) labels.push('Unreviewed');
      if (doc.authority_state) labels.push(doc.authority_state.replaceAll('_', ' '));
      const current = doc.source_lifecycle?.current_evidence;
      if (current === false || doc.reopening?.is_historical) labels.push('Historical source');
      else if (current === true && !doc.revision_id) labels.push('Current at last indexing');
      if (labels.length) text('p', labels.join(' · '), card, 'boh-label');
      text('h3', doc.citation?.title || 'Source document', card);
      const highlights = evidenceHighlights(matches);
      if (highlights.length) {
        const grid = text('div', '', card, 'boh-highlights');
        for (const item of highlights) {
          const panel = text('div', '', grid, item.caution ? 'boh-caution' : '');
          text('h4', item.title, panel);
          text('p', item.value, panel);
        }
      }
      text('p', evidenceSourceNote(doc), card, 'mini boh-note');
      const citations = text('details', '', card);
      text('summary', 'Indexed passages and citations (' + matches.length + ')', citations);
      text('p', doc.citation?.path || 'Source path unavailable', citations, 'mini boh-path');
      for (const pack of matches) {
        text('p', pack.heading_path || 'Passage', citations, 'boh-heading');
        text('p', pack.text || '(No passage text)', citations, 'boh-passage');
        text('p', pack.citation_uri || doc.doc_id, citations, 'mini boh-path');
      }
      if (typeof doc.body === 'string') {
        const details = text('details', '', card);
        text('summary', doc.revision_id != null ? 'Read cited revision' : 'Read current file', details);
        text('p', doc.citation_uri || doc.doc_id, details, 'mini boh-path');
        const body = text('pre', doc.body, details, 'boh-body');
        body.tabIndex = 0;
      }
    }
    const other = packs.filter(pack => !docs.some(doc => doc.doc_id === pack.doc_id));
    for (const pack of other) text('p', pack.text || '(No passage text)', results, 'boh-passage');
    const warnings = wire.warnings || [];
    const reader = docs.filter(doc => doc.warnings?.length).map(doc => ({
      source: doc.citation?.title || doc.doc_id, warnings: doc.warnings
    }));
    if (warnings.length || reader.length || wire.excluded_summary?.length || wire.gate_result || wire.retrieval?.exact_lookup) {
      const details = text('details', '', results);
      text('summary', 'Search limits, warnings and exclusions', details);
      text('pre', JSON.stringify({
        warnings, reader, exclusions: wire.excluded_summary || [], gate: wire.gate_result,
        exact_lookup: wire.retrieval?.exact_lookup
      }, null, 2), details, 'boh-body').tabIndex = 0;
    }
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!ready || button.disabled || !question.value.trim()) return;
    button.disabled = true;
    question.disabled = true;
    mode.disabled = true;
    results.replaceChildren();
    status.textContent = 'Finding cited evidence…';
    try {
      const response = await fetch('/boh/evidence', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({query: question.value.trim(), mode: mode.value}),
        signal: AbortSignal.timeout(45000)
      });
      if (!response.ok) throw new Error('unavailable');
      render(await response.json());
    } catch (_) {
      results.replaceChildren();
      status.textContent = 'Evidence is unavailable. Check the local BOH connection and try again.';
    } finally {
      button.disabled = !ready;
      question.disabled = false;
      mode.disabled = false;
    }
  });
  fetch('/boh/status', {signal: AbortSignal.timeout(5000)}).then(response => {
    if (!response.ok) throw new Error('unavailable');
    return response.json();
  }).then(value => {
    ready = value.configured === true;
    if (!ready) return;
    button.disabled = false;
    document.getElementById('boh-scope').textContent = 'Connected library · ' + value.scope;
    status.textContent = 'Ready to find evidence.';
    section.hidden = false;
    nav.hidden = false;
    if (location.hash === '#boh-evidence') requestAnimationFrame(() => section.scrollIntoView());
  }).catch(() => {
    // The standalone Atlas stays usable if the optional bridge is unavailable.
  });
}
