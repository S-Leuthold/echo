# Echo Cleanup Handoff (for next Codex session)

This document is a precise implementation handoff for cleaning up and modularizing the Echo project. It is intended for the next Codex instance (or a developer) to execute step-by-step.

## Objectives
- Stabilize broken code paths (notably `echo/cli.py`).
- Centralize JSON parsing and LLM client patterns.
- Finish modularization of complex endpoints into routers.
- Align docs with `pyproject.toml` and add security guidance.
- Improve test reliability and add basic CI.

## Prerequisites
- Run with workspace write access (or approve per-command writes).
- Python 3.11+, Node 18+.
- `.env` with necessary keys (OpenAI/Anthropic if running live integration tests).
- Optional: create `config/user_config.yaml` from sample if you want to run end-to-end.

## High-Level Plan
1) Create an initial test commit marking this cleanup.
2) Fix `echo/cli.py` merge errors and unify LLM call paths.
3) Add shared JSON parsing utility and replace ad-hoc parsing.
4) Introduce a small LLM abstraction (Anthropic/OpenAI implementations).
5) Move `/plan-v2`, `/context-briefing`, and email endpoints into routers.
6) Update README/docs to match `pyproject.toml`; add Secrets/Security.
7) Mark integration/live tests; ensure unit tests remain deterministic.
8) Add GitHub Actions CI for lint/tests/frontend build.
9) Run format/lint; quick smoke check.

## Detailed Steps

### 1) Create a test commit (marker)
- Goal: Mark the beginning of this cleanup effort.
- Commit message: `chore: test commit before cleanup (no functional change)`

Commands:
```
# Optionally, create a minimal change (e.g., whitespace or a new line in CODEX_HANDOFF.md)
git add CODEX_HANDOFF.md
git commit -m "chore: test commit before cleanup (no functional change)"
```

### 2) Fix echo/cli.py
- Remove duplicate `_call_llm` definitions and prefer the unified LLM abstraction (to be introduced in step 4).
- Complete `run_plan_with_email` prompt construction; remove unfinished/duplicate code, keep a single write path for plan files under `plans/` or `runtime/plans/` (choose one: prefer `plans/`).
- Ensure imports resolve (e.g., `echo.prompts.unified_planning` if used) and parameter names match.
- Verify commands: "email test connection", "email summary", and "plan with email" flows run (or at least import) without exceptions.

Suggested edits:
- Replace ad-hoc OpenAI/Claude usage with LLM client `llm.call_text()`.
- Use shared JSON parser for any LLM JSON outputs.

### 3) Shared JSON parsing
- Add `echo/api/json_utils.py` (or `echo/utils/json_parse.py`) with:
  - `parse_json_response(text: str) -> dict`: handles ```json code blocks, brace matching, and returns parsed dict with helpful errors.
- Replace duplicated parsing logic in `api_server.py` and routers (planning/projects) to use this function.

### 4) LLM abstraction
- Add `echo/llm/base.py`: `class LLMClient(Protocol)` with `call_text(model: str, prompt: str, max_tokens: int, temperature: float) -> str`.
- Add `echo/llm/anthropic_client.py` and `echo/llm/openai_client.py` implementing the base.
- Add `echo/llm/factory.py` that returns the Anthropic client by default, with optional OpenAI fallback.
- Replace direct Anthropic/OpenAI calls in CLI/endpoints with this abstraction.

### 5) Router modularization
- Create `echo/api/routers/planning.py` and move `/plan-v2` there.
  - Inject config, build calendar events, build prompt, call `LLMClient` with Opus model, parse via shared JSON, normalize `schedule`→`blocks` if needed, save plan to `plans/YYYY-MM-DD-enhanced-plan.json`.
- Create `echo/api/routers/email.py` and move `/context-briefing` + any email-summary endpoints.
- Keep `echo/api/main.py` as the central include; keep `api_server.py` as a thin entry or deprecate it in favor of `uvicorn echo.api.main:app` in docs.

### 6) Docs alignment
- Update README:
  - Replace `pip install -r requirements.txt` with `pip install -e .[dev]`.
  - Add Secrets & Security section covering `.token` handling, recommended secure storage (keyring/OS store), CORS tightening, and rate limiting guidance.
  - Clarify how to run backend (`python -m uvicorn echo.api.main:app --reload`) and frontend.

### 7) Tests and markers
- Mark integration/live tests (Claude/Graph) with `@pytest.mark.integration` or `@pytest.mark.live`.
- Default CI: run unit tests only, exclude integration markers.
- Update tests if API imports moved (e.g., if `api_server.py` changed to `echo.api.main`).

### 8) CI workflow
- `.github/workflows/ci.yml` with jobs:
  - Backend: ruff/black check, pytest (unit only).
  - Frontend: install, `npm run build`, and unit tests.

### 9) Format/lint and smoke
- Run black/ruff on `echo/` and changed files.
- Smoke test: `GET /health`, `GET /projects`, `POST /plan-v2` (with mocked LLM) import-level sanity.

## Commit Plan (squashable)
- `chore: test commit before cleanup (no functional change)`
- `refactor(cli): resolve merge, unify LLM calls`
- `feat(api): add shared JSON parser and use across endpoints`
- `refactor(api): move planning and email endpoints into routers`
- `docs: align README with pyproject; add security guidance`
- `chore(ci): add GitHub Actions for lint/tests/frontend build`
- `test: mark integration tests; stabilize unit tests`

## Notes on Backward Compatibility
- Preserve existing response shapes; if unified plan returns `schedule`, normalize to a `blocks` array server-side.
- Keep `plans/` directory as default; allow override via `ECHO_PLANS_DIR` env var.

## Rollback Plan
- Each change set is scoped; revert individual commits if needed.
- If router extraction causes issues, continue to serve from `api_server.py` until stabilized; keep both paths compiled during transition.

## Quick Start for Next Codex Session
- Ensure workspace write enabled (or allow per-command approvals).
- Run:
```
python -m uvicorn echo.api.main:app --reload
# Or: python api_server.py (legacy entrypoint, OK during transition)
```
- Start frontend:
```
cd frontend
npm install
npm run dev
```
- Run tests:
```
pytest -q
# To include integration: pytest -m "integration"
```

---
This handoff file is safe to commit as-is and serves as the ground truth checklist for the cleanup.
