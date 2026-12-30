"""Stdlib HTTP evidence client; no BOH imports or operator credentials.

Run: python scripts/boh_consumer.py --base-url http://127.0.0.1:PORT --library-id ID --query TEXT
Set BOH_CONSUMER_TOKEN in the calling process; it is never printed or persisted.
"""
from __future__ import annotations
import argparse
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FutureTimeout
import hashlib
import json
import os
import re
from time import monotonic
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

# Leave five seconds for the bridge to deliver results before the browser aborts.
LOOKUP_BUDGET_SECONDS = 40


class ConsumerError(RuntimeError):
    pass


def document_path(doc_id):
    if (not isinstance(doc_id, str) or not doc_id or len(doc_id) > 200
            or '/' in doc_id or '\\' in doc_id or doc_id in ('.', '..')
            or any(ord(c) < 32 for c in doc_id)):
        raise ValueError('invalid document identity')
    return '/api/docs/' + quote(doc_id, safe='')


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class Client:
    """Loopback-only pilot client; logical library scope is explicit per request."""
    def __init__(self, base_url: str, token: str, timeout: float = 30):
        url = urlsplit(base_url)
        if (url.scheme != 'http' or url.hostname != '127.0.0.1' or not url.port
                or url.username or url.password or url.path not in ('', '/')
                or url.query or url.fragment):
            raise ValueError('a literal loopback HTTP origin with an explicit port is required')
        if not token or any(ord(c) < 33 or ord(c) > 126 for c in token):
            raise ValueError('a nonempty printable retrieval token is required')
        self.base_url = base_url.rstrip('/')
        self._token = token
        self.timeout = timeout
        self._opener = build_opener(ProxyHandler({}), NoRedirect())

    def _request(self, path: str, payload=None, *, text=False):
        body = None if payload is None else json.dumps(payload).encode('utf-8')
        req = Request(self.base_url + path, data=body, headers={
            'X-BOH-Retrieval-Token': self._token, 'Content-Type': 'application/json'})
        try:
            with self._opener.open(req, timeout=self.timeout) as response:
                raw = response.read(4_000_001)
                if len(raw) > 4_000_000:
                    raise ConsumerError('response exceeds pilot size limit')
                value = raw.decode('utf-8')
                return value if text else json.loads(value)
        except HTTPError as exc:
            raise ConsumerError(f'BOH HTTP {exc.code}') from None
        except (URLError, TimeoutError, OSError):
            raise ConsumerError('BOH unavailable or request timed out') from None
        except (UnicodeError, ValueError):
            raise ConsumerError('BOH returned an invalid response') from None

    def libraries(self):
        result = self._request('/api/libraries')
        if not isinstance(result, dict) or not isinstance(result.get('libraries'), list):
            raise ConsumerError('BOH returned an invalid library listing')
        return result['libraries']

    def retrieve(self, query: str, library_id: str, *, mode='exploration', limit=5):
        if not query.strip() or not library_id.strip():
            raise ValueError('query and library_id are required')
        if mode not in ('exploration', 'strict_answer', 'audit_provenance'):
            raise ValueError('unsupported retrieval mode')
        result = self._request('/api/retrieve', {
            'query':query, 'library_id':library_id, 'mode':mode, 'limit':limit,
            'max_context_chars':30000, 'include_lineage':True})
        if not isinstance(result, dict) or not isinstance(result.get('context_packs'), list):
            raise ConsumerError('BOH response lacks context_packs')
        # Preserve every warning, gate, exclusion, coverage and authority field.
        return result

    def read(self, doc_id: str):
        return self._request(document_path(doc_id) + '/content', text=True)

    def read_revision(self, doc_id: str, revision_id: str, library_id: str, *, chunk_id=None):
        """Reopen a retained indexed body in the same scope as its citation."""
        if not isinstance(revision_id, str) or not re.fullmatch(r'[a-f0-9]{64}', revision_id):
            raise ValueError('invalid native revision identity')
        if not isinstance(library_id, str) or not re.fullmatch(r'all|unfiled|lib-[a-f0-9]{12}', library_id):
            raise ValueError('invalid logical library identity')
        params = {'library_id': library_id, 'artifact': 'indexed_body'}
        if chunk_id is not None:
            if (not isinstance(chunk_id, str) or not chunk_id or len(chunk_id) > 200
                    or any(ord(c) < 32 for c in chunk_id)):
                raise ValueError('invalid retained chunk identity')
            params['chunk_id'] = chunk_id
        path = document_path(doc_id) + '/revisions/' + revision_id
        opening = self._request(path + '?' + urlencode(params))
        if (not isinstance(opening, dict) or opening.get('contract') != 'boh-revision-reader-v0.1'
                or opening.get('doc_id') != doc_id or opening.get('revision_id') != revision_id
                or opening.get('requested_artifact') != 'indexed_body'
                or opening.get('requested_chunk_id') != chunk_id):
            raise ConsumerError('BOH returned a mismatched retained revision')
        status = opening.get('status')
        if status not in ('available', 'unavailable', 'integrity_failure', 'too_large'):
            raise ConsumerError('BOH returned an invalid retained revision status')
        if status == 'available':
            body = opening.get('body')
            artifacts = opening.get('artifacts')
            info = artifacts.get('indexed_body') if isinstance(artifacts, dict) else None
            if (not isinstance(body, str) or not isinstance(info, dict)
                    or info.get('integrity') not in ('verified', 'unverified')):
                raise ConsumerError('BOH returned an invalid retained body')
            if (info['integrity'] == 'verified'
                    and hashlib.sha256(body.encode('utf-8')).hexdigest() != info.get('recorded_sha256')):
                raise ConsumerError('BOH returned a retained body digest mismatch')
            cited = opening.get('cited_chunk')
            if chunk_id and (not isinstance(cited, dict) or cited.get('chunk_id') != chunk_id
                             or not isinstance(cited.get('text'), str)):
                raise ConsumerError('BOH returned a mismatched retained chunk')
        return opening

    def lookup(self, query: str, library_id: str, *, mode='exploration', limit=5):
        """Retrieve, then open only included citations; keep both deliveries distinct."""
        deadline = monotonic() + LOOKUP_BUDGET_SECONDS
        # A socket timeout alone can restart as each chunk arrives. Bound the
        # caller's wait even if a document continues streaming past the deadline.
        worker = ThreadPoolExecutor(max_workers=1)

        def bounded(operation, *args, **kwargs):
            remaining = deadline - monotonic()
            if remaining <= 0:
                raise ConsumerError('BOH lookup time budget exhausted')
            try:
                return worker.submit(operation, *args, **kwargs).result(timeout=remaining)
            except FutureTimeout:
                raise ConsumerError('BOH lookup time budget exhausted') from None

        try:
            result = bounded(self.retrieve, query, library_id, mode=mode, limit=limit)
            retrieval = result.get('retrieval')
            filters = retrieval.get('filters') if isinstance(retrieval, dict) else None
            if not isinstance(filters, dict) or filters.get('library_id') != library_id:
                raise ConsumerError('BOH did not confirm the requested library')
            documents = self._documents(result, library_id, bounded)
            return {'contract':'boh-http-consumer-v0.1', 'retrieval_result':result, 'documents':documents}
        finally:
            # A context manager would wait for the in-flight read on exit.
            worker.shutdown(wait=False, cancel_futures=True)

    def _documents(self, result, library_id, bounded):
        # A PlaneCard can precede a bound chunk. Select once, preserving order
        # and keeping the URI and lifecycle from the pack actually opened.
        selected = {}
        for pack in result['context_packs']:
            if not isinstance(pack, dict):
                raise ConsumerError('BOH returned an invalid context pack')
            doc_id = pack.get('doc_id')
            if not doc_id:
                continue
            citation = pack.get('citation')
            if not isinstance(doc_id, str) or (citation is not None and not isinstance(citation, dict)):
                raise ConsumerError('BOH returned an invalid citation')
            previous = selected.get(doc_id)
            if previous is None or ((citation or {}).get('revision_id') is not None
                                    and (previous.get('citation') or {}).get('revision_id') is None):
                selected[doc_id] = pack

        documents = []
        for doc_id, pack in selected.items():
            citation = pack.get('citation') or {}
            document = {
                'doc_id': doc_id, 'citation': citation, 'citation_uri': pack.get('citation_uri'),
                'authority_state': pack.get('authority_state'),
                'do_not_treat_as_canonical': pack.get('do_not_treat_as_canonical'),
                'source_lifecycle': pack.get('source_lifecycle'),
                'reader_matches_indexed_source_hash': 'unknown',
                'warnings': ['Current file text has not been verified against the indexed source hash.'],
            }
            try:
                revision_id = citation.get('revision_id')
                if revision_id is None:
                    body = bounded(self.read, doc_id)
                else:
                    document.update(revision_id=revision_id, do_not_treat_as_canonical=True,
                                    reader_matches_indexed_source_hash='not_applicable',
                                    reader_matches_cited_revision=False,
                                    warnings=['Retained history only. No current-file fallback.'])
                    if (citation.get('representation') != 'indexed_body'
                            or citation.get('doc_id', doc_id) != doc_id):
                        raise ConsumerError('Invalid retained citation')
                    chunk_id = citation.get('chunk_id', pack.get('chunk_id'))
                    if pack.get('chunk_id') is not None and pack['chunk_id'] != chunk_id:
                        raise ConsumerError('Inconsistent retained chunk identity')
                    opening = bounded(self.read_revision, doc_id, revision_id, library_id, chunk_id=chunk_id)
                    # The full body belongs only in document.body. Exclude
                    # duplicate chunks, private policy records and raw data.
                    document['reopening'] = {key: opening.get(key) for key in (
                        'status', 'fidelity', 'is_historical', 'exact_original_verified')}
                    if isinstance(opening.get('warnings'), list):
                        document['warnings'].extend(w for w in opening['warnings'] if isinstance(w, str))
                    if opening['status'] != 'available':
                        raise ConsumerError('Retained artifact: ' + opening['status'])
                    body = opening['body']
                    verified = opening['artifacts']['indexed_body']['integrity'] == 'verified'
                    document['reader_matches_cited_revision'] = True if verified else 'unverified'
                document.update(body=body, body_sha256=hashlib.sha256(body.encode('utf-8')).hexdigest())
            except (ConsumerError, ValueError) as exc:
                document.update(body=None, error=str(exc))
            documents.append(document)
        return documents


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base-url', required=True)
    parser.add_argument('--library-id', required=True)
    parser.add_argument('--query', required=True)
    parser.add_argument('--mode', default='exploration',
                        choices=['exploration','strict_answer','audit_provenance'])
    args = parser.parse_args()
    try:
        result = Client(args.base_url, os.environ.get('BOH_CONSUMER_TOKEN', '')).lookup(
            args.query, args.library_id, mode=args.mode)
    except (ValueError, ConsumerError) as exc:
        parser.exit(2, str(exc)+'\n')
    # ASCII JSON round-trips Unicode even under Windows redirected cp1252 and -I.
    print(json.dumps(result, ensure_ascii=True, indent=2))


if __name__ == '__main__':
    main()
