"""2단계 테스트. OpenRouter는 호출하지 않고 openrouter_client._post를 가짜로 바꿔 끼운다."""

import json

import pytest

import app as app_module
import openrouter_client as orc
import recipes

FRIDGE = [{"name": "달걀", "quantity": "6개"}, {"name": "대파", "quantity": "1단"},
          {"name": "두부", "quantity": "1모"}, {"name": "김치", "quantity": "반 통"}]


def recipe(title, minutes=10, ings=("달걀", "대파", "소금"), **extra):
    return {"title": title, "summary": "요약", "minutes": minutes, "difficulty": "쉬움", "servings": 2,
            "ingredients": [{"name": n, "amount": "적당량"} for n in ings],
            "steps": ["재료를 손질한다.", "중불에서 5분 볶는다."], "tips": "팁", **extra}


def reply(recipe_list, finish_reason="stop", wrap=False):
    text = json.dumps({"recipes": recipe_list}, ensure_ascii=False)
    if wrap:
        text = f"```json\n{text}\n```"
    return {"choices": [{"message": {"content": text}, "finish_reason": finish_reason}]}


@pytest.fixture
def client():
    app_module.app.config["TESTING"] = True
    return app_module.app.test_client()


@pytest.fixture(autouse=True)
def no_sleep(monkeypatch):
    real_chat = orc.chat
    monkeypatch.setattr(orc, "chat", lambda *a, **k: real_chat(*a, sleep=lambda s: None, **k))


def fake_replies(monkeypatch, *replies):
    """_post가 replies를 차례로 돌려주게 하고, 보낸 payload 목록을 돌려준다."""
    sent = []
    it = iter(replies)

    def fake_post(payload):
        sent.append(payload)
        r = next(it)
        if isinstance(r, Exception):
            raise r
        return r

    monkeypatch.setattr(orc, "_post", fake_post)
    return sent


def post(client, body):
    return client.post("/api/recipes", json=body)


def events(resp):
    return [json.loads(line) for line in resp.get_data(as_text=True).splitlines() if line]


def body(**overrides):
    return {"ingredients": FRIDGE, "options": {"servings": 2}, "exclude_titles": [], **overrides}


# ---------- 요청 검증 ----------

@pytest.mark.parametrize("bad, message", [
    ({"ingredients": []}, "재료가 하나 이상"),
    ({"ingredients": [{"name": "  "}]}, "재료가 하나 이상"),
    ({"ingredients": "달걀"}, "ingredients 배열"),
    ({"ingredients": FRIDGE, "options": {"max_minutes": 20}}, "15분 또는 30분"),
    ({"ingredients": FRIDGE, "options": {"servings": 9}}, "1~4"),
    ({"ingredients": FRIDGE, "options": {"cuisine": "태국"}}, "요리 종류"),
])
def test_rejects_bad_request(client, bad, message):
    resp = post(client, bad)
    assert resp.status_code == 400
    assert message in resp.get_json()["error"]


def test_rejects_non_json(client):
    resp = client.post("/api/recipes", data="hello", content_type="text/plain")
    assert resp.status_code == 400


def test_parse_request_cleans_options():
    req = recipes.parse_request(body(options={"max_minutes": "15", "servings": "3", "cuisine": "상관없음",
                                              "must_use": ["달걀", "없는재료"]},
                                     exclude_titles=["", "달걀찜"]))
    assert req["max_minutes"] == 15 and req["servings"] == 3 and req["cuisine"] is None
    assert req["must_use"] == ["달걀"]  # 재료 목록에 없는 것은 버림
    assert req["exclude_titles"] == ["달걀찜"]


# ---------- 보유 재료 판정 ----------

@pytest.mark.parametrize("name, owned", [
    ("달걀", True), ("계란", True), ("달걀 노른자", True), ("쪽파", True),  # 별칭·부분 일치
    ("국간장", True), ("소금", True), ("물", True),                          # 기본 양념
    ("양파", False), ("파프리카", False), ("물엿", False), ("돼지고기", False),
])
def test_is_owned(name, owned):
    assert recipes.is_owned(name, ["달걀", "대파", *recipes.BASIC_SEASONINGS]) is owned


# ---------- 프롬프트 ----------

def test_prompt_contains_conditions_and_excludes():
    req = recipes.parse_request(body(options={"max_minutes": 15, "servings": 3, "cuisine": "한식",
                                              "must_use": ["두부"]},
                                     exclude_titles=["김치찌개"]))
    prompt = recipes.build_prompt(req)
    for text in ("달걀 (6개)", "15분 이하", "3인분", "한식", "꼭 사용: 두부", "김치찌개", "최대 2개", "JSON"):
        assert text in prompt


# ---------- 생성 ----------

def test_success_returns_three_recipes(client, monkeypatch):
    sent = fake_replies(monkeypatch, reply([
        recipe("달걀 대파 볶음"),
        recipe("두부 달걀국", ings=("두부", "달걀", "애호박")),
        recipe("김치볶음밥", minutes=15, ings=("김치", "밥", "달걀", "식용유")),
    ], wrap=True))
    evs = events(post(client, body()))
    result = evs[-1]
    assert result["type"] == "result"
    assert [r["title"] for r in result["recipes"]] == ["달걀 대파 볶음", "두부 달걀국", "김치볶음밥"]
    assert result["recipes"][1]["missing"] == ["애호박"]
    assert result["recipes"][2]["missing"] == ["밥"]
    assert result["recipes"][0]["ingredients"][0] == {"name": "달걀", "amount": "적당량", "have": True}
    assert sent[0]["model"] == recipes.TEXT_MODEL
    assert "max_tokens" not in sent[0]
    assert len(sent) == 1


def test_filters_rule_breaking_recipes_and_refills(client, monkeypatch):
    sent = fake_replies(
        monkeypatch,
        reply([
            recipe("달걀 대파 볶음"),
            recipe("오래 걸리는 찜", minutes=60),                                 # 시간 초과
            recipe("부족한 파스타", ings=("파스타면", "베이컨", "생크림", "달걀")),  # 부족 3개
        ]),
        reply([recipe("달걀 대파 볶음"), recipe("두부부침"), recipe("김치전", ings=("김치", "부침가루"))]),
    )
    evs = events(post(client, body(options={"max_minutes": 30, "servings": 2})))
    titles = [r["title"] for r in evs[-1]["recipes"]]
    assert titles == ["달걀 대파 볶음", "두부부침", "김치전"]  # 중복 제목은 한 번만
    assert all(r["minutes"] <= 30 and len(r["missing"]) <= 2 for r in evs[-1]["recipes"])
    assert "달걀 대파 볶음" in sent[1]["messages"][0]["content"]  # 두 번째 요청은 이미 얻은 것 제외
    assert any(e["type"] == "status" and "한 번 더" in e["message"] for e in evs)


def test_excluded_titles_are_dropped(client, monkeypatch):
    fake_replies(monkeypatch,
                 reply([recipe("달걀 대파 볶음"), recipe("두부부침"), recipe("김치전")]),
                 reply([recipe("달걀찜")]))
    evs = events(post(client, body(exclude_titles=["달걀 대파 볶음"])))
    assert [r["title"] for r in evs[-1]["recipes"]] == ["두부부침", "김치전", "달걀찜"]


def test_truncated_reply_is_retried(client, monkeypatch):
    sent = fake_replies(monkeypatch,
                        reply([recipe("잘린 레시피")], finish_reason="length"),
                        reply([recipe("가"), recipe("나"), recipe("다")]))
    evs = events(post(client, body()))
    assert len(sent) == 2
    assert [r["title"] for r in evs[-1]["recipes"]] == ["가", "나", "다"]


def test_error_when_nothing_usable(client, monkeypatch):
    fake_replies(monkeypatch,
                 {"choices": [{"message": {"content": "레시피를 드릴게요!"}, "finish_reason": "stop"}]},
                 reply([recipe("부족", ings=("a재료", "b재료", "c재료"))]))
    evs = events(post(client, body()))
    assert evs[-1]["type"] == "error" and evs[-1]["status"] == 502


def test_returns_partial_when_only_some_valid(client, monkeypatch):
    fake_replies(monkeypatch, reply([recipe("하나")]), reply([recipe("둘")]))
    evs = events(post(client, body()))
    assert [r["title"] for r in evs[-1]["recipes"]] == ["하나", "둘"]


def test_rate_limit_retries_are_streamed(client, monkeypatch):
    fake_replies(monkeypatch, orc.OpenRouterError("HTTP 429", 429),
                 reply([recipe("가"), recipe("나"), recipe("다")]))
    evs = events(post(client, body()))
    assert [e["type"] for e in evs] == ["status", "retry", "result"]
