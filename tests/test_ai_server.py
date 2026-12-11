import json
from http.client import HTTPConnection
import threading
import unittest
from unittest.mock import patch
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

import ai_server
import public_http_fixture

ROOT = Path(__file__).resolve().parents[1]


def suggestion(name):
    variants = [name + ' 1', name + ' 2', name + ' 3']
    return {'hobbyKey': name, 'variantHobbyKeys': [name] * 3, 'name': name, 'description': '작은 활동', 'reason': '기록을 참고한 제안', 'variants': variants, 'guides': [guide(activity) for activity in variants]}


def guide(activity):
    return {'activityName': activity, 'introduction': '처음 작은 시도를 해보세요.',
            'steps': [{'title': '준비하기', 'description': '도구를 안전하게 놓아요.'}, {'title': '비교하기', 'description': '한 번 시도하고 차이를 적어요.'}],
            'materials': ['필기도구'], 'tips': ['무리하지 말고 쉬어가세요.']}


class GuideContractTests(unittest.TestCase):
    def test_v3_requires_aligned_bounded_guides(self):
        self.assertTrue(ai_server.result_valid(response_data()))
        for mutate in [lambda t: t.pop('guides'), lambda t: t['guides'].pop(),
                       lambda t: t['guides'][0].update(activityName='다른 활동'),
                       lambda t: t['guides'][0].update(steps=[]),
                       lambda t: t['guides'][0].update(introduction='x' * 601),
                       lambda t: t['guides'][0].update(materials=['']),
                       lambda t: t['guides'][0].update(tips=['x' * 301])]:
            data = response_data()
            mutate(data['a'][0])
            with self.subTest(data=data['a'][0]):
                self.assertFalse(ai_server.result_valid(data))

    def test_policy_three_only_and_structured_schema(self):
        self.assertTrue(ai_server.request_valid({'mode': 'initial', 'entries': [], 'policyVersion': 3, 'excludedHobbies': []}))
        self.assertFalse(ai_server.request_valid({'mode': 'initial', 'entries': [], 'policyVersion': 2, 'excludedHobbies': []}))
        self.assertIn('guides', ai_server.ITEM_SCHEMA['required'])


def response_data():
    return {'summary': '흙을 만지고 친구와 활동하는 것을 좋아함', 'a': [suggestion('도자기'), suggestion('책방'), suggestion('산책')], 'b': [suggestion('댄스'), suggestion('식물'), suggestion('그림')]}


class FakeUpstream(BaseHTTPRequestHandler):
    requests = []
    output = None
    status = 200
    toolsets = [{'name': 'terminal', 'enabled': False}]
    toolset_status = 200
    toolset_checks = 0

    def do_GET(self):
        type(self).toolset_checks += 1
        raw = json.dumps({'platform': 'api_server', 'data': self.toolsets}).encode()
        self.send_response(self.toolset_status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_POST(self):
        body = self.rfile.read(int(self.headers['Content-Length']))
        self.requests.append(json.loads(body))
        data = self.output if self.output is not None else {'status': 'completed', 'output': [{'type': 'message', 'content': [{'type': 'output_text', 'text': json.dumps(response_data())}]}], 'usage': {'input_tokens': 123, 'output_tokens': 45}}
        raw = json.dumps(data).encode()
        self.send_response(self.status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def log_message(self, *_):
        pass


class ServerTests(unittest.TestCase):
    def setUp(self):
        public_http_fixture.configure(self)
        FakeUpstream.requests = []
        FakeUpstream.output = None
        FakeUpstream.status = 200
        FakeUpstream.toolsets = [{'name': 'terminal', 'enabled': False}]
        FakeUpstream.toolset_status = 200
        FakeUpstream.toolset_checks = 0
        self.upstream = ThreadingHTTPServer(('127.0.0.1', 0), FakeUpstream)
        self.upstream_thread = threading.Thread(target=self.upstream.serve_forever, daemon=True)
        self.upstream_thread.start()
        upstream_url = f'http://127.0.0.1:{self.upstream.server_port}/v1/responses'
        self.server = ai_server.create_server(port=0, root=ROOT, api_key='test-key')
        # Test-owned fake upstream; production factory still rejects remote HTTP.
        self.server.api_url = upstream_url
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.origin = f'http://127.0.0.1:{self.server.server_port}'
        self.cookie = public_http_fixture.login(self.server)

    def tearDown(self):
        for server, thread in [(self.server, self.thread), (self.upstream, self.upstream_thread)]:
            server.shutdown()
            server.server_close()
            thread.join(timeout=2)

    def post(self, data, origin=None, content_type='application/json'):
        data = {'policyVersion': 3, 'excludedHobbies': [], **data}
        raw = json.dumps(data).encode()
        req = Request(self.origin + '/api/recommend', raw, {'Cookie': self.cookie, 'Content-Type': content_type, 'Origin': self.origin if origin is None else origin})
        try:
            with urlopen(req, timeout=5) as res:
                return res.status, json.load(res)
        except HTTPError as err:
            with err:
                return err.code, json.load(err)

    def test_guide_generation_waits_longer_without_automatic_retry(self):
        real_urlopen = ai_server.urlopen
        timeouts = []
        def observed(req, timeout):
            timeouts.append(timeout)
            return real_urlopen(req, timeout=timeout)
        with patch('ai_server.urlopen', side_effect=observed):
            status, result = self.post({'mode': 'initial', 'entries': []})
        self.assertEqual(status, 200)
        self.assertEqual(timeouts, [180])
        self.assertEqual(len(FakeUpstream.requests), 1)

    def test_timeout_is_distinct_and_does_not_retry(self):
        with patch('ai_server.urlopen', side_effect=TimeoutError('synthetic timeout')) as upstream:
            status, result = self.post({'mode': 'initial', 'entries': []})
        self.assertEqual(status, 504)
        self.assertEqual(result, {'error': 'provider_timeout'})
        self.assertEqual(upstream.call_count, 1)

    def test_v2_feedback_and_blacklist_are_enforced_beyond_model_instructions(self):
        entry = {'key': 'daily:2026-12-01', 'date': '2026-12-01', 'activityName': '복싱 입문', 'rating': '정말 별로였어요', 'feedbackVersion': 2, 'hobbyKey': '복싱', 'evaluatedAt': '2026-12-01T00:00:00Z'}
        data = response_data()
        data['a'][0].update(name='복싱 체험', hobbyKey='다른운동')
        data['b'][0]['variants'][0] = '복싱 입문 클래스'
        data['b'][0]['guides'][0]['activityName'] = '복싱 입문 클래스'
        FakeUpstream.output = {'status': 'completed', 'output': [{'type': 'message', 'content': [{'type': 'output_text', 'text': json.dumps(data)}]}], 'usage': {'input_tokens': 1, 'output_tokens': 2}}
        status, body = self.post({'policyVersion': 3, 'mode': 'initial', 'entries': [entry], 'excludedHobbies': ['복싱']})
        self.assertEqual(status, 200)
        self.assertEqual((len(body['a']), len(body['b'])), (2, 2))
        self.assertTrue(body['filtered'])
        self.assertEqual(json.loads(FakeUpstream.requests[0]['input'])['excludedHobbies'], ['복싱'])

    def test_policy_context_required_bounded_and_carried_on_refresh(self):
        self.assertFalse(ai_server.request_valid({'mode': 'refresh', 'digest': '요약'}))
        self.assertFalse(ai_server.request_valid({'mode': 'refresh', 'digest': '요약', 'policyVersion': 3, 'excludedHobbies': ['x' * 101]}))
        status, _ = self.post({'mode': 'refresh', 'digest': '요약', 'policyVersion': 3, 'excludedHobbies': ['복싱']})
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(FakeUpstream.requests[0]['input'])['excludedHobbies'], ['복싱'])

    def test_serves_static_app_only_not_repo_files(self):
        with urlopen(self.origin + '/', timeout=5) as res:
            self.assertIn(b'WEEKEND LAB', res.read())
        with self.assertRaises(HTTPError) as caught:
            urlopen(self.origin + '/docs/ai-feature-roadmap.md', timeout=5)
        caught.exception.close()

    def test_requires_same_origin_json_and_bounded_body(self):
        self.assertEqual(self.post({'mode': 'refresh', 'digest': '취향'}, origin='https://attacker.invalid')[0], 403)
        self.assertEqual(self.post({'mode': 'refresh', 'digest': '취향'}, content_type='text/plain')[0], 415)
        # The server rejects on Content-Length before reading the body; avoid a client-side
        # BrokenPipe race from uploading a megabyte while the server closes the socket.
        connection = HTTPConnection('127.0.0.1', self.server.server_port, timeout=5)
        try:
            connection.putrequest('POST', '/api/recommend')
            connection.putheader('Content-Type', 'application/json')
            connection.putheader('Origin', self.origin)
            connection.putheader('Cookie', self.cookie)
            connection.putheader('Content-Length', '1100000')
            connection.endheaders()
            self.assertEqual(connection.getresponse().status, 413)
        finally:
            connection.close()
        self.assertEqual(FakeUpstream.requests, [])

    def test_key_missing_returns_explicit_error_without_contacting_provider(self):
        self.server.api_key = ''
        status, body = self.post({'mode': 'initial', 'entries': []})
        self.assertEqual(status, 503)
        self.assertIn('key_missing', body['error'])
        self.assertEqual(FakeUpstream.requests, [])

    def test_initial_sends_full_review_and_reports_usage(self):
        entry = {'key': 'plan:p1', 'date': '2026-10-28', 'activityName': '도자기', 'moods': ['뿌듯함'], 'rating': '자주 하고 싶음', 'review': '친구와 갔는데 흙을 빚는 게 특히 좋았다'}
        status, body = self.post({'mode': 'initial', 'entries': [entry]})
        self.assertEqual(status, 200)
        self.assertEqual(body['usage'], {'input_tokens': 123, 'output_tokens': 45})
        self.assertEqual(len(body['a']), 3)
        self.assertEqual(len(body['a'][0]['variants']), 3)
        self.assertIn(entry['review'], json.dumps(FakeUpstream.requests[0], ensure_ascii=False))
        self.assertEqual(FakeUpstream.requests[0]['store'], False)
        self.assertEqual(FakeUpstream.requests[0]['text']['format']['type'], 'json_schema')

    def test_sophie_uses_hermes_contract_and_keeps_token_server_side(self):
        self.server.provider = 'sophie'
        self.server.model = 'sophie'
        entry = {'key': 'daily:2026-10-28', 'date': '2026-10-28', 'activityName': '독서', 'moods': ['편안함'], 'rating': '좋았음', 'review': '조용한 곳이 좋았다'}
        status, body = self.post({'mode': 'initial', 'entries': [entry]})
        self.assertEqual(status, 200)
        self.assertEqual(body['usage'], {'input_tokens': 123, 'output_tokens': 45})
        sent = FakeUpstream.requests[0]
        self.assertEqual(sent['store'], False)
        self.assertNotIn('text', sent)
        self.assertEqual(sent['model'], 'sophie')
        self.assertIn(entry['review'], sent['input'])
        with urlopen(Request(self.origin + '/api/provider', headers={'Cookie': self.cookie})) as res:
            metadata = json.load(res)
        self.assertEqual(metadata, {'provider': 'sophie'})
        self.assertNotIn('test-key', json.dumps(metadata))
        self.assertEqual(FakeUpstream.toolset_checks, 1)

    def test_sophie_never_sends_journal_if_remote_tools_are_enabled_or_unknown(self):
        self.server.provider = 'sophie'
        for toolsets, status in [([{'name': 'terminal', 'enabled': True}], 200), ('invalid', 200), ([], 503)]:
            FakeUpstream.toolsets = toolsets
            FakeUpstream.toolset_status = status
            code, body = self.post({'mode': 'initial', 'entries': []})
            self.assertEqual((code, body['error']), (502, 'provider_unavailable'))
            self.assertEqual(FakeUpstream.requests, [])

    def test_sophie_factory_rejects_endpoint_that_can_expose_credentials(self):
        for url in ('https://example.invalid/v1/responses', 'http://localhost:8643/v1/responses',
                    'http://127.0.0.1:8643/v1/responses?send=elsewhere',
                    'http://user@127.0.0.1:8643/v1/responses'):
            with self.subTest(url=url), self.assertRaises(ValueError):
                ai_server.create_server(port=0, provider='sophie', api_key='test-key', api_url=url)

    def test_sophie_factory_selects_isolated_profile_and_local_endpoint(self):
        with patch.dict('os.environ', {'AI_PROVIDER': 'sophie', 'SOPHIE_API_KEY': 'test-key'}, clear=False):
            app = ai_server.create_server(port=0)
            try:
                self.assertEqual(app.provider, 'sophie')
                self.assertEqual(app.model, 'sophie')
                self.assertEqual(app.api_url, 'http://127.0.0.1:8643/v1/responses')
                self.assertEqual(app.api_key, 'test-key')
            finally:
                app.server_close()

    def test_sophie_rejects_refusal_and_non_json_response(self):
        self.server.provider = 'sophie'
        FakeUpstream.output = {'status': 'completed', 'output': [{'type': 'message', 'content': [{'type': 'refusal', 'refusal': 'no'}]}], 'usage': {}}
        self.assertEqual(self.post({'mode': 'initial', 'entries': []})[0], 502)
        FakeUpstream.output = {'status': 'completed', 'output': [{'type': 'message', 'content': [{'type': 'output_text', 'text': '추천은 도자기입니다'}]}], 'usage': {'input_tokens': 1, 'output_tokens': 2}}
        self.assertEqual(self.post({'mode': 'initial', 'entries': []})[0], 502)

    def test_legacy_actual_record_without_rating_is_not_silently_dropped(self):
        entry = {'key': 'daily:2026-10-28', 'date': '2026-10-28', 'activityName': '오래된 서점 기록', 'moods': [], 'rating': ''}
        status, _ = self.post({'mode': 'initial', 'entries': [entry]})
        self.assertEqual(status, 200)
        self.assertIn('오래된 서점 기록', json.dumps(FakeUpstream.requests[0], ensure_ascii=False))

    def test_refresh_and_append_only_send_digest_and_new_entries(self):
        self.post({'mode': 'refresh', 'digest': '조용한 활동', 'previousNames': ['책방']})
        self.assertIn('조용한 활동', json.dumps(FakeUpstream.requests[0], ensure_ascii=False))
        self.assertNotIn('친구와 갔는데', json.dumps(FakeUpstream.requests[0], ensure_ascii=False))
        new = {'key': 'daily:2026-10-29', 'date': '2026-10-29', 'activityName': '식물 가꾸기', 'moods': ['편안함'], 'rating': '가끔 하면 좋음'}
        self.post({'mode': 'append', 'digest': '조용한 활동', 'entries': [new]})
        self.assertIn('식물 가꾸기', json.dumps(FakeUpstream.requests[1], ensure_ascii=False))
        self.assertNotIn('친구와 갔는데', json.dumps(FakeUpstream.requests[1], ensure_ascii=False))

    def test_rejects_upstream_failure_refusal_and_bad_structure(self):
        FakeUpstream.status = 502
        self.assertEqual(self.post({'mode': 'initial', 'entries': []})[0], 502)
        FakeUpstream.status = 200
        FakeUpstream.output = {'status': 'incomplete', 'output': [], 'usage': {}}
        self.assertEqual(self.post({'mode': 'initial', 'entries': []})[0], 502)
        FakeUpstream.output = {'status': 'completed', 'output': [{'type': 'message', 'content': [{'type': 'refusal', 'refusal': 'no'}]}], 'usage': {}}
        self.assertEqual(self.post({'mode': 'initial', 'entries': []})[0], 502)
        FakeUpstream.output = {'status': 'completed', 'output': [{'type': 'message', 'content': [{'type': 'output_text', 'text': '{wrong'}]}], 'usage': {'input_tokens': 1, 'output_tokens': 2}}
        self.assertEqual(self.post({'mode': 'initial', 'entries': []})[0], 502)
        bad = response_data()
        bad['a'][0]['variants'] = ['중복', '중복', '다름']
        FakeUpstream.output['output'][0]['content'][0]['text'] = json.dumps(bad)
        self.assertEqual(self.post({'mode': 'initial', 'entries': []})[0], 502)

    def test_capacity_limits_explain_full_history_cannot_be_processed(self):
        entry = {'key': 'plan:p1', 'date': '2026-10-28', 'activityName': '도자기', 'moods': [], 'rating': '', 'review': '가' * 10001}
        status, body = self.post({'mode': 'initial', 'entries': [entry]})
        self.assertEqual((status, body['error']), (413, 'request_too_large'))
        self.assertEqual(FakeUpstream.requests, [])
        many = [{'key': f'daily:{i}', 'date': '2026-10-28', 'activityName': '산책', 'moods': [], 'rating': ''} for i in range(5001)]
        status, body = self.post({'mode': 'initial', 'entries': many})
        self.assertEqual((status, body['error']), (413, 'request_too_large'))
        self.assertEqual(FakeUpstream.requests, [])

    def test_rejects_mixed_refusal_and_valid_output(self):
        FakeUpstream.output = {'status': 'completed', 'output': [{'type': 'message', 'content': [
            {'type': 'output_text', 'text': json.dumps(response_data())}, {'type': 'refusal', 'refusal': 'no'}
        ]}], 'usage': {'input_tokens': 1, 'output_tokens': 2}}
        self.assertEqual(self.post({'mode': 'initial', 'entries': []})[0], 502)

    def test_html_like_text_is_data_and_invalid_input_is_rejected(self):
        value = response_data()
        value['a'][0]['name'] = '<img src=x onerror=alert(1)>'
        FakeUpstream.output = {'status': 'completed', 'output': [{'type': 'message', 'content': [{'type': 'output_text', 'text': json.dumps(value)}]}], 'usage': {'input_tokens': 1, 'output_tokens': 2}}
        status, body = self.post({'mode': 'refresh', 'digest': '요약'})
        self.assertEqual(status, 200)
        self.assertEqual(body['a'][0]['name'], '<img src=x onerror=alert(1)>')
        self.assertEqual(self.post({'mode': 'refresh', 'digest': ''})[0], 400)
        self.assertEqual(self.post({'mode': 'initial', 'entries': [{'review': 'missing required fields'}]})[0], 400)


if __name__ == '__main__':
    unittest.main()
