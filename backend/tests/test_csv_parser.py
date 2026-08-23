"""Unit Tests for CSV Parser & Encoding Normalization."""

import pytest
from app.utils.csv_parser import parse_csv, _clean_header, _normalize_version


class TestCsvParser:
    """Test flexible CSV parsing across diverse file formats and encodings."""

    def test_clean_header_normalization(self):
        assert _clean_header("Comment Text") == "comment_text"
        assert _clean_header("  \ufeffFeedback Remarks  ") == "feedback_remarks"
        assert _clean_header("Section-No.") == "section_no"
        assert _clean_header(None) == ""

    def test_normalize_version_strings(self):
        assert _normalize_version("Draft 1") == "v1.0"
        assert _normalize_version("v2.1") == "v2.1"
        assert _normalize_version("1") == "v1.0"
        assert _normalize_version("") == "Unspecified"
        assert _normalize_version(None) == "Unspecified"

    def test_parse_standard_csv(self):
        csv_content = (
            "comment,section,stakeholder,version\n"
            "The compliance timeframe is too short.,Section 3,Industry,v1.0\n"
            "Clear and helpful framework.,Section 1,Citizen,v1.0\n"
        ).encode("utf-8")

        result = parse_csv(csv_content)
        assert result["valid"] is True
        assert len(result["rows"]) == 2
        assert result["rows"][0]["comment"] == "The compliance timeframe is too short."
        assert result["rows"][0]["section"] == "Section 3"
        assert result["rows"][0]["stakeholder"] == "Industry"

    def test_parse_csv_with_column_aliases(self):
        csv_content = (
            "feedback_text,clause_no,respondent_type,draft_version\n"
            "Penalties are disproportionate.,Clause 5,MSME,Draft 2\n"
        ).encode("utf-8")

        result = parse_csv(csv_content)
        assert result["valid"] is True
        assert len(result["rows"]) == 1
        assert result["rows"][0]["comment"] == "Penalties are disproportionate."
        assert result["rows"][0]["section"] == "Clause 5"
        assert result["rows"][0]["stakeholder"] == "MSME"
        assert result["rows"][0]["version"] == "v2.0"

    def test_parse_csv_missing_comment_column(self):
        csv_content = (
            "section,stakeholder\n"
            "Section 1,Citizen\n"
        ).encode("utf-8")

        result = parse_csv(csv_content)
        assert result["valid"] is False
        assert any("Unable to identify the comment column" in e for e in result["errors"])

    def test_filtered_row_errors_keep_the_upload_response_contract(self):
        csv_content = (
            "comment,stakeholder,version\n"
            "Valid feedback,Citizen,v1.0\n"
            ",Citizen,v1.0\n"
        ).encode("utf-8")

        result = parse_csv(csv_content)

        assert result["row_errors"] == [
            {"row_number": 3, "status": "FILTERED", "reason": "Empty comment"}
        ]

    def test_parse_csv_utf8_with_bom(self):
        csv_text = "\ufeffcomment,section\nयह बहुत अच्छा प्रस्ताव है,भाग 1\n"
        csv_content = csv_text.encode("utf-8-sig")

        result = parse_csv(csv_content)
        assert result["valid"] is True
        assert len(result["rows"]) == 1
        assert "यह बहुत अच्छा प्रस्ताव है" in result["rows"][0]["comment"]

    def test_parse_csv_latin1_encoding(self):
        csv_text = "comment,section\nCafé regulation comments,Section 2\n"
        csv_content = csv_text.encode("latin-1")

        result = parse_csv(csv_content)
        assert result["valid"] is True
        assert len(result["rows"]) == 1
        assert "Café" in result["rows"][0]["comment"]
