"""OpenRouter API 연결 테스트: 텍스트 인식과 이미지 인식을 각각 한 번씩 호출한다.

실행: python test_openrouter.py
      python test_openrouter.py --text-model <모델> --text-only   # 텍스트만, 다른 모델로
키는 같은 폴더의 .env(OPENROUTER_API_KEY)에서 읽으며 화면에 출력하지 않는다.
"""

import argparse
import base64
import io
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

API_URL = "https://openrouter.ai/api/v1/chat/completions"
TEXT_MODEL = "google/gemma-4-31b-it:free"
VISION_MODEL = "google/gemma-4-31b-it:free"
HERE = Path(__file__).resolve().parent


def load_api_key() -> str:
    env_path = HERE / ".env"
    for line in env_path.read_text(encoding="utf-8-sig").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        name, value = line.split("=", 1)
        if name.strip() == "OPENROUTER_API_KEY":
            return value.strip().strip('"').strip("'")
    key = os.environ.get("OPENROUTER_API_KEY")
    if not key:
        sys.exit("OPENROUTER_API_KEY를 .env에서 찾지 못했습니다.")
    return key


def chat(api_key: str, model: str, content, retries: int = 4) -> tuple[str, dict, float]:
    """429(무료 모델 공용 한도 초과)이면 10, 20, 40, 80초 기다렸다가 다시 시도한다."""
    for attempt in range(retries + 1):
        try:
            return _chat_once(api_key, model, content)
        except RuntimeError as e:
            if not str(e).startswith("HTTP 429") or attempt == retries:
                raise
            wait = 10 * 2 ** attempt
            print(f"  429 한도 초과, {wait}초 후 재시도 ({attempt + 1}/{retries})")
            time.sleep(wait)
    raise AssertionError("unreachable")


def _chat_once(api_key: str, model: str, content) -> tuple[str, dict, float]:
    body = json.dumps({
        "model": model,
        "messages": [{"role": "user", "content": content}],
    }).encode("utf-8")
    req = urllib.request.Request(API_URL, data=body, method="POST", headers={
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "X-Title": "study_04 API test",
    })
    start = time.time()
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"HTTP {e.code}: {detail}") from None
    elapsed = time.time() - start
    if "error" in data:
        raise RuntimeError(json.dumps(data["error"], ensure_ascii=False))
    text = data["choices"][0]["message"]["content"]
    return text, data.get("usage", {}), elapsed


def make_test_image() -> tuple[str, Path]:
    """빨간 원, 파란 사각형, 'HELLO 2026' 글자가 있는 테스트 이미지를 만든다."""
    img = Image.new("RGB", (400, 250), "white")
    draw = ImageDraw.Draw(img)
    draw.ellipse((30, 30, 150, 150), fill="red")
    draw.rectangle((230, 30, 370, 150), fill="blue")
    try:
        font = ImageFont.truetype("arial.ttf", 40)
    except OSError:
        font = ImageFont.load_default()
    draw.text((90, 180), "HELLO 2026", fill="black", font=font)
    path = HERE / "test_image.png"
    img.save(path)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode(), path


def run(name: str, fn) -> bool:
    print(f"\n=== {name} ===")
    try:
        text, usage, elapsed = fn()
    except Exception as e:  # noqa: BLE001
        print(f"[실패] {e}")
        return False
    print(f"[성공] {elapsed:.1f}초, 토큰 사용량: {usage}")
    print("응답:\n" + text.strip())
    return True


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser()
    parser.add_argument("--text-model", default=TEXT_MODEL)
    parser.add_argument("--vision-model", default=VISION_MODEL)
    parser.add_argument("--text-only", action="store_true")
    args = parser.parse_args()
    key = load_api_key()

    ok_text = run(f"텍스트 인식 ({args.text_model})", lambda: chat(
        key, args.text_model,
        "다음 문장의 감정을 긍정/부정/중립 중 하나로 분류하고 이유를 한 문장으로 말해 줘: "
        "'오늘 처음 만든 프로그램이 한 번에 실행돼서 정말 기뻤어.'",
    ))

    if args.text_only:
        print(f"\n결과 요약: 텍스트 {'성공' if ok_text else '실패'}")
        sys.exit(0 if ok_text else 1)

    data_url, img_path = make_test_image()
    print(f"\n(테스트 이미지 저장: {img_path})")
    ok_image = run(f"이미지 인식 ({args.vision_model})", lambda: chat(
        key, args.vision_model,
        [
            {"type": "text", "text": "이 이미지에 있는 도형의 색과 모양, 그리고 적힌 글자를 알려 줘."},
            {"type": "image_url", "image_url": {"url": data_url}},
        ],
    ))

    print(f"\n결과 요약: 텍스트 {'성공' if ok_text else '실패'}, 이미지 {'성공' if ok_image else '실패'}")
    sys.exit(0 if ok_text and ok_image else 1)


if __name__ == "__main__":
    main()
