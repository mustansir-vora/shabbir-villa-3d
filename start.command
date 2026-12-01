#!/bin/bash
# Double-click this file (macOS) to run the 3D studio locally and open it in your browser.
# (Opening index.html directly from disk does not work: browsers block ES modules on file://)
cd "$(dirname "$0")" || exit 1
PORT=8765
echo "Shabbir Villa 3D studio  →  http://localhost:$PORT   (press Ctrl+C to stop)"
( sleep 1; open "http://localhost:$PORT" ) &
exec python3 -m http.server "$PORT" --bind 127.0.0.1
