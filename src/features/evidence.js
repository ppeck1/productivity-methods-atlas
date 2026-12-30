/* Optional local evidence view. Returned source text is never interpreted as HTML. */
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
    status.textContent = 'Find evidence to apply this question and evidence mode.';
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
    const coverage = wire.retrieval?.exact_lookup?.state || 'unknown';
    const packs = wire.context_packs;
    text('p', 'Methods Atlas · Indexed search coverage: ' + coverage +
      '. This describes the indexed sources, not whether the answer is complete.', results, 'mini');
    if (!packs.length) {
      text('p', mode.value === 'strict_answer'
        ? 'No eligible reviewed evidence. Unreviewed project notes may be withheld in this mode.'
        : 'No eligible evidence found for this question in Methods Atlas.', results, 'callout warn');
    }
    if (docs.length) {
      text('p', docs.length + ' cited source document' + (docs.length === 1 ? '' : 's') +
        '. Read the guidance and cautions before choosing a method.', results);
      text('p', 'Advisory project sources. Source text is read from the current file; it has not been verified against the indexed source hash.',
        results, 'callout warn');
    }
    for (const doc of docs) {
      const card = text('article', '', results, 'card boh-source');
      text('h3', doc.citation?.title || 'Source document', card);
      text('p', doc.citation?.path || 'Source path unavailable', card, 'mini boh-path');
      const state = doc.source_lifecycle?.current_evidence;
      text('p', (doc.do_not_treat_as_canonical ? 'Advisory · ' : '') +
        (state === true ? 'Current at last indexing' : state === false ? 'Historical source' : 'Index freshness unknown'), card, 'mini');
      const citation = packs.find(pack => pack.doc_id === doc.doc_id);
      text('p', 'Citation: ' + (citation?.citation_uri || doc.doc_id), card, 'mini boh-path');
      if (typeof doc.body === 'string') {
        const details = text('details', '', card);
        details.open = true;
        text('summary', 'Read source guidance and cautions', details);
        text('pre', doc.body, details, 'boh-body');
      } else text('p', 'The cited source could not be opened. Its content is unavailable.', card, 'callout warn');
    }
    if (packs.length) {
      const details = text('details', '', results);
      text('summary', 'Initial retrieved passages (' + packs.length + ')', details);
      for (const pack of packs) text('pre', pack.text || '(No passage text)', details, 'boh-body');
    }
    const warnings = wire.warnings || [];
    if (warnings.length || wire.excluded_summary?.length) {
      const details = text('details', '', results);
      text('summary', 'Evidence warnings and exclusions', details);
      text('pre', JSON.stringify({warnings, exclusions: wire.excluded_summary || [], gate: wire.gate_result || {}}, null, 2),
        details, 'boh-body');
    }
    status.textContent = packs.length ? 'Evidence lookup complete. Review the cited sources below.' : 'No eligible evidence returned.';
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!ready || !question.value.trim()) return;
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
    status.textContent = 'Ready to look up advisory evidence in Methods Atlas.';
    section.hidden = false;
    nav.hidden = false;
    if (location.hash === '#boh-evidence') requestAnimationFrame(() => section.scrollIntoView());
  }).catch(() => {
    // The standalone Atlas stays usable if the optional bridge is unavailable.
  });
}
