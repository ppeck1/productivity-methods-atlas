"""Local bridge boundaries; stdlib unittest, no BOH DB or real credentials."""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import json
from pathlib import Path
import sys,threading,unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request,ProxyHandler,build_opener
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from serve_with_boh import AtlasServer
from boh_consumer import Client, ConsumerError


LIBRARY = {'id': 'lib-0123456789ab', 'name': 'Workshop Shelf',
           'prefix': 'private/folder/', 'count': 3}
RETRIEVAL = {'filters': {'library_id': LIBRARY['id']}, 'exact_lookup': {'state': 'partial'}}


class LibrarySelectionTests(unittest.TestCase):
    def setUp(self):
        self.client = Client('http://127.0.0.1:8765', 'synthetic-test')

    def test_bad_id_rejected_before_any_request(self):
        with patch.object(self.client, '_request') as request:
            for bad in (None, '', 'all', 'unfiled', 'lib-short', 42):
                with self.subTest(library_id=bad), self.assertRaises(ValueError):
                    AtlasServer(0, self.client, bad)
            request.assert_not_called()

    def test_only_one_visible_named_library_can_start_the_bridge(self):
        for entries in ([], [dict(LIBRARY, id='lib-111111111111')], [LIBRARY, LIBRARY],
                        [dict(LIBRARY, hidden=True)], [dict(LIBRARY, hidden='false')],
                        [dict(LIBRARY, name=' ')], [dict(LIBRARY, name=LIBRARY['id'])],
                        [dict(LIBRARY, name=self.client.base_url)]):
            with self.subTest(entries=entries), patch.object(self.client, 'libraries', return_value=entries):
                with self.assertRaises(ValueError):
                    AtlasServer(0, self.client, LIBRARY['id'])

    def test_missing_or_malformed_listing_prevents_startup(self):
        for data in (None, {}, {'libraries': {}}, {'libraries': [None]}):
            with self.subTest(data=data), patch.object(self.client, '_request', return_value=data):
                with self.assertRaises(ConsumerError):
                    AtlasServer(0, self.client, LIBRARY['id'])


class IntegrationTests(unittest.TestCase):
    def setUp(self):
        self.requests=[]
        requests=self.requests
        class Upstream(BaseHTTPRequestHandler):
            def log_message(self,*_):pass
            def do_POST(self):
                data=json.loads(self.rfile.read(int(self.headers['Content-Length'])))
                requests.append({'data':data,'headers':dict(self.headers)})
                if data['query']=='failure':
                    self.send_response(403);self.end_headers();self.wfile.write(b'private upstream body');return
                packs=[] if data['query']=='missing' or data['mode']=='strict_answer' else [{
                    'doc_id':'source-doc','text':'Kanban guidance','citation_uri':'boh://source-doc#chunk',
                    'citation':{'title':'Kanban','path':'methods-atlas/cards/kanban.md','source_hash':'indexed-hash'},
                    'authority_state':'non_authoritative','do_not_treat_as_canonical':True,
                    'source_lifecycle':{'current_evidence':True}}]
                result={'context_packs':packs,'warnings':['do_not_treat_as_canonical'],
                    'excluded_summary':['unreviewed'] if not packs else [],
                    'retrieval':RETRIEVAL}
                self.send_response(200);self.end_headers();self.wfile.write(json.dumps(result).encode())
            def do_GET(self):
                requests.append({'path':self.path,'headers':dict(self.headers)})
                self.send_response(200);self.end_headers()
                if self.path == '/api/libraries':
                    entries = [dict(LIBRARY, id='lib-111111111111', name='Other'), LIBRARY]
                    self.wfile.write(json.dumps({'libraries': entries}).encode())
                    return
                self.wfile.write('Limit work in progress. <img src=x onerror=alert(1)> café'.encode())
        self.upstream=ThreadingHTTPServer(('127.0.0.1',0),Upstream)
        self.client=Client(f'http://127.0.0.1:{self.upstream.server_port}','synthetic-retrieval-only')
        self.threads=[]
        def start(server):
            thread=threading.Thread(target=server.serve_forever, args=(0.05,), daemon=True)
            thread.start();self.threads.append(thread)
        start(self.upstream)
        self.bridge = AtlasServer(0, self.client, LIBRARY['id'])
        self.assertEqual([r['path'] for r in self.requests], ['/api/libraries'])
        self.requests.clear()
        start(self.bridge)
        self.opener=build_opener(ProxyHandler({}))
    def tearDown(self):
        for server in (self.bridge,self.upstream):server.shutdown();server.server_close()
        for thread in self.threads:thread.join(2)
    def request(self,path='/boh/evidence',data=None,origin=None,headers=None):
        body=json.dumps(data).encode() if data is not None else None
        hdr={'Origin':self.bridge.origin if origin is None else origin,'Content-Type':'application/json'}
        hdr.update(headers or {})
        req=Request(self.bridge.origin+path,data=body,headers=hdr)
        try:
            with self.opener.open(req,timeout=5) as response:return response.status,response.read(),dict(response.headers)
        except HTTPError as exc:return exc.code,exc.read(),dict(exc.headers)
    def test_question_citations_warnings_reader(self):
        code,body,headers=self.request(data={'query':'When should I use Kanban?'})
        self.assertEqual(code,200)
        value=json.loads(body)
        self.assertEqual(value['retrieval_result']['retrieval']['exact_lookup']['state'],'partial')
        self.assertEqual(value['documents'][0]['reader_matches_indexed_source_hash'],'unknown')
        self.assertIn('<img',value['documents'][0]['body'])
        self.assertEqual(self.requests[0]['data']['library_id'],'lib-0123456789ab')
        self.assertEqual(headers['Cache-Control'],'no-store')
        self.assertNotIn(b'synthetic-retrieval-only',body)
        for req in self.requests:
            self.assertEqual(req['headers']['X-Boh-Retrieval-Token'],'synthetic-retrieval-only')
            self.assertFalse(any('operator' in k.lower() for k in req['headers']))
    def test_status_no_credential_or_upstream(self):
        code,body,_=self.request('/boh/status')
        self.assertEqual(code,200)
        self.assertEqual(json.loads(body),{'configured':True,'scope':LIBRARY['name']})
        self.assertEqual(self.requests,[])

    def test_wrong_or_missing_scope_is_rejected_before_reading(self):
        for retrieval in (None, {}, {'filters': []}, {'filters': {}},
                          {'filters': {'library_id': 'lib-111111111111'}}):
            wire = {'context_packs': [{'doc_id': 'private', 'text': 'unrelated source'}],
                    'retrieval': retrieval}
            with self.subTest(retrieval=retrieval), patch.object(self.client, 'retrieve', return_value=wire):
                code, body, _ = self.request(data={'query': 'Kanban'})
                self.assertEqual(code, 503)
                self.assertNotIn(b'unrelated source', body)
                self.assertEqual(self.requests, [])

    def test_slow_citation_preserves_initial_passages_and_completed_documents(self):
        passages = {'context_packs': [
            {'doc_id': name, 'text': 'Passage ' + name}
            for name in ('ready', 'slow', 'later')
        ], 'warnings': ['advisory'], 'retrieval': RETRIEVAL}
        release = threading.Event()
        calls = []

        def read(doc_id):
            calls.append(doc_id)
            if doc_id == 'slow':
                release.wait(3)
            return 'Document ' + doc_id

        try:
            with patch('boh_consumer.LOOKUP_BUDGET_SECONDS', 0.5), \
                    patch.object(self.client, 'retrieve', return_value=passages), \
                    patch.object(self.client, 'read', side_effect=read):
                code, body, _ = self.request(data={'query': 'Kanban'})
        finally:
            release.set()
        self.assertEqual(code, 200)
        result = json.loads(body)
        self.assertEqual(result['retrieval_result'], passages)
        self.assertEqual(calls, ['ready', 'slow'])
        ready, slow, later = result['documents']
        self.assertEqual(ready['body'], 'Document ready')
        for unavailable in (slow, later):
            self.assertIsNone(unavailable['body'])
            self.assertIn('budget exhausted', unavailable['error'])

    def test_retrieval_and_citations_share_a_deadline(self):
        passages = {'context_packs': [{'doc_id': 'first'}, {'doc_id': 'second'}], 'retrieval': RETRIEVAL}
        with patch('boh_consumer.LOOKUP_BUDGET_SECONDS', 40), \
                patch('boh_consumer.monotonic', side_effect=[0, 0, 29, 41]), \
                patch.object(self.client, 'retrieve', return_value=passages), \
                patch.object(self.client, 'read', return_value='First') as read:
            result = self.client.lookup('Kanban', LIBRARY['id'])
        read.assert_called_once_with('first')
        self.assertIsNone(result['documents'][1]['body'])
        self.assertEqual(result['retrieval_result'], passages)

    def test_host_origin_reject_before_upstream(self):
        for headers,origin in [({},'http://evil.invalid'),({'Host':'evil.invalid'},None),({},'null'),({},'')]:
            with self.subTest(headers=headers,origin=origin):
                self.assertEqual(self.request(data={'query':'Kanban'},headers=headers,origin=origin)[0],403)
        self.assertEqual(self.requests,[])
    def test_cannot_override_scope_url_or_mode(self):
        for data in [{'query':'Kanban','library_id':'all'},{'query':'Kanban','boh_url':'http://evil.invalid'},
                     {'query':'Kanban','mode':'audit_provenance'},{'query':''},{'query':'x'*501},{'query':False}]:
            with self.subTest(data=data):self.assertEqual(self.request(data=data)[0],400)
        self.assertEqual(self.requests,[])
    def test_no_answer_strict_dont_read_sources(self):
        for query,mode in [('missing','exploration'),('Kanban','strict_answer')]:
            code,body,_=self.request(data={'query':query,'mode':mode})
            self.assertEqual(code,200);self.assertEqual(json.loads(body)['documents'],[])
        self.assertFalse(any('path' in r for r in self.requests))
    def test_upstream_failure_sanitized(self):
        code,body,_=self.request(data={'query':'failure'})
        self.assertEqual(code,503)
        self.assertNotIn(b'private upstream body',body)
        self.assertNotIn(b'synthetic-retrieval-only',body)
    def test_unconfigured_offline_atlas_available(self):
        self.bridge.client=None
        code,body,_=self.request('/')
        self.assertEqual(code,200);self.assertIn(b'id="methodGrid"',body)
        self.assertFalse(json.loads(self.request('/boh/status')[1])['configured'])
        self.assertEqual(self.request(data={'query':'Kanban'})[0],503)
    def test_no_filesystem_operator_routes(self):
        self.assertEqual(self.request('/../README.md')[0],404)
        self.assertEqual(self.request('/api/autoindex/run',data={})[0],404)
        self.assertEqual(self.requests,[])
    def test_non_json_input_rejected_before_upstream(self):
        code,_,_=self.request(data={'query':'Kanban'},headers={'Content-Type':'text/plain'})
        self.assertEqual(code,415)
        self.assertEqual(self.requests,[])

if __name__=='__main__':unittest.main()
