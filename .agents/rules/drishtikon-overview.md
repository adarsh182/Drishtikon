---
description: Drishtikon overview, hackathon problem statement, stack conventions, architecture, decisions, and commands
activation: always_on
alwaysApply: true
---

# Drishtikon (दृष्टिकोण) · Project Overview & Workspace Rules

## 1. Hackathon & Problem Statement Context

- **Platform Name**: Drishtikon (दृष्टिकोण) — Policy Consultation Intelligence Platform
- **Event**: Smart India Hackathon (SIH)
- **Problem Statement ID**: SIH26035 (Ministry of Corporate Affairs / MCA)
- **Problem Statement Title**: AI/ML-driven sentiment analysis, policy issue extraction, and trend tracking for public consultation comments submitted through the MCA eConsultation module.
- **Team Name**: Cosmet
- **Team ID**: SIH2602

---

## 2. Core Architectural & Domain Decisions (Non-Derivable from Code Alone)

These strategic decisions are foundational to Drishtikon's design and cannot be derived from source code inspection alone:

### Multilingual Sentiment Model Choice
- The sentiment model is deliberately chosen as `cardiffnlp/twitter-xlm-roberta-base-sentiment-multilingual` (multilingual RoBERTa), **not** an English-only sentiment model (such as `twitter-roberta-base-sentiment-latest` or VADER/DistilBERT).
- **Rationale**: Real eConsultation comments submitted to MCA arrive in Hindi, Hinglish, and other regional Indian languages (Marathi, Gujarati, Bengali, Tamil, Telugu, Kannada, Malayalam, Punjabi). An English-only model or heuristic silently misreads non-English comments as `Neutral`.

### Local ML Inference Priority (`USE_ML_MODEL=true`)
- Sentiment inference is designed to run locally in-process via Hugging Face `transformers` and PyTorch (`torch`) when `USE_ML_MODEL=true` (using `requirements-local.txt` or standard local setup).
- **Rationale**: Running inference locally removes all external network dependencies, latency bottlenecks, API rate limits, and cloud downtime risks during live hackathon evaluation and demos.

### Competitive & Reference Baseline: "Avalokan"
- **Reference Paper**: "Avalokan" (published in IJERT, April 2026, by CBIT Hyderabad).
- **Avalokan Architecture**: DistilBERT for sentiment analysis + SentenceBERT for comment deduplication + version-wise trend tracking, built on a React / Flask / MongoDB stack.
- **Drishtikon Differentiator**: Multilingual RoBERTa support for Indian languages & Hinglish, automated schema/alias detection for flexible CSV ingestion, mathematical priority scoring (0–100) with evidence sufficiency indicators, verbatim comment-to-issue traceability, and policy evolution trajectory tracking (`Improved`, `Persistent`, `Emerging`, `Worsening`, `Volatile`) across draft iterations (`v1` → `v2` → `v3`).

---

## 3. Technology Stack & Architecture

| Layer | Technologies & Libraries |
| :--- | :--- |
| **Backend** | Python 3.11+, FastAPI (lifespan lifecycle), SQLAlchemy 2.0 (Mapped ORM), Pydantic v2, Pydantic-Settings, Uvicorn, Pandas, HTTPX |
| **NLP & AI** | Hugging Face Transformers (`cardiffnlp/twitter-xlm-roberta-base-sentiment-multilingual`), `sentence-transformers` (`paraphrase-multilingual-MiniLM-L12-v2`), PyTorch, Langdetect, Regex Hinglish heuristic |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4 (`@tailwindcss/vite`), React Router DOM v7, Recharts, Lucide React, Axios |
| **Database** | SQLite (`sqlite:///./policylens.db`) for local development; PostgreSQL / Supabase for production |
| **Deployment** | Vercel (Frontend), Render (`render.yaml`, Python web service) (Backend), Supabase (Database) |

### Core Services Flow
1. **Multipart CSV Ingestion** (`app/utils/csv_parser.py`): Robust multi-encoding support (UTF-8, Latin-1, CP1252) with flexible column aliasing (`text`, `comment`, `feedback`, `stakeholder`, `version`, `section`, `clause`).
2. **Analysis Pipeline** (`app/services/analysis_pipeline.py`): Coordinates sanitization, sentiment scoring, issue classification, and database batching with nested transaction isolation and row-level fallback resilience.
3. **Sentiment Analysis** (`app/services/sentiment_service.py`): Multilingual XLM-RoBERTa pipeline with Hinglish language detection, remote HF inference API routing, and keyword fallback.
4. **Issue Extraction** (`app/services/issue_service.py`): Keyword/taxonomy matching to associate comments with policy domains and sub-issues.
5. **Policy Evolution Trajectory** (`app/services/evolution_service.py`): Tracks sentiment shifts across draft versions (`v1` → `v2` → `v3`), categorizing issues into `Improved`, `Persistent`, `Emerging`, `Worsening`, or `Volatile`.
6. **Dashboard & Evidence Intelligence** (`app/services/dashboard_service.py` & `app/services/evidence_service.py`): Computes priority scores (0–100) and serves verbatim comment citations.

---

## 4. Repository Structure

```
/Users/adarsh/Downloads/SIH/
├── backend/
│   ├── app/
│   │   ├── api/routes.py          # FastAPI REST endpoints (/consultations, /comments, /issues, /dashboard)
│   │   ├── config.py              # Pydantic Settings (models, thresholds, database, CORS)
│   │   ├── database/connection.py # SQLAlchemy session maker and engine
│   │   ├── models/                # SQLAlchemy ORM models (Consultation, DraftVersion, Comment, CommentAnalysis, Issue)
│   │   ├── schemas/               # Pydantic request/response schemas
│   │   ├── services/              # Core domain services:
│   │   │   ├── analysis_pipeline.py  # Ingestion batch processor & NLP coordinator
│   │   │   ├── sentiment_service.py  # Sentiment analysis (Local ML / HF API / Fallback)
│   │   │   ├── issue_service.py      # Issue taxonomy and classification
│   │   │   ├── evolution_service.py  # Cross-version policy trajectory tracking
│   │   │   ├── dashboard_service.py  # Analytics, aggregations, and priority scoring
│   │   │   ├── embedding_service.py  # Semantic vector embedding service
│   │   │   └── evidence_service.py   # Verbatim comment retrieval & citations
│   │   └── utils/csv_parser.py    # CSV encoding & alias detection
│   ├── scripts/
│   │   ├── seed_demo.py           # Automated demo dataset seed script
│   │   └── setup_local.py         # Local environment setup and cache warmer
│   ├── static/                    # Demo consultation datasets (mca_econsultation_demo.csv)
│   ├── tests/                     # Pytest suite (factories, route tests, service tests)
│   ├── requirements.txt           # Python dependencies
│   ├── requirements-local.txt     # Local ML dependencies (includes transformers & torch)
│   └── Dockerfile                 # Container definition for backend
├── frontend/
│   ├── src/
│   │   ├── components/            # Reusable UI components (Layout, ErrorState, LoadingState)
│   │   ├── context/               # React Contexts (ConsultationContext)
│   │   ├── pages/                 # Route views (Dashboard, Issues, IssueDetail, Comments, CommentDetail, PolicyEvolution, Upload, Consultations, ConsultationDetail)
│   │   ├── services/api.ts        # Axios API client with configurable timeouts
│   │   ├── types/index.ts         # TypeScript interfaces and data types
│   │   └── utils/format.ts        # Formatting helpers (percentages, scores, badges)
│   ├── package.json
│   ├── vite.config.ts
│   └── vercel.json
├── .agents/rules/                 # Antigravity workspace rules
│   ├── drishtikon-overview.md     # Always-on project overview
│   └── sentiment-pipeline-gotchas.md # Sentiment service constraints and gotchas
├── setup.sh / setup.bat           # Cross-platform automated setup scripts
├── start.sh / start.bat           # Cross-platform application launch scripts
├── render.yaml                    # Render blueprint for backend deployment
└── README.md                      # Platform documentation and developer guide
```

---

## 5. Development, Testing, and Deployment Commands

### Automated Setup & Startup
```bash
# Automated local setup (checks Python/Node, installs dependencies, initializes DB, pre-warms models)
./setup.sh        # macOS / Linux
setup.bat         # Windows

# Start both backend and frontend concurrently
./start.sh        # macOS / Linux
start.bat         # Windows
```

### Backend Commands
```bash
cd backend
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Run FastAPI backend with hot reload (runs at http://localhost:8000)
uvicorn app.main:app --reload --port 8000

# Run backend unit and integration tests
pytest

# Seed demo dataset manually
python -m scripts.seed_demo
```

### Frontend Commands
```bash
cd frontend

# Install packages
npm install

# Run Vite dev server (runs at http://localhost:5173)
npm run dev

# Typecheck and build production bundle
npm run build

# Run linter
npm run lint
```

### Key Environment Variables
- `DATABASE_URL`: Database connection URL (defaults to `sqlite:///./policylens.db` locally).
- `USE_ML_MODEL`: `true` to run local Hugging Face Transformers pipeline; `false` for remote API / keyword fallback.
- `HF_TOKEN`: Hugging Face User Access Token (required for router inference API calls).
- `CORS_ORIGINS`: Comma-separated allowed origins (e.g. `http://localhost:5173,https://drishtikon-indol.vercel.app`).
- `VITE_API_URL`: Backend URL for frontend client (e.g. `http://localhost:8000`).
