"""Compatibility helpers for anonymous local AI HTTP tests."""


def configure(case):
    """No credentials are needed now that the local server has no login gate."""


def login(server):
    """Preserve old test call shape without creating a session."""
    return ''
