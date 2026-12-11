"""Small Upstash Redis REST adapter; secrets stay in Vercel environment variables."""
from __future__ import annotations

import json
from urllib.request import Request, urlopen


class RedisStore:
    def __init__(self, url: str, token: str):
        self.url = url.rstrip('/')
        self.token = token

    def _call(self, command: list[object]):
        request = Request(self.url, data=json.dumps(command).encode('utf-8'), headers={
            'Authorization': f'Bearer {self.token}', 'Content-Type': 'application/json'
        })
        with urlopen(request, timeout=5) as response:
            result = json.loads(response.read())
        if 'error' in result:
            raise RuntimeError('redis_unavailable')
        return result.get('result')

    def get(self, key: str):
        return self._call(['GET', key])

    def set(self, key: str, value: str, ex: int | None = None):
        command: list[object] = ['SET', key, value]
        if ex:
            command.extend(['EX', ex])
        self._call(command)

    def delete(self, key: str):
        self._call(['DEL', key])

    def increment(self, key: str, ex: int) -> int:
        value = int(self._call(['INCR', key]))
        if value == 1:
            self._call(['EXPIRE', key, ex])
        return value
