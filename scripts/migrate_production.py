"""Apply WEEKEND LAB production schema using DATABASE_URL from the environment."""
import os

import psycopg

from api.lib.db import SCHEMA


if __name__ == '__main__':
    database_url = os.environ.get('DATABASE_URL')
    if not database_url:
        raise SystemExit('DATABASE_URL is required')
    with psycopg.connect(database_url) as connection:
        with connection.cursor() as cursor:
            cursor.execute(SCHEMA)
        connection.commit()
