"""Offline masked account provisioning/rotation. No password arguments."""
import argparse
import getpass
import json
import os
from pathlib import Path
import sys
import tempfile
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from auth_server import password_record

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--mode', choices=['development', 'production'], required=True)
    parser.add_argument('--username', default='test010')
    parser.add_argument('--file', type=Path, default=Path.home()/'.local/share/weekend-lab/auth.json')
    args = parser.parse_args()
    if not 1 <= len(args.username) <= 64: parser.error('username must be 1–64 characters')
    password = getpass.getpass('New password (not displayed): ')
    if not 12 <= len(password.encode()) <= 256: parser.error('use a unique password of 12–256 UTF-8 bytes')
    if password != getpass.getpass('Repeat password: '): parser.error('passwords do not match')
    args.file.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    if args.file.is_symlink() or args.file.parent.is_symlink() or args.file.parent.stat().st_mode & 0o077:
        parser.error('destination must be a private directory (0700), without symlinks')
    fd, name = tempfile.mkstemp(dir=args.file.parent, prefix='.auth-')
    try:
        with os.fdopen(fd, 'w') as stream:
            os.fchmod(stream.fileno(), 0o600)
            json.dump({'version':1, 'mode':args.mode, 'username':args.username, 'password':password_record(password)}, stream)
            stream.flush(); os.fsync(stream.fileno())
        os.replace(name, args.file)
    finally:
        if os.path.exists(name): os.unlink(name)
    print('Private account configured. Restart application to revoke existing sessions.')

if __name__ == '__main__': main()
