---
description: Gotchas, constraints, Hugging Face API requirements, and verified statuses for the sentiment pipeline
activation: glob
globs:
  - "**/sentiment.py"
  - "**/sentiment_service.py"
  - "**/test_sentiment.py"
alwaysApply: false
---

# Sentiment Pipeline Gotchas & Rules

This rule documents critical constraints, verified implementation statuses, and gotchas for the sentiment analysis pipeline in Drishtikon (`backend/app/services/sentiment_service.py` / `sentiment.py`).

---

## Verified Status of Sentiment Pipeline Components

### 1. Hugging Face Inference API Endpoint & Authentication
- **Constraint**: The legacy endpoint `api-inference.huggingface.co` is deprecated and returns `404 Not Found` on API requests. The working replacement endpoint is `https://router.huggingface.co/hf-inference/models/{model}`. Furthermore, Hugging Face enforces mandatory authentication requiring an `Authorization: Bearer {HF_TOKEN}` header even on the free tier (anonymous requests are rejected).
- **Status**: **`Still needs fixing`**
- **Findings in Codebase**:
  - `backend/app/services/sentiment_service.py` line 27 still defines:
    ```python
    _HF_API_URL = f"https://api-inference.huggingface.co/models/{_model_name}"
    ```
  - When `HF_TOKEN` is unset or empty, requests are sent without an `Authorization` header and will fail.
  - **Action Required when modifying**: Update the endpoint URL to `https://router.huggingface.co/hf-inference/models/{model}` and ensure an `Authorization: Bearer {HF_TOKEN}` header is included when making remote calls.

---

### 2. Circuit Breaker Cooldown & Retry Window
- **Constraint**: Remote API calls must be guarded by a circuit breaker with a cooldown/retry window. Without a time-based reset, transient network errors (HTTP 429 rate limit, HTTP 503 cold start) trip the breaker permanently after 3 failures, preventing any future calls during the lifetime of the server process.
- **Status**: **`Still needs fixing`**
- **Findings in Codebase**:
  - `backend/app/services/sentiment_service.py` uses a simple failure counter:
    ```python
    _circuit_breaker_fails = 0
    _circuit_breaker_max = 3
    ```
  - In `_hf_api_analyze()`, once `_circuit_breaker_fails >= 3`, the function immediately returns `None` with no failure timestamp recorded and no mechanism to attempt retries after a cooldown period.
  - **Action Required when modifying**: Introduce timestamp-based tracking (e.g. `_circuit_breaker_last_trip_time`) so that after a cooldown window (e.g. 60 seconds), the circuit breaker allows a retry attempt.

---

### 3. Multilingual Coverage vs. Keyword-Matching Fallback
- **Constraint**: Keyword-matching fallback is a poor substitute for the real transformer model. A batch of `Neutral` results on non-English text (Hindi, Hinglish, regional languages) usually means the real ML model failed to load or execute, rather than the comments being genuinely neutral.
- **Status**: **`Still needs fixing`** (Active Gotcha & Limitation)
- **Findings in Codebase**:
  - `_fallback_analyze()` in `backend/app/services/sentiment_service.py` uses static word lists. While a few Hindi terms are included, it lacks comprehensive coverage of regional languages, grammatical variations, and Hinglish.
  - Any comment without matching keywords defaults to `{"sentiment": "Neutral", "confidence": 0.6, "model_name": "keyword-fallback-v1"}`.
  - **Debugging Rule**: When inspecting analysis results, always verify `model_name` in `CommentAnalysis`. If non-English comments show `keyword-fallback-v1` or `error-fallback` with `Neutral` sentiment, the local ML pipeline (`cardiffnlp/twitter-xlm-roberta-base-sentiment-multilingual`) was not loaded.

---

### 4. Local Model Startup Pre-Warming
- **Constraint**: The local transformer model should be warmed up at server startup (`lifespan` or module import time) rather than lazily on the first incoming user request, preventing live demos from stalling on the first comment while tensors and weights are loaded into memory.
- **Status**: **`Already fixed`**
- **Findings in Codebase**:
  - `backend/app/services/sentiment_service.py` implements `prewarm_model()`, which invokes `_load_pipeline()` and runs a dry-run inference string (`pipe("Prewarming model...")`).
  - `backend/app/main.py` explicitly calls `prewarm_model()` during the FastAPI `lifespan` startup hook if `settings.use_ml_model` is `True`.
  - `backend/scripts/setup_local.py` also pre-warms the model during initial environment setup.
