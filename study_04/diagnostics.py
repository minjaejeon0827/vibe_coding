"""모델 실행 점검 기록.

요청 한 번(사진 인식 1회, 레시피 추천 1회)마다 RunReport 하나를 만든다.
OpenRouter HTTP 호출 결과(성공·429·오류, 시간, 토큰, 잘림)와 모델 결과의 문제(파싱 실패,
조건 위반으로 버린 레시피 등)를 모아 화면·로그·점검 스크립트에 같은 형식으로 보고한다.
API 키, 이미지 데이터, 프롬프트 본문은 기록하지 않는다.
"""

from __future__ import annotations

import json
import time
from datetime import datetime
from pathlib import Path
from typing import Any

LOG_PATH = Path(__file__).resolve().parent / "logs" / "model_runs.jsonl"


class RunReport:
    def __init__(self, step: str, model: str):
        self.step = step
        self.model = model
        self.started = time.time()
        self.calls: list[dict[str, Any]] = []
        self.issues: list[dict[str, str]] = []
        self.result_summary = ""
        self.failed = False

    # ---- 기록
    def add_call(self, record: dict[str, Any]) -> None:
        self.calls.append(record)

    def warn(self, message: str) -> None:
        self.issues.append({"level": "warn", "message": message})

    def error(self, message: str) -> None:
        self.failed = True
        self.issues.append({"level": "error", "message": message})

    def finalize(self, exc: Exception | None = None) -> None:
        """실행이 끝나면 한 번 호출: 429 재시도·호출 오류·최종 예외를 문제 목록에 정리한다."""
        if self.rate_limited:
            if self.ok_calls:
                self.warn(f"무료 모델 한도 초과(429) {self.rate_limited}번 → 재시도 후 응답 받음")
            else:
                self.warn(f"무료 모델 한도 초과(429) {self.rate_limited}번 - 재시도 {self.rate_limited - 1}번 모두 실패해 끝내 응답을 받지 못함")
        for call in self.calls:
            if call["result"] == "error":
                self.warn(f"OpenRouter 호출 오류: {call['detail']}")
        if exc is not None and not self.failed:
            last = self.calls[-1] if self.calls else None
            cause = last["detail"] if last and last["result"] != "ok" else ""
            self.error(f"{exc}" + (f" (원인: {cause})" if cause else ""))

    # ---- 집계
    @property
    def ok_calls(self) -> list[dict[str, Any]]:
        return [c for c in self.calls if c["result"] == "ok"]

    @property
    def rate_limited(self) -> int:
        return sum(c["result"] == "rate_limited" for c in self.calls)

    def tokens(self) -> dict[str, int]:
        total = {"prompt": 0, "completion": 0, "reasoning": 0}
        for c in self.ok_calls:
            for k in total:
                total[k] += c.get("tokens", {}).get(k, 0)
        return total

    @property
    def status(self) -> str:
        if self.failed:
            return "error"
        if any(i["level"] == "warn" for i in self.issues):
            return "warn"
        return "ok"

    def to_dict(self) -> dict[str, Any]:
        return {
            "step": self.step,
            "model": self.model,
            "status": self.status,
            "elapsed": round(time.time() - self.started, 1),
            "http_calls": len(self.calls),
            "successful_calls": len(self.ok_calls),
            "rate_limited": self.rate_limited,
            "tokens": self.tokens(),
            "result": self.result_summary,
            "issues": self.issues,
            "calls": self.calls,
        }

    def text(self) -> str:
        """사람이 읽는 보고서(점검 스크립트·서버 로그용)."""
        d = self.to_dict()
        icon = {"ok": "정상", "warn": "주의", "error": "실패"}[d["status"]]
        t = d["tokens"]
        lines = [
            f"[{icon}] {d['step']} · {d['model']}",
            f"  소요 {d['elapsed']}초 · HTTP 호출 {d['http_calls']}회(성공 {d['successful_calls']}, 429 {d['rate_limited']})"
            f" · 토큰 입력 {t['prompt']}/출력 {t['completion']}(추론 {t['reasoning']})",
        ]
        if d["result"]:
            lines.append(f"  결과: {d['result']}")
        for i in d["issues"]:
            lines.append(f"  {'✗' if i['level'] == 'error' else '!'} {i['message']}")
        return "\n".join(lines)

    def save(self) -> None:
        LOG_PATH.parent.mkdir(exist_ok=True)
        entry = {"time": datetime.now().isoformat(timespec="seconds"), **self.to_dict()}
        with LOG_PATH.open("a", encoding="utf-8") as f:
            f.write(json.dumps(entry, ensure_ascii=False) + "\n")
