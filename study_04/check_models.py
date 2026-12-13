"""실제 모델 전체 점검: 사진 재료 인식(1단계) → 레시피 생성(2단계)을 실제 OpenRouter로 실행하고 보고한다.

실행: .venv/Scripts/python check_models.py <냉장고 사진 경로> [--minutes 15|30] [--servings N]
      .venv/Scripts/python check_models.py --ingredients 달걀,대파,두부   # 사진 없이 2단계만

각 단계의 실행 점검(HTTP 호출·429 재시도·토큰·응답 잘림·파싱 실패·버린 레시피)을 출력하고,
logs/model_runs.jsonl에도 남긴다. 하나라도 실패하면 종료 코드 1.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import ingredients
import openrouter_client as orc
import recipes
from diagnostics import RunReport


def on_retry(attempt: int, max_attempts: int, wait: int) -> None:
    print(f"    429 한도 초과 → {wait}초 후 재시도 ({attempt}/{max_attempts})", flush=True)


def finish(report: RunReport, exc: Exception | None = None) -> None:
    report.finalize(exc)
    report.save()
    print(report.text(), flush=True)


def step1(image_path: Path) -> list[dict[str, str]] | None:
    print(f"\n[1단계] 사진 재료 인식: {image_path}", flush=True)
    report = RunReport("사진 재료 인식", ingredients.VISION_MODEL)
    try:
        data_url = ingredients.prepare_image(image_path.read_bytes())
        result = ingredients.recognize(data_url, on_retry=on_retry, report=report)
    except (ingredients.ImageError, OSError) as e:
        report.error(f"이미지를 읽지 못함: {e}")
        finish(report)
        return None
    except orc.OpenRouterError as e:
        finish(report, e)
        return None
    finish(report)
    for item in result["ingredients"]:
        print(f"    - {item['name']} ({item['quantity']}, {item['confidence']})")
    if result["notes"]:
        print(f"    메모: {result['notes']}")
    return [{"name": i["name"], "quantity": i["quantity"]} for i in result["ingredients"]]


def step2(items: list[dict[str, str]], minutes: int | None, servings: int) -> bool:
    print(f"\n[2단계] 레시피 생성: 재료 {len(items)}개, 조리 시간 {minutes or '상관없음'}, {servings}인분", flush=True)
    report = RunReport("레시피 생성", recipes.TEXT_MODEL)
    try:
        req = recipes.parse_request({"ingredients": items,
                                     "options": {"max_minutes": minutes, "servings": servings}})
        result = recipes.generate(req, on_retry=on_retry, report=report)
    except recipes.RequestError as e:
        report.error(f"요청 오류: {e}")
        finish(report)
        return False
    except orc.OpenRouterError as e:
        finish(report, e)
        return False
    finish(report)
    for r in result["recipes"]:
        print(f"    - {r['title']} · {r['minutes']}분 · {r['difficulty']} · 단계 {len(r['steps'])}개"
              f" · 부족: {', '.join(r['missing']) or '없음'}")
    return True


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("image", nargs="?", type=Path, help="냉장고 사진 경로")
    parser.add_argument("--ingredients", help="사진 대신 쉼표로 구분한 재료 목록(2단계만 실행)")
    parser.add_argument("--minutes", type=int, choices=(15, 30))
    parser.add_argument("--servings", type=int, default=2)
    args = parser.parse_args()

    if args.ingredients:
        items = [{"name": n.strip(), "quantity": "알 수 없음"} for n in args.ingredients.split(",") if n.strip()]
        ok1 = True
    elif args.image:
        items = step1(args.image)
        ok1 = items is not None
    else:
        parser.error("사진 경로나 --ingredients 중 하나가 필요합니다.")

    ok2 = False
    if not ok1:
        print("\n[2단계] 1단계가 실패해 건너뜀")
    elif not items:
        print("\n[2단계] 인식된 재료가 없어 건너뜀")
    else:
        ok2 = step2(items, args.minutes, args.servings)

    s1 = "건너뜀(재료 직접 입력)" if args.ingredients else ("성공" if ok1 else "실패")
    print(f"\n종합: 1단계 {s1}, 2단계 {'성공' if ok2 else '실패/건너뜀'}")
    return 0 if ok1 and ok2 else 1


if __name__ == "__main__":
    sys.exit(main())
