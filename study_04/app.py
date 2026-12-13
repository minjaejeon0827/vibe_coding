"""냉장고 레시피 웹 앱 서버 (Flask).

실행: .venv/Scripts/python app.py  → http://127.0.0.1:5000
OpenRouter 호출은 모두 서버에서 한다. API 키는 브라우저로 보내지 않는다.
"""

from __future__ import annotations

import json
import logging
import os
import queue
import secrets
import threading
from pathlib import Path
from typing import Any, Callable, Iterator

from flask import Flask, Response, jsonify, request, send_from_directory
from werkzeug.exceptions import RequestEntityTooLarge

import accounts
import ingredients
import openrouter_client as orc  # .env를 읽는다(SECRET_KEY 포함)
import recipes
import storage
from diagnostics import RunReport

app = Flask(__name__, static_folder="static", static_url_path="/static")
app.logger.setLevel(logging.INFO)
# multipart 헤더 여유분을 더한 업로드 상한. 이미지 자체의 10MB 제한은 ingredients.prepare_image가 검사한다.
app.config["MAX_CONTENT_LENGTH"] = ingredients.MAX_UPLOAD_BYTES + 512 * 1024


def load_secret_key() -> str:
    """세션 서명 키. .env의 SECRET_KEY를 쓰고, 없으면 data/secret_key에 무작위 키를 만들어 계속 쓴다."""
    key = os.environ.get("SECRET_KEY", "").strip()
    if key:
        return key
    path = Path(__file__).resolve().parent / "data" / "secret_key"
    if path.exists():
        return path.read_text(encoding="utf-8").strip()
    path.parent.mkdir(exist_ok=True)
    key = secrets.token_hex(32)
    path.write_text(key, encoding="utf-8")
    app.logger.warning("SECRET_KEY가 .env에 없어 data/secret_key에 새 키를 만들었습니다.")
    return key


app.config.update(
    SECRET_KEY=load_secret_key(),
    DATABASE=storage.DEFAULT_DB_PATH,
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
)
app.teardown_appcontext(storage.close_db)
app.register_blueprint(accounts.bp)


@app.get("/")
def index() -> Response:
    return send_from_directory(app.static_folder, "index.html")


@app.errorhandler(RequestEntityTooLarge)
def too_large(_e: Exception):
    return jsonify(error="이미지는 10MB 이하만 올릴 수 있습니다."), 400


def _ndjson(event: dict[str, Any]) -> str:
    return json.dumps(event, ensure_ascii=False) + "\n"


Emit = Callable[[dict[str, Any]], None]


def finish_report(report: RunReport, exc: Exception | None = None) -> dict[str, Any]:
    """실행 점검 결과를 마무리해 로그(logs/model_runs.jsonl, 서버 로그)에 남기고 화면용 dict를 돌려준다."""
    report.finalize(exc)
    try:
        report.save()
    except OSError:
        app.logger.exception("실행 점검 로그 저장 실패")
    log = app.logger.warning if report.status != "ok" else app.logger.info
    log("모델 실행 점검\n%s", report.text())
    return report.to_dict()


def stream_job(start_message: str, report: RunReport, job: Callable[[Emit], dict[str, Any]]) -> Response:
    """모델 호출(job)을 별도 스레드에서 돌리고, 진행 상황을 NDJSON 스트림으로 보낸다.

    이벤트: status(시작·진행 안내), retry(429 재시도), result(성공), error(실패).
    result·error에는 이번 실행의 점검 결과(diagnostics)가 함께 간다.
    job(emit)은 emit으로 중간 이벤트를 보내고, 최종 결과 dict를 돌려준다.
    """
    events: queue.Queue[dict[str, Any] | None] = queue.Queue()

    def worker() -> None:
        try:
            result = job(events.put)
            events.put({"type": "result", **result, "diagnostics": finish_report(report)})
        except orc.OpenRouterError as e:
            events.put({"type": "error", "status": e.status, "error": str(e),
                        "diagnostics": finish_report(report, e)})
        except Exception as e:  # noqa: BLE001 - 예상 못 한 오류도 스트림으로 알린다
            app.logger.exception("모델 작업 중 오류")
            events.put({"type": "error", "status": 500, "error": "서버 오류가 발생했습니다.",
                        "diagnostics": finish_report(report, e)})
        finally:
            events.put(None)

    threading.Thread(target=worker, daemon=True).start()

    def stream() -> Iterator[str]:
        yield _ndjson({"type": "status", "message": start_message})
        while (event := events.get()) is not None:
            yield _ndjson(event)

    return Response(stream(), mimetype="application/x-ndjson",
                    headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"})


def retry_emitter(emit: Emit) -> Callable[[int, int, int], None]:
    def on_retry(attempt: int, max_attempts: int, wait: int) -> None:
        emit({"type": "retry", "attempt": attempt, "max": max_attempts, "wait": wait})
    return on_retry


@app.post("/api/ingredients")
def recognize_ingredients():
    """1단계: 사진을 받아 재료를 인식한다. 파일 검증 오류는 바로 400 JSON, 그 뒤는 NDJSON 스트림."""
    upload = request.files.get("image")
    if upload is None or not upload.filename:
        return jsonify(error="이미지 파일을 선택해 주세요."), 400
    try:
        data_url = ingredients.prepare_image(upload.read())
    except ingredients.ImageError as e:
        return jsonify(error=str(e)), 400

    report = RunReport("사진 재료 인식", ingredients.VISION_MODEL)
    return stream_job("재료를 인식하고 있어요.", report,
                      lambda emit: ingredients.recognize(data_url, on_retry=retry_emitter(emit), report=report))


@app.post("/api/recipes")
def create_recipes():
    """2단계: 재료 목록과 조건으로 레시피를 만든다. 요청 검증 오류는 바로 400 JSON, 그 뒤는 NDJSON 스트림."""
    try:
        req = recipes.parse_request(request.get_json(silent=True))
    except recipes.RequestError as e:
        return jsonify(error=str(e)), 400

    # 3단계: 로그인 사용자는 프로필(알레르기·식단)을 자동 반영한다.
    user_id = accounts.current_user_id()
    profile = storage.get_profile(user_id) if user_id else None
    req = recipes.apply_profile(req, profile)
    if not req["ingredients"]:
        return jsonify(error="알레르기 재료를 빼고 나니 쓸 수 있는 재료가 없습니다. 재료를 더 추가해 주세요."), 400
    applied = {"allergies": req["allergies"], "diet": req["diet"], "removed": req["removed_for_allergy"]}

    report = RunReport("레시피 생성", recipes.TEXT_MODEL)

    def job(emit: Emit) -> dict[str, Any]:
        def on_attempt(attempt: int, total: int) -> None:
            if attempt > 1:
                emit({"type": "status", "message": "조건에 맞는 레시피가 부족해 한 번 더 만들고 있어요."})

        return {**recipes.generate(req, on_retry=retry_emitter(emit), on_attempt=on_attempt, report=report),
                "profile_applied": applied if profile else None}

    return stream_job("레시피를 만들고 있어요. 30초 이상 걸릴 수 있어요.", report, job)


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False, threaded=True)
