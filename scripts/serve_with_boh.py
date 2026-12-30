"""Opt-in local Atlas evidence view; retrieval credentials stay in this process.

python scripts/serve_with_boh.py --boh-url http://127.0.0.1:PORT --library-id lib-ID
Set BOH_CONSUMER_TOKEN locally. With no BOH options this serves the offline atlas.
"""
from __future__ import annotations
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import sys

from boh_consumer import Client, ConsumerError

ROOT = Path(__file__).resolve().parents[1]
HTML = ROOT/'dist/productivity_methods_interactive_atlas_expanded.html'
MAX_BODY = 4096


def library_name(client, library_id):
    """Validate the selected library once, before the Atlas starts listening."""
    if not isinstance(library_id, str) or not re.fullmatch(r'lib-[0-9a-f]{12}', library_id):
        raise ValueError('an explicit logical library ID is required')
    libraries = client.libraries()
    if not isinstance(libraries, list) or not all(isinstance(row, dict) for row in libraries):
        raise ConsumerError('invalid library listing')
    matches = [row for row in libraries if row.get('id') == library_id]
    if len(matches) != 1 or matches[0].get('hidden', False) is not False:
        raise ValueError('select one visible BOH library')
    name = matches[0].get('name')
    if (not isinstance(name, str) or not name.strip() or library_id in name
            or '://' in name or any(ord(c) < 32 for c in name)):
        raise ValueError('the selected library needs a display name')
    return name.strip()


class AtlasServer(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, port=8766, client=None, library_id=None):
        if client is None and library_id is not None:
            raise ValueError('a library requires a connected client')
        self.scope = library_name(client, library_id) if client is not None else None
        self.client = client
        self.library_id = library_id
        super().__init__(('127.0.0.1', port), Handler)
        self.origin = f'http://127.0.0.1:{self.server_port}'


class Handler(BaseHTTPRequestHandler):
    def setup(self):
        super().setup()
        self.connection.settimeout(5)

    def log_message(self, *_):
        pass

    def reply(self, status, value, html=False):
        raw = value if html else json.dumps(value,ensure_ascii=True).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type','text/html; charset=utf-8' if html else 'application/json; charset=utf-8')
        self.send_header('Content-Length',str(len(raw)))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Security-Policy',
            "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; "
            "connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'")
        self.end_headers()
        self.wfile.write(raw)

    def allowed_host(self):
        if self.headers.get('Host') != self.server.origin.removeprefix('http://'):
            self.reply(403,{'error':'This view is available only through its local address.'})
            return False
        return True

    def do_GET(self):
        if not self.allowed_host():return
        if self.path in ('/','/productivity_methods_interactive_atlas_expanded.html'):
            self.reply(200,HTML.read_bytes(),html=True)
        elif self.path == '/boh/status':
            configured = self.server.client is not None
            self.reply(200, {'configured': configured, 'scope': self.server.scope if configured else None})
        else:
            self.reply(404,{'error':'Not found.'})

    def do_OPTIONS(self):
        self.reply(403,{'error':'Cross-origin access is unavailable.'})

    def do_POST(self):
        # Consume bounded JSON before an early rejection so Windows can deliver
        # the HTTP error response without resetting an unread request body.
        raw = None
        try:
            length = int(self.headers.get('Content-Length','0'))
            if 0 < length <= MAX_BODY and not self.headers.get('Transfer-Encoding'):
                raw = self.rfile.read(length)
        except (ValueError,OSError):
            pass
        if not self.allowed_host():return
        if self.headers.get('Origin') != self.server.origin:
            self.reply(403,{'error':'Open the connected Atlas view to look up evidence.'});return
        if self.path != '/boh/evidence':
            self.reply(404,{'error':'Not found.'});return
        if self.headers.get('Content-Type','').split(';')[0].strip().lower() != 'application/json':
            self.reply(415,{'error':'A JSON question is required.'});return
        try:
            if raw is None:raise ValueError()
            data = json.loads(raw)
            if not isinstance(data,dict) or set(data)-{'query','mode'}:raise ValueError()
            query = data.get('query')
            mode = data.get('mode','exploration')
            if not isinstance(query,str) or not 1 <= len(query.strip()) <= 500:raise ValueError()
            if mode not in ('exploration','strict_answer'):raise ValueError()
        except (ValueError,UnicodeError,TypeError):
            self.reply(400,{'error':'Enter a question of 1–500 characters and choose an evidence mode.'});return
        if self.server.client is None:
            self.reply(503,{'error':'BOH lookup is not configured for this Atlas view.'});return
        try:
            result = self.server.client.lookup(query.strip(),self.server.library_id,mode=mode)
        except (ConsumerError,ValueError,KeyError,TypeError):
            self.reply(503,{'error':'BOH evidence is unavailable. Check the local connection and try again.'});return
        self.reply(200,result)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port',type=int,default=8766)
    parser.add_argument('--boh-url')
    parser.add_argument('--library-id')
    args = parser.parse_args()
    try:
        if bool(args.boh_url) != bool(args.library_id):raise ValueError()
        client = Client(args.boh_url,os.environ.get('BOH_CONSUMER_TOKEN','')) if args.boh_url else None
        server = AtlasServer(args.port,client,args.library_id)
    except (ValueError, OSError, ConsumerError):
        parser.exit(2,'Check the local BOH connection, visible library and Atlas port.\n')
    print('Atlas view: '+server.origin,flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == '__main__':
    main()
