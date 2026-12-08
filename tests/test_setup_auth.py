import importlib.util
import json
import os
from pathlib import Path
import stat
import tempfile
import unittest
from unittest.mock import patch
import auth_server
from test_auth_server import FIXTURE_PASSWORD

spec = importlib.util.spec_from_file_location('setup_auth', Path(__file__).resolve().parents[1]/'scripts/setup_auth.py')
setup_auth = importlib.util.module_from_spec(spec)
spec.loader.exec_module(setup_auth)

class ProvisioningTests(unittest.TestCase):
    def test_masked_offline_provision_and_atomic_rotation_private_hash_only(self):
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/'private'/'auth.json'
            args=['setup_auth.py','--mode','development','--file',str(path)]
            def provision():
                with patch('sys.argv',args), patch.object(setup_auth.getpass,'getpass',return_value=FIXTURE_PASSWORD), patch('builtins.print') as output:
                    setup_auth.main()
                self.assertNotIn(FIXTURE_PASSWORD,str(output.call_args_list))
            provision();first=json.loads(path.read_text())
            self.assertEqual(stat.S_IMODE(path.stat().st_mode),0o600)
            self.assertEqual(stat.S_IMODE(path.parent.stat().st_mode),0o700)
            self.assertNotIn(FIXTURE_PASSWORD,path.read_text())
            provision();self.assertNotEqual(first['password']['salt'],json.loads(path.read_text())['password']['salt'])
            with patch.dict(os.environ,WEEKEND_ENV='development',WEEKEND_AUTH_FILE=str(path)):
                auth=auth_server.Auth();self.assertEqual(auth.login({'username':'test010','password':FIXTURE_PASSWORD},'test-peer')[0],200)
    def test_cli_has_no_password_argument_and_never_overwrites_symlink(self):
        with tempfile.TemporaryDirectory() as directory:
            target=Path(directory)/'target';target.write_text('unchanged')
            link=Path(directory)/'auth.json';link.symlink_to(target)
            with patch('sys.argv',['setup_auth.py','--mode','development','--file',str(link)]), patch.object(setup_auth.getpass,'getpass',return_value=FIXTURE_PASSWORD), patch('sys.stderr'):
                with self.assertRaises(SystemExit):setup_auth.main()
            self.assertEqual(target.read_text(),'unchanged')
            with patch('sys.argv',['setup_auth.py','--mode','development','--password','not-an-accepted-option']),patch('sys.stderr'):
                with self.assertRaises(SystemExit):setup_auth.main()
