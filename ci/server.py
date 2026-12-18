import http.server, socketserver, subprocess, os, sys, urllib.parse, json
ROOT = os.path.join(os.path.dirname(__file__), '..', 'site')
OUT = os.environ.get('SHOTS', 'shots')
os.makedirs(OUT, exist_ok=True)
INJ = b'<script src="/__driver.js"></script>'
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def log_message(s, *a): pass
    def end_headers(s):
        s.send_header('Cache-Control', 'no-store'); super().end_headers()
    def do_GET(s):
        p = urllib.parse.urlparse(s.path).path
        if p == '/__driver.js':
            b = open(os.path.join(os.path.dirname(__file__), 'driver.js'), 'rb').read()
            return s._send(b, 'application/javascript')
        if p in ('/prototype/', '/prototype/index.html'):
            b = open(os.path.join(ROOT, 'prototype', 'index.html'), 'rb').read()
            b = b.replace(b'<head>', b'<head>' + INJ, 1)
            return s._send(b, 'text/html; charset=utf-8')
        return super().do_GET()
    def do_POST(s):
        u = urllib.parse.urlparse(s.path); q = urllib.parse.parse_qs(u.query)
        body = s.rfile.read(int(s.headers.get('Content-Length') or 0)).decode('utf-8', 'replace')
        run = q.get('run', ['x'])[0]
        if u.path == '/__step':
            d = os.path.join(OUT, run); os.makedirs(d, exist_ok=True)
            try: subprocess.run(['xcrun', 'simctl', 'io', 'booted', 'screenshot', os.path.join(d, q['name'][0] + '.png')], capture_output=True)
            except FileNotFoundError: pass
        if u.path in ('/__log', '/__step', '/__done'):
            with open(os.path.join(OUT, 'report.txt'), 'a', encoding='utf-8') as f:
                f.write(f"[{run}] {u.path[3:]} {q.get('name',[''])[0]} {body}\n")
        if u.path == '/__done':
            open(os.path.join(OUT, run + '.done'), 'w').write(body)
        s._send(b'ok', 'text/plain')
    def _send(s, b, ct):
        s.send_response(200); s.send_header('Content-Type', ct); s.send_header('Content-Length', str(len(b))); s.end_headers(); s.wfile.write(b)
socketserver.ThreadingTCPServer.allow_reuse_address = True
socketserver.ThreadingTCPServer(('0.0.0.0', 8000), H).serve_forever()
