import io
import pytest
from app.utils.csv_parser import parse_csv, _normalize_version, _clean
from app.services.sentiment_service import analyze_sentiment
from app.services.issue_service import detect_issue
from app.services.aspect_service import classify_aspect, extract_argument_evidence


class TestAllEdgeCases:
    """Comprehensive edge case verification suite."""

    def test_edge_case_encodings(self):
        # UTF-8 with BOM
        utf8_bom = "\ufeffComment,Section,Version\n\"Great framework\",Governance,v1.0\n".encode("utf-8-sig")
        r = parse_csv(utf8_bom)
        assert r["valid"] is True
        assert len(r["rows"]) == 1
        assert r["rows"][0]["comment"] == "Great framework"

        # Latin-1 / ISO-8859-1
        latin1 = "Comment,Section,Version\n\"Café & Crèche compliance requirements\",HR,v1.0\n".encode("latin-1")
        r = parse_csv(latin1)
        assert r["valid"] is True
        assert len(r["rows"]) == 1

        # UTF-16 LE
        utf16 = "Comment,Section,Version\n\"Excel Windows UTF-16 text\",Rules,v1.0\n".encode("utf-16")
        r = parse_csv(utf16)
        assert r["valid"] is True
        assert len(r["rows"]) == 1

    def test_edge_case_delimiters(self):
        # Semicolon delimited
        semi = "Feedback;Clause;Revision\n\"Penalties are too high.\";Clause 4;v2.0\n".encode("utf-8")
        r = parse_csv(semi)
        assert r["valid"] is True
        assert r["rows"][0]["comment"] == "Penalties are too high."
        assert r["rows"][0]["version"] == "v2.0"

        # Tab delimited (TSV)
        tsv = "User Statement\tSection\tDraft\nQuarterly filing is impossible for MSMEs.\tSec 5\tv1.0\n".encode("utf-8")
        r = parse_csv(tsv)
        assert r["valid"] is True
        assert r["rows"][0]["comment"] == "Quarterly filing is impossible for MSMEs."

        # Pipe delimited
        pipe = "Citizen Remarks|Topic|Ver\nNeed more clarity on implementation timeline.|Timeline|v3.0\n".encode("utf-8")
        r = parse_csv(pipe)
        assert r["valid"] is True
        assert r["rows"][0]["comment"] == "Need more clarity on implementation timeline."

    def test_edge_case_messy_headers(self):
        variations = [
            "Comments (Hindi / English),Policy Section,Draft Version",
            "Public Feedback / Suggestions,Section Name,Draft",
            "Stakeholder Submission Details,Clause,Version Number",
            "Citizen Remarks,Topic,Iteration",
            "Grievance Description,Provision,Revision",
        ]
        for h in variations:
            content = f"{h}\n\"Sample feedback content for analysis.\",Clause 1,v1.0\n".encode("utf-8")
            r = parse_csv(content)
            assert r["valid"] is True, f"Failed on header: {h}"
            assert r["rows"][0]["comment"] == "Sample feedback content for analysis."

    def test_edge_case_missing_optional_columns(self):
        # Only comment column present
        single_col = "User Feedback\n\"The compliance burden is unreasonable.\"\n\"Clear provisions.\"\n".encode("utf-8")
        r = parse_csv(single_col)
        assert r["valid"] is True
        assert len(r["rows"]) == 2
        assert r["rows"][0]["section"] == "General"
        assert r["rows"][0]["stakeholder"] == "General Public"
        assert r["rows"][0]["version"] == "v1.0" or r["rows"][0]["version"] == "Unspecified"

    def test_edge_case_empty_and_null_cells(self):
        csv = (
            "Comment,Section,Stakeholder,Version\n"
            "\"Valid comment 1\",Section 1,MSME,v1.0\n"
            "\"\",Section 2,Citizen,v1.0\n"
            "\"nan\",Section 3,Industry,v1.0\n"
            "\"#N/A\",Section 4,NGO,v1.0\n"
            "\"Valid comment 2\",,,\n"
        ).encode("utf-8")
        r = parse_csv(csv)
        assert r["valid"] is True
        assert len(r["rows"]) == 2
        assert r["rows_filtered"] == 3

    def test_edge_case_version_normalization(self):
        assert _normalize_version("Draft 1") == "v1.0"
        assert _normalize_version("v2.1") == "v2.1"
        assert _normalize_version("3") == "v3.0"
        assert _normalize_version("Draft-4") == "v4.0"
        assert _normalize_version("Revision 5") == "v5.0"
        assert _normalize_version("") == "Unspecified"
        assert _normalize_version(None) == "Unspecified"

    def test_edge_case_multiline_and_emoji(self):
        csv = (
            'Comment,Section\n'
            '"This is a multi-line comment\nwith embedded quotes and emoji: ⚠️ 😊\nNeed clear guidelines.",Compliance\n'
        ).encode("utf-8")
        r = parse_csv(csv)
        assert r["valid"] is True
        assert len(r["rows"]) == 1
        assert "multi-line" in r["rows"][0]["comment"]
        assert "⚠️" in r["rows"][0]["comment"]

    def test_edge_case_nlp_robustness(self):
        # Empty text
        res = analyze_sentiment("")
        assert res["sentiment"] == "Neutral"

        # Single word
        res = analyze_sentiment("Good")
        assert res["sentiment"] in ("Positive", "Neutral")

        # Long text (5000 chars)
        long_text = "This is policy feedback with serious compliance burden. " * 100
        res = analyze_sentiment(long_text)
        assert res["sentiment"] in ("Negative", "Neutral", "Positive")

        # Multilingual Indic scripts
        res_hi = analyze_sentiment("जुर्माना बहुत अधिक है और समय सीमा बहुत कम है।")
        assert res_hi["sentiment"] == "Negative"
        assert res_hi["detected_language"] in ("hi", "devanagari")

        # Issue detection on non-string / edge input
        issue_res = detect_issue(long_text)
        assert "issue" in issue_res

        # Aspect extraction on edge input
        aspect, conf = classify_aspect(long_text)
        assert isinstance(aspect, str)
        assert isinstance(conf, float)
