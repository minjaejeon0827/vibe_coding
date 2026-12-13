"""3단계 테스트: 회원가입·로그인, 프로필, 알레르기 반영, 저장 레시피. OpenRouter는 호출하지 않는다."""

import json
import sqlite3

import pytest

import app as app_module
import openrouter_client as orc
import recipes

FRIDGE = [{"name": "달걀", "quantity": "6개"}, {"name": "대파", "quantity": "1단"},
          {"name": "두부", "quantity": "1모"}, {"name": "김치", "quantity": "반 통"}]


def recipe(title, minutes=10, ings=("두부", "대파"), steps=("두부를 썬다.", "중불에서 3분 굽는다."), tips=""):
    return {"title": title, "summary": "요약", "minutes": minutes, "difficulty": "쉬움", "servings": 2,
            "ingredients": [{"name": n, "amount": "적당량"} for n in ings], "steps": list(steps), "tips": tips}


def reply(*items):
    return {"choices": [{"message": {"content": json.dumps({"recipes": list(items)}, ensure_ascii=False)},
                         "finish_reason": "stop"}]}


@pytest.fixture
def client():
    app_module.app.config["TESTING"] = True
    return app_module.app.test_client()


@pytest.fixture
def other_client():
    return app_module.app.test_client()


@pytest.fixture(autouse=True)
def no_sleep(monkeypatch):
    real_chat = orc.chat
    monkeypatch.setattr(orc, "chat", lambda *a, **k: real_chat(*a, sleep=lambda s: None, **k))


def signup(c, username="alice", password="password123", nickname="앨리스"):
    return c.post("/api/auth/signup", json={"username": username, "password": password, "nickname": nickname})


def feed(monkeypatch, *replies):
    sent = []
    it = iter(replies)

    def fake_post(payload):
        sent.append(payload)
        return next(it)

    monkeypatch.setattr(orc, "_post", fake_post)
    return sent


def last_event(resp):
    return json.loads(resp.get_data(as_text=True).splitlines()[-1])


SAMPLE = recipe("두부 대파 구이") | {"missing": []}


# ---------------------------------------------------------------- 인증

def test_signup_login_logout_flow(client):
    resp = signup(client)
    assert resp.status_code == 201
    assert resp.get_json()["user"]["nickname"] == "앨리스"
    assert client.get("/api/auth/me").get_json()["user"]["username"] == "alice"

    assert client.post("/api/auth/logout").status_code == 200
    assert client.get("/api/auth/me").get_json()["user"] is None

    resp = client.post("/api/auth/login", json={"username": "alice", "password": "password123"})
    assert resp.status_code == 200
    assert client.get("/api/auth/me").get_json()["user"]["nickname"] == "앨리스"


@pytest.mark.parametrize("username, password, status", [
    ("ab", "password123", 400),          # 아이디 너무 짧음
    ("bad name!", "password123", 400),   # 허용 안 되는 문자
    ("alice", "short", 400),             # 비밀번호 8자 미만
])
def test_signup_validation(client, username, password, status):
    assert signup(client, username, password).status_code == status


def test_duplicate_username(client, other_client):
    signup(client)
    assert signup(other_client).status_code == 409


def test_wrong_password_and_unknown_user(client):
    signup(client)
    client.post("/api/auth/logout")
    for body in ({"username": "alice", "password": "wrongpass1"}, {"username": "nobody", "password": "password123"}):
        resp = client.post("/api/auth/login", json=body)
        assert resp.status_code == 401
        assert resp.get_json()["error"] == "아이디 또는 비밀번호가 맞지 않습니다."  # 어느 쪽이 틀렸는지 알려 주지 않음


def test_password_is_hashed_in_db(client, isolated_db):
    signup(client, password="my-secret-pass")
    raw = isolated_db.read_bytes()
    assert b"my-secret-pass" not in raw
    row = sqlite3.connect(isolated_db).execute("SELECT password_hash FROM users").fetchone()
    assert row[0].startswith(("scrypt:", "pbkdf2:"))


@pytest.mark.parametrize("method, path", [
    ("get", "/api/profile"), ("put", "/api/profile"),
    ("get", "/api/recipes/saved"), ("post", "/api/recipes/saved"),
    ("get", "/api/recipes/saved/1"), ("patch", "/api/recipes/saved/1"), ("delete", "/api/recipes/saved/1"),
])
def test_login_required(client, method, path):
    resp = getattr(client, method)(path, json={})
    assert resp.status_code == 401


# ---------------------------------------------------------------- 프로필

def test_profile_default_and_update(client):
    signup(client)
    assert client.get("/api/profile").get_json()["profile"] == {
        "allergies": [], "diet": "일반", "default_servings": 2, "preferred_cuisine": None}
    resp = client.put("/api/profile", json={"allergies": ["땅콩", " 새우 ", "땅콩", ""], "diet": "채식",
                                            "default_servings": 3, "preferred_cuisine": "한식"})
    assert resp.status_code == 200
    assert client.get("/api/profile").get_json()["profile"] == {
        "allergies": ["땅콩", "새우"], "diet": "채식", "default_servings": 3, "preferred_cuisine": "한식"}


@pytest.mark.parametrize("body", [
    {"diet": "육식"}, {"default_servings": 9}, {"preferred_cuisine": "태국"}, {"allergies": 3},
])
def test_profile_validation(client, body):
    signup(client)
    assert client.put("/api/profile", json=body).status_code == 400


# ---------------------------------------------------------------- 알레르기 반영 (F3-5, F3-6)

def test_allergy_matching():
    assert recipes.allergen_hits("계란", ["달걀"]) == ["달걀"]
    assert recipes.allergen_hits("땅콩버터", ["땅콩"]) == ["땅콩"]
    assert recipes.allergen_hits("두부", ["달걀"]) == []
    assert recipes.allergens_in_text("계란물을 붓는다", ["달걀"]) == ["달걀"]
    assert recipes.allergens_in_text("양파를 굴려 볶는다", ["굴"]) == []  # 한 글자는 글 검사 안 함


def test_allergy_in_prompt_and_removed_from_fridge(client, monkeypatch):
    signup(client)
    client.put("/api/profile", json={"allergies": ["달걀"], "diet": "비건"})
    sent = feed(monkeypatch, reply(recipe("가"), recipe("나"), recipe("다")))
    resp = client.post("/api/recipes", json={"ingredients": FRIDGE, "options": {"must_use": ["달걀", "두부"]}})
    last = last_event(resp)
    prompt = sent[0]["messages"][0]["content"]
    fridge_part = prompt.split("냉장고 재료:")[1].split("기본 양념")[0]
    assert "달걀" not in fridge_part                         # 냉장고 재료에서 뺌
    assert "절대 사용 금지(양념·소스·고명 포함): 달걀" in prompt
    assert "꼭 사용: 두부" in prompt and "꼭 사용: 달걀" not in prompt
    assert "비건 식단" in prompt
    assert last["profile_applied"] == {"allergies": ["달걀"], "diet": "비건", "removed": ["달걀"]}


def test_allergen_recipes_are_rejected_and_refilled(client, monkeypatch):
    signup(client)
    client.put("/api/profile", json={"allergies": ["달걀"]})
    sent = feed(
        monkeypatch,
        reply(recipe("두부 구이"),
              recipe("계란말이", ings=("계란", "대파")),                                # 별칭으로 들어옴
              recipe("김치 볶음", ings=("김치", "두부"), steps=("달걀을 올려 낸다.",))),  # 단계에만 나옴
        reply(recipe("두부 조림"), recipe("김치 두부국")),
    )
    last = last_event(client.post("/api/recipes", json={"ingredients": FRIDGE}))
    titles = [r["title"] for r in last["recipes"]]
    assert titles == ["두부 구이", "두부 조림", "김치 두부국"]
    assert len(sent) == 2  # 버린 만큼 다시 요청
    issues = " / ".join(i["message"] for i in last["diagnostics"]["issues"])
    assert "'계란말이': 알레르기 재료 포함(달걀)" in issues
    assert "'김치 볶음': 알레르기 재료 포함(달걀)" in issues


def test_logged_out_user_gets_no_profile(client, monkeypatch):
    sent = feed(monkeypatch, reply(recipe("가"), recipe("나"), recipe("다")))
    last = last_event(client.post("/api/recipes", json={"ingredients": FRIDGE}))
    assert last["profile_applied"] is None
    assert "절대 사용 금지" not in sent[0]["messages"][0]["content"]


def test_all_ingredients_are_allergens(client):
    signup(client)
    client.put("/api/profile", json={"allergies": ["달걀"]})
    resp = client.post("/api/recipes", json={"ingredients": [{"name": "계란"}]})
    assert resp.status_code == 400


# ---------------------------------------------------------------- 저장 레시피 (F3-7, F3-8)

def save(c, rec=SAMPLE, memo=""):
    return c.post("/api/recipes/saved", json={"recipe": rec, "source_ingredients": FRIDGE, "memo": memo})


def test_save_list_get_patch_delete(client):
    signup(client)
    resp = save(client, memo="주말에")
    assert resp.status_code == 201
    saved = resp.get_json()["saved"]
    assert saved["recipe"]["title"] == "두부 대파 구이" and saved["memo"] == "주말에"
    assert saved["source_ingredients"][0] == {"name": "달걀", "quantity": "6개"}

    assert save(client).status_code == 409  # 같은 제목 중복 저장 막음
    save(client, recipe("김치전") | {"missing": []})
    listed = client.get("/api/recipes/saved").get_json()["recipes"]
    assert [r["title"] for r in listed] == ["김치전", "두부 대파 구이"]  # 최신순
    assert [r["title"] for r in client.get("/api/recipes/saved?q=두부").get_json()["recipes"]] == ["두부 대파 구이"]
    assert client.get("/api/recipes/saved?q=%").get_json()["recipes"] == []  # LIKE 특수문자는 글자 그대로

    sid = saved["id"]
    assert client.patch(f"/api/recipes/saved/{sid}", json={"memo": "평일 저녁"}).get_json()["saved"]["memo"] == "평일 저녁"
    assert client.get(f"/api/recipes/saved/{sid}").get_json()["saved"]["recipe"]["steps"]
    assert client.delete(f"/api/recipes/saved/{sid}").status_code == 200
    assert client.get(f"/api/recipes/saved/{sid}").status_code == 404


def test_saved_recipes_survive_relogin(client):
    signup(client)
    save(client)
    client.post("/api/auth/logout")
    client.post("/api/auth/login", json={"username": "alice", "password": "password123"})
    assert len(client.get("/api/recipes/saved").get_json()["recipes"]) == 1


def test_other_user_cannot_access(client, other_client):
    signup(client)
    sid = save(client).get_json()["saved"]["id"]
    signup(other_client, username="bob")
    assert other_client.get(f"/api/recipes/saved/{sid}").status_code == 404
    assert other_client.patch(f"/api/recipes/saved/{sid}", json={"memo": "x"}).status_code == 404
    assert other_client.delete(f"/api/recipes/saved/{sid}").status_code == 404
    assert other_client.get("/api/recipes/saved").get_json()["recipes"] == []
    assert client.get(f"/api/recipes/saved/{sid}").get_json()["saved"]["memo"] == ""  # 그대로 남아 있음


def test_save_rejects_invalid_recipe(client):
    signup(client)
    assert save(client, {"title": "제목만"}).status_code == 400
    assert save(client, "문자열").status_code == 400


def test_saved_view_does_not_call_model(client, monkeypatch):
    signup(client)
    sid = save(client).get_json()["saved"]["id"]

    def boom(payload):
        raise AssertionError("저장 레시피 보기에서 모델을 호출하면 안 됨")

    monkeypatch.setattr(orc, "_post", boom)
    assert client.get(f"/api/recipes/saved/{sid}").status_code == 200
    assert client.get("/api/recipes/saved").status_code == 200
