"""OpenRouter 호출 공통 모듈 (1·2단계에서 함께 사용).

- API 키는 .env의 OPENROUTER_API_KEY에서 읽는다. 키와 요청 본문은 로그에 남기지 않는다.
- 무료 모델의 429(공용 한도 초과)는 10, 20, 40, 80초 간격으로 최대 4번 다시 시도한다.
"""

from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Callable

from dotenv import load_dotenv

API_URL = "https://openrouter.ai/api/v1/chat/completions"
RETRY_WAITS = (10, 20, 40, 80)
REQUEST_TIMEOUT = 120

load_dotenv(Path(__file__).resolve().parent / ".env")


class OpenRouterError(Exception):
    """모델 호출 실패. status는 클라이언트에 돌려줄 HTTP 상태 코드."""

    def __init__(self, message: str, status: int = 502, detail: str = ""):
        super().__init__(message)
        self.status = status
        self.detail = detail  # 점검 보고용: OpenRouter/업스트림이 준 오류 설명(키 등 비밀 값 없음)


def _error_detail(body: Any) -> str:
    """OpenRouter 오류 본문에서 원인 설명만 뽑는다(최대 300자)."""
    if isinstance(body, (bytes, str)):
        try:
            body = json.loads(body)
        except (ValueError, TypeError):
            return str(body)[:300]
    err = body.get("error", body) if isinstance(body, dict) else {}
    if not isinstance(err, dict):
        return str(err)[:300]
    meta = err.get("metadata") or {}
    parts = [str(err.get("message") or "")]
    if isinstance(meta, dict):
        if meta.get("provider_name"):
            parts.append(f"provider={meta['provider_name']}")
        if meta.get("raw"):
            parts.append(str(meta["raw"]))
    return " | ".join(p for p in parts if p)[:300]


def _api_key() -> str:
    key = os.environ.get("OPENROUTER_API_KEY", "").strip()
    if not key:
        raise OpenRouterError("서버에 OPENROUTER_API_KEY가 설정되어 있지 않습니다.", 500)
    return key


def _post(payload: dict[str, Any]) -> dict[str, Any]:
    req = urllib.request.Request(
        API_URL,
        data=json.dumps(payload).encode("utf-8"),
        method="POST",
        headers={
            "Authorization": f"Bearer {_api_key()}",
            "Content-Type": "application/json",
            "X-Title": "Fridge Recipe (study_04)",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=REQUEST_TIMEOUT) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        detail = _error_detail(e.read())
        raise OpenRouterError(f"OpenRouter HTTP {e.code}", 429 if e.code == 429 else 502,
                              f"HTTP {e.code}: {detail}") from None
    except (urllib.error.URLError, TimeoutError) as e:
        raise OpenRouterError(f"OpenRouter 연결 실패: {e}", 502, f"연결 실패: {e}") from None
    if "error" in data:
        code = data["error"].get("code")
        raise OpenRouterError(f"OpenRouter 오류 {code}", 429 if code == 429 else 502,
                              f"code {code}: {_error_detail(data)}")
    return data


def chat(
    model: str,
    messages: list[dict[str, Any]],
    *,
    on_retry: Callable[[int, int, int], None] | None = None,
    sleep: Callable[[float], None] = time.sleep,
    report: Any = None,
    **params: Any,
) -> dict[str, Any]:
    """채팅 완성 요청. 응답 JSON 전체를 돌려준다.

    on_retry(attempt, max_attempts, wait_seconds): 429로 기다리기 직전에 호출된다.
    report(diagnostics.RunReport): HTTP 호출마다 결과를 기록한다.
    """
    payload = {"model": model, "messages": messages, **params}
    for attempt, wait in enumerate((*RETRY_WAITS, None), start=1):
        started = time.time()
        try:
            data = _post(payload)
            if report is not None:
                report.add_call(_success_record(data, time.time() - started))
            return data
        except OpenRouterError as e:
            if report is not None:
                report.add_call({
                    "result": "rate_limited" if e.status == 429 else "error",
                    "elapsed": round(time.time() - started, 1),
                    "detail": e.detail or str(e),
                })
            if e.status != 429 or wait is None:
                if e.status == 429:
                    raise OpenRouterError(
                        "무료 모델 사용량이 많아 지금은 처리할 수 없습니다. 잠시 후 다시 시도해 주세요.", 429
                    ) from None
                raise
            if on_retry:
                on_retry(attempt, len(RETRY_WAITS), wait)
            sleep(wait)
    raise AssertionError("unreachable")


def _success_record(data: dict[str, Any], elapsed: float) -> dict[str, Any]:
    usage = data.get("usage") or {}
    details = usage.get("completion_tokens_details") or {}
    choice = (data.get("choices") or [{}])[0]
    return {
        "result": "ok",
        "elapsed": round(elapsed, 1),
        "provider": data.get("provider", ""),
        "finish_reason": choice.get("finish_reason") or choice.get("native_finish_reason") or "",
        "tokens": {
            "prompt": usage.get("prompt_tokens") or 0,
            "completion": usage.get("completion_tokens") or 0,
            "reasoning": details.get("reasoning_tokens") or 0,
        },
    }


def message_text(response: dict[str, Any]) -> str:
    try:
        return response["choices"][0]["message"]["content"] or ""
    except (KeyError, IndexError, TypeError):
        raise OpenRouterError("모델 응답 형식이 올바르지 않습니다.", 502) from None


def extract_json(text: str) -> Any:
    """모델 답변에서 JSON을 꺼낸다. ```json 코드 블록이나 앞뒤 설명이 붙어 있어도 처리한다."""
    text = text.strip()
    if text.startswith("```"):
        text = text.split("\n", 1)[1] if "\n" in text else ""
        text = text.rsplit("```", 1)[0]
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    start, end = text.find("{"), text.rfind("}")
    if start != -1 and end > start:
        try:
            return json.loads(text[start : end + 1])
        except json.JSONDecodeError:
            pass
    raise ValueError("JSON을 찾지 못했습니다.")
