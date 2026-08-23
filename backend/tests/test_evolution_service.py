"""Unit Tests for Policy Evolution & Trajectory Classification Service."""

import pytest
from app.services.evolution_service import classify_lifecycle


class TestEvolutionService:
    """Test policy issue trajectory classification across multiple draft versions."""

    def test_zero_total_is_persistent(self):
        status = classify_lifecycle(0, 0, 0)
        assert status == "PERSISTENT"

    def test_emerging_trajectory(self):
        # Starts at 0 in v1, appears in v3
        status = classify_lifecycle(0, 10, 35)
        assert status == "EMERGING"

        # Rapid growth from small base
        status = classify_lifecycle(5, 20, 40)
        assert status == "EMERGING"

    def test_improved_trajectory(self):
        # Drops significantly from v1 to v3
        status = classify_lifecycle(100, 70, 30)
        assert status == "IMPROVED"

    def test_worsened_trajectory(self):
        # High growth from significant base
        status = classify_lifecycle(50, 80, 120)
        assert status in ("WORSENED", "EMERGING")

    def test_persistent_trajectory(self):
        # Stable complaint count
        status = classify_lifecycle(40, 42, 41)
        assert status == "PERSISTENT"
