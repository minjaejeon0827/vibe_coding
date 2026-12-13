"""3단계: SQLite 저장소 (사용자, 프로필, 저장 레시피).

DB 파일 경로는 Flask 설정 DATABASE(기본 data/app.db). 요청마다 연결을 열고 요청이 끝나면 닫는다.
비밀번호는 werkzeug 해시로만 저장한다.
"""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path
from typing import Any

from flask import current_app, g

DEFAULT_DB_PATH = Path(__file__).resolve().parent / "data" / "app.db"

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    nickname TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS profiles (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    allergies TEXT NOT NULL DEFAULT '[]',
    diet TEXT NOT NULL DEFAULT '일반',
    default_servings INTEGER NOT NULL DEFAULT 2,
    preferred_cuisine TEXT
);
CREATE TABLE IF NOT EXISTS saved_recipes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    recipe_json TEXT NOT NULL,
    source_ingredients TEXT NOT NULL DEFAULT '[]',
    memo TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_saved_user ON saved_recipes(user_id, id DESC);
"""


def db() -> sqlite3.Connection:
    if "db" not in g:
        path = Path(current_app.config.get("DATABASE", DEFAULT_DB_PATH))
        path.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(path)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        conn.executescript(SCHEMA)
        g.db = conn
    return g.db


def close_db(_exc: BaseException | None = None) -> None:
    conn = g.pop("db", None)
    if conn is not None:
        conn.close()


# ---------------------------------------------------------------- 사용자

def create_user(username: str, password_hash: str, nickname: str) -> int | None:
    """새 사용자와 기본 프로필을 만든다. 아이디가 이미 있으면 None."""
    conn = db()
    try:
        with conn:
            cur = conn.execute(
                "INSERT INTO users (username, password_hash, nickname) VALUES (?, ?, ?)",
                (username, password_hash, nickname),
            )
            conn.execute("INSERT INTO profiles (user_id) VALUES (?)", (cur.lastrowid,))
    except sqlite3.IntegrityError:
        return None
    return cur.lastrowid


def find_user_by_username(username: str) -> sqlite3.Row | None:
    return db().execute("SELECT * FROM users WHERE username = ?", (username,)).fetchone()


def find_user(user_id: int) -> sqlite3.Row | None:
    return db().execute("SELECT id, username, nickname FROM users WHERE id = ?", (user_id,)).fetchone()


# ---------------------------------------------------------------- 프로필

def get_profile(user_id: int) -> dict[str, Any]:
    row = db().execute("SELECT * FROM profiles WHERE user_id = ?", (user_id,)).fetchone()
    if row is None:
        return {"allergies": [], "diet": "일반", "default_servings": 2, "preferred_cuisine": None}
    return {
        "allergies": json.loads(row["allergies"]),
        "diet": row["diet"],
        "default_servings": row["default_servings"],
        "preferred_cuisine": row["preferred_cuisine"],
    }


def save_profile(user_id: int, profile: dict[str, Any]) -> None:
    with db() as conn:
        conn.execute(
            """INSERT INTO profiles (user_id, allergies, diet, default_servings, preferred_cuisine)
               VALUES (?, ?, ?, ?, ?)
               ON CONFLICT(user_id) DO UPDATE SET allergies = excluded.allergies, diet = excluded.diet,
                 default_servings = excluded.default_servings, preferred_cuisine = excluded.preferred_cuisine""",
            (user_id, json.dumps(profile["allergies"], ensure_ascii=False), profile["diet"],
             profile["default_servings"], profile["preferred_cuisine"]),
        )


# ---------------------------------------------------------------- 저장 레시피

def _saved_dict(row: sqlite3.Row, full: bool) -> dict[str, Any]:
    recipe = json.loads(row["recipe_json"])
    item = {
        "id": row["id"],
        "title": row["title"],
        "memo": row["memo"],
        "created_at": row["created_at"],
        "minutes": recipe.get("minutes"),
        "difficulty": recipe.get("difficulty"),
        "missing_count": len(recipe.get("missing", [])),
    }
    if full:
        item["recipe"] = recipe
        item["source_ingredients"] = json.loads(row["source_ingredients"])
    return item


def list_saved(user_id: int, query: str = "") -> list[dict[str, Any]]:
    sql = "SELECT * FROM saved_recipes WHERE user_id = ?"
    params: list[Any] = [user_id]
    if query:
        # LIKE 특수문자(% _)를 글자 그대로 검색하도록 이스케이프한다.
        escaped = query.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        sql += " AND title LIKE ? ESCAPE '\\'"
        params.append(f"%{escaped}%")
    sql += " ORDER BY id DESC"
    return [_saved_dict(r, full=False) for r in db().execute(sql, params)]


def get_saved(user_id: int, saved_id: int) -> dict[str, Any] | None:
    """소유자가 user_id인 레시피만 돌려준다(남의 레시피는 None → 404)."""
    row = db().execute("SELECT * FROM saved_recipes WHERE id = ? AND user_id = ?",
                       (saved_id, user_id)).fetchone()
    return _saved_dict(row, full=True) if row else None


def find_saved_by_title(user_id: int, title: str) -> int | None:
    row = db().execute("SELECT id FROM saved_recipes WHERE user_id = ? AND title = ?",
                       (user_id, title)).fetchone()
    return row["id"] if row else None


def add_saved(user_id: int, recipe: dict[str, Any], source: list[dict[str, Any]], memo: str) -> int:
    with db() as conn:
        cur = conn.execute(
            "INSERT INTO saved_recipes (user_id, title, recipe_json, source_ingredients, memo) VALUES (?, ?, ?, ?, ?)",
            (user_id, recipe["title"], json.dumps(recipe, ensure_ascii=False),
             json.dumps(source, ensure_ascii=False), memo),
        )
    return cur.lastrowid


def update_memo(user_id: int, saved_id: int, memo: str) -> bool:
    with db() as conn:
        cur = conn.execute("UPDATE saved_recipes SET memo = ? WHERE id = ? AND user_id = ?",
                           (memo, saved_id, user_id))
    return cur.rowcount == 1


def delete_saved(user_id: int, saved_id: int) -> bool:
    with db() as conn:
        cur = conn.execute("DELETE FROM saved_recipes WHERE id = ? AND user_id = ?", (saved_id, user_id))
    return cur.rowcount == 1
