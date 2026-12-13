"""2단계: 재료 목록으로 레시피 생성 (meta/muse-ember-1.1:free)."""

from __future__ import annotations

import json
from typing import Any, Callable

import openrouter_client as orc

TEXT_MODEL = "meta/muse-ember-1.1:free"
RECIPE_COUNT = 3
MAX_MISSING = 2
MODEL_ATTEMPTS = 2  # F2-4: 실패 시 한 번 더 요청

# 있다고 가정하는 기본 양념. 레시피에 나와도 부족 재료로 세지 않는다.
BASIC_SEASONINGS = ("소금", "후추", "식용유", "간장", "설탕", "물")
ALIASES = {"계란": "달걀", "대파": "파", "쪽파": "파"}

MINUTE_CHOICES = (15, 30)
CUISINES = ("한식", "양식", "중식", "일식")
DIFFICULTIES = ("쉬움", "보통", "어려움")

MAX_INGREDIENTS = 60
MAX_NAME_LEN = 40
MAX_EXCLUDE = 50


class RequestError(ValueError):
    """요청 본문이 잘못되었을 때(400)."""


# ---------------------------------------------------------------- 요청 검증

def _text(value: Any, limit: int) -> str:
    return str(value).strip()[:limit] if value is not None else ""


def parse_request(body: Any) -> dict[str, Any]:
    """POST /api/recipes 본문을 검증·정리한다. 잘못되면 RequestError."""
    if not isinstance(body, dict):
        raise RequestError("요청 형식이 올바르지 않습니다.")

    raw_items = body.get("ingredients")
    if not isinstance(raw_items, list):
        raise RequestError("ingredients 배열이 필요합니다.")
    items: list[dict[str, str]] = []
    seen: set[str] = set()
    for item in raw_items[:MAX_INGREDIENTS]:
        if isinstance(item, str):
            item = {"name": item}
        if not isinstance(item, dict):
            continue
        name = _text(item.get("name"), MAX_NAME_LEN)
        if name and name not in seen:
            seen.add(name)
            items.append({"name": name, "quantity": _text(item.get("quantity"), 20) or "알 수 없음"})
    if not items:
        raise RequestError("재료가 하나 이상 있어야 레시피를 추천할 수 있습니다.")

    opts = body.get("options") or {}
    if not isinstance(opts, dict):
        raise RequestError("options 형식이 올바르지 않습니다.")

    max_minutes = opts.get("max_minutes")
    if max_minutes in ("", None):
        max_minutes = None
    else:
        try:
            max_minutes = int(max_minutes)
        except (TypeError, ValueError):
            raise RequestError("조리 시간 조건이 올바르지 않습니다.") from None
        if max_minutes not in MINUTE_CHOICES:
            raise RequestError("조리 시간은 15분 또는 30분만 고를 수 있습니다.")

    servings = opts.get("servings", 2)
    try:
        servings = int(servings)
    except (TypeError, ValueError):
        raise RequestError("인분이 올바르지 않습니다.") from None
    if not 1 <= servings <= 4:
        raise RequestError("인분은 1~4 사이로 골라 주세요.")

    cuisine = _text(opts.get("cuisine"), 10) or None
    if cuisine == "상관없음":
        cuisine = None
    if cuisine is not None and cuisine not in CUISINES:
        raise RequestError("요리 종류가 올바르지 않습니다.")

    must_use_raw = opts.get("must_use") or []
    if not isinstance(must_use_raw, list):
        raise RequestError("must_use는 배열이어야 합니다.")
    must_use = [n for n in (_text(m, MAX_NAME_LEN) for m in must_use_raw) if n in seen]

    exclude_raw = body.get("exclude_titles") or []
    if not isinstance(exclude_raw, list):
        raise RequestError("exclude_titles는 배열이어야 합니다.")
    exclude = [t for t in (_text(t, 60) for t in exclude_raw[-MAX_EXCLUDE:]) if t]

    return {
        "ingredients": items,
        "max_minutes": max_minutes,
        "servings": servings,
        "cuisine": cuisine,
        "must_use": must_use,
        "exclude_titles": exclude,
    }


# ---------------------------------------------------------------- 프로필 반영 (3단계)

DIET_RULES = {
    "채식": "채식 식단: 고기·생선·해산물은 쓰지 마(달걀·유제품은 가능).",
    "비건": "비건 식단: 고기·생선·해산물·달걀·유제품·꿀 등 동물성 재료는 모두 쓰지 마.",
    "저탄수화물": "저탄수화물 식단: 밥·면·빵·떡·감자·설탕을 쓰지 않거나 최소로 줄여.",
}


def apply_profile(req: dict[str, Any], profile: dict[str, Any] | None) -> dict[str, Any]:
    """로그인 사용자의 프로필을 요청에 반영한다(F3-5).

    알레르기 재료는 냉장고 재료 목록과 '꼭 쓸 재료'에서 빼고, 프롬프트와 결과 검사에 쓴다.
    """
    if not profile:
        return {**req, "allergies": [], "diet": "일반", "removed_for_allergy": []}
    allergies = list(profile.get("allergies") or [])
    kept, removed = [], []
    for item in req["ingredients"]:
        (removed if allergies and allergen_hits(item["name"], allergies) else kept).append(item)
    return {
        **req,
        "ingredients": kept,
        "must_use": [m for m in req["must_use"] if not allergen_hits(m, allergies)],
        "allergies": allergies,
        "diet": profile.get("diet") or "일반",
        "removed_for_allergy": [i["name"] for i in removed],
    }


def _variants(allergen: str) -> set[str]:
    """알레르기 재료와 같은 뜻의 이름들(예: 달걀 → 달걀, 계란)."""
    key = _key(allergen)
    return {key} | {alias for alias, target in ALIASES.items() if target == key}


def allergen_hits(name: str, allergies: list[str]) -> list[str]:
    """재료 이름이 알레르기 재료에 해당하면 해당 알레르기 목록을 돌려준다."""
    return [a for a in allergies if is_owned(name, [a]) or _key(name) in _variants(a)]


def allergens_in_text(text: str, allergies: list[str]) -> list[str]:
    """조리 단계·팁 글에 알레르기 재료가 나오는지 본다. 한 글자 이름은 오탐이 많아 글 검사에서 뺀다."""
    flat = text.replace(" ", "")
    return [a for a in allergies if any(len(v) >= 2 and v in flat for v in _variants(a))]


# ---------------------------------------------------------------- 프롬프트

def build_prompt(req: dict[str, Any]) -> str:
    have = "\n".join(f"- {i['name']} ({i['quantity']})" for i in req["ingredients"])
    conditions = [f"- {req['servings']}인분"]
    if req["max_minutes"]:
        conditions.append(f"- 조리 시간 {req['max_minutes']}분 이하 (minutes 값이 반드시 {req['max_minutes']} 이하)")
    if req["cuisine"]:
        conditions.append(f"- 요리 종류: {req['cuisine']}")
    if req["must_use"]:
        conditions.append(f"- 다음 재료를 꼭 사용: {', '.join(req['must_use'])}")
    if req.get("allergies"):
        conditions.append(f"- 알레르기 재료이므로 절대 사용 금지(양념·소스·고명 포함): {', '.join(req['allergies'])}")
    if req.get("diet") in DIET_RULES:
        conditions.append(f"- {DIET_RULES[req['diet']]}")
    exclude = (
        "\n이미 추천한 레시피이므로 다음과 같거나 비슷한 요리는 제외해:\n"
        + "\n".join(f"- {t}" for t in req["exclude_titles"]) + "\n"
        if req["exclude_titles"] else ""
    )
    example = {
        "recipes": [{
            "title": "레시피 이름",
            "summary": "한 줄 소개",
            "minutes": 10,
            "difficulty": "쉬움",
            "servings": req["servings"],
            "ingredients": [{"name": "달걀", "amount": "2개"}],
            "steps": ["두부를 2cm 크기로 썬다.", "팬에 식용유를 두르고 중불에서 두부를 3분간 굽는다."],
            "tips": "팁 한 문장",
        }]
    }
    return f"""너는 집에서 쉽게 만들 수 있는 요리를 알려 주는 가정식 요리사야.
아래 냉장고 재료로 만들 수 있는 서로 다른 레시피 {RECIPE_COUNT}개를 추천해 줘.

냉장고 재료:
{have}

기본 양념({', '.join(BASIC_SEASONINGS)})은 집에 있다고 가정해.

조건:
{chr(10).join(conditions)}
- 냉장고 재료를 최대한 활용해.
- 냉장고 재료와 기본 양념에 없는 재료는 레시피당 최대 {MAX_MISSING}개까지만 써.
- ingredients에는 기본 양념을 포함해 필요한 재료를 모두 적고, amount는 {req['servings']}인분 기준으로 적어.
- difficulty는 {' / '.join(DIFFICULTIES)} 중 하나.
- steps는 4~8단계로, 한 단계에 한 동작만 적어.
- 굽기·볶기·끓이기처럼 불을 쓰는 단계에만 불 세기(약불/중불/센불)와 시간을 적어. 손질 단계에는 적지 마.
- 모든 내용은 한국어로.
{exclude}
다른 설명 없이 아래 형식의 JSON으로만 답해:
{json.dumps(example, ensure_ascii=False)}"""


# ---------------------------------------------------------------- 결과 검증

def _key(name: str) -> str:
    key = name.replace(" ", "").lower()
    return ALIASES.get(key, key)


def is_owned(name: str, owned: list[str]) -> bool:
    """레시피 재료가 보유 재료나 기본 양념이면 True.

    별칭('계란'='달걀', '대파'='파')과 두 글자 이상의 부분 일치('달걀'⊂'달걀노른자', '간장'⊂'국간장')를 인정한다.
    한 글자 부분 일치는 '파'⊂'양파'처럼 틀리기 쉬워 인정하지 않는다.
    """
    k = _key(name)
    if not k:
        return False
    for o in owned:
        ok = _key(o)
        if not ok:
            continue
        if ok == k:
            return True
        short, long_ = sorted((ok, k), key=len)
        if len(short) >= 2 and short in long_:
            return True
    return False


def check_recipe(raw: Any, req: dict[str, Any]) -> tuple[dict[str, Any] | None, str]:
    """모델이 준 레시피 하나를 저장 형식으로 정리한다.

    돌려주는 값: (레시피, "") 또는 조건을 어기면 (None, 버린 이유).
    """
    if not isinstance(raw, dict):
        return None, "레시피가 객체 형식이 아님"
    title = _text(raw.get("title"), 60)
    raw_steps = raw.get("steps")
    steps = [t for t in (_text(x, 300) for x in raw_steps) if t] if isinstance(raw_steps, list) else []
    raw_ings = raw.get("ingredients")
    label = f"'{title}'" if title else "(제목 없음)"
    if not title:
        return None, "제목 없음"
    if not steps:
        return None, f"{label}: 조리 단계 없음"
    if not isinstance(raw_ings, list):
        return None, f"{label}: 재료 목록 없음"
    try:
        minutes = int(raw.get("minutes"))
    except (TypeError, ValueError):
        return None, f"{label}: 조리 시간이 숫자가 아님({raw.get('minutes')!r})"
    if minutes <= 0:
        return None, f"{label}: 조리 시간이 0 이하"
    if req["max_minutes"] and minutes > req["max_minutes"]:
        return None, f"{label}: 조리 시간 초과({minutes}분 > {req['max_minutes']}분)"

    owned = [i["name"] for i in req["ingredients"]] + list(BASIC_SEASONINGS)
    ingredients: list[dict[str, Any]] = []
    for ing in raw_ings:
        if isinstance(ing, str):
            ing = {"name": ing}
        if not isinstance(ing, dict):
            continue
        name = _text(ing.get("name"), MAX_NAME_LEN)
        if name:
            # 보유 여부는 모델 판단 대신 서버가 실제 재료 목록과 비교해 정한다.
            ingredients.append({"name": name, "amount": _text(ing.get("amount"), 30), "have": is_owned(name, owned)})
    if not ingredients:
        return None, f"{label}: 재료 목록이 비어 있음"
    allergies = req.get("allergies") or []
    if allergies:
        hits = sorted({a for i in ingredients for a in allergen_hits(i["name"], allergies)}
                      | set(allergens_in_text(" ".join(steps) + " " + str(raw.get("tips") or ""), allergies)))
        if hits:
            return None, f"{label}: 알레르기 재료 포함({', '.join(hits)})"
    missing = [i["name"] for i in ingredients if not i["have"]]
    if len(missing) > MAX_MISSING:
        return None, f"{label}: 부족 재료 {len(missing)}개(최대 {MAX_MISSING}개) - {', '.join(missing)}"

    difficulty = _text(raw.get("difficulty"), 10)
    try:
        servings = int(raw.get("servings"))
    except (TypeError, ValueError):
        servings = req["servings"]
    return {
        "title": title,
        "summary": _text(raw.get("summary"), 120),
        "minutes": minutes,
        "difficulty": difficulty if difficulty in DIFFICULTIES else "보통",
        "servings": servings if 1 <= servings <= 10 else req["servings"],
        "ingredients": ingredients,
        "missing": missing,
        "steps": steps,
        "tips": _text(raw.get("tips"), 300),
    }, ""


def normalize_recipe(raw: Any, req: dict[str, Any]) -> dict[str, Any] | None:
    """check_recipe에서 레시피만 꺼낸다(조건 위반이면 None)."""
    return check_recipe(raw, req)[0]


def collect_recipes(
    data: Any, req: dict[str, Any], taken: set[str], rejected: list[str] | None = None,
) -> list[dict[str, Any]]:
    """모델 JSON에서 조건에 맞는 레시피만 고른다. taken(제외·이미 고른 제목)과 겹치는 것은 뺀다.

    rejected가 주어지면 버린 레시피와 이유를 거기에 넣는다.
    """
    if not isinstance(data, dict) or not isinstance(data.get("recipes"), list):
        raise ValueError("recipes 배열이 없습니다.")
    result = []
    for raw in data["recipes"]:
        recipe, reason = check_recipe(raw, req)
        if recipe and _key(recipe["title"]) in taken:
            recipe, reason = None, f"'{recipe['title']}': 이미 추천했거나 제외 요청된 레시피와 중복"
        if recipe is None:
            if rejected is not None:
                rejected.append(reason)
            continue
        taken.add(_key(recipe["title"]))
        result.append(recipe)
    return result


# ---------------------------------------------------------------- 생성

def generate(
    req: dict[str, Any],
    on_retry: Callable[[int, int, int], None] | None = None,
    on_attempt: Callable[[int, int], None] | None = None,
    report: Any = None,
) -> dict[str, Any]:
    """레시피를 최대 RECIPE_COUNT개 만든다.

    응답이 잘리거나(finish_reason=length), JSON이 아니거나, 조건에 맞는 레시피가 3개가 안 되면
    한 번 더 요청해 모자란 만큼 채운다. 두 번 시도 후에도 0개면 OpenRouterError(502).
    report(diagnostics.RunReport)가 있으면 잘림·파싱 실패·버린 레시피와 이유를 기록한다.
    """
    def warn(message: str) -> None:
        if report is not None:
            report.warn(message)

    messages = [{"role": "user", "content": build_prompt(req)}]
    taken = {_key(t) for t in req["exclude_titles"]}
    recipes: list[dict[str, Any]] = []

    for attempt in range(1, MODEL_ATTEMPTS + 1):
        if on_attempt:
            on_attempt(attempt, MODEL_ATTEMPTS)
        # max_tokens는 지정하지 않는다: 이 모델은 출력 토큰 대부분을 내부 추론에 써서 작게 잡으면 잘린다.
        response = orc.chat(TEXT_MODEL, messages, on_retry=on_retry, report=report, temperature=0.7)
        choices = response.get("choices") or [{}]
        if choices[0].get("finish_reason") == "length":
            warn(f"{attempt}번째 응답이 길이 제한으로 잘림(finish_reason=length) → 버림")
            continue
        text = orc.message_text(response)
        rejected: list[str] = []
        try:
            data = orc.extract_json(text)
            got = collect_recipes(data, req, taken, rejected)
        except ValueError as e:
            warn(f"{attempt}번째 응답을 JSON으로 해석하지 못함: {e} · 응답 앞부분: {text[:80]!r}")
            continue
        recipes += got
        for reason in rejected:
            warn(f"{attempt}번째 응답에서 조건 위반 레시피 버림 - {reason}")
        if len(recipes) >= RECIPE_COUNT:
            break
        # 두 번째 요청에서는 이미 얻은 레시피를 제외하게 한다.
        messages = [{"role": "user", "content": build_prompt(
            {**req, "exclude_titles": req["exclude_titles"] + [r["title"] for r in recipes]})}]

    if not recipes:
        if report is not None:
            report.error(f"{MODEL_ATTEMPTS}번 요청했지만 조건에 맞는 레시피가 0개")
        raise orc.OpenRouterError("조건에 맞는 레시피를 만들지 못했습니다. 조건을 바꾸거나 다시 시도해 주세요.", 502)
    final = recipes[:RECIPE_COUNT]
    if report is not None:
        report.result_summary = "레시피 {}개: {}".format(
            len(final), ", ".join(f"{r['title']}({r['minutes']}분, 부족 {len(r['missing'])})" for r in final))
        if len(final) < RECIPE_COUNT:
            report.warn(f"레시피가 {RECIPE_COUNT}개보다 적음({len(final)}개)")
    return {"recipes": final}
