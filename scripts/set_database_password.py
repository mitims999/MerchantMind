"""Set the database password locally without displaying it or changing other settings."""

from getpass import getpass
from pathlib import Path
from urllib.parse import quote, urlsplit


def update_password(connection: str, password: str) -> str:
    scheme, separator, remainder = connection.partition("://")
    credentials, at, endpoint = remainder.rpartition("@")
    username, colon, _old_password = credentials.partition(":")
    if (
        scheme != "postgresql+psycopg"
        or not separator
        or not at
        or not colon
        or not username
        or not endpoint
        or not password
    ):
        raise ValueError(
            "Expected DATABASE_URL with a PostgreSQL username and hostname"
        )
    result = f"{scheme}://{username}:{quote(password, safe='')}@{endpoint}"
    if not urlsplit(result).hostname:
        raise ValueError("Database hostname is missing")
    return result


def main():
    path = Path(__file__).resolve().parents[1] / ".env"
    if not path.exists():
        raise SystemExit("Private .env file not found. Configure DATABASE_URL first.")
    content = path.read_text(encoding="utf-8-sig")
    lines = content.splitlines()
    positions = [
        index for index, line in enumerate(lines) if line.startswith("DATABASE_URL=")
    ]
    if len(positions) != 1:
        raise SystemExit(
            "Expected exactly one DATABASE_URL entry. File left unchanged."
        )
    index = positions[0]
    connection = lines[index].split("=", 1)[1]
    print(
        "Enter the Supabase project DATABASE password, not your Supabase account password."
    )
    try:
        password = getpass("Database password (input hidden): ")
        updated = update_password(connection, password)
    except (EOFError, KeyboardInterrupt):
        raise SystemExit("Cancelled. File left unchanged.") from None
    except ValueError:
        raise SystemExit(
            "Password or connection format is invalid. File left unchanged."
        ) from None
    if path.read_text(encoding="utf-8-sig") != content:
        raise SystemExit(
            "Configuration changed while entering the password. Please rerun."
        )
    lines[index] = "DATABASE_URL=" + updated
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("Password saved locally with URL encoding. No connection attempted.")


if __name__ == "__main__":
    main()
