
import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "scholarships.db"


def get_connection():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def create_tables():
    connection = get_connection()
    cursor = connection.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS scholarships (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            provider TEXT,
            amount TEXT,
            eligibility TEXT,
            deadline TEXT,
            official_url TEXT,
            source TEXT
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS search_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_query TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS chat_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            mode TEXT DEFAULT 'chat',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # Migrate older database versions safely.
    columns = {
        row["name"]
        for row in cursor.execute(
            "PRAGMA table_info(chat_history)"
        ).fetchall()
    }

    if "content" not in columns:
        cursor.execute(
            "ALTER TABLE chat_history ADD COLUMN content TEXT"
        )

        if "message" in columns:
            cursor.execute(
                "UPDATE chat_history SET content = message "
                "WHERE content IS NULL"
            )

    if "mode" not in columns:
        cursor.execute(
            "ALTER TABLE chat_history ADD COLUMN mode TEXT DEFAULT 'chat'"
        )

    connection.commit()
    connection.close()


def save_search(query):
    connection = get_connection()

    connection.execute(
        "INSERT INTO search_history (user_query) VALUES (?)",
        (query,)
    )

    connection.commit()
    connection.close()


def get_search_history():
    connection = get_connection()

    rows = connection.execute("""
        SELECT id, user_query, created_at
        FROM search_history
        ORDER BY id DESC
        LIMIT 50
    """).fetchall()

    connection.close()

    return [dict(row) for row in rows]


def save_message(role, content, mode="chat"):
    connection = get_connection()

    connection.execute(
        """
        INSERT INTO chat_history (role, content, mode)
        VALUES (?, ?, ?)
        """,
        (role, content, mode)
    )

    connection.commit()
    connection.close()


def get_chat_history():
    connection = get_connection()

    rows = connection.execute("""
        SELECT id, role, content, created_at
        FROM chat_history
        ORDER BY id DESC
        LIMIT 40
    """).fetchall()

    connection.close()

    return [
        {
            "id": row["id"],
            "role": row["role"],
            "content": row["content"],
            "created_at": row["created_at"]
        }
        for row in reversed(rows)
    ]


if __name__ == "__main__":
    create_tables()
    print("TSV AI database is ready!")
    print("Database migration completed successfully!")
