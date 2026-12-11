import os
import tempfile
import unittest
from pathlib import Path

from run_sophie import sophie_key


class SophieRunnerTests(unittest.TestCase):
    def test_reads_only_local_api_key_from_private_sophie_env(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / '.env'
            path.write_text('OTHER_SECRET=not-for-the-app\nAPI_SERVER_KEY=synthetic-test-token\n')
            os.chmod(path, 0o600)
            self.assertEqual(sophie_key(path), 'synthetic-test-token')

    def test_rejects_missing_key_or_readable_by_other_users(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / '.env'
            path.write_text('API_SERVER_PORT=8643\n')
            os.chmod(path, 0o600)
            with self.assertRaises(ValueError):
                sophie_key(path)
            path.write_text('API_SERVER_KEY=synthetic-test-token\n')
            os.chmod(path, 0o644)
            with self.assertRaises(PermissionError):
                sophie_key(path)


if __name__ == '__main__':
    unittest.main()
