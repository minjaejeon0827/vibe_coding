"""3단계 API: 회원가입·로그인·로그아웃, 프로필, 저장 레시피.

로그인 상태는 Flask 세션 쿠키의 user_id로 유지한다.
로그인이 필요한 API는 비로그인 시 401, 남의 저장 레시피는 404를 돌려준다.
"""

from __future__ import annotations

import re
from functools import wraps
from typing import Any, Callable

from flask import Blueprint, jsonify, request, session
from werkzeug.security import check_password_hash, generate_password_hash

import recipes
import storage

bp = Blueprint("accounts", __name__, url_prefix="/api")

USERNAME_RE = re.compile(r"^[A-Za-z0-9_]{3,20}$")
MIN_PASSWORD = 8
MAX_PASSWORD = 128
DIETS = ("일반", "채식", "비건", "저탄수화물")
MAX_ALLERGIES = 20
MAX_MEMO = 500

# 로그인 실패 시 아이디가 없는 경우에도 해시 비교를 해서 응답 시간으로 아이디 존재 여부가 드러나지 않게 한다.
_DUMMY_HASH = generate_password_hash("not-a-real-password")


def error(message: str, status: int):
    return jsonify(error=message), status


def current_user_id() -> int | None:
    user_id = session.get("user_id")
    if user_id is None:
        return None
    if storage.find_user(user_id) is None:  # 삭제된 사용자 등
        session.clear()
        return None
    return user_id


def login_required(view: Callable) -> Callable:
    @wraps(view)
    def wrapper(*args: Any, **kwargs: Any):
        user_id = current_user_id()
        if user_id is None:
            return error("로그인이 필요합니다.", 401)
        return view(user_id, *args, **kwargs)
    return wrapper


def json_body() -> dict[str, Any]:
    body = request.get_json(silent=True)
    return body if isinstance(body, dict) else {}


def user_info(user_id: int) -> dict[str, Any]:
    user = storage.find_user(user_id)
    return {"username": user["username"], "nickname": user["nickname"] or user["username"],
            "profile": storage.get_profile(user_id)}


# ---------------------------------------------------------------- 인증

@bp.get("/auth/me")
def me():
    user_id = current_user_id()
    return jsonify(user=user_info(user_id) if user_id else None)


@bp.post("/auth/signup")
def signup():
    body = json_body()
    username = str(body.get("username") or "").strip()
    password = str(body.get("password") or "")
    nickname = str(body.get("nickname") or "").strip()[:20] or username
    if not USERNAME_RE.match(username):
        return error("아이디는 영문·숫자·밑줄(_) 3~20자로 만들어 주세요.", 400)
    if not MIN_PASSWORD <= len(password) <= MAX_PASSWORD:
        return error(f"비밀번호는 {MIN_PASSWORD}자 이상이어야 합니다.", 400)
    user_id = storage.create_user(username, generate_password_hash(password), nickname)
    if user_id is None:
        return error("이미 사용 중인 아이디입니다.", 409)
    session.clear()
    session["user_id"] = user_id
    return jsonify(user=user_info(user_id)), 201


@bp.post("/auth/login")
def login():
    body = json_body()
    username = str(body.get("username") or "").strip()
    password = str(body.get("password") or "")
    user = storage.find_user_by_username(username)
    valid = check_password_hash(user["password_hash"] if user else _DUMMY_HASH, password)
    if user is None or not valid:
        return error("아이디 또는 비밀번호가 맞지 않습니다.", 401)
    session.clear()
    session["user_id"] = user["id"]
    return jsonify(user=user_info(user["id"]))


@bp.post("/auth/logout")
def logout():
    session.clear()
    return jsonify(ok=True)


# ---------------------------------------------------------------- 프로필

def parse_profile(body: dict[str, Any]) -> dict[str, Any]:
    allergies_raw = body.get("allergies", [])
    if isinstance(allergies_raw, str):
        allergies_raw = allergies_raw.split(",")
    if not isinstance(allergies_raw, list):
        raise ValueError("알레르기는 목록으로 보내 주세요.")
    allergies: list[str] = []
    for a in allergies_raw:
        name = str(a).strip()[:20]
        if name and name not in allergies:
            allergies.append(name)
    if len(allergies) > MAX_ALLERGIES:
        raise ValueError(f"알레르기 재료는 {MAX_ALLERGIES}개까지 넣을 수 있습니다.")

    diet = str(body.get("diet") or "일반")
    if diet not in DIETS:
        raise ValueError("식단 유형이 올바르지 않습니다.")
    try:
        servings = int(body.get("default_servings", 2))
    except (TypeError, ValueError):
        raise ValueError("기본 인분이 올바르지 않습니다.") from None
    if not 1 <= servings <= 4:
        raise ValueError("기본 인분은 1~4 사이로 골라 주세요.")
    cuisine = str(body.get("preferred_cuisine") or "").strip() or None
    if cuisine == "상관없음":
        cuisine = None
    if cuisine is not None and cuisine not in recipes.CUISINES:
        raise ValueError("선호 요리 종류가 올바르지 않습니다.")
    return {"allergies": allergies, "diet": diet, "default_servings": servings, "preferred_cuisine": cuisine}


@bp.get("/profile")
@login_required
def get_profile(user_id: int):
    return jsonify(profile=storage.get_profile(user_id))


@bp.put("/profile")
@login_required
def put_profile(user_id: int):
    try:
        profile = parse_profile(json_body())
    except ValueError as e:
        return error(str(e), 400)
    storage.save_profile(user_id, profile)
    return jsonify(profile=profile)


# ---------------------------------------------------------------- 저장 레시피

def clean_recipe(raw: Any) -> dict[str, Any]:
    """저장할 레시피를 2단계 레시피 형식으로 검증·정리한다."""
    if not isinstance(raw, dict):
        raise ValueError("레시피 형식이 올바르지 않습니다.")
    title = str(raw.get("title") or "").strip()[:60]
    steps = raw.get("steps")
    ings = raw.get("ingredients")
    if not title or not isinstance(steps, list) or not steps or not isinstance(ings, list):
        raise ValueError("레시피에 제목·재료·조리 단계가 있어야 합니다.")
    try:
        minutes = int(raw.get("minutes"))
        servings = int(raw.get("servings") or 2)
    except (TypeError, ValueError):
        raise ValueError("레시피의 시간·인분이 올바르지 않습니다.") from None
    ingredients = []
    for i in ings[:50]:
        if isinstance(i, dict) and str(i.get("name") or "").strip():
            ingredients.append({"name": str(i["name"]).strip()[:40], "amount": str(i.get("amount") or "")[:30],
                                "have": bool(i.get("have"))})
    return {
        "title": title,
        "summary": str(raw.get("summary") or "")[:120],
        "minutes": minutes,
        "difficulty": str(raw.get("difficulty") or "보통")[:10],
        "servings": servings,
        "ingredients": ingredients,
        "missing": [i["name"] for i in ingredients if not i["have"]],
        "steps": [str(s)[:300] for s in steps[:30] if str(s).strip()],
        "tips": str(raw.get("tips") or "")[:300],
    }


def clean_source(raw: Any) -> list[dict[str, str]]:
    if not isinstance(raw, list):
        return []
    out = []
    for i in raw[:60]:
        if isinstance(i, dict) and str(i.get("name") or "").strip():
            out.append({"name": str(i["name"]).strip()[:40], "quantity": str(i.get("quantity") or "")[:20]})
    return out


@bp.get("/recipes/saved")
@login_required
def list_saved(user_id: int):
    query = request.args.get("q", "").strip()[:60]
    return jsonify(recipes=storage.list_saved(user_id, query))


@bp.post("/recipes/saved")
@login_required
def add_saved(user_id: int):
    body = json_body()
    try:
        recipe = clean_recipe(body.get("recipe"))
    except ValueError as e:
        return error(str(e), 400)
    existing = storage.find_saved_by_title(user_id, recipe["title"])
    if existing is not None:
        return jsonify(error="이미 저장한 레시피입니다.", id=existing), 409
    memo = str(body.get("memo") or "").strip()[:MAX_MEMO]
    saved_id = storage.add_saved(user_id, recipe, clean_source(body.get("source_ingredients")), memo)
    return jsonify(saved=storage.get_saved(user_id, saved_id)), 201


@bp.get("/recipes/saved/<int:saved_id>")
@login_required
def get_saved(user_id: int, saved_id: int):
    saved = storage.get_saved(user_id, saved_id)
    if saved is None:
        return error("레시피를 찾을 수 없습니다.", 404)
    return jsonify(saved=saved)


@bp.patch("/recipes/saved/<int:saved_id>")
@login_required
def patch_saved(user_id: int, saved_id: int):
    memo = str(json_body().get("memo") or "").strip()[:MAX_MEMO]
    if not storage.update_memo(user_id, saved_id, memo):
        return error("레시피를 찾을 수 없습니다.", 404)
    return jsonify(saved=storage.get_saved(user_id, saved_id))


@bp.delete("/recipes/saved/<int:saved_id>")
@login_required
def delete_saved(user_id: int, saved_id: int):
    if not storage.delete_saved(user_id, saved_id):
        return error("레시피를 찾을 수 없습니다.", 404)
    return jsonify(ok=True)
