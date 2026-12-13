# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 현재 상태

냉장고 사진으로 재료를 인식하고 레시피를 추천하는 웹 앱입니다. 요구사항은 `PRD_step1.md`(이미지 인식, `google/gemma-4-31b-it:free`), `PRD_step2.md`(레시피 생성, `meta/muse-ember-1.1:free`), `PRD_step3.md`(프로필·레시피 저장)에 단계별로 있고, 단계 순서대로 구현합니다. **3단계까지 모두 구현됨.**

## 명령

```bash
python -m venv .venv && .venv/Scripts/python -m pip install -r requirements.txt   # 최초 1회
.venv/Scripts/python app.py                         # 서버 실행 → http://127.0.0.1:5000
.venv/Scripts/python -m pytest                      # 전체 테스트 (OpenRouter를 호출하지 않음)
.venv/Scripts/python -m pytest tests/test_step1.py::test_api_success   # 테스트 하나
python test_openrouter.py [--text-model <모델> --text-only]           # 실제 API 연결 확인
.venv/Scripts/python check_models.py <사진> [--minutes 15|30]          # 실제 모델 전체 점검(1→2단계)
.venv/Scripts/python check_models.py --ingredients 달걀,대파          # 사진 없이 2단계만 점검
```

## 구조

- `app.py`: Flask 서버. 정적 프론트엔드(`static/`)를 제공하고 `/api/*` 라우트를 둡니다.
- `openrouter_client.py`: 모든 단계가 공유하는 OpenRouter 호출 모듈. 429 재시도(10/20/40/80초), `on_retry` 콜백, 모델 답변에서 JSON 추출(`extract_json`)을 담당합니다. 테스트는 `_post`를 monkeypatch해서 네트워크 없이 돌립니다.
- `ingredients.py`: 1단계 로직(이미지 검증·축소 → JPEG data URL, 프롬프트, 결과 정규화, 파싱 실패 시 1회 재요청).
- `recipes.py`: 2단계 로직(요청 검증 → 프롬프트 → 레시피 검증). 보유/부족 재료(`have`, `missing`)는 모델 답이 아니라 `is_owned`(별칭·2글자 이상 부분 일치, `BASIC_SEASONINGS`)로 서버가 판정하고, 조건을 어긴 레시피는 버린 뒤 모자라면 한 번 더 요청합니다. `max_tokens`는 지정하지 않습니다(이 모델은 출력 대부분을 내부 추론에 씀).
- `storage.py`(SQLite, `data/app.db`, git 제외)와 `accounts.py`(Blueprint: `/api/auth/*`, `/api/profile`, `/api/recipes/saved*`): 3단계. 로그인은 세션 쿠키의 `user_id`, `login_required`는 비로그인 401, 남의 저장 레시피는 쿼리에 `user_id` 조건을 걸어 404. `SECRET_KEY`는 `.env`에 없으면 `data/secret_key`를 자동 생성해 씁니다.
- 알레르기·식단: `/api/recipes`가 로그인 사용자의 프로필로 `recipes.apply_profile`을 호출해 알레르기 재료를 냉장고 목록·꼭 쓸 재료에서 빼고 프롬프트에 금지로 넣습니다. `check_recipe`가 재료 이름(별칭 포함)과 조리 단계·팁 글을 다시 검사해 걸리면 버립니다(식단 유형은 프롬프트로만 지시, 서버 검사 없음).
- `/api/ingredients`, `/api/recipes`는 입력 검증 오류만 400 JSON으로 답하고, 그 뒤에는 NDJSON 스트림(`status`/`retry`/`result`/`error` 이벤트)으로 답합니다. 모델을 부르는 새 API는 `app.stream_job`과 `retry_emitter`를 재사용하세요.
- 프론트엔드: `static/app.js`(1·2단계, 실행 점검 패널, 사진 분석 실패·결과 출처 표시)와 `static/account.js`(3단계 계정·프로필·내 레시피). 두 파일은 전역(`$`, `el`, `showRecipe`, `confirmedIngredients`)을 공유합니다. 레시피 객체 형식은 2단계 응답과 저장 형식이 같습니다.
- `diagnostics.py`의 `RunReport`: 요청 한 번마다 HTTP 호출(성공/429/오류, 시간, 토큰, `finish_reason`, 업스트림 오류 원인)과 결과 문제(파싱 실패, 버린 레시피와 이유, 레시피 3개 미만, 재료 0개)를 모읍니다. `chat(..., report=)`, `recognize(..., report=)`, `generate(..., report=)`로 넘기고, 끝나면 `finalize()` 후 `save()`합니다. 서버는 result·error 이벤트의 `diagnostics`로 화면에 보여 주고 `logs/model_runs.jsonl`(git 제외)과 서버 로그에 남깁니다. 테스트는 `tests/conftest.py`가 로그 경로를 임시 폴더로 바꿉니다.
- 무료 모델은 429가 매우 자주 납니다. 실제 모델 테스트가 재시도 끝에 실패해도 코드 문제가 아닐 수 있습니다.

## 저장소 구조

- git 저장소 루트는 이 폴더가 아니라 상위 폴더 `D:/minjae/vibe_coding`입니다. `study_01`~`study_04`는 서로 독립된 학습 프로젝트이므로 이 폴더 밖의 파일은 건드리지 마세요.
- 루트에는 `.gitignore`가 없습니다. 이 프로젝트의 ignore 규칙은 `study_04/.gitignore`에만 있습니다.

## 비밀 값 (OpenRouter API 키)

- OpenRouter API 키는 `.env`의 `OPENROUTER_API_KEY`에 있습니다. `.env`는 `.gitignore`로 제외되며, 커밋용 견본은 `.env.example`입니다.
- `.env`의 내용을 읽거나 출력하지 마세요. 키는 런타임에 환경 변수로만 읽습니다(`python-dotenv`).
- `SECRET_KEY`(세션 서명)도 `.env`에 둘 수 있습니다. 비어 있으면 `data/secret_key`가 쓰입니다.
- 새 환경 변수를 추가하면 `.env.example`에도 자리 표시 값으로 같이 추가하세요.
- 키를 브라우저에서 실행되는 코드(정적 HTML/JS)에 넣지 마세요. 웹 UI를 만들 경우 OpenRouter 호출은 서버 측에서 해야 합니다.

## 실행 결과 보고

OpenRouter API를 이용해서 실제 AI 모델이 이미지를 인식하고 레시피를 생성하게 해줘.
매번 실행할때 마다 API가 정확히 작동했는지, AI 모델이 문제없이 실행되었는지를 파악하고,
문제가 있다면 어떤 문제가 있는지를 보고해.

- 점검은 `check_models.py`나 화면의 "실행 점검" 패널, `logs/model_runs.jsonl`로 합니다. 보고에는 단계별 상태(정상/주의/실패), 429 재시도 횟수, 소요 시간, 토큰(추론 포함), 결과 요약, 문제 목록과 원인을 넣습니다.
