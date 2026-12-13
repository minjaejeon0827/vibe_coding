"""실행 점검(diagnostics) 테스트: 요청마다 문제를 정확히 보고하는지 확인한다."""

import json

import pytest

import app as app_module
import openrouter_client as orc

FRIDGE = [{"name": "달걀", "quantity": "6개"}, {"name": "대파", "quantity": "1단"}]


@pytest.fixture
def client():
    app_module.app.config["TESTING"] = True
    return app_module.app.test_client()


@pytest.fixture(autouse=True)
def no_sleep(monkeypatch):
    real_chat = orc.chat
    monkeypatch.setattr(orc, "chat", lambda *a, **k: real_chat(*a, sleep=lambda s: None, **k))


def ok(content, finish="stop", reasoning=0):
    return {"provider": "TestProvider",
            "choices": [{"message": {"content": content}, "finish_reason": finish}],
            "usage": {"prompt_tokens": 10, "completion_tokens": 50,
                      "completion_tokens_details": {"reasoning_tokens": reasoning}}}


def recipe(title, minutes=10, ings=("달걀", "대파")):
    return {"title": title, "minutes": minutes, "ingredients": [{"name": n} for n in ings], "steps": ["굽는다."]}


def recipes_reply(*items, **kw):
    return ok(json.dumps({"recipes": list(items)}, ensure_ascii=False), **kw)


def feed(monkeypatch, *replies):
    it = iter(replies)

    def fake_post(payload):
        r = next(it)
        if isinstance(r, Exception):
            raise r
        return r

    monkeypatch.setattr(orc, "_post", fake_post)


def run_recipes(client, **options):
    resp = client.post("/api/recipes", json={"ingredients": FRIDGE, "options": {"servings": 2, **options}})
    last = json.loads(resp.get_data(as_text=True).splitlines()[-1])
    return last, last["diagnostics"]


def messages(diag):
    return " / ".join(i["message"] for i in diag["issues"])


def test_clean_run_is_ok_and_logged(client, monkeypatch, isolated_run_log):
    feed(monkeypatch, recipes_reply(recipe("가"), recipe("나"), recipe("다"), reasoning=40))
    last, diag = run_recipes(client)
    assert diag["status"] == "ok" and diag["issues"] == []
    assert diag["model"] == "meta/muse-ember-1.1:free"
    assert diag["tokens"] == {"prompt": 10, "completion": 50, "reasoning": 40}
    assert diag["calls"][0]["provider"] == "TestProvider"
    assert "레시피 3개" in diag["result"]
    logged = [json.loads(line) for line in isolated_run_log.read_text(encoding="utf-8").splitlines()]
    assert logged[-1]["step"] == "레시피 생성" and logged[-1]["status"] == "ok"


def test_rate_limit_is_reported(client, monkeypatch):
    feed(monkeypatch,
         orc.OpenRouterError("OpenRouter HTTP 429", 429, "HTTP 429: rate-limited upstream"),
         recipes_reply(recipe("가"), recipe("나"), recipe("다")))
    _, diag = run_recipes(client)
    assert diag["status"] == "warn" and diag["rate_limited"] == 1
    assert "429" in messages(diag)


def test_rate_limit_exhausted_reports_cause(client, monkeypatch):
    err = orc.OpenRouterError("OpenRouter HTTP 429", 429, "HTTP 429: temporarily rate-limited upstream")
    feed(monkeypatch, *[err] * 5)
    last, diag = run_recipes(client)
    assert last["type"] == "error"
    assert diag["status"] == "error" and diag["rate_limited"] == 5
    assert "끝내 응답을 받지 못함" in messages(diag)
    assert "temporarily rate-limited upstream" in messages(diag)


def test_rejected_recipes_and_truncation_are_reported(client, monkeypatch):
    feed(monkeypatch,
         recipes_reply(recipe("잘림"), finish="length"),
         recipes_reply(recipe("가"), recipe("느린 찜", minutes=50), recipe("부족", ings=("a", "b", "c"))))
    _, diag = run_recipes(client, max_minutes=30)
    text = messages(diag)
    assert diag["status"] == "warn"
    assert "잘림" in text
    assert "조리 시간 초과(50분 > 30분)" in text
    assert "부족 재료 3개" in text
    assert "3개보다 적음(1개)" in text


def test_non_openrouter_failure_is_reported(client, monkeypatch):
    feed(monkeypatch, orc.OpenRouterError("OpenRouter HTTP 401", 502, "HTTP 401: No auth credentials found"))
    last, diag = run_recipes(client)
    assert last["type"] == "error" and diag["status"] == "error"
    assert "No auth credentials found" in messages(diag)


def test_ingredient_issues_are_reported(client, monkeypatch):
    import io
    from PIL import Image
    buf = io.BytesIO()
    Image.new("RGB", (50, 50), "white").save(buf, format="PNG")
    feed(monkeypatch, ok('{"ingredients": [], "notes": "냉장고 사진이 아닙니다."}'))
    resp = client.post("/api/ingredients", data={"image": (io.BytesIO(buf.getvalue()), "a.png")},
                       content_type="multipart/form-data")
    diag = json.loads(resp.get_data(as_text=True).splitlines()[-1])["diagnostics"]
    assert diag["status"] == "warn"
    assert "재료가 0개" in messages(diag) and "냉장고 사진이 아닙니다" in messages(diag)


def test_error_detail_extraction():
    body = json.dumps({"error": {"message": "Provider returned error", "code": 429, "metadata": {
        "raw": "model is temporarily rate-limited upstream", "provider_name": "Google AI Studio"}},
        "user_id": "user_secret"})
    detail = orc._error_detail(body.encode())
    assert "rate-limited upstream" in detail and "Google AI Studio" in detail
    assert "user_secret" not in detail
