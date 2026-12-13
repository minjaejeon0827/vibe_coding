import pytest

import app as app_module
import diagnostics


@pytest.fixture(autouse=True)
def isolated_run_log(tmp_path, monkeypatch):
    """테스트가 실제 실행 점검 로그(logs/model_runs.jsonl)에 쓰지 않게 한다."""
    path = tmp_path / "model_runs.jsonl"
    monkeypatch.setattr(diagnostics, "LOG_PATH", path)
    return path


@pytest.fixture(autouse=True)
def isolated_db(tmp_path, monkeypatch):
    """테스트마다 빈 임시 DB를 쓴다(실제 data/app.db를 건드리지 않음)."""
    path = tmp_path / "test.db"
    monkeypatch.setitem(app_module.app.config, "DATABASE", path)
    return path
