#!/usr/bin/env python3
"""Tiny local web server for the 3D studio. Serves this folder on http://localhost:8765 with caching disabled,
so edits to the code always show up on refresh. (GitHub Pages / any static host works without this.)"""
import http.server
import os
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, max-age=0')
        super().end_headers()

    def log_message(self, fmt, *args):  # keep the terminal quiet
        pass


if __name__ == '__main__':
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    with http.server.ThreadingHTTPServer(('127.0.0.1', PORT), Handler) as srv:
        print(f'Shabbir Villa 3D studio  ->  http://localhost:{PORT}   (Ctrl+C to stop)')
        srv.serve_forever()
