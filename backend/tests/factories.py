"""Test Data Factories for Drishtikon Backend Tests.

Following testing-patterns skill:
- Provide sensible defaults.
- Allow overriding specific properties via kwargs.
- Support both transient dictionary payloads and database-persisted entities.
"""

from datetime import datetime, timezone
from typing import Any

from app.models.comment import Comment, CommentAnalysis
from app.models.consultation import Consultation, DraftVersion
from app.models.issue import Issue


def make_consultation_data(**overrides: Any) -> dict[str, Any]:
    """Generate default Consultation dictionary with customizable overrides."""
    data = {
        "title": "National AI Governance Framework 2026",
        "description": "Public consultation on AI regulation, risk assessment, and innovation incentives.",
        "status": "active",
        "created_at": datetime.now(timezone.utc),
    }
    data.update(overrides)
    return data


def make_consultation(db_session=None, **overrides: Any) -> Consultation:
    """Create a Consultation instance, optionally persisting it to the database."""
    data = make_consultation_data(**overrides)
    consultation = Consultation(**data)
    if db_session:
        db_session.add(consultation)
        db_session.flush()
    return consultation


def make_draft_version_data(consultation_id: int = 1, **overrides: Any) -> dict[str, Any]:
    """Generate default DraftVersion dictionary with customizable overrides."""
    data = {
        "consultation_id": consultation_id,
        "version_number": "v1.0",
        "label": "Initial Working Draft",
        "comment_count": 0,
        "created_at": datetime.now(timezone.utc),
    }
    data.update(overrides)
    return data


def make_draft_version(db_session=None, consultation_id: int = 1, **overrides: Any) -> DraftVersion:
    """Create a DraftVersion instance, optionally persisting it to the database."""
    data = make_draft_version_data(consultation_id=consultation_id, **overrides)
    version = DraftVersion(**data)
    if db_session:
        db_session.add(version)
        db_session.flush()
    return version


def make_comment_data(consultation_id: int = 1, version_id: int = 1, **overrides: Any) -> dict[str, Any]:
    """Generate default Comment dictionary with customizable overrides."""
    data = {
        "consultation_id": consultation_id,
        "version_id": version_id,
        "text": "The proposed timeline for algorithmic auditing is reasonable and clear.",
        "section": "Section 4",
        "subsection": "Clause 4.2",
        "stakeholder_type": "Industry",
        "created_at": datetime.now(timezone.utc),
    }
    data.update(overrides)
    return data


def make_comment(db_session=None, consultation_id: int = 1, version_id: int = 1, **overrides: Any) -> Comment:
    """Create a Comment instance, optionally persisting it to the database."""
    data = make_comment_data(consultation_id=consultation_id, version_id=version_id, **overrides)
    comment = Comment(**data)
    if db_session:
        db_session.add(comment)
        db_session.flush()
    return comment


def make_analysis_data(comment_id: int = 1, **overrides: Any) -> dict[str, Any]:
    """Generate default CommentAnalysis dictionary with customizable overrides."""
    data = {
        "comment_id": comment_id,
        "sentiment": "Positive",
        "confidence": 0.94,
        "model_name": "cardiffnlp/twitter-xlm-roberta-base-sentiment-multilingual",
        "detected_language": "en",
        "language_confidence": 0.99,
        "topics": "Compliance, Governance",
        "issue": "Compliance Timeline",
        "issue_confidence": 0.88,
        "aspect": "Implementation",
        "aspect_confidence": 0.85,
        "argument_evidence": "Timeline is reasonable and clear",
        "embedding": "[0.012, -0.034, 0.056]",
        "embedding_model": "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2",
        "english_translation": None,
    }
    data.update(overrides)
    return data


def make_analysis(db_session=None, comment_id: int = 1, **overrides: Any) -> CommentAnalysis:
    """Create a CommentAnalysis instance, optionally persisting it to the database."""
    data = make_analysis_data(comment_id=comment_id, **overrides)
    analysis = CommentAnalysis(**data)
    if db_session:
        db_session.add(analysis)
        db_session.flush()
    return analysis


def make_issue_data(consultation_id: int = 1, **overrides: Any) -> dict[str, Any]:
    """Generate default Issue dictionary with customizable overrides."""
    data = {
        "consultation_id": consultation_id,
        "name": "Compliance Timeline",
        "category": "Regulatory",
        "description": "Concerns and suggestions regarding the 90-day grace period.",
        "status": "open",
    }
    data.update(overrides)
    return data


def make_issue(db_session=None, consultation_id: int = 1, **overrides: Any) -> Issue:
    """Create an Issue instance, optionally persisting it to the database."""
    data = make_issue_data(consultation_id=consultation_id, **overrides)
    issue = Issue(**data)
    if db_session:
        db_session.add(issue)
        db_session.flush()
    return issue
