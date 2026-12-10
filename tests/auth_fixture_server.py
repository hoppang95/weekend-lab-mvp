"""Dedicated test-only loopback server for anonymous app checks."""
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import ai_server

directory = Path(sys.argv[1])
root = directory/'static'
root.mkdir()
for name in set(ai_server.STATIC.values()):
    (root/name).write_bytes((ai_server.ROOT/name).read_bytes())
with ai_server.create_server(port=0, api_key='', root=root) as server:
    # Publish only a complete URL; readers must never observe an empty/partial file.
    ready = directory/'ready.tmp'
    ready.write_text(f'http://127.0.0.1:{server.server_port}')
    ready.replace(directory/'ready')
    server.serve_forever()
