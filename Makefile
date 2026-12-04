ifeq ($(OS),Windows_NT)
VENV_DIR := .venv-win
VENV_BIN := .venv-win/Scripts
PY_BOOT := python
else
VENV_DIR := .venv
VENV_BIN := .venv/bin
PY_BOOT := python3
endif
PYTHON := $(VENV_BIN)/python
ALEMBIC := $(VENV_BIN)/alembic
RUFF := $(VENV_BIN)/ruff

.PHONY: install migrate run test lint contracts check-contracts web
install:
	$(PY_BOOT) -m venv $(VENV_DIR)
	$(PYTHON) -m pip install -r backend/requirements.lock
	$(PYTHON) -m pip install --no-deps -e backend
	$(PYTHON) -m pip install --no-deps -e analytics
migrate:
	$(ALEMBIC) -c backend/alembic.ini upgrade head
run:
	$(PYTHON) -c "import os; os.environ.update(DEMO_ENABLED='true', ANALYTICS_MODE='real'); import uvicorn; uvicorn.run('app.main:app', host='127.0.0.1', port=8000)"
test:
	$(PYTHON) -m pytest backend/tests analytics/tests -q
lint:
	$(RUFF) check backend analytics/merchantmind_analytics analytics/tests scripts
	$(RUFF) format --check backend analytics/merchantmind_analytics analytics/tests scripts
contracts:
	$(PYTHON) scripts/export_contracts.py
check-contracts:
	$(PYTHON) scripts/export_contracts.py --check
web:
	npm run dev
