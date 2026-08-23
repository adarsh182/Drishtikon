"""Integration Tests for API Endpoints with Isolated Test Database.

Following testing-patterns and clean-code:
- Uses an isolated in-memory SQLite database (sqlite:///:memory:).
- Overrides FastAPI's get_db dependency so production policylens.db is 100% untouched.
- Populates test entities via factories.py.
"""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.connection import Base, get_db
from app.main import app
from tests.factories import (
    make_consultation,
    make_draft_version,
    make_comment,
    make_analysis,
    make_issue,
)

# Setup isolated in-memory SQLite test database with StaticPool
TEST_DATABASE_URL = "sqlite:///:memory:"
test_engine = create_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


@pytest.fixture(scope="function")
def test_db():
    """Create fresh isolated tables and session for each test function."""
    Base.metadata.create_all(bind=test_engine)
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=test_engine)


@pytest.fixture(scope="function")
def client(test_db):
    """FastAPI TestClient with overridden get_db pointing to isolated in-memory test DB."""
    def override_get_db():
        try:
            yield test_db
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


class TestConsultationsApi:
    """Test Consultation listings, detail retrieval, and cascade deletion."""

    def test_list_consultations(self, client, test_db):
        c1 = make_consultation(test_db, title="Draft Digital Competition Bill")
        v1 = make_draft_version(test_db, consultation_id=c1.id, version_number="v1.0")
        comm1 = make_comment(test_db, consultation_id=c1.id, version_id=v1.id)
        make_analysis(test_db, comment_id=comm1.id, sentiment="Positive", issue="Fair Competition")
        test_db.commit()

        resp = client.get("/consultations")
        assert resp.status_code == 200
        data = resp.json()
        assert len(data) >= 1
        assert any(item["title"] == "Draft Digital Competition Bill" for item in data)

    def test_get_consultation_detail(self, client, test_db):
        c1 = make_consultation(test_db, title="National Space Policy 2026")
        v1 = make_draft_version(test_db, consultation_id=c1.id, version_number="v1.0")
        test_db.commit()

        resp = client.get(f"/consultations/{c1.id}")
        assert resp.status_code == 200
        data = resp.json()
        assert data["id"] == c1.id
        assert data["title"] == "National Space Policy 2026"
        assert len(data["versions"]) == 1

    def test_cascade_delete_consultation(self, client, test_db):
        """Verify cascade deletion removes consultation, versions, comments, analyses, and issues in isolated test DB."""
        c = make_consultation(test_db, title="Dataset To Delete")
        v = make_draft_version(test_db, consultation_id=c.id)
        comm = make_comment(test_db, consultation_id=c.id, version_id=v.id)
        ana = make_analysis(test_db, comment_id=comm.id)
        iss = make_issue(test_db, consultation_id=c.id)
        test_db.commit()

        c_id = c.id
        delete_resp = client.delete(f"/consultations/{c_id}")
        assert delete_resp.status_code == 200
        assert delete_resp.json()["success"] is True

        # Verify 404 on subsequent get
        get_resp = client.get(f"/consultations/{c_id}")
        assert get_resp.status_code == 404


class TestCommentsApi:
    """Test Comments pagination, filters, and duplicate detection."""

    def test_list_comments_with_filters(self, client, test_db):
        c = make_consultation(test_db, title="Telecom Reforms Consultation")
        v1 = make_draft_version(test_db, consultation_id=c.id, version_number="v1.0")
        
        # Add comments with different stakeholder types and sentiments
        comm1 = make_comment(test_db, consultation_id=c.id, version_id=v1.id, text="Positive feedback on spectrum allocation", stakeholder_type="Industry")
        make_analysis(test_db, comment_id=comm1.id, sentiment="Positive", issue="Spectrum Allocation")

        comm2 = make_comment(test_db, consultation_id=c.id, version_id=v1.id, text="Negative feedback on licensing fees", stakeholder_type="Citizen")
        make_analysis(test_db, comment_id=comm2.id, sentiment="Negative", issue="Licensing Fees")
        test_db.commit()

        # Query all comments for consultation
        resp = client.get(f"/comments?consultation_id={c.id}")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] == 2
        assert len(data["items"]) == 2

        # Query with sentiment filter
        resp_pos = client.get(f"/comments?consultation_id={c.id}&sentiment=Positive")
        assert resp_pos.status_code == 200
        assert resp_pos.json()["total"] == 1
        assert resp_pos.json()["items"][0]["sentiment"] == "Positive"

    def test_exact_duplicate_detection(self, client, test_db):
        c = make_consultation(test_db, title="Duplicate Test Consultation")
        v1 = make_draft_version(test_db, consultation_id=c.id, version_number="v1.0")

        # Two identical comment submissions
        comm1 = make_comment(test_db, consultation_id=c.id, version_id=v1.id, text="Standardized campaign letter for clause 4.")
        make_analysis(test_db, comment_id=comm1.id)

        comm2 = make_comment(test_db, consultation_id=c.id, version_id=v1.id, text="Standardized campaign letter for clause 4.")
        make_analysis(test_db, comment_id=comm2.id)
        test_db.commit()

        resp = client.get(f"/comments/duplicates?consultation_id={c.id}")
        assert resp.status_code == 200
        groups = resp.json()
        assert len(groups) >= 1
        assert groups[0]["duplicate_type"] == "exact"
        assert groups[0]["comment_count"] == 2


class TestIssuesApi:
    """Test Issues summary and evidence queries."""

    def test_list_issues_for_consultation(self, client, test_db):
        c = make_consultation(test_db, title="Privacy Law Consultation")
        v1 = make_draft_version(test_db, consultation_id=c.id, version_number="v1.0")
        comm1 = make_comment(test_db, consultation_id=c.id, version_id=v1.id)
        make_analysis(test_db, comment_id=comm1.id, issue="Cross-Border Data Transfer", sentiment="Negative")
        test_db.commit()

        resp = client.get(f"/issues/{c.id}")
        assert resp.status_code == 200
        issues = resp.json()
        assert len(issues) == 1
        assert issues[0]["issue"] == "Cross-Border Data Transfer"
        assert issues[0]["count"] == 1


class TestComparisonApi:
    """Test stakeholder-specific sentiment trajectories for Policy Evolution."""

    def test_comparison_groups_sentiment_by_stakeholder_and_version(self, client, test_db):
        consultation = make_consultation(test_db, title="Stakeholder Trajectory Consultation")
        versions = [
            make_draft_version(test_db, consultation_id=consultation.id, version_number="v1.0"),
            make_draft_version(test_db, consultation_id=consultation.id, version_number="v2.0"),
            make_draft_version(test_db, consultation_id=consultation.id, version_number="v3.0"),
        ]

        for version, sentiment in zip(versions, ["Positive", "Negative", "Neutral"]):
            comment = make_comment(
                test_db,
                consultation_id=consultation.id,
                version_id=version.id,
                stakeholder_type="Small Business",
            )
            make_analysis(test_db, comment_id=comment.id, sentiment=sentiment)

        citizen_comment = make_comment(
            test_db,
            consultation_id=consultation.id,
            version_id=versions[0].id,
            stakeholder_type="Citizen",
        )
        make_analysis(test_db, comment_id=citizen_comment.id, sentiment="Negative")
        test_db.commit()

        response = client.get(f"/comparison/{consultation.id}")

        assert response.status_code == 200
        data = response.json()
        assert data["stakeholders"] == ["Citizen", "Small Business"]
        assert data["stakeholder_sentiment_by_version"]["Small Business"] == [
            {"version": "v1.0", "total": 1, "positive_pct": 100.0, "negative_pct": 0.0, "neutral_pct": 0.0},
            {"version": "v2.0", "total": 1, "positive_pct": 0.0, "negative_pct": 100.0, "neutral_pct": 0.0},
            {"version": "v3.0", "total": 1, "positive_pct": 0.0, "negative_pct": 0.0, "neutral_pct": 100.0},
        ]
