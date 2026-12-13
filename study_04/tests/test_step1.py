"""1단계 테스트. OpenRouter는 호출하지 않고 openrouter_client._post를 가짜로 바꿔 끼운다."""

import io
import json

import pytest
from PIL import Image

import app as app_module
import ingredients
import openrouter_client as orc


def make_image(fmt="PNG", size=(400, 300), mode="RGB") -> bytes:
    buf = io.BytesIO()
    Image.new(mode, size, "red").save(buf, format=fmt)
    return buf.getvalue()


def model_reply(text: str) -> dict:
    return {"choices": [{"message": {"content": text}}]}


@pytest.fixture
def client():
    app_module.app.config["TESTING"] = True
    return app_module.app.test_client()


@pytest.fixture(autouse=True)
def no_sleep(monkeypatch):
    # 429 재시도 대기를 건너뛴다.
    real_chat = orc.chat
    monkeypatch.setattr(orc, "chat", lambda *a, **k: real_chat(*a, sleep=lambda s: None, **k))


def post_image(client, data: bytes, filename="fridge.png"):
    return client.post(
        "/api/ingredients",
        data={"image": (io.BytesIO(data), filename)},
        content_type="multipart/form-data",
    )


def events(resp) -> list[dict]:
    return [json.loads(line) for line in resp.get_data(as_text=True).splitlines() if line]


# ---------- extract_json / normalize ----------

@pytest.mark.parametrize("text", [
    '{"ingredients": [], "notes": ""}',
    '```json\n{"ingredients": [], "notes": ""}\n```',
    '결과입니다:\n{"ingredients": [], "notes": ""}\n감사합니다.',
])
def test_extract_json_handles_wrappers(text):
    assert orc.extract_json(text) == {"ingredients": [], "notes": ""}


def test_extract_json_fails_without_json():
    with pytest.raises(ValueError):
        orc.extract_json("재료를 찾지 못했어요.")


def test_normalize_cleans_items():
    data = {"ingredients": [
        {"name": " 달걀 ", "quantity": "6개", "confidence": "HIGH"},
        {"name": "달걀", "quantity": "1개", "confidence": "low"},  # 중복
        {"name": "", "quantity": "1개"},                          # 이름 없음
        {"name": "대파", "confidence": "unsure"},                  # 수량 없음, 잘못된 확신도
        "문자열 항목",
    ], "notes": None}
    assert ingredients.normalize(data) == {
        "ingredients": [
            {"name": "달걀", "quantity": "6개", "confidence": "high"},
            {"name": "대파", "quantity": "알 수 없음", "confidence": "medium"},
        ],
        "notes": "",
    }


def test_normalize_rejects_wrong_shape():
    with pytest.raises(ValueError):
        ingredients.normalize({"items": []})


# ---------- prepare_image ----------

def test_prepare_image_resizes_and_converts_to_jpeg():
    url = ingredients.prepare_image(make_image(size=(4000, 2000), mode="RGBA"))
    assert url.startswith("data:image/jpeg;base64,")
    import base64
    img = Image.open(io.BytesIO(base64.b64decode(url.split(",", 1)[1])))
    assert max(img.size) == ingredients.MAX_SIDE


@pytest.mark.parametrize("raw", [b"", b"not an image"])
def test_prepare_image_rejects_invalid(raw):
    with pytest.raises(ingredients.ImageError):
        ingredients.prepare_image(raw)


def test_prepare_image_rejects_gif():
    with pytest.raises(ingredients.ImageError):
        ingredients.prepare_image(make_image(fmt="GIF", mode="P"))


# ---------- /api/ingredients ----------

def test_api_success(client, monkeypatch):
    sent = {}

    def fake_post(payload):
        sent.update(payload)
        return model_reply('```json\n{"ingredients": [{"name": "달걀", "quantity": "6개", '
                           '"confidence": "high"}], "notes": ""}\n```')

    monkeypatch.setattr(orc, "_post", fake_post)
    resp = post_image(client, make_image())
    assert resp.status_code == 200
    evs = events(resp)
    assert evs[-1].pop("diagnostics")["status"] == "ok"
    assert evs[-1] == {"type": "result", "ingredients": [
        {"name": "달걀", "quantity": "6개", "confidence": "high"}], "notes": ""}
    assert sent["model"] == ingredients.VISION_MODEL
    image_part = sent["messages"][0]["content"][1]
    assert image_part["image_url"]["url"].startswith("data:image/jpeg;base64,")


def test_api_empty_result_for_non_fridge(client, monkeypatch):
    monkeypatch.setattr(orc, "_post", lambda p: model_reply(
        '{"ingredients": [], "notes": "냉장고 사진이 아닙니다."}'))
    evs = events(post_image(client, make_image()))
    assert evs[-1]["type"] == "result"
    assert evs[-1]["ingredients"] == []
    assert evs[-1]["notes"]


def test_api_reports_retries_then_succeeds(client, monkeypatch):
    calls = {"n": 0}

    def fake_post(payload):
        calls["n"] += 1
        if calls["n"] <= 2:
            raise orc.OpenRouterError("OpenRouter HTTP 429", 429)
        return model_reply('{"ingredients": [{"name": "우유", "quantity": "1통"}], "notes": ""}')

    monkeypatch.setattr(orc, "_post", fake_post)
    evs = events(post_image(client, make_image()))
    assert [e["type"] for e in evs] == ["status", "retry", "retry", "result"]
    assert evs[1] == {"type": "retry", "attempt": 1, "max": 4, "wait": 10}


def test_api_gives_up_after_max_retries(client, monkeypatch):
    def always_429(payload):
        raise orc.OpenRouterError("OpenRouter HTTP 429", 429)

    monkeypatch.setattr(orc, "_post", always_429)
    evs = events(post_image(client, make_image()))
    assert sum(e["type"] == "retry" for e in evs) == 4
    assert evs[-1]["type"] == "error" and evs[-1]["status"] == 429


def test_api_retries_once_on_unparseable_reply(client, monkeypatch):
    replies = iter([model_reply("죄송해요, 잘 모르겠어요."),
                    model_reply('{"ingredients": [{"name": "당근"}], "notes": ""}')])
    monkeypatch.setattr(orc, "_post", lambda p: next(replies))
    evs = events(post_image(client, make_image()))
    assert evs[-1]["type"] == "result"
    assert evs[-1]["ingredients"][0]["name"] == "당근"


def test_api_error_after_two_unparseable_replies(client, monkeypatch):
    monkeypatch.setattr(orc, "_post", lambda p: model_reply("JSON 아님"))
    evs = events(post_image(client, make_image()))
    diag = evs[-1].pop("diagnostics")
    assert diag["status"] == "error" and diag["successful_calls"] == 2
    assert evs[-1] == {"type": "error", "status": 502,
                       "error": "모델 응답을 해석하지 못했습니다. 다시 시도해 주세요."}


def test_api_rejects_missing_file(client):
    resp = client.post("/api/ingredients", data={}, content_type="multipart/form-data")
    assert resp.status_code == 400
    assert "error" in resp.get_json()


def test_api_rejects_non_image(client):
    resp = post_image(client, b"hello", filename="note.txt")
    assert resp.status_code == 400


def test_api_rejects_too_large(client):
    resp = post_image(client, b"0" * (ingredients.MAX_UPLOAD_BYTES + 1024 * 1024))
    assert resp.status_code == 400
    assert "10MB" in resp.get_json()["error"]


def test_index_page_has_no_api_key(client, monkeypatch):
    monkeypatch.setenv("OPENROUTER_API_KEY", "sk-or-test-secret")
    for path in ("/", "/static/app.js"):
        assert "sk-or-test-secret" not in client.get(path).get_data(as_text=True)
