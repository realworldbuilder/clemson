#!/usr/bin/env python3
"""Dev server: python http.server with caching disabled, so module edits
show up on plain reload."""
import http.server, os, sys

class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.environ.get('PORT', 5173))
    http.server.ThreadingHTTPServer(('', port), NoCacheHandler).serve_forever()
