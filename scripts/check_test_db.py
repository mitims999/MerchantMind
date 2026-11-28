"""Check TEST_DATABASE_URL is reachable and safe to wipe. Prints no password.

Run (from the repo root, inside the environment where psycopg works):
    python scripts/check_test_db.py
Reads TEST_DATABASE_URL from the environment or the git-ignored .env file.
"""

import os
import sys
from pathlib import Path

from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import OperationalError


def load_url():
    url = os.environ.get("TEST_DATABASE_URL")
    env = Path(__file__).resolve().parents[1] / ".env"
    if not url and env.exists():
        for line in env.read_text(encoding="utf-8").splitlines():
            if line.startswith("TEST_DATABASE_URL="):
                url = line.split("=", 1)[1].strip().strip("\"'")
    return url


def main():
    url = load_url()
    if not url:
        sys.exit("TEST_DATABASE_URL is not set (put it in .env)")
    parsed = make_url(url)
    problems = []
    if parsed.drivername != "postgresql+psycopg":
        problems.append("URL must start with postgresql+psycopg://")
    if not (parsed.database or "").endswith("_test"):
        problems.append("database name must end in _test (tests wipe every table)")
    if parsed.port == 6543:
        problems.append(
            "port 6543 is the transaction pooler; use 5432 (direct or session pooler)"
        )
    if parsed.query.get("sslmode") != "require" and parsed.host not in {
        "localhost",
        "127.0.0.1",
    }:
        problems.append("add ?sslmode=require for a hosted database")
    print(f"host={parsed.host} port={parsed.port} database={parsed.database}")
    if problems:
        sys.exit("Not safe to use:\n- " + "\n- ".join(problems))
    try:
        with create_engine(
            url, connect_args={"connect_timeout": 10}
        ).connect() as connection:
            print(connection.execute(text("select version()")).scalar())
    except OperationalError as error:
        # First line only: never echo the connection string or a driver traceback.
        reason = str(error.orig or error).strip().splitlines()[0]
        sys.exit(
            f"Cannot connect to {parsed.host}:{parsed.port} ({type(error.orig).__name__}: "
            f"{reason}). Is PostgreSQL running, and does TEST_DATABASE_URL point at it?"
        )
    print("OK: reachable and named like a throwaway database.")


if __name__ == "__main__":
    main()
