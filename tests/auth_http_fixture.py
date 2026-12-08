"""Isolated HTTP regression setup: real login, temporary private config."""
import os
import tempfile
from unittest.mock import patch
from http.client import HTTPConnection
import json
from test_auth_server import config_file, FIXTURE_PASSWORD

def configure(case):
    directory = tempfile.TemporaryDirectory()
    case.addCleanup(directory.cleanup)
    env = patch.dict(os.environ, WEEKEND_ENV='development', WEEKEND_AUTH_FILE=config_file(directory.name))
    env.start(); case.addCleanup(env.stop)

def login(server):
    connection = HTTPConnection('127.0.0.1', server.server_port)
    origin = f'http://127.0.0.1:{server.server_port}'
    connection.request('POST', '/api/auth/login', json.dumps({'username':'test010','password':FIXTURE_PASSWORD}), {'Origin':origin,'Content-Type':'application/json'})
    response = connection.getresponse()
    assert response.status == 200
    cookie = response.getheader('Set-Cookie').split(';')[0]
    response.read(); connection.close(); return cookie
