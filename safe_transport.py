"""Never forward upstream authorization across redirects."""
from urllib.request import HTTPRedirectHandler, build_opener

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

_opener = build_opener(NoRedirect())

def urlopen(request, timeout):
    return _opener.open(request, timeout=timeout)
