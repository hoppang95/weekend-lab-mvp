"""Run WEEKEND LAB against the local Sophie profile without exposing its API key."""
import stat
import sys
from pathlib import Path

from ai_server import create_server


def sophie_key(path):
    path = Path(path)
    if stat.S_IMODE(path.stat().st_mode) & 0o077:
        raise PermissionError('Sophie profile .env must be private (chmod 600)')
    for line in path.read_text().splitlines():
        if line.startswith('API_SERVER_KEY='):
            value = line.partition('=')[2].strip()
            if value:
                return value
    raise ValueError('Sophie API server key is not configured')


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8011
    env_file = Path.home() / '.hermes' / 'profiles' / 'sophie' / '.env'
    with create_server(port=port, provider='sophie', api_key=sophie_key(env_file)) as app:
        print(f'WEEKEND LAB connected to local Sophie: http://127.0.0.1:{app.server_port}/', flush=True)
        app.serve_forever()
