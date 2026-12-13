"""1단계: 냉장고 사진에서 식재료 인식 (google/gemma-4-31b-it:free)."""

from __future__ import annotations

import base64
import io
from typing import Any, Callable

from PIL import Image, ImageOps, UnidentifiedImageError

import openrouter_client as orc

VISION_MODEL = "google/gemma-4-31b-it:free"
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}
MAX_UPLOAD_BYTES = 10 * 1024 * 1024
MAX_SIDE = 1600
CONFIDENCE = ("high", "medium", "low")

PROMPT = """너는 냉장고 사진에서 식재료를 찾아내는 도우미야.
사진에 보이는 식재료만 나열해 줘.

규칙:
- 용기, 가전, 선반, 빈 포장재처럼 먹을 수 없는 것은 빼.
- 포장된 제품은 라벨로 알 수 있으면 제품 종류로 적어(예: "우유", "두부", "김치").
- 이름은 한국어 일반 명칭으로 적어.
- 수량은 보이는 대로 대략 적고(예: "6개", "1단", "반 통"), 알 수 없으면 "알 수 없음".
- confidence는 확실하면 "high", 대체로 맞으면 "medium", 추측이면 "low".
- 같은 재료는 한 번만 적어.
- 사진이 냉장고나 식재료 사진이 아니면 ingredients를 빈 배열로 하고 notes에 이유를 적어.
- 가려지거나 잘 안 보이는 부분이 있으면 notes에 적어. 없으면 notes는 빈 문자열.

다른 설명 없이 아래 JSON 형식으로만 답해:
{"ingredients": [{"name": "달걀", "quantity": "6개", "confidence": "high"}], "notes": ""}"""


class ImageError(ValueError):
    """업로드한 파일이 받을 수 없는 이미지일 때."""


def prepare_image(raw: bytes) -> str:
    """이미지를 검증하고, 방향을 바로잡고, 긴 변을 MAX_SIDE 이하로 줄여 JPEG data URL로 만든다."""
    if not raw:
        raise ImageError("이미지 파일이 비어 있습니다.")
    if len(raw) > MAX_UPLOAD_BYTES:
        raise ImageError("이미지는 10MB 이하만 올릴 수 있습니다.")
    try:
        img = Image.open(io.BytesIO(raw))
        fmt = img.format
        img.load()
    except (UnidentifiedImageError, OSError):
        raise ImageError("이미지 파일을 읽을 수 없습니다. JPG, PNG, WEBP 파일을 올려 주세요.") from None
    if fmt not in ALLOWED_FORMATS:
        raise ImageError("JPG, PNG, WEBP 이미지만 올릴 수 있습니다.")

    img = ImageOps.exif_transpose(img)  # 휴대폰 사진의 회전 정보 반영
    if img.mode != "RGB":
        background = Image.new("RGB", img.size, "white")
        rgba = img.convert("RGBA")
        background.paste(rgba, mask=rgba.split()[-1])
        img = background
    img.thumbnail((MAX_SIDE, MAX_SIDE))

    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=85)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def normalize(data: Any) -> dict[str, Any]:
    """모델이 준 JSON을 API 응답 형식으로 정리한다. 형식이 틀리면 ValueError."""
    if not isinstance(data, dict) or not isinstance(data.get("ingredients"), list):
        raise ValueError("ingredients 배열이 없습니다.")
    items: list[dict[str, str]] = []
    seen: set[str] = set()
    for item in data["ingredients"]:
        if not isinstance(item, dict):
            continue
        name = str(item.get("name") or "").strip()
        if not name or name in seen:
            continue
        seen.add(name)
        quantity = str(item.get("quantity") or "").strip() or "알 수 없음"
        confidence = str(item.get("confidence") or "").strip().lower()
        if confidence not in CONFIDENCE:
            confidence = "medium"
        items.append({"name": name, "quantity": quantity, "confidence": confidence})
    notes = data.get("notes")
    return {"ingredients": items, "notes": notes.strip() if isinstance(notes, str) else ""}


def recognize(
    data_url: str,
    on_retry: Callable[[int, int, int], None] | None = None,
    report: Any = None,
) -> dict[str, Any]:
    """재료를 인식한다. JSON 파싱에 실패하면 한 번 더 요청한다(F1-4).

    report(diagnostics.RunReport)가 있으면 응답 잘림·파싱 실패·결과 이상을 기록한다.
    """
    messages = [{
        "role": "user",
        "content": [
            {"type": "text", "text": PROMPT},
            {"type": "image_url", "image_url": {"url": data_url}},
        ],
    }]
    for attempt in range(2):
        response = orc.chat(VISION_MODEL, messages, on_retry=on_retry, report=report, temperature=0.2)
        text = orc.message_text(response)
        finish = ((response.get("choices") or [{}])[0].get("finish_reason")) or ""
        try:
            result = normalize(orc.extract_json(text))
        except ValueError as e:
            if report is not None:
                cut = " (응답이 길이 제한으로 잘림)" if finish == "length" else ""
                report.warn(f"{attempt + 1}번째 응답을 JSON으로 해석하지 못함{cut}: {e} · 응답 앞부분: {text[:80]!r}")
            if attempt == 1:
                if report is not None:
                    report.error("두 번 모두 모델 응답을 해석하지 못해 재료 인식 실패")
                raise orc.OpenRouterError(
                    "모델 응답을 해석하지 못했습니다. 다시 시도해 주세요.", 502
                ) from None
            continue
        if report is not None:
            _check_result(result, report)
        return result
    raise AssertionError("unreachable")


def _check_result(result: dict[str, Any], report: Any) -> None:
    items = result["ingredients"]
    low = [i["name"] for i in items if i["confidence"] == "low"]
    report.result_summary = f"재료 {len(items)}개 인식" + (f" (확인 필요 {len(low)}개: {', '.join(low)})" if low else "")
    if not items:
        report.warn("인식된 재료가 0개" + (f" · 모델 설명: {result['notes']}" if result["notes"] else ""))
    elif len(low) * 2 > len(items):
        report.warn(f"확신도 낮은 재료가 절반 이상({len(low)}/{len(items)}) · 사진 품질이나 인식 정확도 확인 필요")
