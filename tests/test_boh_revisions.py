"""Synthetic revision-reader deliveries. No service or private source is used."""
import hashlib
from pathlib import Path
import sys
import unittest
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from boh_consumer import Client, ConsumerError


SCOPE = 'lib-0123456789ab'
REVISION = 'a' * 64
CHUNK = 'shelf 1/#part'
BODY = 'Résumé of the first edition.'


def passage():
    return {
        'doc_id': 'book', 'chunk_id': CHUNK, 'citation_uri': 'boh://book#' + CHUNK,
        'citation': {'doc_id': 'book', 'chunk_id': CHUNK, 'revision_id': REVISION,
                     'representation': 'indexed_body'},
        'text': 'Résumé', 'do_not_treat_as_canonical': False,
    }


def opening(**overrides):
    return {
        'contract': 'boh-revision-reader-v0.1', 'doc_id': 'book', 'revision_id': REVISION,
        'requested_artifact': 'indexed_body', 'requested_chunk_id': CHUNK,
        'status': 'available', 'fidelity': 'indexed_snapshot', 'body': BODY,
        'is_historical': True, 'exact_original_verified': False,
        'cited_chunk': {'chunk_id': CHUNK, 'text': 'Résumé'},
        'artifacts': {'indexed_body': {
            'integrity': 'verified', 'recorded_sha256': hashlib.sha256(BODY.encode()).hexdigest(),
        }},
        'warnings': ['retained_history_not_current_guidance'],
        'current_policy': {'certificate': 'unneeded detail'},
        **overrides,
    }


class RevisionTests(unittest.TestCase):
    def setUp(self):
        self.client = Client('http://127.0.0.1:8765', 'synthetic-test')

    def lookup(self, response, packs=None):
        wire = {'context_packs': [passage()] if packs is None else packs,
                'retrieval': {'filters': {'library_id': SCOPE}}}
        with patch.object(self.client, 'retrieve', return_value=wire), \
                patch.object(self.client, '_request', side_effect=[response]) as request, \
                patch.object(self.client, 'read', side_effect=AssertionError('unexpected current file')):
            result = self.client.lookup('book', SCOPE)
        self.assertEqual(result['retrieval_result'], wire)
        self.assertEqual(len(result['documents']), 1)
        return result['documents'][0], request

    def test_prefers_bound_citation_and_reopens_once_with_exact_scope(self):
        earlier = {'doc_id': 'book', 'citation_uri': 'boh://book#card'}
        doc, request = self.lookup(opening(), [earlier, passage(), passage(), earlier])
        request.assert_called_once()
        uri = urlsplit(request.call_args.args[0])
        self.assertEqual(uri.path, '/api/docs/book/revisions/' + REVISION)
        self.assertEqual(parse_qs(uri.query), {
            'library_id': [SCOPE], 'chunk_id': [CHUNK], 'artifact': ['indexed_body'],
        })
        self.assertEqual(doc['citation_uri'], passage()['citation_uri'])
        self.assertTrue(doc['do_not_treat_as_canonical'])
        self.assertEqual(doc['reader_matches_indexed_source_hash'], 'not_applicable')
        self.assertIs(doc['reader_matches_cited_revision'], True)
        self.assertEqual(doc['body'], BODY)
        self.assertIn('retained_history_not_current_guidance', doc['warnings'])
        self.assertEqual(doc['reopening'], {
            'status': 'available', 'fidelity': 'indexed_snapshot',
            'is_historical': True, 'exact_original_verified': False,
        })

    def test_unverified_retained_body_keeps_its_warning(self):
        doc, _ = self.lookup(opening(artifacts={'indexed_body': {'integrity': 'unverified'}},
                                     fidelity='unverified_indexed_snapshot'))
        self.assertEqual(doc['body'], BODY)
        self.assertEqual(doc['reader_matches_cited_revision'], 'unverified')

    def test_no_fallback_or_unvalidated_body_on_failure(self):
        for field, value in (
            ('contract', 'unknown'), ('doc_id', 'other'), ('revision_id', 'b' * 64),
            ('requested_artifact', 'raw_bytes'), ('requested_chunk_id', 'other'),
            ('body', 'modified'), ('body', None), ('cited_chunk', {'chunk_id': 'other', 'text': 'old'}),
            ('cited_chunk', None), ('artifacts', {}), ('status', 'unexpected'),
            ('status', 'too_large'), ('status', 'unavailable'), ('status', 'integrity_failure'),
        ):
            with self.subTest(field=field, value=value):
                doc, request = self.lookup(opening(**{field: value}))
                request.assert_called_once()
                self.assertIsNone(doc['body'])
                self.assertIs(doc['reader_matches_cited_revision'], False)
                self.assertTrue(doc['error'])
        doc, _ = self.lookup(ConsumerError('BOH HTTP 404'))
        self.assertEqual(doc['error'], 'BOH HTTP 404')
        self.assertIsNone(doc['body'])

    def test_bad_binding_is_rejected_before_document_request(self):
        for field, value in (('representation', 'raw_bytes'), ('doc_id', 'other'),
                             ('revision_id', 'bad-id'), ('chunk_id', 'wrong')):
            with self.subTest(field=field):
                pack = passage()
                pack['citation'][field] = value
                doc, request = self.lookup(opening(), [pack])
                request.assert_not_called()
                self.assertIsNone(doc['body'])
                self.assertTrue(doc['error'])

    def test_bound_read_obeys_original_deadline(self):
        with patch('boh_consumer.monotonic', side_effect=[0, 0, 41]):
            doc, request = self.lookup(opening())
        request.assert_not_called()
        self.assertIn('budget exhausted', doc['error'])
        self.assertIsNone(doc['body'])

    def test_unversioned_citation_still_reads_current_file_with_warning(self):
        pack = {'doc_id': 'legacy', 'citation': {'revision_id': None}, 'citation_uri': 'boh://legacy'}
        wire = {'context_packs': [pack], 'retrieval': {'filters': {'library_id': SCOPE}}}
        with patch.object(self.client, 'retrieve', return_value=wire), \
                patch.object(self.client, '_request', return_value='current text') as request:
            doc = self.client.lookup('legacy', SCOPE)['documents'][0]
        request.assert_called_once_with('/api/docs/legacy/content', text=True)
        self.assertEqual(doc['body'], 'current text')
        self.assertEqual(doc['reader_matches_indexed_source_hash'], 'unknown')
        self.assertNotIn('reader_matches_cited_revision', doc)
        self.assertTrue(doc['warnings'])

    def test_revision_is_not_opened_for_a_different_scope(self):
        wire = {'context_packs': [passage()], 'retrieval': {'filters': {'library_id': 'all'}}}
        with patch.object(self.client, 'retrieve', return_value=wire), \
                patch.object(self.client, '_request') as request:
            with self.assertRaises(ConsumerError):
                self.client.lookup('book', SCOPE)
            request.assert_not_called()


if __name__ == '__main__':
    unittest.main()
